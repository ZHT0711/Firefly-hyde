import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { siteConfig } from "../src/config/siteConfig";

const ROOT = process.cwd();

test("siteConfig.overlays defaults all overlays and geolocation to false", () => {
	assert.equal(siteConfig.overlays?.titleChange?.enable, false);
	assert.equal(siteConfig.overlays?.copyMessage?.enable, false);
	assert.equal(siteConfig.overlays?.welcomeToast?.enable, false);
	assert.equal(siteConfig.overlays?.welcomeToast?.enableGeolocation, false);
});

test("SpineModel and SakuraEffect are guarded and SakuraEffect is lazy-loaded", () => {
	const mainGrid = readFileSync(
		join(ROOT, "src/layouts/MainGridLayout.astro"),
		"utf8",
	);
	const layout = readFileSync(join(ROOT, "src/layouts/Layout.astro"), "utf8");
	const sakura = readFileSync(
		join(ROOT, "src/components/features/SakuraEffect.astro"),
		"utf8",
	);

	assert.match(mainGrid, /spineModelConfig\.enable\s*&&\s*<SpineModel/);
	assert.match(
		layout,
		/\(sakuraConfig\.enable\s*\|\|\s*sakuraConfig\.switchable\)\s*&&\s*<SakuraEffect/,
	);
	assert.doesNotMatch(sakura, /<script\s+is:inline/);
	assert.match(sakura, /import\(["']@\/utils\/sakura-manager["']\)/);
});

test("built HTML artifacts omit music page and obey disabled-effect budgets when dist exists", () => {
	const musicHtmlPath = join(ROOT, "dist/music/index.html");
	const indexHtmlPath = join(ROOT, "dist/index.html");
	if (!existsSync(indexHtmlPath)) {
		return;
	}

	assert.equal(existsSync(musicHtmlPath), false);

	const indexHtml = readFileSync(indexHtmlPath, "utf8");
	assert.doesNotMatch(indexHtml, /loadSpineCSS/);
	assert.doesNotMatch(indexHtml, /initSpineModel/);
	assert.doesNotMatch(indexHtml, /firefly-title-change-config/);
	assert.doesNotMatch(indexHtml, /data-copy-message/);
	assert.doesNotMatch(indexHtml, /firefly-welcome-toast-config/);
	assert.doesNotMatch(indexHtml, /v2\.xxapi\.cn/);
});
