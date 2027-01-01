import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import ts from "typescript";

const ADMIN_CLIENT_ROUTE = "/__test__/admin-gist-client.js";

function transpileTsModule(source: string): string {
	return ts.transpileModule(source, {
		compilerOptions: {
			module: ts.ModuleKind.ESNext,
			target: ts.ScriptTarget.ES2022,
		},
	}).outputText;
}

const adminClientJs = transpileTsModule(
	readFileSync(
		path.resolve(process.cwd(), "src/utils/admin-gist-client.ts"),
		"utf8",
	),
);

interface AdminPageFixtureOptions {
	pageTitle: string;
	heading: string;
	tokenInputId: string;
	adminUrl: string;
	mainDataAttributes: Record<string, string>;
	replacements?: Array<[RegExp | string, string]>;
}

function escapeAttr(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

function loadAdminPageHtml(
	filePath: string,
	options: AdminPageFixtureOptions,
): string {
	let pageSrc = readFileSync(path.resolve(process.cwd(), filePath), "utf8");
	// Strip Astro frontmatter block and disabled-route / <AdminGistLayout ...> wrapper
	pageSrc = pageSrc.replace(/^---[\s\S]*?---\s*/, "");
	pageSrc = pageSrc.replace(
		/^\{![A-Za-z0-9_]+\s*\?\s*\(\s*<AdminDisabledPage\s*\/>\s*\)\s*:\s*\(\s*<AdminGistLayout[\s\S]*?>\s*/,
		"",
	);
	pageSrc = pageSrc.replace(/\s*<\/AdminGistLayout>\s*\)\}\s*$/, "");
	pageSrc = pageSrc.replace(
		/<AdminToggle\s+id="([^"]+)"[^>]*\/>/g,
		'<input type="checkbox" id="$1" />',
	);

	for (const [pattern, value] of options.replacements ?? []) {
		pageSrc = pageSrc.replace(pattern, value);
	}

	let headSlot = "";
	pageSrc = pageSrc.replace(
		/<style\s+is:inline\s+slot="head">([\s\S]*?)<\/style>/,
		(_match, css: string) => {
			headSlot = `<style>${css}</style>`;
			return "";
		},
	);

	pageSrc = pageSrc.replace(
		/<script>([\s\S]*?)<\/script>/,
		(_match, scriptTs: string) => {
			const transpiled = transpileTsModule(scriptTs).replace(
				/["']@\/utils\/admin-gist-client["']/g,
				`"${ADMIN_CLIENT_ROUTE}"`,
			);
			return `<script type="module">${transpiled}</script>`;
		},
	);

	let layoutSrc = readFileSync(
		path.resolve(process.cwd(), "src/layouts/AdminGistLayout.astro"),
		"utf8",
	);
	layoutSrc = layoutSrc.replace(/^---[\s\S]*?---\s*/, "");

	const dataAttrStr = Object.entries(options.mainDataAttributes)
		.map(([k, v]) => `${k}="${escapeAttr(v)}"`)
		.join(" ");

	layoutSrc = layoutSrc
		.replace(/\{pageTitle\}/g, options.pageTitle)
		.replace(/\{heading\}/g, options.heading)
		.replace(/\{navLabel\}/g, `"${escapeAttr(options.heading)}"`)
		.replace(/\{adminUrl\}/g, `"${escapeAttr(options.adminUrl)}"`)
		.replace(/\{tokenInputId\}/g, `"${escapeAttr(options.tokenInputId)}"`)
		.replace(/\{\.\.\.mainDataAttributes\}/g, dataAttrStr)
		.replace(/class=\{tokenRowClass\}\s+style=\{tokenRowStyle\}/g, "")
		.replace(/class=\{tokenInputClass\}\s+style=\{tokenInputStyle\}/g, "")
		.replace(/\{tokenHintText\}/g, "")
		.replace(
			/href=\{`https:\/\/github\.com\/settings\/tokens\/new\?scopes=gist&description=\$\{encodeURIComponent\(tokenLinkDescription\)\}`\}/g,
			'href="https://github.com/settings/tokens/new"',
		)
		.replace(
			/<AdminStatusBar[^>]*\/>/g,
			'<div class="status-bar" id="status-bar" role="status" aria-live="polite" aria-atomic="true"><span class="status-dot" id="status-dot" aria-hidden="true"></span><span id="status-text"></span></div>',
		)
		.replace(
			/<AdminToast[^>]*\/>/g,
			'<div class="toast" id="toast" role="status" aria-live="polite" aria-atomic="true"></div>',
		)
		.replace(/<slot\s+name="head"\s*\/>/, headSlot)
		.replace(/<slot\s*\/>/, pageSrc);

	return layoutSrc.trimStart().startsWith("<!doctype")
		? layoutSrc
		: `<!doctype html>\n${layoutSrc}`;
}

test("admin moments page blocks DOM XSS from localStorage images and Gist payloads", async ({
	page,
}) => {
	const momentsHtml = loadAdminPageHtml("src/pages/admin/moments.astro", {
		pageTitle: "写说说",
		heading: "写说说",
		tokenInputId: "token-manual",
		adminUrl: "/Firefly-hyde/admin/",
		mainDataAttributes: {
			"data-gist": "test-moments-gist",
			"data-file": "moments.json",
		},
	});

	await page.route(`**${ADMIN_CLIENT_ROUTE}`, async (route) => {
		await route.fulfill({
			status: 200,
			contentType: "application/javascript; charset=utf-8",
			body: adminClientJs,
		});
	});

	await page.addInitScript(() => {
		sessionStorage.setItem("admin_auth", "1");
		sessionStorage.setItem("gh_moments_token", "fake-token");
		localStorage.setItem(
			"moment_imgs",
			JSON.stringify([
				'javascript:alert(1)" data-img-xss="1',
				"https://example.com/valid-thumb.png",
			]),
		);
	});

	await page.route("**/Firefly-hyde/admin/moments/", async (route) => {
		if (route.request().resourceType() !== "document") {
			await route.continue();
			return;
		}
		await route.fulfill({
			status: 200,
			contentType: "text/html; charset=utf-8",
			body: momentsHtml,
		});
	});

	await page.route(
		"https://api.github.com/gists/test-moments-gist",
		async (route) => {
			await route.fulfill({
				status: 200,
				headers: { "access-control-allow-origin": "*" },
				contentType: "application/json",
				body: JSON.stringify({
					files: {
						"moments.json": {
							content: JSON.stringify([
								{
									id: "m1' onclick='window.__idXss=1",
									published: "2026-02-01T10:00:00Z",
									content: '<span data-content-xss="1">Hello</span>',
									tags: ['<img src=x data-tag-xss="1">tag1'],
									location: '<b data-loc-xss="1">Tokyo</b>',
									images: [
										"javascript:alert(1)",
										"https://example.com/safe-moment.png",
									],
								},
							]),
						},
					},
				}),
			});
		},
	);

	await page.goto("admin/moments/");
	await page.waitForSelector("#moments-list .moment-row", { timeout: 10000 });

	const result = await page.evaluate(() => {
		const thumbImgs = document.querySelectorAll("#img-preview img");
		const momentImgs = document.querySelectorAll(
			"#moments-list .moment-images img",
		);
		const inlineOnclickCount = document.querySelectorAll(
			"#img-preview [onclick], #moments-list [onclick], #img-preview [onerror], #moments-list [onerror]",
		).length;
		return {
			injectedCount: document.querySelectorAll(
				"[data-img-xss], [data-content-xss], [data-tag-xss], [data-loc-xss]",
			).length,
			inlineOnclickCount,
			thumbFirstHasSrc: thumbImgs[0]?.hasAttribute("src") ?? false,
			thumbSecondSrc: thumbImgs[1]?.getAttribute("src") || "",
			momentFirstImgHasSrc: momentImgs[0]?.hasAttribute("src") ?? false,
			momentSecondImgSrc: momentImgs[1]?.getAttribute("src") || "",
			rowText:
				document.querySelector("#moments-list .moment-row")?.textContent || "",
		};
	});

	expect(result.injectedCount).toBe(0);
	expect(result.inlineOnclickCount).toBe(0);
	expect(result.thumbFirstHasSrc).toBe(false);
	expect(result.thumbSecondSrc).toBe("https://example.com/valid-thumb.png");
	expect(result.momentFirstImgHasSrc).toBe(false);
	expect(result.momentSecondImgSrc).toBe("https://example.com/safe-moment.png");
	expect(result.rowText).toContain('<span data-content-xss="1">Hello</span>');
	expect(result.rowText).toContain('#<img src=x data-tag-xss="1">tag1');
	expect(result.rowText).toContain('<b data-loc-xss="1">Tokyo</b>');
});

test("admin notebooks page blocks DOM XSS in entry list and Markdown preview", async ({
	page,
}) => {
	const notebooksHtml = loadAdminPageHtml("src/pages/admin/notebooks.astro", {
		pageTitle: "笔记管理",
		heading: "笔记管理",
		tokenInputId: "token-input",
		adminUrl: "/Firefly-hyde/admin/",
		mainDataAttributes: {
			"data-gists": JSON.stringify({ work: "test-nb-gist" }),
			"data-templates": "[]",
		},
		replacements: [
			[
				/\{notebookList\.map\([\s\S]*?\)\}/,
				'<button type="button" class="notebook-tab" data-notebook="work">work</button>',
			],
		],
	});

	await page.route(`**${ADMIN_CLIENT_ROUTE}`, async (route) => {
		await route.fulfill({
			status: 200,
			contentType: "application/javascript; charset=utf-8",
			body: adminClientJs,
		});
	});

	await page.addInitScript(() => {
		sessionStorage.setItem("admin_auth", "1");
		sessionStorage.setItem("gh_moments_token", "fake-token");
	});

	await page.route("**/Firefly-hyde/admin/notebooks/", async (route) => {
		if (route.request().resourceType() !== "document") {
			await route.continue();
			return;
		}
		await route.fulfill({
			status: 200,
			contentType: "text/html; charset=utf-8",
			body: notebooksHtml,
		});
	});

	await page.route("https://api.github.com/user", async (route) => {
		await route.fulfill({
			status: 200,
			headers: { "access-control-allow-origin": "*" },
			contentType: "application/json",
			body: JSON.stringify({ login: "tester" }),
		});
	});

	await page.route(
		"https://api.github.com/gists/test-nb-gist",
		async (route) => {
			await route.fulfill({
				status: 200,
				headers: { "access-control-allow-origin": "*" },
				contentType: "application/json",
				body: JSON.stringify({
					files: {
						"notebooks-entries.json": {
							content: JSON.stringify([
								{
									id: "nb1' onclick='window.__nbXss=1",
									notebook: "work",
									title: '<img data-title-xss="1" src=x>Daily Note',
									date: '<span data-date-xss="1">2026-02-01</span>',
									content: "Entry body",
								},
							]),
						},
					},
				}),
			});
		},
	);

	await page.goto("admin/notebooks/");
	await page.click('.notebook-tab[data-notebook="work"]');
	await page.waitForSelector("#entries-list .entry-row", { timeout: 10000 });

	const mdPayload = [
		"# Heading",
		'<img src=x data-md-xss="1" onerror="window.__mdXss=1">',
		"[Bad Link](javascript:alert(1))",
		"[Good Link](https://example.com/docs?a=1&b=2)",
		"![Bad Img](data:image/svg+xml,<svg/>)",
		"![Good Img](/Firefly-hyde/favicon.svg)",
		'> Quoted <b data-quote-xss="1">text</b>',
		"```html",
		'<script data-code-xss="1">alert("hi")</script>',
		"```",
	].join("\n\n");

	await page.fill("#content-input", mdPayload);
	await page.waitForTimeout(350);

	const result = await page.evaluate(() => {
		const preview = document.getElementById("preview-pane");
		const links = Array.from(preview?.querySelectorAll("a") || []);
		const imgs = Array.from(preview?.querySelectorAll("img") || []);
		const code = preview?.querySelector("pre code")?.textContent || "";
		return {
			entryInjected: document.querySelectorAll(
				"#entries-list [data-title-xss], #entries-list [data-date-xss]",
			).length,
			entryInlineOnclick: document.querySelectorAll("#entries-list [onclick]")
				.length,
			entryText:
				document.querySelector("#entries-list .entry-row")?.textContent || "",
			previewInjected: document.querySelectorAll(
				"#preview-pane [data-md-xss], #preview-pane [data-quote-xss], #preview-pane [data-code-xss], #preview-pane script",
			).length,
			links: links.map((a) => ({
				href: a.getAttribute("href"),
				rel: a.getAttribute("rel"),
				text: a.textContent,
			})),
			imgs: imgs.map((img) => ({
				src: img.getAttribute("src"),
				alt: img.getAttribute("alt"),
			})),
			code,
			previewText: preview?.textContent || "",
		};
	});

	expect(result.entryInjected).toBe(0);
	expect(result.entryInlineOnclick).toBe(0);
	expect(result.entryText).toContain(
		'<span data-date-xss="1">2026-02-01</span>',
	);
	expect(result.previewInjected).toBe(0);
	expect(result.links).toEqual([
		{
			href: "https://example.com/docs?a=1&b=2",
			rel: "noopener noreferrer",
			text: "Good Link",
		},
	]);
	expect(result.imgs).toEqual([
		{
			src: "/Firefly-hyde/favicon.svg",
			alt: "Good Img",
		},
	]);
	expect(result.code).toContain(
		'<script data-code-xss="1">alert("hi")</script>',
	);
	expect(result.code).not.toContain("&lt;");
	expect(result.previewText).toContain("Bad Link");
});
