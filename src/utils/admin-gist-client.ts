export const GITHUB_API_BASE = "https://api.github.com";
export const TOKEN_STORAGE_KEY = "gh_moments_token";
export const ADMIN_AUTH_KEY = "admin_auth";

export type ToastType = "ok" | "err";

export interface GistRequestOptions {
	token: string;
	includeAcceptHeader?: boolean;
	fetchImpl?: typeof fetch;
}

export interface GistFileEntry {
	content?: string;
}

export interface GistResponsePayload {
	id?: string;
	files?: Record<string, GistFileEntry | undefined>;
}

export interface GistArrayResult<T> {
	found: boolean;
	items: T[];
}

export interface TokenControllerOptions {
	tokenInputId: string;
	connectButtonId?: string;
	disconnectButtonId?: string;
	includeAcceptHeader?: boolean;
	getValidationUrl: () => string | null;
	emptyTokenText: string;
	missingTargetText?: string;
	invalidTokenText: string;
	formatHttpErrorText: (status: number) => string;
	disconnectStatusText: string;
	onConnected: () => void;
	onEmptyToken?: () => void;
	onMissingTarget?: () => void;
	onDisconnect?: () => void;
	fetchImpl?: typeof fetch;
}

export interface TokenController {
	getToken: () => string;
	applyToken: () => void;
	disconnect: () => void;
	validateAndLoad: () => Promise<void>;
	init: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function $<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.getElementById(id) as T | null;
}

export function esc(text: string): string {
	return String(text ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

export function sanitizeUrl(raw: string): string {
	if (!raw || typeof raw !== "string") return "";
	const trimmed = raw.trim();
	if (!trimmed) return "";
	if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
		return trimmed;
	}
	try {
		const baseOrigin =
			typeof window !== "undefined" && window.location?.origin
				? window.location.origin
				: "https://localhost";
		const parsed = new URL(trimmed, baseOrigin);
		if (parsed.protocol === "http:" || parsed.protocol === "https:") {
			return parsed.href;
		}
	} catch {
		return "";
	}
	return "";
}

export function decodeEscapedUrl(url: string): string {
	return String(url ?? "")
		.replace(/&amp;/g, "&")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">");
}

export function toast(msg: string, type: ToastType): void {
	const el = $("toast");
	if (!el) return;
	if (typeof el.setAttribute === "function") {
		el.setAttribute("role", type === "err" ? "alert" : "status");
		el.setAttribute("aria-live", type === "err" ? "assertive" : "polite");
	}
	el.textContent = msg;
	el.className = `toast ${type} show`;
	if (toastTimer !== undefined) {
		clearTimeout(toastTimer);
	}
	toastTimer = setTimeout(() => {
		el.className = "toast";
	}, 2800);
}

export function initDarkMode(): void {
	if (localStorage.getItem("theme") === "dark") {
		document.documentElement.classList.add("dark");
	}
}

export function toggleDark(): void {
	document.documentElement.classList.toggle("dark");
	localStorage.setItem(
		"theme",
		document.documentElement.classList.contains("dark") ? "dark" : "light",
	);
}

export function setStatus(ok: boolean, text: string): void {
	const dot = $("status-dot");
	const label = $("status-text");
	if (dot) {
		dot.className = `status-dot ${ok ? "ok" : "err"}`;
	}
	if (label) {
		label.textContent = text;
	}
}

export function getStoredToken(): string {
	return sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
}

export function setStoredToken(token: string): void {
	sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
	sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function requireAdminAuth(adminUrl: string): boolean {
	if (sessionStorage.getItem(ADMIN_AUTH_KEY) !== "1") {
		window.location.href = adminUrl;
		return false;
	}
	return true;
}

export function doLogout(adminUrl: string): void {
	sessionStorage.removeItem(ADMIN_AUTH_KEY);
	sessionStorage.removeItem(TOKEN_STORAGE_KEY);
	window.location.href = adminUrl;
}

export function bindAdminShellControls(adminUrl: string): void {
	initDarkMode();
	$("logout-btn")?.addEventListener("click", () => {
		doLogout(adminUrl);
	});
	$("dark-fab")?.addEventListener("click", () => {
		toggleDark();
	});
}

function buildAuthHeaders(
	token: string,
	includeAcceptHeader = false,
	contentTypeJson = false,
): Record<string, string> {
	const headers: Record<string, string> = {
		Authorization: `Bearer ${token}`,
	};
	if (includeAcceptHeader) {
		headers.Accept = "application/vnd.github+json";
	}
	if (contentTypeJson) {
		headers["Content-Type"] = "application/json";
	}
	return headers;
}

export async function fetchGistJsonArray<T>(
	gistId: string,
	fileName: string,
	options: GistRequestOptions,
): Promise<GistArrayResult<T>> {
	const fetchFn = options.fetchImpl ?? fetch;
	const response = await fetchFn(`${GITHUB_API_BASE}/gists/${gistId}`, {
		headers: buildAuthHeaders(options.token, options.includeAcceptHeader),
	});
	const gist = (await response.json()) as GistResponsePayload;
	const file = gist.files?.[fileName];
	if (!file) {
		return { found: false, items: [] };
	}
	try {
		const parsed: unknown = JSON.parse(file.content || "[]");
		return {
			found: true,
			items: Array.isArray(parsed) ? (parsed as T[]) : [],
		};
	} catch {
		return { found: true, items: [] };
	}
}

export async function patchGistJsonArray<T>(
	gistId: string,
	fileName: string,
	items: T[],
	options: GistRequestOptions,
): Promise<Response> {
	const fetchFn = options.fetchImpl ?? fetch;
	return fetchFn(`${GITHUB_API_BASE}/gists/${gistId}`, {
		method: "PATCH",
		headers: buildAuthHeaders(options.token, options.includeAcceptHeader, true),
		body: JSON.stringify({
			files: {
				[fileName]: {
					content: JSON.stringify(items, null, 2),
				},
			},
		}),
	});
}

export async function createGistJsonArray<T>(
	fileName: string,
	items: T[],
	description: string,
	options: GistRequestOptions,
): Promise<{ id: string }> {
	const fetchFn = options.fetchImpl ?? fetch;
	const response = await fetchFn(`${GITHUB_API_BASE}/gists`, {
		method: "POST",
		headers: buildAuthHeaders(options.token, options.includeAcceptHeader, true),
		body: JSON.stringify({
			description,
			public: false,
			files: {
				[fileName]: {
					content: JSON.stringify(items, null, 2),
				},
			},
		}),
	});
	if (!response.ok) {
		throw new Error("保存失败");
	}
	const payload = (await response.json()) as GistResponsePayload;
	return { id: payload.id || "" };
}

export function createTokenController(
	options: TokenControllerOptions,
): TokenController {
	const connectButtonId = options.connectButtonId ?? "connect-token-btn";
	const disconnectButtonId = options.disconnectButtonId ?? "disconnect-btn";
	const fetchFn = options.fetchImpl ?? fetch;

	let token = getStoredToken();

	function setDisconnectVisible(visible: boolean): void {
		const btn = $(disconnectButtonId);
		if (btn) {
			btn.style.display = visible ? "" : "none";
		}
	}

	async function validateAndLoad(): Promise<void> {
		if (!token) {
			setStatus(false, options.emptyTokenText);
			options.onEmptyToken?.();
			return;
		}

		const validationUrl = options.getValidationUrl();
		if (!validationUrl) {
			setStatus(false, options.missingTargetText ?? "未配置 Gist ID");
			options.onMissingTarget?.();
			return;
		}

		setStatus(false, "正在连接...");
		setDisconnectVisible(false);

		try {
			const response = await fetchFn(validationUrl, {
				headers: buildAuthHeaders(token, options.includeAcceptHeader),
			});
			if (response.ok) {
				setStatus(true, "已连接");
				setDisconnectVisible(true);
				options.onConnected();
			} else if (response.status === 401) {
				setStatus(false, options.invalidTokenText);
			} else {
				setStatus(false, options.formatHttpErrorText(response.status));
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			setStatus(false, `网络错误: ${message}`);
		}
	}

	function applyToken(): void {
		const input = $<HTMLInputElement>(options.tokenInputId);
		const value = input?.value.trim() || "";
		if (!value) {
			toast("请输入 Token", "err");
			return;
		}
		token = value;
		setStoredToken(value);
		void validateAndLoad();
	}

	function disconnect(): void {
		token = "";
		clearStoredToken();
		const input = $<HTMLInputElement>(options.tokenInputId);
		if (input) {
			input.value = "";
		}
		setDisconnectVisible(false);
		setStatus(false, options.disconnectStatusText);
		options.onDisconnect?.();
	}

	function init(): void {
		const input = $<HTMLInputElement>(options.tokenInputId);
		if (input && token) {
			input.value = token;
		}
		$(connectButtonId)?.addEventListener("click", applyToken);
		$(disconnectButtonId)?.addEventListener("click", disconnect);
	}

	return {
		getToken: () => token,
		applyToken,
		disconnect,
		validateAndLoad,
		init,
	};
}
