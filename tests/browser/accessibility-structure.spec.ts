import { expect, test } from "@playwright/test";
import type {} from "./globals";

const STRUCTURE_ROUTES = [
	"./",
	"archive/",
	"categories/",
	"categories/RIME%20学习笔记/",
	"tags/",
	"about/",
	"search/",
	"posts/rime-学习笔记/patch方法论/",
	"404/",
];

test("skip link appears on first Tab and moves keyboard focus to main#swup-container", async ({
	page,
}) => {
	for (const route of [
		"./",
		"categories/",
		"tags/",
		"search/",
		"posts/rime-学习笔记/patch方法论/",
	]) {
		await page.goto(route);
		await page.waitForLoadState("networkidle");

		await page.keyboard.press("Tab");
		const skipLink = page.locator("a.skip-link");
		await expect(skipLink).toBeFocused();
		await expect(skipLink).toBeVisible();

		await page.keyboard.press("Enter");
		await expect(page.locator("main#swup-container")).toBeFocused();
	}
});

test("every public route exposes semantic landmarks and a single non-empty h1", async ({
	page,
}) => {
	for (const route of STRUCTURE_ROUTES) {
		await page.goto(route);
		await page.waitForLoadState("networkidle");

		await expect(page.locator("header#navbar")).toHaveCount(1);
		await expect(page.locator("header#navbar nav[aria-label]")).toHaveCount(1);
		await expect(page.locator("main#swup-container")).toHaveAttribute(
			"tabindex",
			"-1",
		);
		await expect(page.locator("footer")).toHaveCount(1);

		const pageH1Texts = await page
			.locator("main#swup-container h1:not(.markdown-content h1)")
			.allTextContents();
		expect(
			pageH1Texts,
			`expected single page-owned h1 on ${route}`,
		).toHaveLength(1);
		expect(
			pageH1Texts[0].trim().length,
			`expected non-empty h1 on ${route}`,
		).toBeGreaterThan(0);

		if (!route.startsWith("posts/")) {
			const allH1Texts = await page
				.locator("main#swup-container h1")
				.allTextContents();
			expect(allH1Texts, `expected single h1 on ${route}`).toHaveLength(1);
		}
	}
});

test("category detail breadcrumb home link has a localized accessible name", async ({
	page,
}) => {
	await page.goto("categories/RIME%20学习笔记/");
	await page.waitForLoadState("networkidle");

	const breadcrumbNav = page.locator("main#swup-container nav[aria-label]");
	await expect(breadcrumbNav).toHaveCount(1);

	const homeLink = breadcrumbNav.locator("a").first();
	const ariaLabel = await homeLink.getAttribute("aria-label");
	expect(ariaLabel?.trim().length).toBeGreaterThan(0);
});

test("search results render sequential h2 headings under page h1", async ({
	page,
}) => {
	await page.goto("search/");
	await expect(page.locator("astro-island[ssr]")).toHaveCount(0);

	await expect(page.locator("main#swup-container h1")).toHaveCount(1);

	const searchInput = page.locator('main#swup-container input[type="text"]');
	await searchInput.fill("RIME");

	const resultHeadings = page.locator("main#swup-container h2");
	await expect(resultHeadings.first()).toBeVisible({ timeout: 10000 });
	await expect(page.locator("main#swup-container h5")).toHaveCount(0);
});
