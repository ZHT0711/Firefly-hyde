export interface OptionalPageFlags {
	friends: boolean;
	sponsor: boolean;
	guestbook: boolean;
	bangumi: boolean;
	gallery: boolean;
	devices: boolean;
	diary: boolean;
	projects: boolean;
	timeline: boolean;
	skills: boolean;
	anime: boolean;
}

const OPTIONAL_PAGE_ROUTES: ReadonlyArray<{
	key: keyof OptionalPageFlags;
	prefix: string;
	matchSubpaths?: boolean;
}> = [
	{ key: "friends", prefix: "/friends/" },
	{ key: "sponsor", prefix: "/sponsor/" },
	{ key: "guestbook", prefix: "/guestbook/" },
	{ key: "bangumi", prefix: "/bangumi/" },
	{ key: "gallery", prefix: "/gallery/", matchSubpaths: true },
	{ key: "devices", prefix: "/devices/" },
	{ key: "diary", prefix: "/diary/" },
	{ key: "projects", prefix: "/projects/" },
	{ key: "timeline", prefix: "/timeline/" },
	{ key: "skills", prefix: "/skills/" },
	{ key: "anime", prefix: "/anime/" },
];

/**
 * Strip the configured Astro `base` prefix from a URL pathname and ensure a
 * canonical leading/trailing slash (e.g. `/Firefly-hyde/friends/` -> `/friends/`).
 */
export function stripBasePath(pathname: string, base: string): string {
	const normalizedPath = `/${pathname.replace(/^\/+/, "").replace(/\/+/g, "/")}`;
	const normalizedBase =
		`/${base.split("/").filter(Boolean).join("/")}`.replace(/\/$/, "");

	let stripped = normalizedPath;
	if (normalizedBase) {
		if (
			normalizedPath === normalizedBase ||
			normalizedPath === `${normalizedBase}/`
		) {
			stripped = "/";
		} else if (normalizedPath.startsWith(`${normalizedBase}/`)) {
			stripped = normalizedPath.slice(normalizedBase.length);
		}
	}

	return stripped.endsWith("/") ? stripped : `${stripped}/`;
}

/**
 * Filter callback helper for `@astrojs/sitemap`:
 * - Strips configured `base` prefix
 * - Excludes `/admin/` and any subpaths under `/admin/`
 * - Excludes disabled optional pages defined in `siteConfig.pages`
 */
export function shouldIncludeInSitemap(
	pageUrl: string,
	base: string,
	pages: OptionalPageFlags,
): boolean {
	const { pathname } = new URL(pageUrl);
	const route = stripBasePath(pathname, base);

	if (route === "/admin/" || route.startsWith("/admin/")) {
		return false;
	}

	for (const entry of OPTIONAL_PAGE_ROUTES) {
		if (pages[entry.key]) continue;
		if (
			route === entry.prefix ||
			(entry.matchSubpaths && route.startsWith(entry.prefix))
		) {
			return false;
		}
	}

	return true;
}
