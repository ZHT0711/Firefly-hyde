import { url } from "./url-utils";

let pending: Promise<void> | undefined;

/** Single-flight initialization; failed loads remain retryable. No speculative HEAD. */
export function ensurePagefind(): Promise<void> {
	if (window.pagefind) return Promise.resolve();
	if (pending) return pending;
	pending = (async () => {
		const moduleUrl = url("/pagefind/pagefind.js");
		const pagefind = await import(/* @vite-ignore */ moduleUrl);
		await pagefind.options({ excerptLength: 20 });
		window.pagefind = pagefind;
		document.dispatchEvent(new Event("pagefindready"));
	})()
		.catch((error) => {
			document.dispatchEvent(new Event("pagefindloaderror"));
			throw error;
		})
		.finally(() => {
			pending = undefined;
		});
	return pending;
}
