import { expect, test } from "@playwright/test";

test("external moments block quote attribute injection while rendering safe markdown", async ({
	page,
}) => {
	const inertContent = 'https://example.invalid/"data-xss-marker="1';
	const formattedContent =
		"**Bold note** and *italic note*\nLink: https://example.com/safe";

	await page.route("https://co.tsh520.cn/**", async (route) => {
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify({ uv: 42 }),
		});
	});

	await page.route("**/Firefly-hyde/moments/", async (route) => {
		if (route.request().resourceType() !== "document") {
			await route.continue();
			return;
		}
		const response = await route.fetch();
		const html = await response.text();
		const configTag =
			'<script id="moments-config" data-gist="test-gist-id" data-file="moments.json" data-author="Tester" data-avatar="/Firefly-hyde/assets/images/avatar.png"></script>';
		const patchedHtml = html.replace("</body>", `${configTag}</body>`);
		await route.fulfill({
			response,
			body: patchedHtml,
		});
	});

	await page.route(
		"https://api.github.com/gists/test-gist-id",
		async (route) => {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					files: {
						"moments.json": {
							content: JSON.stringify([
								{
									id: "verify-1",
									published: "2026-01-01T00:00:00Z",
									content: inertContent,
								},
								{
									id: "verify-2",
									published: "2026-01-02T00:00:00Z",
									content: formattedContent,
								},
							]),
						},
					},
				}),
			});
		},
	);

	await page.goto("moments/");
	await page.waitForSelector(
		'#moments-feed [data-ext-inserted="1"] .moment-markdown',
	);

	const injectedCount = await page
		.locator("#moments-feed .moment-markdown [data-xss-marker]")
		.count();
	expect(injectedCount).toBe(0);

	const extMarkdowns = page.locator(
		'#moments-feed [data-ext-inserted="1"] .moment-markdown',
	);
	await expect(extMarkdowns).toHaveCount(2);

	const xssCard = extMarkdowns.nth(1);
	await expect(xssCard).toContainText(
		'https://example.invalid/"data-xss-marker="1',
	);
	const xssLink = xssCard.locator("a");
	await expect(xssLink).toHaveCount(1);
	await expect(xssLink).toHaveAttribute("href", "https://example.invalid/");
	await expect(xssLink).toHaveAttribute("rel", "noopener noreferrer");

	const formattedCard = extMarkdowns.nth(0);
	await expect(formattedCard.locator("strong")).toHaveText("Bold note");
	await expect(formattedCard.locator("em")).toHaveText("italic note");
	await expect(formattedCard.locator("br")).toHaveCount(1);
	await expect(formattedCard.locator("a")).toHaveAttribute(
		"href",
		"https://example.com/safe",
	);
});
