import type I18nKey from "./i18nKey";
import { en } from "./languages/en";
import { ja } from "./languages/ja";
import { ru } from "./languages/ru";
import { zh_CN } from "./languages/zh_CN";
import { zh_TW } from "./languages/zh_TW";

export type Translation = { [K in I18nKey]: string };

const translations = /* @__PURE__ */ new Map<string, Translation>([
	["en", en],
	["en_us", en],
	["en_gb", en],
	["en_au", en],
	["zh_cn", zh_CN],
	["zh_tw", zh_TW],
	["ja", ja],
	["ja_jp", ja],
	["ru", ru],
	["ru_ru", ru],
]);

export function getTranslation(lang: string): Translation {
	return translations.get(lang.toLowerCase().replaceAll("-", "_")) ?? en;
}

/** Resolve every fallback at build time, not on each browser lookup. */
export function createSiteTranslation(lang: string): Translation {
	const current = getTranslation(lang);
	return Object.fromEntries(
		Object.keys(en).map((key) => {
			const k = key as I18nKey;
			return [key, current[k] || zh_CN[k] || en[k]];
		}),
	) as Translation;
}
