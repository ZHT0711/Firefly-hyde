import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const TABLE_POST_ROUTES = [
	"posts/rime-学习笔记/patch方法论/",
	"posts/cpp的for循环一些事/",
];

test("overflowing markdown tables are keyboard focusable, labeled, scrollable, and pass axe scrollable-region-focusable at 375x812", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });

	for (const route of TABLE_POST_ROUTES) {
		await page.goto(route);
		await page.waitForLoadState("networkidle");

		const scrollContainer = page
			.locator(".horizontal-scroll-container")
			.first();
		await expect(scrollContainer).toBeVisible();
		await expect(scrollContainer).toHaveAttribute("role", "region");

		const ariaLabel = await scrollContainer.getAttribute("aria-label");
		expect(ariaLabel?.trim().length).toBeGreaterThan(0);

		const isOverflowing = await scrollContainer.evaluate(
			(el) => el.scrollWidth > el.clientWidth + 1,
		);
		expect(isOverflowing).toBe(true);
		await expect(scrollContainer).toHaveAttribute("tabindex", "0");

		await scrollContainer.focus();
		await expect(scrollContainer).toBeFocused();
		const beforeScrollLeft = await scrollContainer.evaluate(
			(el) => el.scrollLeft,
		);
		await page.keyboard.press("ArrowRight");
		await expect
			.poll(() => scrollContainer.evaluate((el) => el.scrollLeft))
			.toBeGreaterThan(beforeScrollLeft);

		const results = await new AxeBuilder({ page })
			.withRules(["scrollable-region-focusable"])
			.analyze();
		expect(results.violations).toEqual([]);
	}
});

test("non-overflowing table containers drop tabindex on wide viewports", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto("posts/cpp的for循环一些事/");
	await page.waitForLoadState("networkidle");

	const scrollContainer = page.locator(".horizontal-scroll-container").first();
	await expect(scrollContainer).toHaveAttribute("tabindex", "0");

	await page.setViewportSize({ width: 1365, height: 900 });
	await page.evaluate(() => window.dispatchEvent(new Event("resize")));

	const state = await scrollContainer.evaluate((el) => ({
		overflows: el.scrollWidth > el.clientWidth + 1,
		hasTabindex: el.hasAttribute("tabindex"),
	}));
	expect(state.hasTabindex).toBe(state.overflows);
});
