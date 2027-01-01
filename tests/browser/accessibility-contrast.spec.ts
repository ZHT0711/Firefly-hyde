import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const AUDITED_ROUTES = [
	"./",
	"archive/",
	"categories/",
	"categories/RIME%20学习笔记/",
	"tags/",
	"about/",
	"search/",
	"posts/rime-学习笔记/patch方法论/",
	"posts/cpp的for循环一些事/",
	"404/",
];

for (const theme of ["light", "dark"] as const) {
	test(`zero axe-core color-contrast violations across key routes in ${theme} mode`, async ({
		page,
	}) => {
		for (const route of AUDITED_ROUTES) {
			await page.addInitScript((mode) => {
				localStorage.setItem("theme", mode);
			}, theme);
			await page.goto(route);
			await page.waitForLoadState("networkidle");

			await page.evaluate((mode) => {
				document.documentElement.classList.toggle("dark", mode === "dark");
			}, theme);

			const results = await new AxeBuilder({ page })
				.withRules(["color-contrast"])
				.analyze();

			expect(
				results.violations,
				`color-contrast violations on ${route} (${theme}): ${JSON.stringify(
					results.violations.map((v) => ({
						id: v.id,
						nodes: v.nodes.map((n) => ({
							target: n.target,
							summary: n.failureSummary,
						})),
					})),
					null,
					2,
				)}`,
			).toEqual([]);
		}
	});
}
