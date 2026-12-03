import { siteConfig } from "../config/siteConfig";
import { createSiteTranslation } from "./catalog";

// Vite replaces this module with the resolved dictionary in client bundles.
// SSR and direct consumers retain the configuration-driven implementation.
export const siteTranslation = createSiteTranslation(siteConfig.lang || "en");
