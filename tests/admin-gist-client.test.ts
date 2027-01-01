import assert from "node:assert/strict";
import test from "node:test";
import {
	ADMIN_AUTH_KEY,
	createGistJsonArray,
	createTokenController,
	decodeEscapedUrl,
	doLogout,
	esc,
	fetchGistJsonArray,
	GITHUB_API_BASE,
	patchGistJsonArray,
	requireAdminAuth,
	sanitizeUrl,
	TOKEN_STORAGE_KEY,
} from "../src/utils/admin-gist-client";

function createMemoryStorage(): Storage {
	const store = new Map<string, string>();
	return {
		get length() {
			return store.size;
		},
		clear() {
			store.clear();
		},
		getItem(key: string) {
			return store.has(key) ? (store.get(key) ?? null) : null;
		},
		key(index: number) {
			return Array.from(store.keys())[index] ?? null;
		},
		removeItem(key: string) {
			store.delete(key);
		},
		setItem(key: string, value: string) {
			store.set(key, String(value));
		},
	};
}

function createMockElement(id: string): {
	id: string;
	value: string;
	textContent: string;
	className: string;
	style: { display: string };
	listeners: Record<string, (() => void)[]>;
	addEventListener: (event: string, fn: () => void) => void;
	click: () => void;
} {
	const listeners: Record<string, (() => void)[]> = {};
	return {
		id,
		value: "",
		textContent: "",
		className: "",
		style: { display: "" },
		listeners,
		addEventListener(event: string, fn: () => void) {
			if (!listeners[event]) listeners[event] = [];
			listeners[event].push(fn);
		},
		click() {
			for (const fn of listeners.click ?? []) fn();
		},
	};
}

test("esc escapes HTML special characters including quotes", () => {
	assert.equal(
		esc(`<script>alert("a & 'b'")</script>`),
		"&lt;script&gt;alert(&quot;a &amp; &#39;b&#39;&quot;)&lt;/script&gt;",
	);
});

test("sanitizeUrl allows safe http/https and relative paths while rejecting dangerous schemes", () => {
	assert.equal(
		sanitizeUrl("https://example.com/img.png"),
		"https://example.com/img.png",
	);
	assert.equal(
		sanitizeUrl("/Firefly-hyde/favicon.svg"),
		"/Firefly-hyde/favicon.svg",
	);
	assert.equal(sanitizeUrl("javascript:alert(1)"), "");
	assert.equal(sanitizeUrl("data:image/svg+xml,<svg/>"), "");
	assert.equal(sanitizeUrl(""), "");
});

test("decodeEscapedUrl restores HTML-escaped URL entities", () => {
	assert.equal(
		decodeEscapedUrl("https://example.com/docs?a=1&amp;b=2"),
		"https://example.com/docs?a=1&b=2",
	);
});

test("fetchGistJsonArray parses JSON array and respects includeAcceptHeader", async () => {
	const seenHeaders: Record<string, string>[] = [];
	const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
		seenHeaders.push((init?.headers as Record<string, string>) ?? {});
		return new Response(
			JSON.stringify({
				files: {
					"moments.json": { content: JSON.stringify([{ id: "m1" }]) },
				},
			}),
			{ status: 200 },
		);
	}) as typeof fetch;

	const withAccept = await fetchGistJsonArray<{ id: string }>(
		"gist-1",
		"moments.json",
		{
			token: "tok-1",
			includeAcceptHeader: true,
			fetchImpl: mockFetch,
		},
	);
	assert.equal(withAccept.found, true);
	assert.deepEqual(withAccept.items, [{ id: "m1" }]);
	assert.equal(seenHeaders[0].Authorization, "Bearer tok-1");
	assert.equal(seenHeaders[0].Accept, "application/vnd.github+json");

	const withoutAccept = await fetchGistJsonArray<{ id: string }>(
		"gist-1",
		"missing.json",
		{
			token: "tok-2",
			includeAcceptHeader: false,
			fetchImpl: mockFetch,
		},
	);
	assert.equal(withoutAccept.found, false);
	assert.deepEqual(withoutAccept.items, []);
	assert.equal(seenHeaders[1].Authorization, "Bearer tok-2");
	assert.equal(seenHeaders[1].Accept, undefined);
});

test("patchGistJsonArray and createGistJsonArray send expected payloads", async () => {
	const requests: { url: string; init?: RequestInit }[] = [];
	const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		requests.push({ url: String(input), init });
		return new Response(JSON.stringify({ id: "new-gist-42" }), { status: 200 });
	}) as typeof fetch;

	const patchRes = await patchGistJsonArray(
		"gist-9",
		"moments.json",
		[{ id: "1" }],
		{ token: "tok-p", includeAcceptHeader: true, fetchImpl: mockFetch },
	);
	assert.equal(patchRes.ok, true);
	assert.equal(requests[0].url, `${GITHUB_API_BASE}/gists/gist-9`);
	assert.equal(requests[0].init?.method, "PATCH");
	assert.deepEqual(requests[0].init?.headers, {
		Authorization: "Bearer tok-p",
		Accept: "application/vnd.github+json",
		"Content-Type": "application/json",
	});

	const created = await createGistJsonArray(
		"notebooks-entries.json",
		[{ id: "nb-1" }],
		"firefly-notebook:notes",
		{ token: "tok-c", includeAcceptHeader: false, fetchImpl: mockFetch },
	);
	assert.equal(created.id, "new-gist-42");
	assert.equal(requests[1].url, `${GITHUB_API_BASE}/gists`);
	assert.equal(requests[1].init?.method, "POST");
	assert.deepEqual(requests[1].init?.headers, {
		Authorization: "Bearer tok-c",
		"Content-Type": "application/json",
	});
	const body = JSON.parse(String(requests[1].init?.body)) as {
		description: string;
		public: boolean;
		files: Record<string, { content: string }>;
	};
	assert.equal(body.description, "firefly-notebook:notes");
	assert.equal(body.public, false);
	assert.deepEqual(JSON.parse(body.files["notebooks-entries.json"].content), [
		{ id: "nb-1" },
	]);
});

test("requireAdminAuth, doLogout, and createTokenController manage session and status", async () => {
	const originalWindow = globalThis.window;
	const originalDocument = globalThis.document;
	const originalSession = globalThis.sessionStorage;

	const storage = createMemoryStorage();
	const elements = new Map([
		["token-manual", createMockElement("token-manual")],
		["connect-token-btn", createMockElement("connect-token-btn")],
		["disconnect-btn", createMockElement("disconnect-btn")],
		["status-dot", createMockElement("status-dot")],
		["status-text", createMockElement("status-text")],
		["toast", createMockElement("toast")],
	]);
	const locationState = { href: "" };

	try {
		Object.defineProperty(globalThis, "sessionStorage", {
			configurable: true,
			value: storage,
		});
		Object.defineProperty(globalThis, "window", {
			configurable: true,
			value: { location: locationState },
		});
		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: {
				getElementById: (id: string) => elements.get(id) ?? null,
			},
		});

		// Unauthenticated redirects to adminUrl
		assert.equal(requireAdminAuth("/admin/"), false);
		assert.equal(locationState.href, "/admin/");

		// Authenticated passes
		storage.setItem(ADMIN_AUTH_KEY, "1");
		storage.setItem(TOKEN_STORAGE_KEY, "tok-init");
		assert.equal(requireAdminAuth("/admin/"), true);

		let connected = 0;
		let disconnected = 0;
		const ctrl = createTokenController({
			tokenInputId: "token-manual",
			includeAcceptHeader: true,
			getValidationUrl: () => `${GITHUB_API_BASE}/gists/g1`,
			emptyTokenText: "empty",
			invalidTokenText: "invalid",
			formatHttpErrorText: (s) => `http ${s}`,
			disconnectStatusText: "disconnected",
			onConnected: () => {
				connected++;
			},
			onDisconnect: () => {
				disconnected++;
			},
			fetchImpl: (async () =>
				new Response("{}", { status: 200 })) as typeof fetch,
		});

		ctrl.init();
		assert.equal(elements.get("token-manual")?.value, "tok-init");

		await ctrl.validateAndLoad();
		assert.equal(connected, 1);
		assert.equal(elements.get("status-text")?.textContent, "已连接");
		assert.equal(elements.get("disconnect-btn")?.style.display, "");

		ctrl.disconnect();
		assert.equal(disconnected, 1);
		assert.equal(storage.getItem(TOKEN_STORAGE_KEY), null);
		assert.equal(elements.get("status-text")?.textContent, "disconnected");
		assert.equal(elements.get("disconnect-btn")?.style.display, "none");

		doLogout("/admin/");
		assert.equal(storage.getItem(ADMIN_AUTH_KEY), null);
		assert.equal(locationState.href, "/admin/");
	} finally {
		Object.defineProperty(globalThis, "window", {
			configurable: true,
			value: originalWindow,
		});
		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: originalDocument,
		});
		Object.defineProperty(globalThis, "sessionStorage", {
			configurable: true,
			value: originalSession,
		});
	}
});
