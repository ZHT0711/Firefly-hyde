import { expect, test } from "@playwright/test";

test("GlobalAudio renders external LRC lyrics and playlist metadata as plain text without DOM XSS", async ({
	page,
}) => {
	const lrcBody =
		'[00:01.00]<span data-boundary-marker="lrc-unescaped">inert-lyric-marker</span>\n' +
		'[00:01.00]<img src=x data-boundary-marker="lrc-trans" onerror="window.__lrcXss=1">\n' +
		'[00:02.00]<00:02.10><b data-boundary-marker="lrc-word">word-marker</b>\n';

	await page.route("**/*", async (route) => {
		const url = route.request().url();
		if (url.startsWith("http://127.0.0.1:4324/")) {
			await route.continue();
			return;
		}
		if (url.includes("type=lrc") || url.endsWith(".lrc")) {
			await route.fulfill({
				status: 200,
				headers: { "access-control-allow-origin": "*" },
				contentType: "text/plain; charset=utf-8",
				body: lrcBody,
			});
			return;
		}
		await route.abort();
	});

	await page.goto("music/");
	await page.evaluate(() => {
		const player = (
			window as unknown as {
				globalMusicPlayer?: { loadSong: (idx: number) => void };
			}
		).globalMusicPlayer;
		player?.loadSong(0);
	});
	await page.waitForSelector("#lyrics-container .lyric-line", {
		timeout: 15000,
	});

	const lrcCheck = await page.evaluate(() => {
		const container = document.getElementById("lyrics-container");
		return {
			injectedSpan: Boolean(
				document.querySelector(
					'#lyrics-container span[data-boundary-marker="lrc-unescaped"]',
				),
			),
			injectedImg: Boolean(
				document.querySelector(
					'#lyrics-container img[data-boundary-marker="lrc-trans"]',
				),
			),
			injectedBold: Boolean(
				document.querySelector(
					'#lyrics-container b[data-boundary-marker="lrc-word"]',
				),
			),
			text: container?.textContent || "",
		};
	});

	expect(lrcCheck.injectedSpan).toBe(false);
	expect(lrcCheck.injectedImg).toBe(false);
	expect(lrcCheck.injectedBold).toBe(false);
	expect(lrcCheck.text).toContain("inert-lyric-marker");
	expect(lrcCheck.text).toContain("word-marker");

	// Verify renderPlaylistList renders HTML-like metadata as plain text and rejects non-HTTP cover URLs
	const playlistCheck = await page.evaluate(() => {
		const manager = (
			window as unknown as {
				globalMusicPlayer?: {
					playlist: Array<{
						title: string;
						artist: string;
						duration: string;
						cover: string;
					}>;
					renderPlaylistList: (opts?: {
						append?: boolean;
						start?: number;
						end?: number;
					}) => void;
				};
			}
		).globalMusicPlayer;
		if (!manager) return null;

		manager.playlist = [
			{
				title: '<img data-playlist-xss="1" src=x>Track "One"',
				artist: '<span data-playlist-xss="2">Artist</span>',
				duration: '<b data-playlist-xss="3">03:21</b>',
				cover: "javascript:alert(1)",
			},
			{
				title: "Safe Relative Track",
				artist: "Safe Artist",
				duration: "04:00",
				cover: "/Firefly-hyde/favicon.svg",
			},
		];
		manager.renderPlaylistList({ append: false, start: 0, end: 2 });

		const items = document.querySelectorAll("#playlist-list li.playlist-item");
		const firstImg = items[0]?.querySelector("img");
		const secondImg = items[1]?.querySelector("img");
		return {
			count: items.length,
			injectedCount: document.querySelectorAll(
				"#playlist-list [data-playlist-xss]",
			).length,
			firstTitle: items[0]?.querySelector("h3")?.textContent || "",
			firstArtist: items[0]?.querySelector("p")?.textContent || "",
			firstDuration:
				items[0]?.querySelector(".playlist-duration")?.textContent || "",
			firstImgHasSrc: firstImg?.hasAttribute("src") ?? false,
			secondImgSrc: secondImg?.getAttribute("src") || "",
		};
	});

	expect(playlistCheck).not.toBeNull();
	expect(playlistCheck?.count).toBe(2);
	expect(playlistCheck?.injectedCount).toBe(0);
	expect(playlistCheck?.firstTitle).toBe(
		'<img data-playlist-xss="1" src=x>Track "One"',
	);
	expect(playlistCheck?.firstArtist).toBe(
		'<span data-playlist-xss="2">Artist</span>',
	);
	expect(playlistCheck?.firstDuration).toBe(
		'<b data-playlist-xss="3">03:21</b>',
	);
	expect(playlistCheck?.firstImgHasSrc).toBe(false);
	expect(playlistCheck?.secondImgSrc).toContain("/Firefly-hyde/favicon.svg");
});
