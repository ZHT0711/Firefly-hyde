export interface FloatingPanelConfig {
	panelId: string;
	triggerId?: string;
	ignoreIds?: string[];
	closedClass?: string;
	openClass?: string;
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
	{
		panelId: "floating-toc-panel",
		triggerId: "floating-toc-trigger",
		ignoreIds: ["floating-toc-btn"],
		closedClass: "hide",
		openClass: "show",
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

function getClosedClass(panelId?: string): string {
	if (!panelId) return "float-panel-closed";
	return PANEL_CONFIG_MAP.get(panelId)?.closedClass ?? "float-panel-closed";
}

function getOpenClass(panelId?: string): string | undefined {
	if (!panelId) return undefined;
	return PANEL_CONFIG_MAP.get(panelId)?.openClass;
}

export function isPanelOpen(panel: HTMLElement | null): boolean {
	if (!panel) return false;
	const closedClass = getClosedClass(panel.id);
	return !panel.classList.contains(closedClass);
}

export function setPanelOpen(
	panelId: string,
	open: boolean,
	options?: { triggerId?: string; restoreFocus?: boolean },
): boolean {
	const panel = document.getElementById(panelId);
	if (!(panel instanceof HTMLElement)) return false;

	const trigger = resolveTrigger(panelId, options?.triggerId);
	const closedClass = getClosedClass(panelId);
	const openClass = getOpenClass(panelId);

	if (open) {
		panel.classList.remove(closedClass);
		if (openClass) {
			panel.classList.add(openClass);
		}
		panel.inert = false;
		panel.removeAttribute("inert");
	} else {
		const hadFocusInside =
			document.activeElement instanceof Node &&
			panel.contains(document.activeElement);
		panel.classList.add(closedClass);
		if (openClass) {
			panel.classList.remove(openClass);
		}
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
	const shouldOpen = !isPanelOpen(panel);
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
		if (event.key === "Escape") {
			if (closeAllPanels({ restoreFocus: true })) {
				event.stopPropagation();
			}
			return;
		}

		if (
			event.key !== "ArrowDown" &&
			event.key !== "ArrowUp" &&
			event.key !== "Home" &&
			event.key !== "End"
		) {
			return;
		}

		const active = document.activeElement;
		if (!(active instanceof HTMLElement)) return;

		let menuPanel: HTMLElement | null =
			active.closest<HTMLElement>('[role="menu"]');
		if (!menuPanel) {
			const controlledId = active.getAttribute("aria-controls");
			if (
				controlledId &&
				active.getAttribute("aria-haspopup") === "menu" &&
				active.getAttribute("aria-expanded") === "true"
			) {
				const candidate = document.getElementById(controlledId);
				if (
					candidate instanceof HTMLElement &&
					candidate.getAttribute("role") === "menu"
				) {
					menuPanel = candidate;
				}
			}
		}

		if (!menuPanel || !isPanelOpen(menuPanel)) return;

		const items = Array.from(
			menuPanel.querySelectorAll<HTMLElement>('[role="menuitem"]'),
		).filter(
			(item) =>
				!item.hasAttribute("disabled") &&
				item.getAttribute("aria-disabled") !== "true" &&
				isElementVisible(item),
		);
		if (items.length === 0) return;

		const currentIndex = items.indexOf(active);
		let nextIndex = 0;
		if (event.key === "Home") {
			nextIndex = 0;
		} else if (event.key === "End") {
			nextIndex = items.length - 1;
		} else if (event.key === "ArrowDown") {
			nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
		} else if (event.key === "ArrowUp") {
			nextIndex =
				currentIndex === -1
					? items.length - 1
					: (currentIndex - 1 + items.length) % items.length;
		}

		event.preventDefault();
		items[nextIndex]?.focus();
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
