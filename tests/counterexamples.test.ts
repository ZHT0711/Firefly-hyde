import assert from "node:assert/strict";
import test from "node:test";
import { withBasePath } from "../src/utils/base-path";
import { toPublicPath } from "../src/utils/fontHelper";
import { comparePosts } from "../src/utils/post-order";
import { createRequestGate, loadResultPage } from "../src/utils/search-results";
import { getTranslation } from "../src/i18n/catalog";
import { en } from "../src/i18n/languages/en";

// Minimal witnesses of the e197b677 baseline implementations, kept explicitly
// separate from production and generated properties. The numeric gate witness
// applies to the first optimization candidate, not the pre-optimization site.
function legacyUrl(destination: string): string {
	if (
		destination.startsWith("http://") ||
		destination.startsWith("https://") ||
		destination.startsWith("//")
	)
		return destination;
	return ["", "/Firefly-hyde/", destination].join("/").replace(/\/+/g, "/");
}
function legacyPublicPath(rawSrc: string): string | null {
	if (rawSrc.startsWith("/")) {
		const match = rawSrc.match(/^\/public\/(.+)$/);
		return match ? `/${match[1]}` : rawSrc;
	}
	const match = rawSrc.match(/^\.?\/?public\/(.+)$/);
	return match ? `/${match[1]}` : null;
}

test("counterexample: a base-prefixed URL used to acquire a second base prefix", () => {
	const input = "/Firefly-hyde/posts/a/";
	assert.equal(legacyUrl(input), "/Firefly-hyde/Firefly-hyde/posts/a/");
	assert.equal(withBasePath(input, "/Firefly-hyde/"), input);
});

test("counterexample: a URL query used to lose protocol and repeated slashes", () => {
	const input = "/search/?q=https://a.test/x//y";
	assert.equal(legacyUrl(input), "/Firefly-hyde/search/?q=https:/a.test/x/y");
	assert.equal(withBasePath(input, "/Firefly-hyde/"), `/Firefly-hyde${input}`);
});

test("counterexample: the font public-path conversion used to accept traversal", () => {
	const input = "./public/../outside.woff2";
	assert.equal(legacyPublicPath(input), "/../outside.woff2");
	assert.equal(toPublicPath(input), null);
});

test("counterexample: prototype keys used to be mistaken for translation tables", () => {
	const legacyMap: Record<string, unknown> = { en };
	assert.equal(typeof (legacyMap.constructor || en), "function");
	assert.equal(getTranslation("constructor"), en);
});

test("counterexample: equal publication dates used to break comparator reflexivity", () => {
	const a = { id: "same", data: { published: new Date(0), pinned: false } };
	const legacyCompare = (left: Date, right: Date) => (left > right ? -1 : 1);
	const oldComparison = legacyCompare(a.data.published, a.data.published);
	assert.equal(oldComparison, 1);
	assert.equal(comparePosts(a, a), 0);
	assert.equal(
		comparePosts(a, { ...a, id: "different" }),
		0,
		"equal-date display order must remain stable",
	);
	assert.throws(
		() =>
			comparePosts(a, {
				...a,
				data: { published: new Date(Number.NaN), pinned: true },
			}),
		RangeError,
	);
});

test("counterexample: numeric request generations collide past Number precision", () => {
	let oldVersion = 2 ** 53;
	assert.equal(++oldVersion, ++oldVersion);
	const gate = createRequestGate();
	const old = gate.invalidate();
	const latest = gate.invalidate();
	assert.notEqual(old, latest);
	assert.equal(gate.isCurrent(old), false);
	assert.equal(gate.isCurrent(latest), true);
});

test("counterexample: per-page concurrency is not a global concurrency cap", async () => {
	const release: (() => void)[] = [];
	const items = Array.from({ length: 4 }, (_, index) => ({
		data: () =>
			new Promise<number>((resolve) => release.push(() => resolve(index))),
	}));
	const first = loadResultPage(items, 0, 4, 4);
	const second = loadResultPage(items, 0, 4, 4);
	assert.equal(
		release.length,
		8,
		"two concurrent pages can have eight outstanding fragment requests",
	);
	for (const finish of release) finish();
	assert.deepEqual(await Promise.all([first, second]), [
		[0, 1, 2, 3],
		[0, 1, 2, 3],
	]);
});
