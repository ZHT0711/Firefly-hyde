import { expect, test } from "@playwright/test";
import fc from "fast-check";
import type {} from "./globals";

for (const width of [390, 768, 1024, 1365]) {
	test(`home is readable and avoids unused libraries at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		const requests: string[] = [];
		page.on("request", (request) => requests.push(request.url()));
		await page.goto("./");
		await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
		await page.waitForFunction(() => Boolean(window.swup));
		await expect(page.locator("#post-container")).toHaveCount(0);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth > innerWidth + 1,
		);
		expect(overflow).toBe(false);
		expect(requests.some((url) => url.includes("iconify.design"))).toBe(false);
		expect(requests.some((url) => url.includes("pagefind.js"))).toBe(false);
	});
}

test("real Pagefind search loads once without a HEAD probe", async ({
	page,
}) => {
	const requests: string[] = [];
	page.on("request", (request) => {
		if (request.url().includes("pagefind.js")) requests.push(request.method());
	});
	await page.goto("search/?q=线性");
	await expect(page.locator("input")).toHaveValue("线性");
	await expect(page.locator("main#swup-container h2").first()).toBeVisible();
	expect(requests).toEqual(["GET"]);
});

test("failed Pagefind module imports can be retried without reloading", async ({
	page,
}) => {
	let requests = 0;
	await page.route("**/pagefind.js*", async (route) => {
		requests++;
		if (requests === 1) await route.abort("failed");
		else await route.continue();
	});
	await page.goto("search/?q=线性");
	await expect(page.getByRole("button", { name: "重试搜索" })).toBeVisible();
	await page.getByRole("button", { name: "重试搜索" }).click();
	await expect(page.locator("main#swup-container h2").first()).toBeVisible();
	expect(requests).toBe(2);
});

test("generated result counts paginate completely with only visible fragments fetched", async ({
	page,
}) => {
	await page.addInitScript(() => {
		window.__loads = 0;
		window.pagefind = {
			search: async (query) => ({
				results: Array.from({ length: Number(query) }, (_, index) => ({
					data: async () => {
						window.__loads++;
						return {
							url: "#result-" + index,
							meta: { title: "Result " + index },
							excerpt: "Fragment " + index,
						};
					},
				})),
			}),
		};
	});
	for (const count of fc.sample(fc.integer({ min: 21, max: 85 }), {
		seed: 20261203,
		numRuns: 5,
	})) {
		await page.goto(`search/?q=${count}`);
		await expect(page.locator("main#swup-container h2")).toHaveCount(20);
		expect(await page.evaluate(() => window.__loads)).toBe(20);
		for (let displayed = 20; displayed < count; ) {
			await page.getByRole("button", { name: /查看更多结果/ }).click();
			displayed = Math.min(displayed + 20, count);
			await expect(page.locator("main#swup-container h2")).toHaveCount(
				displayed,
			);
		}
		expect(await page.evaluate(() => window.__loads)).toBe(count);
		await expect(
			page.getByRole("button", { name: /查看更多结果/ }),
		).toHaveCount(0);
	}
});

test("late responses cannot overwrite newer input or resurrect cleared results", async ({
	page,
}) => {
	await page.addInitScript(() => {
		window.__pending = {};
		window.pagefind = {
			search: (query) => {
				const result = {
					results: [
						{
							data: async () => ({
								url: "#result",
								meta: { title: query },
								excerpt: query,
							}),
						},
					],
				};
				return query.startsWith("slow")
					? new Promise((resolve) => {
							window.__pending[query] = () => resolve(result);
						})
					: Promise.resolve(result);
			},
		};
	});
	await page.goto("search/");
	const input = page.locator("input");
	await input.fill("slow1");
	await page.waitForFunction(() => Boolean(window.__pending.slow1));
	await input.fill("fast");
	await expect(page.locator("main#swup-container h2")).toHaveText("fast");
	await page.evaluate(() => window.__pending.slow1());
	await expect(page.locator("main#swup-container h2")).toHaveText("fast");
	await input.fill("slow2");
	await page.waitForFunction(() => Boolean(window.__pending.slow2));
	await input.fill("   ");
	await page.evaluate(() => window.__pending.slow2());
	await expect(page.locator("main#swup-container h2")).toHaveCount(0);
	await expect(page.getByText("请输入搜索关键词。")).toBeVisible();
});

test("dark mode and Swup retain state across navigation and history", async ({
	page,
}) => {
	await page.goto("./");
	await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
	await page.waitForFunction(() => Boolean(window.swup));
	await page.evaluate(() => {
		window.__sentinel = "preserved";
	});
	await page.locator("#scheme-switch").click();
	await page.getByRole("menuitem", { name: "暗色", exact: true }).click();
	await expect(page.locator("html")).toHaveClass(/dark/);
	await page.getByRole("link", { name: "关于", exact: true }).first().click();
	await page.waitForURL("**/about/");
	await expect(page.locator("html")).toHaveClass(/dark/);
	expect(await page.evaluate(() => window.__sentinel)).toBe("preserved");
	await page.goBack();
	await page.waitForURL("**/Firefly-hyde/");
	await expect(page.locator("html")).toHaveClass(/dark/);
});

test("dynamically inserted custom icons still initialize the loader exactly once", async ({
	page,
}) => {
	let loads = 0;
	await page.route("**/iconify-icon.min.js", async (route) => {
		loads++;
		await route.fulfill({
			contentType: "application/javascript",
			body: "customElements.define('iconify-icon', class extends HTMLElement {});",
		});
	});
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));
	await page.evaluate(() =>
		document.body.appendChild(document.createElement("iconify-icon")),
	);
	await page.waitForFunction(() => Boolean(customElements.get("iconify-icon")));
	await page.evaluate(() =>
		document.body.appendChild(document.createElement("iconify-icon")),
	);
	expect(loads).toBe(1);
});

test("Fancybox still opens dynamically inserted SVG images", async ({
	page,
}) => {
	await page.route("**/fixture.svg", (route) =>
		route.fulfill({
			contentType: "image/svg+xml",
			body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="red"/></svg>',
		}),
	);
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));
	await page.evaluate(() => {
		const container = document.createElement("div");
		container.className = "custom-md";
		container.style.cssText = "position:fixed;top:200px;left:200px;z-index:100";
		container.innerHTML =
			'<img width="100" height="100" src="/Firefly-hyde/fixture.svg" alt="SVG fixture">';
		document.body.appendChild(container);
		document.dispatchEvent(new Event("password:decrypted"));
	});
	await page.waitForFunction(() =>
		Boolean(document.querySelector("[data-svg-fixed]")),
	);
	await page.getByAltText("SVG fixture").click();
	await expect(page.locator(".fancybox__container")).toBeVisible();
});
