import { expect, test } from "@playwright/test";
import type {} from "./globals";

test("non-search pages ship zero astro-island elements", async ({ page }) => {
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));
	await expect(page.locator("astro-island")).toHaveCount(0);

	const firstPostLink = page.locator('a[href*="/posts/"]').first();
	await firstPostLink.click();
	await page.waitForURL("**/posts/**");
	await expect(page.locator("#post-container")).toBeVisible();
	await expect(page.locator("astro-island")).toHaveCount(0);
});

test("LightDarkSwitch supports Light, Dark, and System modes, Swup transitions, and focus restoration", async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));

	const schemeSwitch = page.locator("#scheme-switch");
	const themePanel = page.locator("#theme-mode-panel");
	const lightRoleItem = page.getByRole("menuitem", {
		name: "亮色",
		exact: true,
	});
	const darkRoleItem = page.getByRole("menuitem", {
		name: "暗色",
		exact: true,
	});
	const systemRoleItem = page.getByRole("menuitem", {
		name: "跟随系统",
		exact: true,
	});
	const lightItem = page.locator('#theme-mode-panel [data-theme-mode="light"]');
	const darkItem = page.locator('#theme-mode-panel [data-theme-mode="dark"]');
	const systemItem = page.locator(
		'#theme-mode-panel [data-theme-mode="system"]',
	);
	const lightIcon = page.locator('#scheme-switch [data-theme-icon="light"]');
	const darkIcon = page.locator('#scheme-switch [data-theme-icon="dark"]');

	// Switch to Dark mode
	await schemeSwitch.click();
	await expect(schemeSwitch).toHaveAttribute("aria-expanded", "true");
	await expect(themePanel).not.toHaveAttribute("inert", "");
	await darkRoleItem.click();

	await expect(page.locator("html")).toHaveClass(/dark/);
	await expect(darkItem).toHaveClass(/current-theme-btn/);
	await expect(lightItem).not.toHaveClass(/current-theme-btn/);
	await expect(lightIcon).toHaveClass(/opacity-0/);
	await expect(darkIcon).not.toHaveClass(/opacity-0/);
	await expect(themePanel).toHaveAttribute("inert", "");
	await expect(schemeSwitch).toHaveAttribute("aria-expanded", "false");
	await expect(schemeSwitch).toBeFocused();

	// Switch to Light mode
	await schemeSwitch.click();
	await lightRoleItem.click();
	await expect(page.locator("html")).not.toHaveClass(/dark/);
	await expect(lightItem).toHaveClass(/current-theme-btn/);
	await expect(lightIcon).not.toHaveClass(/opacity-0/);
	await expect(darkIcon).toHaveClass(/opacity-0/);

	// Switch to System mode and verify prefers-color-scheme updates
	await schemeSwitch.click();
	await systemRoleItem.click();
	await expect(systemItem).toHaveClass(/current-theme-btn/);
	await expect(page.locator("html")).not.toHaveClass(/dark/);

	await page.emulateMedia({ colorScheme: "dark" });
	await expect(page.locator("html")).toHaveClass(/dark/);
	await expect(darkIcon).not.toHaveClass(/opacity-0/);
	await expect(lightIcon).toHaveClass(/opacity-0/);
	await expect(systemItem).toHaveClass(/current-theme-btn/);

	// Survive Swup navigation
	await page.getByRole("link", { name: "关于", exact: true }).first().click();
	await page.waitForURL("**/about/");
	await expect(page.locator("html")).toHaveClass(/dark/);
	await expect(systemItem).toHaveClass(/current-theme-btn/);
});

test("CopyMessage and opt-in overlays are omitted by default", async ({
	page,
}) => {
	const thirdPartyRequests: string[] = [];
	page.on("request", (req) => {
		if (req.url().includes("v2.xxapi.cn")) {
			thirdPartyRequests.push(req.url());
		}
	});
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));

	await expect(page.locator(".copy-message")).toHaveCount(0);
	await expect(page.locator("#welcome-toast")).toHaveCount(0);
	await expect(page.locator("#spine-model-container")).toHaveCount(0);
	expect(thirdPartyRequests).toEqual([]);
});

test("FloatingTOC and SidebarTOC render localized tocEmpty when page has no headings", async ({
	page,
}) => {
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));

	const firstPostLink = page.locator('a[href*="/posts/"]').first();
	await firstPostLink.click();
	await page.waitForURL("**/posts/**");
	await expect(page.locator("#post-container")).toBeVisible();

	// Remove all headings inside the article and re-run TOCManagers
	const results = await page.evaluate(() => {
		const container =
			document.querySelector(".custom-md") ||
			document.querySelector(".prose") ||
			document.querySelector(".markdown-content");
		container?.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((el) => {
			el.remove();
		});

		const win = window as Window & {
			FloatingTOC?: { manager?: { updateTOCContent(): void } | null };
			SidebarTOC?: { manager?: { updateTOCContent(): void } | null };
		};
		win.FloatingTOC?.manager?.updateTOCContent();
		win.SidebarTOC?.manager?.updateTOCContent();

		const floatingEl = document.getElementById("floating-toc-content");
		const sidebarEl = document.getElementById("sidebar-toc-content");
		return {
			floatingExpected: floatingEl?.dataset.tocEmpty ?? null,
			floatingText: floatingEl?.textContent?.trim() ?? null,
			sidebarExpected: sidebarEl?.dataset.tocEmpty ?? null,
			sidebarText: sidebarEl?.textContent?.trim() ?? null,
		};
	});

	expect(results.floatingExpected).toBe("当前页面没有目录");
	expect(results.floatingText).toBe("当前页面没有目录");
	if (results.sidebarExpected !== null) {
		expect(results.sidebarExpected).toBe("当前页面没有目录");
		expect(results.sidebarText).toBe("当前页面没有目录");
	}
});
