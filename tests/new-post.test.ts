import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import {
	buildFrontmatter,
	createPost,
	formatTitleFromFilename,
	parseCliArgs,
	resolvePostPath,
	USAGE_TEXT,
} from "../scripts/new-post.js";

test("new-post defaults to draft: true and formats ASCII slug titles", () => {
	const parsed = parseCliArgs(["hello-world_post"]);
	assert.equal(parsed.help, false);
	if (parsed.help) return;
	assert.equal(parsed.draft, true);
	assert.equal(
		formatTitleFromFilename("nested/hello-world_post.md"),
		"Hello World Post",
	);

	const content = buildFrontmatter(parsed, new Date("2026-05-01T12:00:00Z"));
	assert.match(content, /^title: "Hello World Post"$/m);
	assert.match(content, /^published: 2026-05-01$/m);
	assert.match(content, /^draft: true$/m);
});

test("new-post supports --publish and optional frontmatter flags", () => {
	const parsed = parseCliArgs([
		"guides/astro-tips.mdx",
		"--publish",
		"--title",
		'Astro: "Fast" Sites',
		"--category",
		"Tech",
		"--tags",
		"astro, web, perf",
		"--description",
		"Notes: quick guide",
		"--lang",
		"en",
		"--author",
		"Alice",
		"--pinned",
		"--no-comment",
	]);
	assert.equal(parsed.help, false);
	if (parsed.help) return;
	assert.equal(parsed.draft, false);

	const content = buildFrontmatter(parsed, new Date("2026-05-02T12:00:00Z"));
	assert.match(content, /^title: "Astro: \\"Fast\\" Sites"$/m);
	assert.match(content, /^draft: false$/m);
	assert.match(content, /^category: "Tech"$/m);
	assert.match(content, /^tags: \["astro", "web", "perf"\]$/m);
	assert.match(content, /^description: "Notes: quick guide"$/m);
	assert.match(content, /^lang: "en"$/m);
	assert.match(content, /^author: "Alice"$/m);
	assert.match(content, /^pinned: true$/m);
	assert.match(content, /^comment: false$/m);
});

test("new-post preserves CJK filenames and rejects conflicting flags", () => {
	assert.equal(formatTitleFromFilename("notes/线性代数.md"), "线性代数");
	assert.equal(
		formatTitleFromFilename("线性代数-notes_2026.md"),
		"线性代数 Notes 2026",
	);
	assert.throws(
		() => parseCliArgs(["post", "--publish", "--draft"]),
		/Cannot combine --publish and --draft/,
	);
	assert.throws(() => parseCliArgs(["post", "--unknown-flag"]));
});

test("new-post rejects path traversal and absolute paths outside target directory", () => {
	const baseDir = mkdtempSync(join(tmpdir(), "firefly-new-post-"));
	try {
		assert.throws(
			() => resolvePostPath("../outside.md", baseDir),
			/Invalid post path outside/,
		);
		assert.throws(
			() => resolvePostPath("sub/../../outside.md", baseDir),
			/Invalid post path outside/,
		);
		assert.throws(
			() => resolvePostPath("/tmp/evil.md", baseDir),
			/Path must be relative/,
		);
	} finally {
		rmSync(baseDir, { recursive: true, force: true });
	}
});

test("createPost writes nested files and refuses to overwrite existing files", () => {
	const baseDir = mkdtempSync(join(tmpdir(), "firefly-new-post-"));
	try {
		const res = createPost(["2026/线性代数"], {
			targetDir: baseDir,
			now: new Date("2026-05-03T00:00:00Z"),
		});
		assert.equal(res.help, false);
		if (res.help) return;
		const written = readFileSync(res.fullPath, "utf8");
		assert.match(written, /^title: "线性代数"$/m);
		assert.match(written, /^draft: true$/m);

		assert.throws(
			() => createPost(["2026/线性代数"], { targetDir: baseDir }),
			/already exists/,
		);
	} finally {
		rmSync(baseDir, { recursive: true, force: true });
	}
});

test("CLI prints pnpm usage hint on --help and exits non-zero on missing filename", () => {
	assert.match(USAGE_TEXT, /pnpm new-post <filename> \[options\]/);
	assert.doesNotMatch(USAGE_TEXT, /npm run new-post/);

	const scriptPath = resolve(process.cwd(), "scripts/new-post.js");
	const helpOut = execFileSync(process.execPath, [scriptPath, "--help"], {
		encoding: "utf8",
	});
	assert.match(helpOut, /pnpm new-post <filename> \[options\]/);

	assert.throws(
		() =>
			execFileSync(process.execPath, [scriptPath], {
				encoding: "utf8",
				stdio: "pipe",
			}),
		(err: unknown) => {
			const e = err as { status?: number; stderr?: string };
			return (
				e.status === 1 &&
				typeof e.stderr === "string" &&
				e.stderr.includes("pnpm new-post")
			);
		},
	);
});
