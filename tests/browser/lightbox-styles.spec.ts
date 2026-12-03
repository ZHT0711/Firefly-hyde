import { expect, type Page, test } from "@playwright/test";
import type {} from "./globals";

async function insertImage(page: Page) {
	await page.evaluate(() => {
		const container = document.createElement("div");
		container.className = "custom-md";
		container.style.cssText = "position:fixed;top:200px;left:100px;z-index:100";
		container.innerHTML =
			'<img width="80" height="80" src="/Firefly-hyde/lightbox-fixture.svg" alt="Lazy lightbox fixture">';
		document.querySelector("#swup-container")?.appendChild(container);
		document.dispatchEvent(new Event("password:decrypted"));
	});
}

async function expectStyledLightbox(page: Page) {
	await expect(page.locator("[data-svg-fixed]")).toHaveCount(1);
	await page.getByAltText("Lazy lightbox fixture").click();
	const lightbox = page.locator(".fancybox__container");
	await expect(lightbox).toBeVisible();
	await expect(page.locator(".fancybox__dialog")).toHaveCSS(
		"position",
		"fixed",
	);
	expect(
		await lightbox.evaluate((element) =>
			getComputedStyle(element).getPropertyValue("--fancybox-bg").trim(),
		),
	).toMatch(/rgba\(0,\s*0,\s*0,\s*0?\.9\)/);
	await page.keyboard.press("Escape");
	await expect(lightbox).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
	await page.route("**/lightbox-fixture.svg", (route) =>
		route.fulfill({
			contentType: "image/svg+xml",
			body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="red"/></svg>',
		}),
	);
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));
	await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
});

test("lightbox CSS stays lazy and survives Swup navigation and history", async ({
	page,
}) => {
	await expect(page.locator("link[data-firefly-fancybox]")).toHaveCount(0);
	const containsLightboxRules = await page.evaluate(() =>
		Array.from(document.styleSheets).some((sheet) => {
			try {
				return Array.from(sheet.cssRules).some((rule) =>
					rule.cssText.includes(".fancybox__container"),
				);
			} catch {
				return false;
			}
		}),
	);
	expect(containsLightboxRules).toBe(false);
	await insertImage(page);
	await expectStyledLightbox(page);
	const stylesheet = page.locator("link[data-firefly-fancybox]");
	await expect(stylesheet).toHaveCount(1);
	const href = await stylesheet.getAttribute("href");
	await page.evaluate(() => {
		window.__sentinel = "lightbox";
		// URL changes before content replacement, especially during popstate.
		window.swup.hooks.before(
			"content:replace",
			() => new Promise((resolve) => setTimeout(resolve, 250)),
		);
		document.documentElement.dataset.testSwupVisit = "pending";
		window.swup.hooks.once("visit:end", () => {
			document.documentElement.dataset.testSwupVisit = "complete";
		});
	});
	await page.getByRole("link", { name: "关于", exact: true }).first().click();
	await page.waitForURL("**/about/");
	await expect(page.locator("html")).toHaveAttribute(
		"data-test-swup-visit",
		"complete",
	);
	await expect(stylesheet).toHaveCount(1);
	expect(await stylesheet.getAttribute("href")).toBe(href);
	expect(await page.evaluate(() => window.__sentinel)).toBe("lightbox");
	await insertImage(page);
	await expectStyledLightbox(page);
	await page.evaluate(() => {
		document.documentElement.dataset.testSwupVisit = "pending";
		window.swup.hooks.once("visit:end", () => {
			document.documentElement.dataset.testSwupVisit = "complete";
		});
	});
	await page.goBack();
	await page.waitForURL("**/Firefly-hyde/");
	await expect(page.locator("html")).toHaveAttribute(
		"data-test-swup-visit",
		"complete",
	);
	expect(await page.evaluate(() => window.__sentinel)).toBe("lightbox");
	await insertImage(page);
	await expectStyledLightbox(page);
	await expect(stylesheet).toHaveCount(1);
});

test("lightbox waits for its CSS before binding images", async ({ page }) => {
	let release: () => void = () => {};
	let requested = false;
	const ready = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route("**/_astro/fancybox.*.css", async (route) => {
		requested = true;
		await ready;
		await route.continue();
	});
	try {
		await insertImage(page);
		await expect.poll(() => requested).toBe(true);
		await page.getByAltText("Lazy lightbox fixture").click();
		await expect(page.locator(".fancybox__container")).toHaveCount(0);
		release();
		await expectStyledLightbox(page);
	} finally {
		release();
	}
});

test("failed lightbox CSS can retry on the next content event", async ({
	page,
}) => {
	let attempts = 0;
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.route("**/_astro/fancybox.*.css", async (route) => {
		attempts++;
		if (attempts === 1) await route.abort("failed");
		else await route.continue();
	});
	await insertImage(page);
	await expect.poll(() => attempts).toBe(1);
	await expect(page.locator("link[data-firefly-fancybox]")).toHaveCount(0);
	await page.evaluate(() =>
		document.dispatchEvent(new Event("password:decrypted")),
	);
	await expectStyledLightbox(page);
	expect(attempts).toBe(2);
	expect(errors).toEqual([]);
});
