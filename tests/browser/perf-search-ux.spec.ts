import { expect, test } from "@playwright/test";
import type {} from "./globals";

test("music page deduplicates playlist payload and supports playlist switching", async ({
	page,
}) => {
	await page.goto("music/");
	await page.waitForFunction(() =>
		Boolean(
			(window as Window & { globalMusicPlayer?: unknown }).globalMusicPlayer,
		),
	);

	const stats = await page.evaluate(() => {
		const widget = document.querySelector(".music-player-widget");
		const dataScript = document.getElementById("firefly-music-data");
		const player = (
			window as Window & {
				globalMusicPlayer?: {
					playlist: unknown[];
					playlistIndexMap: Record<string, number[]>;
				};
			}
		).globalMusicPlayer;
		return {
			hasDataPlaylist: widget?.hasAttribute("data-playlist") ?? false,
			hasDataPlaylistSongs:
				widget?.hasAttribute("data-playlist-songs") ?? false,
			hasJsonScript: Boolean(dataScript?.textContent),
			playlistLength: player?.playlist?.length ?? 0,
			indexMapKeys: Object.keys(player?.playlistIndexMap || {}),
		};
	});

	expect(stats.hasDataPlaylist).toBe(false);
	expect(stats.hasDataPlaylistSongs).toBe(false);
	expect(stats.hasJsonScript).toBe(true);
	expect(stats.playlistLength).toBeGreaterThan(0);
	expect(stats.indexMapKeys.length).toBeGreaterThan(0);

	const firstCustomEntry = page
		.locator('.playlist-entry-item:not([data-playlist-id="all"])')
		.first();
	if ((await firstCustomEntry.count()) > 0) {
		await firstCustomEntry.click();
		await expect(firstCustomEntry).toHaveClass(/playlist-active/);
	}
});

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
