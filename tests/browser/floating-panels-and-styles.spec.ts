import { expect, test } from "@playwright/test";
import type {} from "./globals";

test("closed floating panels are never focusable via keyboard Tab traversal", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 900 });
	await page.goto("./");
	await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
	await page.waitForFunction(() => Boolean(window.swup));

	await expect(page.locator("#theme-mode-panel")).toHaveAttribute("inert", "");
	await expect(page.locator("#nav-menu-panel")).toHaveAttribute("inert", "");
	await expect(page.locator("#scheme-switch")).toHaveAttribute(
		"aria-expanded",
		"false",
	);
	await expect(page.locator("#scheme-switch")).toHaveAttribute(
		"aria-controls",
		"theme-mode-panel",
	);
	await expect(page.locator("#nav-menu-switch")).toHaveAttribute(
		"aria-expanded",
		"false",
	);
	await expect(page.locator("#nav-menu-switch")).toHaveAttribute(
		"aria-controls",
		"nav-menu-panel",
	);

	// Tab through the header controls and confirm focus never enters a closed panel
	for (let i = 0; i < 15; i++) {
		await page.keyboard.press("Tab");
		const insideClosedPanel = await page.evaluate(() => {
			const active = document.activeElement;
			if (!active) return false;
			return Boolean(
				active.closest("#theme-mode-panel, #nav-menu-panel, #display-setting"),
			);
		});
		expect(insideClosedPanel).toBe(false);
	}
});

test("floating panel triggers sync ARIA/inert state and close on Escape with focus restoration", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 900 });
	await page.goto("./");
	await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
	await page.waitForFunction(() => Boolean(window.swup));

	// Theme mode panel
	const schemeSwitch = page.locator("#scheme-switch");
	const themePanel = page.locator("#theme-mode-panel");
	await schemeSwitch.click();
	await expect(schemeSwitch).toHaveAttribute("aria-expanded", "true");
	await expect(themePanel).not.toHaveAttribute("inert", "");
	await expect(themePanel).not.toHaveClass(/float-panel-closed/);

	await page.keyboard.press("Escape");
	await expect(schemeSwitch).toHaveAttribute("aria-expanded", "false");
	await expect(themePanel).toHaveAttribute("inert", "");
	await expect(themePanel).toHaveClass(/float-panel-closed/);
	await expect(schemeSwitch).toBeFocused();

	// Mobile nav menu panel
	const navSwitch = page.locator("#nav-menu-switch");
	const navPanel = page.locator("#nav-menu-panel");
	await navSwitch.click();
	await expect(navSwitch).toHaveAttribute("aria-expanded", "true");
	await expect(navPanel).not.toHaveAttribute("inert", "");
	await expect(navPanel).not.toHaveClass(/float-panel-closed/);

	await page.keyboard.press("Escape");
	await expect(navSwitch).toHaveAttribute("aria-expanded", "false");
	await expect(navPanel).toHaveAttribute("inert", "");
	await expect(navPanel).toHaveClass(/float-panel-closed/);
	await expect(navSwitch).toBeFocused();
});

test("Swup navigation resets open floating panels and loads article markdown CSS cleanly", async ({
	page,
}) => {
	await page.goto("./");
	await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
	await page.waitForFunction(() => Boolean(window.swup));

	// Open theme panel before navigating
	await page.locator("#scheme-switch").click();
	await expect(page.locator("#scheme-switch")).toHaveAttribute(
		"aria-expanded",
		"true",
	);

	// Navigate via Swup to the first blog post
	const firstPostLink = page.locator('a[href*="/posts/"]').first();
	await firstPostLink.click();
	await page.waitForURL("**/posts/**");
	await expect(page.locator("#post-container")).toBeVisible();

	// Panel must be closed and ARIA state reset after Swup transition
	await expect(page.locator("#scheme-switch")).toHaveAttribute(
		"aria-expanded",
		"false",
	);
	await expect(page.locator("#theme-mode-panel")).toHaveAttribute("inert", "");

	// Markdown container and stylesheet must be present and active
	await expect(page.locator(".custom-md")).toBeVisible();
	const hasMarkdownStyles = await page.evaluate(() => {
		const sheets = Array.from(document.styleSheets);
		return sheets.some((sheet) => {
			try {
				return Array.from(sheet.cssRules).some((rule) =>
					rule.cssText.includes(".custom-md"),
				);
			} catch {
				return false;
			}
		});
	});
	expect(hasMarkdownStyles).toBe(true);
});

test("disabled optional routes redirect to /Firefly-hyde/404/ and disabled admin routes render accessible 404 pages", async ({
	page,
}) => {
	await page.goto("friends/");
	await page.waitForURL("**/Firefly-hyde/404/");
	expect(page.url()).toContain("/Firefly-hyde/404/");

	for (const route of ["admin/", "admin/moments/", "admin/notebooks/"]) {
		await page.goto(route);
		await expect(page.locator("html")).toHaveAttribute("lang", /.+/);
		await expect(page.locator('meta[http-equiv="refresh"]')).toHaveCount(0);
		await expect(
			page.locator('meta[name="robots"][content="noindex"]'),
		).toHaveCount(1);
		await expect(page.locator("h1").first()).toBeVisible();
	}
});

test("theme mode menu supports ArrowDown, ArrowUp, Home, and End keyboard navigation", async ({
	page,
}) => {
	await page.goto("./");
	await expect(page.locator("astro-island[ssr]")).toHaveCount(0);

	const schemeSwitch = page.locator("#scheme-switch");
	const menuItems = page.locator('#theme-mode-panel [role="menuitem"]');
	await expect(menuItems).toHaveCount(3);

	await schemeSwitch.focus();
	await schemeSwitch.click();
	await expect(schemeSwitch).toHaveAttribute("aria-expanded", "true");

	await page.keyboard.press("ArrowDown");
	await expect(menuItems.nth(0)).toBeFocused();

	await page.keyboard.press("ArrowDown");
	await expect(menuItems.nth(1)).toBeFocused();

	await page.keyboard.press("End");
	await expect(menuItems.nth(2)).toBeFocused();

	await page.keyboard.press("Home");
	await expect(menuItems.nth(0)).toBeFocused();

	await page.keyboard.press("ArrowUp");
	await expect(menuItems.nth(2)).toBeFocused();

	await page.keyboard.press("Escape");
	await expect(schemeSwitch).toHaveAttribute("aria-expanded", "false");
	await expect(schemeSwitch).toBeFocused();
});

test("keyboard focus renders a visible focus-visible outline and skips hidden floating buttons", async ({
	page,
}) => {
	await page.goto("posts/rime-学习笔记/patch方法论/");
	await page.waitForLoadState("networkidle");

	// Hidden floating buttons must not be focusable via visibility: hidden
	const hiddenFloatingButtonsVisibility = await page.evaluate(() => {
		return Array.from(document.querySelectorAll(".floating-btn.hide")).map(
			(el) => getComputedStyle(el).visibility,
		);
	});
	for (const vis of hiddenFloatingButtonsVisibility) {
		expect(vis).toBe("hidden");
	}

	// Tab to the first interactive link in navbar and verify outline is visible
	await page.keyboard.press("Tab"); // skip link
	await page.keyboard.press("Tab"); // navbar brand
	const outlineStyle = await page.evaluate(() => {
		const active = document.activeElement;
		if (!(active instanceof HTMLElement)) return null;
		const style = getComputedStyle(active);
		return {
			outlineStyle: style.outlineStyle,
			outlineWidth: style.outlineWidth,
		};
	});
	expect(outlineStyle?.outlineStyle).not.toBe("none");
	expect(
		Number.parseFloat(outlineStyle?.outlineWidth ?? "0"),
	).toBeGreaterThanOrEqual(2);
});
