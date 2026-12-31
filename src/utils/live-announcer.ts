const LIVE_ANNOUNCER_ID = "firefly-live-announcer";

export interface AnnounceOptions {
	politeness?: "polite" | "assertive";
}

export function announceStatus(
	message: string,
	options?: AnnounceOptions,
): void {
	if (typeof document === "undefined") return;
	const region = document.getElementById(LIVE_ANNOUNCER_ID);
	if (!region) return;
	const politeness = options?.politeness ?? "polite";
	region.setAttribute("aria-live", politeness);
	region.setAttribute("role", politeness === "assertive" ? "alert" : "status");
	region.textContent = "";
	const trimmed = message.trim();
	if (!trimmed) return;
	requestAnimationFrame(() => {
		region.textContent = trimmed;
	});
}
