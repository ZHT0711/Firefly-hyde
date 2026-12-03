import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";

// Inventory, not a claim that every commit represents one distinct defect.
const history = execFileSync(
	"git",
	[
		"-c",
		"core.quotepath=false",
		"log",
		"--no-merges",
		"--extended-regexp",
		"--grep=^fix|修复",
		"--format=%x1e%H%x09%s",
		"--name-only",
	],
	{ encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
);
const records = history
	.split("\x1e")
	.filter((part) => part.trim())
	.map((part) => {
		const [header, ...files] = part.trim().split("\n").filter(Boolean);
		const boundary = header.indexOf("\t");
		const commit = header.slice(0, boundary);
		const title = header.slice(boundary + 1);
		const mapped = commit.startsWith("a809dc90");
		return {
			commit,
			title,
			files,
			status: mapped ? "partial" : "pending",
			properties: mapped ? ["URL-1", "URL-2", "URL-3", "URL-4"] : [],
			note: mapped
				? "Base-prefix contract only; this does NOT reproduce or cover the whole historical patch."
				: "Historical failing scenario and regression property not yet reconstructed.",
		};
	});
const result = {
	revision: execFileSync("git", ["rev-parse", "HEAD"], {
		encoding: "utf8",
	}).trim(),
	query: "non-merge reachable commits whose message matches ^fix or 修复",
	counts: {
		candidates: records.length,
		conventionalFix: records.filter((item) => /^fix/.test(item.title)).length,
		fullyCovered: 0,
		partiallyCovered: records.filter((item) => item.status === "partial")
			.length,
		pending: records.filter((item) => item.status === "pending").length,
	},
	limitations: [
		"A commit may fix multiple defects, revert a fix, or merely mention another fix.",
		"Unlabeled defects and bugs fixed before available history are not enumerated.",
		"No pending item is counted as a property regression merely because its subsystem has generic tests.",
	],
	records,
};
await fs.mkdir("docs/performance-20261203", { recursive: true });
await fs.writeFile(
	"docs/performance-20261203/bug-registry.json",
	`${JSON.stringify(result, null, 2)}\n`,
);
console.log(JSON.stringify(result.counts));
