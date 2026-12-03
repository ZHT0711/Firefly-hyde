import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import sanitizeHtml from "sanitize-html";

const mode = process.argv[2] ?? "before";
const outDir = "docs/performance-20261203";
await fs.mkdir(outDir, { recursive: true });
const hash = (value) => createHash("sha256").update(value).digest("hex");
async function walk(dir) {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	const files = await Promise.all(
		entries.map((entry) =>
			entry.isDirectory()
				? walk(path.join(dir, entry.name))
				: [path.join(dir, entry.name)],
		),
	);
	return files.flat().sort();
}
const routes = {};
const assets = {};
for (const file of await walk("dist")) {
	const relative = path.relative("dist", file).replaceAll("\\", "/");
	const buffer = await fs.readFile(file);
	if (file.endsWith(".html")) {
		// Ignore script/style payloads and hashed build asset names, retain visible
		// SSR content, accessible image labels and every anchor destination.
		const contract = sanitizeHtml(buffer.toString(), {
			allowedTags: ["a", "img"],
			allowedAttributes: { a: ["href"], img: ["alt"] },
		})
			.replace(/\s+/g, " ")
			.trim();
		routes[relative] = { bytes: buffer.length, contentHash: hash(contract) };
	} else if (/\.(css|js)$/.test(file) && relative.startsWith("_astro/")) {
		assets[relative] = buffer.length;
	}
}
const tracked = execFileSync(
	"git",
	["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
	{ encoding: "utf8" },
)
	.split("\0")
	.filter(Boolean);
const source = {};
for (const file of tracked) {
	if (!/\.(ts|js|mjs|svelte|astro|css|styl)$/.test(file)) continue;
	if (!/^(src\/|scripts\/|public\/js\/|[^/]+$)/.test(file)) continue;
	try {
		const text = await fs.readFile(file, "utf8");
		source[file] = {
			bytes: Buffer.byteLength(text),
			lines: text.split("\n").length,
		};
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
}
const report = {
	revision: execFileSync("git", ["rev-parse", "HEAD"], {
		encoding: "utf8",
	}).trim(),
	routes,
	assets,
	source,
	sourceLines: Object.values(source).reduce((n, f) => n + f.lines, 0),
};
await fs.writeFile(
	`${outDir}/${mode}-build.json`,
	`${JSON.stringify(report, null, 2)}\n`,
);
if (mode !== "before") {
	const before = JSON.parse(
		await fs.readFile(`${outDir}/before-build.json`, "utf8"),
	);
	assert.deepEqual(
		Object.keys(routes),
		Object.keys(before.routes),
		"Route set changed",
	);
	for (const [route, data] of Object.entries(routes)) {
		assert.equal(
			data.contentHash,
			before.routes[route].contentHash,
			`SSR content/link regression: ${route}`,
		);
	}
	console.log(
		`PASS: ${Object.keys(routes).length} routes preserve SSR text, labels and links.`,
	);
}
console.log(
	`${mode}: ${Object.keys(source).length} audited source files, ${report.sourceLines} source lines.`,
);
