import { performance } from "node:perf_hooks";
import fs from "node:fs/promises";
import { loadResultPage } from "../src/utils/search-results";

// Same synthetic workload in both arms. Measures fragment work, not site LCP.
const size = 10000;
const pageSize = 20;
const samples: Array<{
	run: number;
	mode: string;
	calls: number;
	returned: number;
	milliseconds: number;
}> = [];
for (let run = -1; run < 5; run++) {
	for (const mode of run % 2 === 0 ? ["all", "page"] : ["page", "all"]) {
		let calls = 0;
		const loaders = Array.from({ length: size }, (_, index) => ({
			data: async () => {
				calls++;
				let checksum = index;
				for (let n = 0; n < 1000; n++)
					checksum = Math.imul(checksum ^ n, 16777619);
				return { index, checksum, excerpt: `fragment ${index}` };
			},
		}));
		const start = performance.now();
		const results =
			mode === "all"
				? await Promise.all(loaders.map((item) => item.data()))
				: await loadResultPage(loaders, 0, pageSize);
		const milliseconds = performance.now() - start;
		if (run >= 0)
			samples.push({
				run,
				mode,
				calls,
				returned: results.length,
				milliseconds,
			});
	}
}
const report = {
	workload:
		"synthetic 10,000 search fragments; 1,000 integer operations per fragment",
	scope:
		"first visible page only; remaining results are available through pagination",
	size,
	pageSize,
	samples,
};
await fs.mkdir("docs/performance-20261203", { recursive: true });
await fs.writeFile(
	"docs/performance-20261203/search-benchmark.json",
	`${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
