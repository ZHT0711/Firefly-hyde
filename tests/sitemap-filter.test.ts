import assert from "node:assert/strict";
import test from "node:test";
import {
	type OptionalPageFlags,
	shouldIncludeInSitemap,
	stripBasePath,
} from "../src/utils/sitemap-filter";

const ALL_DISABLED: OptionalPageFlags = {
	friends: false,
	sponsor: false,
	guestbook: false,
	bangumi: false,
	gallery: false,
	devices: false,
	diary: false,
	projects: false,
	timeline: false,
	skills: false,
	anime: false,
};

const ALL_ENABLED: OptionalPageFlags = {
	friends: true,
	sponsor: true,
	guestbook: true,
	bangumi: true,
	gallery: true,
	devices: true,
	diary: true,
	projects: true,
	timeline: true,
	skills: true,
	anime: true,
};

const OPTIONAL_ROUTES = [
	"/friends/",
	"/sponsor/",
	"/guestbook/",
	"/bangumi/",
	"/gallery/",
	"/gallery/summer-trip/",
	"/devices/",
	"/diary/",
	"/projects/",
	"/timeline/",
	"/skills/",
	"/anime/",
];

test("stripBasePath normalizes both subpath and root bases", () => {
	assert.equal(stripBasePath("/Firefly-hyde/", "/Firefly-hyde"), "/");
	assert.equal(stripBasePath("/Firefly-hyde", "/Firefly-hyde"), "/");
	assert.equal(
		stripBasePath("/Firefly-hyde/friends/", "/Firefly-hyde"),
		"/friends/",
	);
	assert.equal(
		stripBasePath("/Firefly-hyde/admin/moments/", "/Firefly-hyde"),
		"/admin/moments/",
	);
	assert.equal(stripBasePath("/friends/", "/"), "/friends/");
	assert.equal(stripBasePath("/", "/"), "/");
	// Do not strip partial prefix matches on similarly named segments
	assert.equal(
		stripBasePath("/Firefly-hyde-extra/friends/", "/Firefly-hyde"),
		"/Firefly-hyde-extra/friends/",
	);
});

for (const base of ["/Firefly-hyde", "/"]) {
	const prefix = base === "/" ? "" : base;

	test(`shouldIncludeInSitemap excludes all 11 disabled optional pages and /admin/ under base "${base}"`, () => {
		for (const route of OPTIONAL_ROUTES) {
			const pageUrl = `https://example.com${prefix}${route}`;
			assert.equal(
				shouldIncludeInSitemap(pageUrl, base, ALL_DISABLED),
				false,
				`Expected disabled route ${pageUrl} to be excluded`,
			);
		}

		for (const adminRoute of [
			"/admin/",
			"/admin/moments/",
			"/admin/notebooks/",
		]) {
			const pageUrl = `https://example.com${prefix}${adminRoute}`;
			assert.equal(
				shouldIncludeInSitemap(pageUrl, base, ALL_ENABLED),
				false,
				`Expected admin route ${pageUrl} to always be excluded`,
			);
		}
	});

	test(`shouldIncludeInSitemap includes active core and enabled optional pages under base "${base}"`, () => {
		for (const coreRoute of ["/", "/about/", "/archive/", "/posts/hello/"]) {
			const pageUrl = `https://example.com${prefix}${coreRoute}`;
			assert.equal(
				shouldIncludeInSitemap(pageUrl, base, ALL_DISABLED),
				true,
				`Expected core route ${pageUrl} to be included`,
			);
		}

		for (const route of OPTIONAL_ROUTES) {
			const pageUrl = `https://example.com${prefix}${route}`;
			assert.equal(
				shouldIncludeInSitemap(pageUrl, base, ALL_ENABLED),
				true,
				`Expected enabled route ${pageUrl} to be included`,
			);
		}
	});
}
