export interface FloatingPanelConfig {
	panelId: string;
	triggerId?: string;
	ignoreIds?: string[];
}

export const FLOATING_PANELS: readonly FloatingPanelConfig[] = [
	{ panelId: "display-setting", triggerId: "display-settings-switch" },
	{ panelId: "nav-menu-panel", triggerId: "nav-menu-switch" },
	{ panelId: "music-nav-panel", triggerId: "music-player-switch" },
	{ panelId: "theme-mode-panel", triggerId: "scheme-switch" },
	{ panelId: "wallpaper-mode-panel", triggerId: "wallpaper-mode-switch" },
	{
		panelId: "search-panel",
		triggerId: "search-switch",
		ignoreIds: ["search-bar"],
	},
];

const PANEL_CONFIG_MAP = new Map<string, FloatingPanelConfig>(
	FLOATING_PANELS.map((config) => [config.panelId, config]),
);

const INIT_FLAG = "__fireflyFloatingPanelsInitialized";

type WindowWithPanelState = Window & {
	[INIT_FLAG]?: boolean;
	swup?: {
		hooks?: {
			on(event: string, callback: () => void): void;
		};
	};
};

function resolveTrigger(
	panelId: string,
	triggerId?: string,
): HTMLElement | null {
	const id = triggerId ?? PANEL_CONFIG_MAP.get(panelId)?.triggerId;
	if (!id) return null;
	const el = document.getElementById(id);
	return el instanceof HTMLElement ? el : null;
}

function isElementVisible(el: HTMLElement | null): boolean {
	if (!el) return false;
	return el.offsetParent !== null || el.getClientRects().length > 0;
}

function restoreTriggerFocus(panelId: string, trigger: HTMLElement | null) {
	if (trigger && isElementVisible(trigger)) {
		trigger.focus();
		return;
	}
	if (panelId === "search-panel") {
		const desktopInput =
			document.querySelector<HTMLElement>("#search-bar input");
		if (desktopInput && isElementVisible(desktopInput)) {
			desktopInput.focus();
		}
	}
}

export function isPanelOpen(panel: HTMLElement | null): boolean {
	return Boolean(panel && !panel.classList.contains("float-panel-closed"));
}

export function setPanelOpen(
	panelId: string,
	open: boolean,
	options?: { triggerId?: string; restoreFocus?: boolean },
): boolean {
	const panel = document.getElementById(panelId);
	if (!(panel instanceof HTMLElement)) return false;

	const trigger = resolveTrigger(panelId, options?.triggerId);

	if (open) {
		panel.classList.remove("float-panel-closed");
		panel.inert = false;
		panel.removeAttribute("inert");
	} else {
		const hadFocusInside =
			document.activeElement instanceof Node &&
			panel.contains(document.activeElement);
		panel.classList.add("float-panel-closed");
		panel.inert = true;
		panel.setAttribute("inert", "");
		if (options?.restoreFocus || hadFocusInside) {
			restoreTriggerFocus(panelId, trigger);
		}
	}

	if (trigger) {
		trigger.setAttribute("aria-expanded", String(open));
		trigger.setAttribute("aria-controls", panelId);
	}

	return open;
}

export function togglePanel(panelId: string, triggerId?: string): boolean {
	const panel = document.getElementById(panelId);
	if (!(panel instanceof HTMLElement)) return false;
	const shouldOpen = panel.classList.contains("float-panel-closed");
	return setPanelOpen(panelId, shouldOpen, { triggerId });
}

export function closePanel(
	panelId: string,
	options?: { triggerId?: string; restoreFocus?: boolean },
): void {
	setPanelOpen(panelId, false, options);
}

export function closeAllPanels(options?: { restoreFocus?: boolean }): boolean {
	let closedAny = false;
	for (const config of FLOATING_PANELS) {
		const panel = document.getElementById(config.panelId);
		if (panel instanceof HTMLElement && isPanelOpen(panel)) {
			closePanel(config.panelId, {
				triggerId: config.triggerId,
				restoreFocus: options?.restoreFocus,
			});
			closedAny = true;
		}
	}
	return closedAny;
}

export function syncPanelState(panelId: string, triggerId?: string): void {
	const panel = document.getElementById(panelId);
	if (!(panel instanceof HTMLElement)) return;
	const open = isPanelOpen(panel);
	panel.inert = !open;
	if (open) {
		panel.removeAttribute("inert");
	} else {
		panel.setAttribute("inert", "");
	}

	const trigger = resolveTrigger(panelId, triggerId);
	if (trigger) {
		trigger.setAttribute("aria-expanded", String(open));
		trigger.setAttribute("aria-controls", panelId);
	}
}

export function syncAllPanels(): void {
	for (const config of FLOATING_PANELS) {
		syncPanelState(config.panelId, config.triggerId);
	}
}

export function initFloatingPanelAccessibility(): void {
	if (typeof window === "undefined" || typeof document === "undefined") return;

	syncAllPanels();

	const win = window as WindowWithPanelState;
	if (win[INIT_FLAG]) return;
	win[INIT_FLAG] = true;

	document.addEventListener("keydown", (event: KeyboardEvent) => {
		if (event.key !== "Escape") return;
		if (closeAllPanels({ restoreFocus: true })) {
			event.stopPropagation();
		}
	});

	document.addEventListener("click", (event: MouseEvent) => {
		const target = event.target;
		if (!(target instanceof Node)) return;

		for (const config of FLOATING_PANELS) {
			const panel = document.getElementById(config.panelId);
			if (!(panel instanceof HTMLElement) || !isPanelOpen(panel)) continue;

			const ignoreIds = [
				config.panelId,
				...(config.triggerId ? [config.triggerId] : []),
				...(config.ignoreIds ?? []),
			];
			const clickedIgnored = ignoreIds.some((id) => {
				const el = document.getElementById(id);
				return el === target || Boolean(el?.contains(target));
			});
			if (!clickedIgnored) {
				closePanel(config.panelId, { triggerId: config.triggerId });
			}
		}
	});

	const bindSwupHooks = () => {
		const swup = (window as WindowWithPanelState).swup;
		if (!swup?.hooks) return;
		swup.hooks.on("visit:start", () => {
			closeAllPanels();
		});
		swup.hooks.on("content:replace", () => {
			closeAllPanels();
			syncAllPanels();
		});
	};

	if (win.swup?.hooks) {
		bindSwupHooks();
	} else {
		document.addEventListener("swup:enable", bindSwupHooks, { once: true });
	}
}
