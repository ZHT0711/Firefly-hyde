import { expect, test } from "@playwright/test";

const MOBILE_VIEWPORTS = [
	{ name: "320x568", width: 320, height: 568 },
	{ name: "375x812", width: 375, height: 812 },
	{ name: "390x844", width: 390, height: 844 },
];

const KEY_ROUTES = [
	"./",
	"archive/",
	"about/",
	"categories/",
	"tags/",
	"search/?q=线性",
	"moments/",
	"music/",
	"rss/",
	"posts/cpp的for循环一些事/",
	"posts/rime-学习笔记/patch方法论/",
];

for (const vp of MOBILE_VIEWPORTS) {
	test(`no horizontal overflow across key routes at ${vp.name}`, async ({
		page,
	}) => {
		await page.setViewportSize({ width: vp.width, height: vp.height });

		for (const route of KEY_ROUTES) {
			await page.goto(route, { waitUntil: "domcontentloaded" });
			await expect(page.locator("#navbar")).toBeVisible();

			const metrics = await page.evaluate(() => ({
				innerWidth: window.innerWidth,
				docScrollWidth: document.documentElement.scrollWidth,
				bodyScrollWidth: document.body.scrollWidth,
			}));

			expect(
				metrics.docScrollWidth,
				`route=${route} at ${vp.name} should not overflow horizontally`,
			).toBeLessThanOrEqual(metrics.innerWidth + 1);
			expect(
				metrics.bodyScrollWidth,
				`route=${route} body at ${vp.name} should not overflow horizontally`,
			).toBeLessThanOrEqual(metrics.innerWidth + 1);
		}
	});
}

test("mobile nav menu, theme panel, and search modal stay inside viewport with comfortable touch targets", async ({
	page,
}) => {
	for (const vp of [
		{ width: 320, height: 568 },
		{ width: 375, height: 812 },
	]) {
		await page.setViewportSize(vp);
		await page.goto("./", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#navbar")).toBeVisible();

		// Navbar brand should not overflow its container
		const brandBox = await page.locator(".navbar-brand").boundingBox();
		expect(brandBox).not.toBeNull();
		expect(brandBox?.height ?? 0).toBeGreaterThanOrEqual(40);
		expect((brandBox?.x ?? 0) + (brandBox?.width ?? 0)).toBeLessThanOrEqual(
			vp.width,
		);

		// Open mobile nav menu panel
		await page.locator("#nav-menu-switch").click();
		const navPanel = page.locator("#nav-menu-panel");
		await expect(navPanel).not.toHaveClass(/float-panel-closed/);
		const navBox = await navPanel.boundingBox();
		expect(navBox).not.toBeNull();
		expect(navBox?.x ?? -1).toBeGreaterThanOrEqual(0);
		expect((navBox?.x ?? 0) + (navBox?.width ?? 0)).toBeLessThanOrEqual(
			vp.width + 1,
		);

		// Menu items should meet touch target height (>= 40px)
		const firstMenuItemBox = await navPanel
			.locator("a, button")
			.first()
			.boundingBox();
		expect(firstMenuItemBox?.height ?? 0).toBeGreaterThanOrEqual(40);
		await page.keyboard.press("Escape");

		// Open theme mode panel
		await page.locator("#scheme-switch").click();
		const themePanel = page.locator("#theme-mode-panel");
		await expect(themePanel).not.toHaveClass(/float-panel-closed/);
		const themeBox = await themePanel.boundingBox();
		expect(themeBox).not.toBeNull();
		expect(themeBox?.x ?? -1).toBeGreaterThanOrEqual(0);
		expect((themeBox?.x ?? 0) + (themeBox?.width ?? 0)).toBeLessThanOrEqual(
			vp.width + 1,
		);
		const themeItemBox = await themePanel
			.locator('[role="menuitem"]')
			.first()
			.boundingBox();
		expect(themeItemBox?.height ?? 0).toBeGreaterThanOrEqual(40);
		await page.keyboard.press("Escape");

		// Open search modal
		await page.locator("#search-modal-trigger").click();
		const searchDialog = page.locator("#search-modal-dialog");
		await expect(searchDialog).toBeVisible();
		const dialogBox = await searchDialog.boundingBox();
		expect(dialogBox).not.toBeNull();
		expect(dialogBox?.x ?? -1).toBeGreaterThanOrEqual(0);
		expect((dialogBox?.x ?? 0) + (dialogBox?.width ?? 0)).toBeLessThanOrEqual(
			vp.width + 1,
		);
		await page.keyboard.press("Escape");
	}
});

test("music player stacks playlists cleanly and provides 44px playback touch targets on mobile", async ({
	page,
}) => {
	for (const vp of [
		{ width: 320, height: 568 },
		{ width: 375, height: 812 },
	]) {
		await page.setViewportSize(vp);
		await page.goto("music/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#play-btn")).toBeVisible();

		// Playback buttons must be at least 44x44px
		for (const selector of [
			"#shuffle-btn",
			"#prev-btn",
			"#play-btn",
			"#next-btn",
			"#repeat-btn",
		]) {
			const box = await page.locator(selector).boundingBox();
			expect(box, `${selector} at ${vp.width}px`).not.toBeNull();
			expect(
				Math.round(box?.width ?? 0),
				`${selector} width`,
			).toBeGreaterThanOrEqual(44);
			expect(
				Math.round(box?.height ?? 0),
				`${selector} height`,
			).toBeGreaterThanOrEqual(44);
		}

		// Playlist selector should stack in a single column on narrow mobile
		const playlistGrid = page.locator("#playlist-list-entries");
		const gridCols = await playlistGrid.evaluate(
			(el) =>
				getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length,
		);
		expect(gridCols).toBe(1);
	}
});

test("desktop layout preserves full navbar and zero overflow at 1280x800", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });

	for (const route of [
		"./",
		"music/",
		"moments/",
		"posts/cpp的for循环一些事/",
	]) {
		await page.goto(route, { waitUntil: "domcontentloaded" });
		await expect(page.locator("#navbar")).toBeVisible();

		const metrics = await page.evaluate(() => ({
			innerWidth: window.innerWidth,
			docScrollWidth: document.documentElement.scrollWidth,
		}));
		expect(metrics.docScrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
	}

	await page.goto("./", { waitUntil: "domcontentloaded" });
	await expect(page.locator("#nav-menu-switch")).toBeHidden();
});
