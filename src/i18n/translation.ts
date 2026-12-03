import type I18nKey from "./i18nKey";
import { siteTranslation } from "./site-translation";

export type { Translation } from "./catalog";
export { getTranslation } from "./catalog";

export function i18n(key: I18nKey): string {
	return siteTranslation[key];
}
