/**
 * 字体工具函数
 *
 * 提供字体配置相关的共享逻辑，用于 astro.config.mjs 和 scripts/subset-fonts.ts。
 */

import type { FontSelectionConfig } from "../types/fontConfig";

/**
 * 从 fontConfig 中收集所有实际使用的字体 CSS 变量名。
 *
 * 包括：
 * - selected 中的非 "system" 值
 * - bannerTitleFont / bannerSubtitleFont / navbarTitleFont 区域覆盖
 * - codeFont 代码块字体
 *
 * @returns 去重后的 CSS 变量名集合（如 "--font-inter"）
 */
export function collectUsedFontCssVars(
	config: FontSelectionConfig,
): Set<string> {
	const used = new Set<string>();
	if (!config.enable) return used;

	const sel = config.selected;
	if (Array.isArray(sel)) {
		for (const v of sel) {
			if (v !== "system") used.add(v);
		}
	} else if (sel !== "system") {
		used.add(sel);
	}

	if (config.bannerTitleFont) used.add(config.bannerTitleFont);
	if (config.bannerSubtitleFont) used.add(config.bannerSubtitleFont);
	if (config.navbarTitleFont) used.add(config.navbarTitleFont);
	if (config.codeFont) used.add(config.codeFont);

	return used;
}

/**
 * 将本地字体的 src 路径转换为 public 目录下的访问路径。
 *
 * 支持的输入格式：
 * - "./public/..."  → "/..."（public/ 前缀的相对路径）
 * - "public/..."    → "/..."
 * - "/public/..."   → "/..."
 * - "/..."          → "/..."（已是绝对路径，直接返回）
 * - 其他相对路径    → 返回 null（无法安全转换）
 *
 * @returns 转换后的访问路径，或 null 表示无法转换
 */
export function toPublicPath(rawSrc: string): string | null {
	const normalized = rawSrc.replaceAll("\\", "/");
	if (normalized.startsWith("//")) return null;
	const publicMatch = normalized.match(/^(?:\.\/|\/)?public\/(.+)$/);
	const candidate = publicMatch
		? `/${publicMatch[1]}`
		: normalized.startsWith("/")
			? normalized
			: null;
	if (!candidate) return null;
	try {
		const decoded = decodeURIComponent(candidate).replaceAll("\\", "/");
		if (
			/[?#:]/.test(decoded) ||
			[...decoded].some((char) => char.charCodeAt(0) < 32) ||
			decoded
				.split("/")
				.slice(1)
				.some((part) => !part || part === "." || part === "..")
		)
			return null;
		return candidate;
	} catch {
		return null;
	}
}
