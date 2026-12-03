import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import fc from "fast-check";
import { withBasePath } from "../src/utils/base-path";
import { collectUsedFontCssVars, toPublicPath } from "../src/utils/fontHelper";
import { comparePosts } from "../src/utils/post-order";
import { createRequestGate, loadResultPage } from "../src/utils/search-results";
import { createSiteTranslation, getTranslation } from "../src/i18n/catalog";
import I18nKey from "../src/i18n/i18nKey";
import { en } from "../src/i18n/languages/en";
import { zh_CN } from "../src/i18n/languages/zh_CN";
import { siteTranslationsPlugin } from "../scripts/vite-site-translations";

const options = {
	seed: Number(process.env.FC_SEED ?? 20261203),
	numRuns: Number(process.env.FC_RUNS ?? 1000),
};
const segment = fc.string({
	unit: fc.constantFrom(..."abcXYZ019_中"),
	minLength: 1,
	maxLength: 12,
});
const localPath = fc
	.array(segment, { minLength: 1, maxLength: 6 })
	.map((parts) => `/${parts.join("/")}/`);
const base = fc
	.array(segment, { maxLength: 3 })
	.map((parts) => `/${parts.join("/")}/`);
const locale = fc.constantFrom(
	"en",
	"en_us",
	"en_gb",
	"en_au",
	"zh_CN",
	"zh_TW",
	"ja",
	"ja_jp",
	"ru",
	"ru_ru",
);
const key = fc.constantFrom(...Object.values(I18nKey));
const post = fc.record({
	id: segment,
	data: fc.record({
		pinned: fc.boolean(),
		published: fc
			.integer({ min: 0, max: 2000000000000 })
			.map((n) => new Date(n)),
	}),
});

// Historical GitHub Pages base-path regression: a809dc90 (partial contract).
test("URL-1: base-prefix normalization is idempotent for local routes", () => {
	fc.assert(
		fc.property(localPath, base, (route, prefix) => {
			const once = withBasePath(route, prefix);
			assert.equal(withBasePath(once, prefix), once);
			const normalized = prefix.replace(/\/+/g, "/").replace(/\/$/, "");
			assert.ok(
				!normalized || once === normalized || once.startsWith(`${normalized}/`),
			);
		}),
		options,
	);
});

test("URL-2: query and hash payloads are not path-normalized", () => {
	fc.assert(
		fc.property(localPath, base, fc.string(), (route, prefix, payload) => {
			const suffix = `?q=${payload}#https://x.test/a//b`;
			assert.equal(
				withBasePath(route + suffix, prefix),
				withBasePath(route, prefix) + suffix,
			);
		}),
		options,
	);
});

test("URL-3: every external destination is preserved byte for byte", () => {
	fc.assert(
		fc.property(
			fc.constantFrom("http:", "https:", "mailto:", "tel:", "data:", "//"),
			fc.string(),
			base,
			(scheme, suffix, prefix) => {
				assert.equal(withBasePath(scheme + suffix, prefix), scheme + suffix);
			},
		),
		options,
	);
});

test("URL-4: base segment boundaries cannot confuse similarly named routes", () => {
	fc.assert(
		fc.property(segment, segment, (prefix, suffix) => {
			assert.equal(
				withBasePath(`/${prefix}${suffix}/`, `/${prefix}/`),
				`/${prefix}/${prefix}${suffix}/`,
			);
		}),
		options,
	);
});

test("FONT-1: disabled fonts contribute no browser or build resources", () => {
	fc.assert(
		fc.property(fc.array(segment), segment, (selected, codeFont) => {
			assert.equal(
				collectUsedFontCssVars({ enable: false, selected, codeFont }).size,
				0,
			);
		}),
		options,
	);
});

test("FONT-2: enabled font selection is a deduplicated union excluding system", () => {
	fc.assert(
		fc.property(
			fc.array(fc.oneof(segment, fc.constant("system"))),
			segment,
			(selected, codeFont) => {
				assert.deepEqual(
					collectUsedFontCssVars({ enable: true, selected, codeFont }),
					new Set([...selected.filter((x) => x !== "system"), codeFont]),
				);
			},
		),
		options,
	);
});

test("FONT-3: public font paths resolve strictly inside public", () => {
	fc.assert(
		fc.property(
			localPath,
			fc.constantFrom("public", "./public", "/public", ""),
			(file, prefix) => {
				const fontFile = `${file.slice(0, -1)}.woff2`;
				const converted = toPublicPath(prefix + fontFile);
				assert.equal(converted, fontFile);
				const root = path.resolve("public");
				const target = path.resolve(root, converted!.slice(1));
				assert.ok(target.startsWith(root + path.sep));
			},
		),
		options,
	);
});

test("FONT-4: traversal, encoded traversal, network roots and Windows drives are rejected", () => {
	fc.assert(
		fc.property(
			segment,
			fc.constantFrom("../", "%2e%2e/", "%2E%2E%5c", "..\\"),
			(dir, traversal) => {
				assert.equal(
					toPublicPath(`./public/${dir}/${traversal}secret.woff2`),
					null,
				);
			},
		),
		options,
	);
	for (const input of [
		"//evil.test/font.woff2",
		"/C:/Windows/font.woff2",
		"/font.woff2?x",
		"/font\0.woff2",
		"relative/font.woff2",
	])
		assert.equal(toPublicPath(input), null);
});

test("I18N-1: every key of every configured locale has equivalent fallback semantics", () => {
	for (const lang of [
		"en",
		"en_us",
		"en_gb",
		"en_au",
		"zh_CN",
		"zh_TW",
		"ja",
		"ja_jp",
		"ru",
		"ru_ru",
		"unknown",
	]) {
		const current = getTranslation(lang);
		const resolved = createSiteTranslation(lang);
		for (const k of Object.values(I18nKey))
			assert.equal(resolved[k], current[k] || zh_CN[k] || en[k]);
	}
	fc.assert(
		fc.property(locale, key, (lang, k) => {
			assert.equal(
				getTranslation(lang.toUpperCase().replaceAll("_", "-"))[k],
				getTranslation(lang)[k],
			);
		}),
		options,
	);
});

test("I18N-2: inherited object names can never masquerade as languages", () => {
	for (const lang of ["constructor", "__proto__", "toString", "hasOwnProperty"])
		assert.equal(getTranslation(lang), en);
	fc.assert(
		fc.property(
			fc.string().filter((s) => !/^(en|zh|ja|ru)/i.test(s)),
			(lang) => assert.equal(getTranslation(lang), en),
		),
		options,
	);
});

test("I18N-3: browser specialization equals SSR; SSR and unrelated modules are untouched", () => {
	fc.assert(
		fc.property(locale, (lang) => {
			const plugin = siteTranslationsPlugin(lang);
			const transformed = plugin.transform(
				"",
				"E:/Firefly-hyde/src/i18n/site-translation.ts",
			);
			assert.ok(transformed);
			const emitted = new Function(
				transformed.code.replace("export const siteTranslation =", "return"),
			)();
			assert.deepEqual(emitted, createSiteTranslation(lang));
			assert.equal(
				plugin.transform("", "E:/Firefly-hyde/src/i18n/site-translation.ts", {
					ssr: true,
				}),
				undefined,
			);
			assert.equal(plugin.transform("", "E:/other.ts"), undefined);
		}),
		options,
	);
});

test("SORT-1: post comparison is reflexive and antisymmetric", () => {
	fc.assert(
		fc.property(post, post, (a, b) => {
			assert.equal(comparePosts(a, a), 0);
			assert.equal(
				Math.sign(comparePosts(a, b)) + Math.sign(comparePosts(b, a)),
				0,
			);
		}),
		options,
	);
});

test("SORT-2: post ordering is transitive, with pinned posts before unpinned posts", () => {
	fc.assert(
		fc.property(post, post, post, (a, b, c) => {
			if (comparePosts(a, b) <= 0 && comparePosts(b, c) <= 0)
				assert.ok(comparePosts(a, c) <= 0);
			assert.ok(
				comparePosts(
					{ ...a, data: { ...a.data, pinned: true } },
					{ ...b, data: { ...b.data, pinned: false } },
				) < 0,
			);
		}),
		options,
	);
});

test("SEARCH-1: arbitrary completion order cannot overwrite the latest request", async () => {
	await fc.assert(
		fc.asyncProperty(
			fc.integer({ min: 1, max: 40 }),
			fc.array(fc.nat(39), { maxLength: 80 }),
			async (count, completion) => {
				const gate = createRequestGate();
				const tokens = Array.from({ length: count }, () => gate.invalidate());
				let committed = -1;
				await Promise.all(
					[...completion.map((n) => n % count), count - 1].map(
						async (index) => {
							await Promise.resolve();
							if (gate.isCurrent(tokens[index])) committed = index;
						},
					),
				);
				assert.equal(committed, count - 1);
				gate.invalidate(); // typing/clearing input or unmount cancels every old token
				assert.ok(tokens.every((token) => !gate.isCurrent(token)));
			},
		),
		options,
	);
});

test("SEARCH-2: paged fragments preserve order and never exceed the concurrency bound", async () => {
	await fc.assert(
		fc.asyncProperty(
			fc.array(fc.integer(), { maxLength: 80 }),
			fc.nat(90),
			fc.integer({ min: 1, max: 30 }),
			fc.integer({ min: 1, max: 8 }),
			async (values, start, size, concurrency) => {
				let active = 0;
				let peak = 0;
				let calls = 0;
				const loaders = values.map((value, index) => ({
					data: async () => {
						active++;
						calls++;
						peak = Math.max(peak, active);
						for (let n = 0; n < index % 4; n++) await Promise.resolve();
						active--;
						return value;
					},
				}));
				assert.deepEqual(
					await loadResultPage(loaders, start, size, concurrency),
					values.slice(start, start + size),
				);
				assert.equal(calls, values.slice(start, start + size).length);
				assert.ok(peak <= concurrency);
			},
		),
		options,
	);
});

test("SEARCH-3: pagination retains all results exactly once, rather than deleting a feature", async () => {
	await fc.assert(
		fc.asyncProperty(
			fc.array(fc.integer(), { maxLength: 100 }),
			fc.integer({ min: 1, max: 30 }),
			async (values, size) => {
				const loaders = values.map((value) => ({ data: async () => value }));
				const combined: number[] = [];
				for (let start = 0; start < values.length; start += size)
					combined.push(...(await loadResultPage(loaders, start, size)));
				assert.deepEqual(combined, values);
			},
		),
		options,
	);
});

test("SEARCH-4: the first page of 10,000 matches needs only 20 fragment loads", async () => {
	let calls = 0;
	const loaders = Array.from({ length: 10000 }, (_, n) => ({
		data: async () => {
			calls++;
			return n;
		},
	}));
	assert.deepEqual(
		await loadResultPage(loaders, 0, 20),
		Array.from({ length: 20 }, (_, n) => n),
	);
	assert.equal(calls, 20);
});

test("SEARCH-5: invalid page contracts and failed fragments reject explicitly", async () => {
	for (const bounds of [
		[-1, 1, 1],
		[0, 0, 1],
		[0, 1, 0],
		[0.5, 1, 1],
	])
		await assert.rejects(
			loadResultPage([], ...(bounds as [number, number, number])),
			RangeError,
		);
	await assert.rejects(
		loadResultPage(
			[
				{
					data: async () => {
						throw new Error("fragment unavailable");
					},
				},
			],
			0,
			1,
		),
		/fragment unavailable/,
	);
});
