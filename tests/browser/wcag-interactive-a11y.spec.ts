import { expect, test } from "@playwright/test";

test("shared live announcer, search input labels, and CopyMessage inert/aria-hidden work", async ({
	page,
}) => {
	await page.goto("search/");

	const announcer = page.locator("#firefly-live-announcer");
	await expect(announcer).toHaveCount(1);
	await expect(announcer).toHaveAttribute("role", "status");
	await expect(announcer).toHaveAttribute("aria-live", "polite");

	// Search inputs have accessible labels
	const searchInputs = page.locator(
		'input[type="text"], #search-bar input, #search-bar-inside input',
	);
	const count = await searchInputs.count();
	expect(count).toBeGreaterThan(0);
	for (let i = 0; i < count; i++) {
		await expect(searchInputs.nth(i)).toHaveAttribute("aria-label", /.+/);
	}

	// Trigger a search query and verify the shared live region announces search status
	await searchInputs.first().fill("线性");
	await expect(announcer).not.toHaveText("", { timeout: 5000 });

	// When CopyMessage opt-in overlay is enabled, verify it starts hidden with aria-hidden="true" and inert
	const copyMsg = page.locator("[data-copy-message]");
	if ((await copyMsg.count()) > 0) {
		await expect(copyMsg).toHaveAttribute("aria-hidden", "true");
		expect(await copyMsg.evaluate((el) => (el as HTMLElement).inert)).toBe(
			true,
		);

		await page.evaluate(() => {
			const node = document.querySelector("h1, main, body");
			if (!node) return;
			const range = document.createRange();
			range.selectNodeContents(node);
			const sel = window.getSelection();
			sel?.removeAllRanges();
			sel?.addRange(range);
			document.dispatchEvent(new Event("copy", { bubbles: true }));
		});

		await expect(announcer).not.toHaveText("", { timeout: 2000 });
	}
});

test("Fancybox wraps images in native button triggers and opens on keyboard Enter", async ({
	page,
}) => {
	await page.goto("./");

	await page.evaluate(() => {
		const host = document.createElement("div");
		host.className = "custom-md";
		host.innerHTML =
			'<img src="/Firefly-hyde/favicon/favicon-light-32.png" alt="Keyboard lightbox image" width="32" height="32">';
		document.body.appendChild(host);
		document.dispatchEvent(new CustomEvent("moments:loaded"));
	});

	const trigger = page.locator("button[data-fancybox-trigger]").first();
	await expect(trigger).toBeVisible({ timeout: 5000 });
	await expect(trigger).toHaveAttribute(
		"aria-label",
		/Keyboard lightbox image/,
	);

	await trigger.focus();
	await page.keyboard.press("Enter");
	await expect(page.locator(".fancybox__container")).toBeVisible({
		timeout: 5000,
	});
	await page.keyboard.press("Escape");
});

test("reduced motion preference disables wave animations", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("./");

	const waveAnimations = await page.evaluate(() =>
		Array.from(document.querySelectorAll(".waves > .parallax use")).map(
			(el) => getComputedStyle(el).animationName,
		),
	);
	for (const name of waveAnimations) {
		expect(name).toBe("none");
	}
});
