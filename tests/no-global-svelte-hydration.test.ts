import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { TOCManager } from "../src/utils/toc-utils";

const ROOT = process.cwd();

test("Navbar.astro does not reintroduce LightDarkSwitch Svelte client hydration", () => {
	const navbarSource = readFileSync(
		join(ROOT, "src/components/layout/Navbar.astro"),
		"utf8",
	);
	assert.doesNotMatch(
		navbarSource,
		/LightDarkSwitch\.svelte/,
		"Navbar.astro must import LightDarkSwitch.astro instead of LightDarkSwitch.svelte",
	);
	assert.doesNotMatch(
		navbarSource,
		/<LightDarkSwitch\b[^>]*\bclient:/,
		"Navbar.astro must not mount LightDarkSwitch with a client:* directive",
	);
});

test("Layout.astro does not reintroduce CopyMessage Svelte client hydration", () => {
	const layoutSource = readFileSync(
		join(ROOT, "src/layouts/Layout.astro"),
		"utf8",
	);
	assert.doesNotMatch(
		layoutSource,
		/CopyMessage\.svelte/,
		"Layout.astro must import CopyMessage.astro instead of CopyMessage.svelte",
	);
	assert.doesNotMatch(
		layoutSource,
		/<CopyMessage\b[^>]*\bclient:/,
		"Layout.astro must not mount CopyMessage with a client:* directive",
	);
});

test("toc-utils.ts does not import client-side i18n dictionary or keys", () => {
	const tocSource = readFileSync(join(ROOT, "src/utils/toc-utils.ts"), "utf8");
	assert.doesNotMatch(
		tocSource,
		/from\s+["'](?:@\/|@|\.\.\/)*i18n\/(?:translation|i18nKey)["']/,
		"toc-utils.ts must not import i18n translation or i18nKey in client bundles",
	);
});

test("TOCManager renders escaped emptyText when no headings exist", () => {
	const originalDocument = globalThis.document;
	try {
		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: {
				querySelector: () => null,
				getElementById: () => null,
			},
		});

		const manager = new TOCManager({
			contentId: "floating-toc-content",
			indicatorId: "floating-active-indicator",
			emptyText: 'No TOC <script>"&</script>',
		});
		const html = manager.generateTOCHTML();
		assert.match(
			html,
			/<p>No TOC &lt;script&gt;&quot;&amp;&lt;\/script&gt;<\/p>/,
		);
	} finally {
		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: originalDocument,
		});
	}
});
