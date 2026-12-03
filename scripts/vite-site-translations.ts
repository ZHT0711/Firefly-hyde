import { createSiteTranslation } from "../src/i18n/catalog";

/** Keep arbitrary-language getTranslation() intact; specialize only i18n(). */
export function siteTranslationsPlugin(lang: string) {
	return {
		name: "firefly-site-translations",
		enforce: "pre" as const,
		transform(_source: string, id: string, options?: { ssr?: boolean }) {
			const file = id.replaceAll("\\", "/");
			// These modules contain only enum-keyed string literals and a lookup
			// table. Mark them pure so unused getTranslation re-exports do not
			// retain all dictionaries merely for computed-key property reads.
			if (
				!options?.ssr &&
				/\/src\/i18n\/(?:catalog|languages\/[^/]+)\.ts$/.test(file)
			) {
				return { code: _source, map: null, moduleSideEffects: false };
			}
			if (options?.ssr || !file.endsWith("/src/i18n/site-translation.ts"))
				return;
			return {
				code: `export const siteTranslation = ${JSON.stringify(createSiteTranslation(lang || "en"))};`,
				map: null,
			};
		},
	};
}
