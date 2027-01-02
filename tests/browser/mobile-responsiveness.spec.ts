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

test("mobile navbar controls have comfortable spacing and floating panels stay inside viewport", async ({
	page,
}) => {
	for (const vp of [
		{ width: 320, height: 568 },
		{ width: 375, height: 812 },
	]) {
		await page.setViewportSize(vp);
		await page.goto("./", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#navbar")).toBeVisible();

		// Navbar brand should not overflow or crowd the right-hand controls
		const brandBox = await page.locator(".navbar-brand").boundingBox();
		const searchBtnBox = await page
			.locator("#search-modal-trigger")
			.boundingBox();
		const themeBtnBox = await page.locator("#scheme-switch").boundingBox();
		const menuBtnBox = await page.locator("#nav-menu-switch").boundingBox();

		expect(brandBox).not.toBeNull();
		expect(searchBtnBox).not.toBeNull();
		expect(themeBtnBox).not.toBeNull();
		expect(menuBtnBox).not.toBeNull();

		expect((brandBox?.x ?? 0) + (brandBox?.width ?? 0)).toBeLessThan(
			searchBtnBox?.x ?? 0,
		);
		expect((searchBtnBox?.x ?? 0) + (searchBtnBox?.width ?? 0)).toBeLessThan(
			themeBtnBox?.x ?? 0,
		);
		expect((themeBtnBox?.x ?? 0) + (themeBtnBox?.width ?? 0)).toBeLessThan(
			menuBtnBox?.x ?? 0,
		);
		expect((menuBtnBox?.x ?? 0) + (menuBtnBox?.width ?? 0)).toBeLessThanOrEqual(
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

test("desktop layout preserves full navbar and zero overflow at 1280x800", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });

	for (const route of ["./", "moments/", "posts/cpp的for循环一些事/"]) {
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
