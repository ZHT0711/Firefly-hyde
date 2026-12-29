import assert from "node:assert/strict";
import test from "node:test";
import { parseSafeHttpUrl, renderMarkdown } from "../src/data/moments";

interface StubNode {
	kind: "fragment" | "element" | "text";
	tagName?: string;
	textContent: string;
	children: StubNode[];
	href?: string;
	target?: string;
	rel?: string;
	style?: Record<string, string>;
	appendChild(child: StubNode): StubNode;
}

function createStubDocument(): Document {
	const makeNode = (
		kind: StubNode["kind"],
		tagName?: string,
		text = "",
	): StubNode => {
		const node: StubNode = {
			kind,
			tagName,
			textContent: text,
			children: [],
			style: kind === "element" ? {} : undefined,
			appendChild(child: StubNode) {
				node.children.push(child);
				return child;
			},
		};
		return node;
	};

	return {
		createDocumentFragment: () => makeNode("fragment"),
		createElement: (tag: string) => makeNode("element", tag.toLowerCase()),
		createTextNode: (text: string) => makeNode("text", undefined, text),
	} as unknown as Document;
}

function collectText(node: StubNode): string {
	if (node.kind === "text") return node.textContent;
	if (node.children.length === 0) return node.textContent;
	return node.children.map(collectText).join("");
}

test("parseSafeHttpUrl accepts valid http/https URLs and rejects invalid or non-HTTP schemes", () => {
	assert.equal(
		parseSafeHttpUrl("https://example.invalid/path?a=1"),
		"https://example.invalid/path?a=1",
	);
	assert.equal(parseSafeHttpUrl("http://example.com"), "http://example.com/");
	assert.equal(parseSafeHttpUrl("javascript:alert(1)"), null);
	assert.equal(parseSafeHttpUrl("data:text/html,<script>1</script>"), null);
	assert.equal(parseSafeHttpUrl("https://[::1"), null);
});

test("renderMarkdown keeps double-quote XSS payload outside anchor attributes", () => {
	const doc = createStubDocument();
	const payload = 'https://example.invalid/"data-xss-marker="1';
	const fragment = renderMarkdown(payload, doc) as unknown as StubNode;

	assert.equal(fragment.children.length, 2);
	const [link, trailingText] = fragment.children;
	assert.equal(link.kind, "element");
	assert.equal(link.tagName, "a");
	assert.equal(link.href, "https://example.invalid/");
	assert.equal(link.target, "_blank");
	assert.equal(link.rel, "noopener noreferrer");
	assert.equal(link.textContent, "https://example.invalid/");
	assert.equal(trailingText.kind, "text");
	assert.equal(trailingText.textContent, '"data-xss-marker="1');
	assert.equal(collectText(fragment), payload);
});

test("renderMarkdown leaves raw HTML and malformed URLs as plain text nodes", () => {
	const doc = createStubDocument();
	const raw = "<img src=x onerror=alert(1)> https://[::1 javascript:alert(1)";
	const fragment = renderMarkdown(raw, doc) as unknown as StubNode;

	assert.equal(
		fragment.children.every((child) => child.kind === "text"),
		true,
	);
	assert.equal(collectText(fragment), raw);
});

test("renderMarkdown renders line breaks, bold, italic, and links as DOM nodes", () => {
	const doc = createStubDocument();
	const input =
		"**bold** and *italic*\nVisit https://example.com/docs?q=1 today";
	const fragment = renderMarkdown(input, doc) as unknown as StubNode;

	const tags = fragment.children
		.filter((c) => c.kind === "element")
		.map((c) => c.tagName);
	assert.deepEqual(tags, ["strong", "em", "br", "a"]);

	const strong = fragment.children.find((c) => c.tagName === "strong");
	assert.equal(strong ? collectText(strong) : "", "bold");

	const em = fragment.children.find((c) => c.tagName === "em");
	assert.equal(em ? collectText(em) : "", "italic");

	const link = fragment.children.find((c) => c.tagName === "a");
	assert.equal(link?.href, "https://example.com/docs?q=1");
	assert.equal(link?.rel, "noopener noreferrer");
});
