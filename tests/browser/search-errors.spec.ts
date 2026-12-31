import { expect, test } from "@playwright/test";
import type {} from "./globals";

test("first-page fragment failure shows an error and recovers through search retry", async ({
	page,
}) => {
	await page.addInitScript(() => {
		window.__queryCalls = 0;
		window.pagefind = {
			search: async () => {
				const attempt = ++window.__queryCalls;
				return {
					results: Array.from({ length: 3 }, (_, index) => ({
						data: async () => {
							if (attempt === 1 && index === 0)
								throw new Error("first fragment failed");
							return {
								url: `#result-${index}`,
								meta: { title: `Recovered ${index}` },
								excerpt: "fragment",
							};
						},
					})),
				};
			},
		};
	});
	await page.goto("search/?q=first");
	await expect(page.getByRole("alert")).toHaveText(/搜索暂时不可用/);
	await expect(page.locator("main#swup-container h2")).toHaveCount(0);
	await page.getByRole("button", { name: "重试搜索" }).click();
	await expect(page.locator("main#swup-container h2")).toHaveText([
		"Recovered 0",
		"Recovered 1",
		"Recovered 2",
	]);
	await expect(page.getByRole("alert")).toHaveCount(0);
	expect(await page.evaluate(() => window.__queryCalls)).toBe(2);
});

test("late pagination rejection cannot restore an error after new input", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.addInitScript(() => {
		window.__pending = {};
		window.pagefind = {
			search: async (query) => ({
				results: Array.from(
					{ length: query === "old" ? 21 : 1 },
					(_, index) => ({
						data: async () => {
							if (query === "old" && index === 20)
								await new Promise<void>((_, reject) => {
									window.__pending.reject = () =>
										reject(new Error("obsolete fragment failed"));
								});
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
	await page.goto("search/?q=old");
	await expect(page.locator("main#swup-container h2")).toHaveCount(20);
	await page.getByRole("button", { name: /查看更多结果/ }).click();
	await page.waitForFunction(() => Boolean(window.__pending.reject));
	await page.locator("input").fill("new");
	await expect(page.locator("main#swup-container h2")).toHaveText("new0");
	await page.evaluate(async () => {
		window.__pending.reject();
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
	await expect(page.getByRole("alert")).toHaveCount(0);
	await expect(page.locator("main#swup-container h2")).toHaveText("new0");
	expect(errors).toEqual([]);
});
