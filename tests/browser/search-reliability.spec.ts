import { expect, test } from "@playwright/test";
import type {} from "./globals";

test("pagination failures are visible and retry preserves completed pages", async ({
	page,
}) => {
	await page.addInitScript(() => {
		window.__fragmentCalls = Array(43).fill(0);
		window.__queryCalls = 0;
		window.pagefind = {
			search: async () => {
				window.__queryCalls++;
				return {
					results: Array.from({ length: 43 }, (_, index) => ({
						data: async () => {
							window.__fragmentCalls[index]++;
							if (index === 20 && window.__fragmentCalls[index] === 1)
								throw new Error("temporary fragment failure");
							return {
								url: `#result-${index}`,
								meta: { title: `Result ${index}` },
								excerpt: `Fragment ${index}`,
							};
						},
					})),
				};
			},
		};
	});
	await page.goto("search/?q=retry");
	await expect(page.locator("main#swup-container h2")).toHaveCount(20);
	await page.getByRole("button", { name: /查看更多结果/ }).click();
	await expect(page.getByRole("alert")).toBeVisible();
	await expect(page.locator("main#swup-container h2")).toHaveCount(20);
	await page.getByRole("button", { name: "重试加载" }).click();
	await expect(page.locator("main#swup-container h2")).toHaveCount(40);
	await expect(page.getByRole("alert")).toHaveCount(0);
	expect(
		await page.evaluate(() => window.__fragmentCalls.slice(0, 20)),
	).toEqual(Array(20).fill(1));
	expect(await page.evaluate(() => window.__queryCalls)).toBe(1);
	await page.getByRole("button", { name: /查看更多结果/ }).click();
	await expect(page.locator("main#swup-container h2")).toHaveText(
		Array.from({ length: 43 }, (_, index) => `Result ${index}`),
	);
});

for (const action of ["input", "unmount"] as const) {
	test(`obsolete fragment batches stop after ${action}`, async ({ page }) => {
		await page.addInitScript(() => {
			window.__loads = 0;
			window.__pending = {};
			window.pagefind = {
				search: async (query) => ({
					results: Array.from(
						{ length: query === "slow" ? 100 : 1 },
						(_, index) => ({
							data: async () => {
								if (query === "slow") {
									window.__loads++;
									if (index < 4)
										await new Promise<void>((resolve) => {
											window.__pending[`fragment${index}`] = resolve;
										});
								}
								return {
									url: `#result-${index}`,
									meta: { title: `${query}${index}` },
									excerpt: query,
								};
							},
						}),
					),
				}),
			};
		});
		await page.goto("search/?q=slow");
		await page.waitForFunction(() => window.__loads === 4);
		await page.waitForFunction(() => Boolean(window.swup));
		await page.evaluate(() => {
			window.__sentinel = "same-document";
		});
		if (action === "input") {
			await page.locator("input").fill("fast");
			await expect(page.locator("main#swup-container h2")).toHaveText("fast0");
		} else {
			await page
				.getByRole("link", { name: "关于", exact: true })
				.first()
				.click();
			await page.waitForURL("**/about/");
			await expect(page.locator("input")).toHaveCount(0);
			expect(await page.evaluate(() => window.__sentinel)).toBe(
				"same-document",
			);
		}
		await page.evaluate(async () => {
			for (const resolve of Object.values(window.__pending)) resolve();
			await new Promise((resolve) => setTimeout(resolve, 0));
		});
		expect(await page.evaluate(() => window.__loads)).toBe(4);
		if (action === "input")
			await expect(page.locator("main#swup-container h2")).toHaveText("fast0");
	});
}
