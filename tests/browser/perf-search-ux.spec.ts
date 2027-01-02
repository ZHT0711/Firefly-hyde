import { expect, test } from "@playwright/test";
import type {} from "./globals";

test("archive page filters posts by tag query, shows empty state, and updates on Swup", async ({
	page,
}) => {
	await page.goto("archive/");
	await page.waitForFunction(() => Boolean(window.swup));

	const totalPosts = await page.locator("[data-archive-item]:visible").count();
	expect(totalPosts).toBeGreaterThan(0);
	await expect(page.locator("#archive-filter-banner")).toBeHidden();

	// Pick a real tag from the first post that has tags
	const sampleTag = await page.evaluate(() => {
		const items = Array.from(
			document.querySelectorAll<HTMLElement>("[data-archive-item]"),
		);
		for (const item of items) {
			try {
				const tags = JSON.parse(item.dataset.tags || "[]");
				if (Array.isArray(tags) && tags.length > 0) return String(tags[0]);
			} catch {}
		}
		return null;
	});

	expect(sampleTag).toBeTruthy();
	if (!sampleTag) return;
	await page.goto(`archive/?tag=${encodeURIComponent(sampleTag)}`);
	await expect(page.locator("#archive-filter-banner")).toBeVisible();
	await expect(page.locator("#archive-filter-label")).toContainText(
		`#${sampleTag}`,
	);
	const filteredCount = await page
		.locator("[data-archive-item]:visible")
		.count();
	expect(filteredCount).toBeGreaterThan(0);
	expect(filteredCount).toBeLessThanOrEqual(totalPosts);

	// Nonexistent tag shows empty state
	await page.goto("archive/?tag=nonexistent-tag-xyz-999");
	await expect(page.locator("#archive-filter-banner")).toBeVisible();
	await expect(page.locator("#archive-empty-state")).toBeVisible();
	await expect(page.locator("#archive-post-list")).toBeHidden();

	// Clear filter returns to all posts
	await page.locator("#archive-filter-clear").click();
	await page.waitForURL(/\/archive\/$/);
	await expect(page.locator("#archive-filter-banner")).toBeHidden();
	await expect(page.locator("[data-archive-item]:visible")).toHaveCount(
		totalPosts,
	);
});

test("header search modal opens with shortcut and trigger, supports keyboard navigation, and restores focus", async ({
	page,
}) => {
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));

	const trigger = page.locator("#search-modal-trigger");
	await expect(trigger).toBeVisible();

	// Open with / shortcut
	await page.keyboard.press("/");
	const dialog = page.locator("#search-modal-dialog");
	const input = page.locator("#search-modal-input");
	await expect(dialog).toBeVisible();
	await expect(input).toBeFocused();

	// Search with real Pagefind index
	await input.fill("线性");
	const firstResult = page.locator("[data-search-result-item]").first();
	await expect(firstResult).toBeVisible();

	// ArrowDown highlights first result
	await page.keyboard.press("ArrowDown");
	await expect(firstResult).toHaveAttribute("aria-selected", "true");

	// Escape closes modal
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);

	// Open via trigger button and restore focus on Escape
	await trigger.click();
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	await expect(trigger).toBeFocused();
});

test("RecommendedPost renders error retry state on network failure and recovers", async ({
	page,
}) => {
	let attempts = 0;
	await page.route("**/api/allPostMeta.json", async (route) => {
		attempts++;
		if (attempts === 1) {
			await route.abort("failed");
		} else {
			await route.continue();
		}
	});

	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));
	await page.locator('a[href*="/posts/"]').first().click();
	await page.waitForURL("**/posts/**");

	const errorBox = page.locator("#random-posts-error");
	const retryBtn = page.locator("#random-posts-retry");
	await expect(errorBox).toBeVisible();
	await expect(retryBtn).toBeVisible();

	await retryBtn.click();
	await expect(errorBox).toBeHidden();
	await expect(page.locator("#random-posts-items a").first()).toBeVisible();
	expect(attempts).toBe(2);
});

test("search modal exposes combobox ARIA contract and visible keyboard focus indicators", async ({
	page,
}) => {
	await page.goto("./");
	await page.waitForFunction(() => Boolean(window.swup));

	await page.keyboard.press("/");
	const input = page.locator("#search-modal-input");
	await expect(input).toBeVisible();
	await expect(input).toHaveAttribute("role", "combobox");
	await expect(input).toHaveAttribute("aria-autocomplete", "list");
	await expect(input).toHaveAttribute("aria-controls", "search-modal-listbox");
	await expect(input).toHaveAttribute("aria-expanded", "false");

	await input.fill("线性");
	const firstResult = page.locator("[data-search-result-item]").first();
	await expect(firstResult).toBeVisible();
	await expect(input).toHaveAttribute("aria-expanded", "true");

	await page.keyboard.press("ArrowDown");
	const firstOptionId = await firstResult.getAttribute("id");
	expect(firstOptionId).toBeTruthy();
	if (!firstOptionId) return;
	await expect(firstResult).toHaveAttribute("aria-selected", "true");
	await expect(input).toHaveAttribute("aria-activedescendant", firstOptionId);

	// Tab into the first result option and verify visible focus-visible ring
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	const activeTag = await page.evaluate(() => ({
		role: document.activeElement?.getAttribute("role"),
		outlineStyle: document.activeElement
			? getComputedStyle(document.activeElement).outlineStyle
			: "none",
		outlineWidth: document.activeElement
			? Number.parseFloat(getComputedStyle(document.activeElement).outlineWidth)
			: 0,
	}));
	expect(activeTag.role).toBe("option");
	expect(activeTag.outlineStyle).not.toBe("none");
	expect(activeTag.outlineWidth).toBeGreaterThanOrEqual(2);

	await page.keyboard.press("Escape");
});
