/* This is a script to create a new post markdown file with front-matter */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

export const DEFAULT_POSTS_DIR = "./src/content/posts";

export const USAGE_TEXT = `Usage: pnpm new-post <filename> [options]

Options:
  --publish             Create post with draft: false (default is draft: true)
  --draft               Create post with draft: true (default)
  -t, --title <title>   Set post title (defaults to formatted filename)
  -c, --category <cat>  Set post category
  --tags <tags>         Comma-separated tags (e.g. "astro,notes")
  --description <desc>  Set post description
  --lang <lang>         Set post language (e.g. zh_CN, en)
  --author <author>     Set post author
  --pinned              Pin post to the top
  --no-comment          Disable comments for this post
  -h, --help            Show this help message`;

export function getDate(now = new Date()) {
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

export function quoteYamlString(value) {
	return JSON.stringify(String(value));
}

export function formatTitleFromFilename(fileName) {
	const base = path
		.basename(String(fileName).trim())
		.replace(/\.(md|mdx)$/i, "");
	const spaced = base.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
	if (!spaced) return "";
	return spaced
		.split(" ")
		.map((word) =>
			/^[A-Za-z][A-Za-z0-9']*$/.test(word)
				? word.charAt(0).toUpperCase() + word.slice(1)
				: word,
		)
		.join(" ");
}

export function parseTags(rawTags) {
	if (!rawTags) return [];
	return String(rawTags)
		.split(",")
		.map((tag) => tag.trim())
		.filter(Boolean);
}

export function parseCliArgs(argv) {
	const { values, positionals } = parseArgs({
		args: argv,
		allowPositionals: true,
		strict: true,
		options: {
			publish: { type: "boolean", default: false },
			draft: { type: "boolean", default: false },
			title: { type: "string", short: "t" },
			category: { type: "string", short: "c" },
			tags: { type: "string" },
			description: { type: "string" },
			lang: { type: "string" },
			author: { type: "string" },
			pinned: { type: "boolean", default: false },
			"no-comment": { type: "boolean", default: false },
			help: { type: "boolean", short: "h", default: false },
		},
	});

	if (values.help) {
		return { help: true };
	}

	if (values.publish && values.draft) {
		throw new Error("Cannot combine --publish and --draft flags");
	}

	const rawFilename = (positionals[0] || "").trim();
	if (!rawFilename) {
		throw new Error(`No filename argument provided\n${USAGE_TEXT}`);
	}

	return {
		help: false,
		filename: rawFilename,
		draft: !values.publish,
		title: values.title,
		category: values.category ?? "",
		tags: parseTags(values.tags),
		description: values.description ?? "",
		lang: values.lang ?? "",
		author: values.author,
		pinned: Boolean(values.pinned),
		comment: values["no-comment"] ? false : undefined,
	};
}

export function resolvePostPath(filename, targetDir = DEFAULT_POSTS_DIR) {
	const trimmed = String(filename || "").trim();
	if (!trimmed) {
		throw new Error("Filename cannot be empty");
	}
	if (path.isAbsolute(trimmed)) {
		throw new Error(`Path must be relative to ${targetDir}: ${filename}`);
	}

	const normalizedFileName = /\.(md|mdx)$/i.test(trimmed)
		? trimmed
		: `${trimmed}.md`;
	const resolvedRoot = path.resolve(targetDir);
	const resolvedTarget = path.resolve(resolvedRoot, normalizedFileName);
	const relative = path.relative(resolvedRoot, resolvedTarget);

	if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
		throw new Error(`Invalid post path outside ${targetDir}: ${filename}`);
	}

	return {
		fullPath: resolvedTarget,
		relativePath: relative,
	};
}

export function buildFrontmatter(options, now = new Date()) {
	const title =
		options.title !== undefined && options.title.trim() !== ""
			? options.title.trim()
			: formatTitleFromFilename(options.filename);

	const tagsList = Array.isArray(options.tags) ? options.tags : [];
	const serializedTags =
		tagsList.length > 0
			? `[${tagsList.map(quoteYamlString).join(", ")}]`
			: "[]";

	const lines = [
		"---",
		`title: ${quoteYamlString(title)}`,
		`published: ${getDate(now)}`,
		`description: ${quoteYamlString(options.description ?? "")}`,
		'image: ""',
		`tags: ${serializedTags}`,
		`category: ${quoteYamlString(options.category ?? "")}`,
		`draft: ${options.draft === false ? "false" : "true"}`,
		`lang: ${quoteYamlString(options.lang ?? "")}`,
	];

	if (options.author?.trim()) {
		lines.push(`author: ${quoteYamlString(options.author.trim())}`);
	}
	if (options.pinned) {
		lines.push("pinned: true");
	}
	if (options.comment === false) {
		lines.push("comment: false");
	}

	lines.push("---", "");
	return lines.join("\n");
}

export function createPost(argv, { targetDir = DEFAULT_POSTS_DIR, now } = {}) {
	const parsed = parseCliArgs(argv);
	if (parsed.help) {
		return { help: true, message: USAGE_TEXT };
	}

	const { fullPath, relativePath } = resolvePostPath(
		parsed.filename,
		targetDir,
	);
	if (fs.existsSync(fullPath)) {
		throw new Error(`File ${fullPath} already exists`);
	}

	const dirPath = path.dirname(fullPath);
	if (!fs.existsSync(dirPath)) {
		fs.mkdirSync(dirPath, { recursive: true });
	}

	const content = buildFrontmatter(parsed, now);
	fs.writeFileSync(fullPath, content, "utf8");

	return {
		help: false,
		fullPath,
		relativePath,
		content,
	};
}

function isMainModule() {
	if (!process.argv[1]) return false;
	return import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
}

if (isMainModule()) {
	try {
		const result = createPost(process.argv.slice(2));
		if (result.help) {
			console.log(result.message);
			process.exit(0);
		}
		console.log(`Post ${result.fullPath} created`);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(`Error: ${message}`);
		process.exit(1);
	}
}
