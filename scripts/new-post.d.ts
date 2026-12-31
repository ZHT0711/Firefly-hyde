export const DEFAULT_POSTS_DIR: string;
export const USAGE_TEXT: string;

export interface ParsedNewPostOptions {
	help: false;
	filename: string;
	draft: boolean;
	title?: string;
	category: string;
	tags: string[];
	description: string;
	lang: string;
	author?: string;
	pinned: boolean;
	comment?: boolean;
}

export type ParsedCliResult = { help: true } | ParsedNewPostOptions;

export type CreatePostResult =
	| { help: true; message: string }
	| {
			help: false;
			fullPath: string;
			relativePath: string;
			content: string;
	  };

export function getDate(now?: Date): string;
export function quoteYamlString(value: string): string;
export function formatTitleFromFilename(fileName: string): string;
export function parseTags(rawTags?: string): string[];
export function parseCliArgs(argv: string[]): ParsedCliResult;
export function resolvePostPath(
	filename: string,
	targetDir?: string,
): { fullPath: string; relativePath: string };
export function buildFrontmatter(
	options: Omit<ParsedNewPostOptions, "help">,
	now?: Date,
): string;
export function createPost(
	argv: string[],
	options?: { targetDir?: string; now?: Date },
): CreatePostResult;
