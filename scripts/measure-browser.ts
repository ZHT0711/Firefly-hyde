import fs from "node:fs/promises";
import { chromium } from "@playwright/test";
import type {} from "../tests/browser/globals";

const browser = await chromium.launch({
	executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
	headless: true,
});
const url = process.env.MEASURE_URL ?? "http://127.0.0.1:4323/Firefly-hyde/";
const variants = process.env.MEASURE_BASELINE_URL
	? [
			{ variant: "baseline", url: process.env.MEASURE_BASELINE_URL },
			{ variant: "candidate", url },
		]
	: [{ variant: "candidate", url }];
const output =
	process.env.MEASURE_OUTPUT ?? "docs/performance-20261203/after-browser.json";
const settings = {
	cpuThrottle: 4,
	latency: 40,
	downloadThroughput: 1600000,
	uploadThroughput: 750000,
	height: 900,
	samplesPerWidth: 5,
};
type Sample = {
	variant: string;
	width: number;
	run: number;
	lcp: number;
	cls: number;
	dcl: number;
	load: number;
	jsBytes: number;
	cssBytes: number;
	requests: number;
	iconifyRequests: number;
	pagefindRequests: number;
	errors: string[];
};
const samples: Sample[] = [];
try {
	for (const width of [1365, 390]) {
		for (let run = 0; run < settings.samplesPerWidth; run++) {
			// Alternate A/B and B/A, using a fresh context for every sample.
			for (const target of run % 2 === 0 ? variants : [...variants].reverse()) {
				const context = await browser.newContext({
					viewport: { width, height: settings.height },
				});
				try {
					const page = await context.newPage();
					const errors: string[] = [];
					page.on("pageerror", (error) => errors.push(error.message));
					await page.addInitScript(() => {
						const metrics = { lcp: 0, cls: 0 };
						window.__performanceMetrics = metrics;
						new PerformanceObserver((list) => {
							for (const entry of list.getEntries())
								metrics.lcp = entry.startTime;
						}).observe({ type: "largest-contentful-paint", buffered: true });
						new PerformanceObserver((list) => {
							for (const entry of list.getEntries() as LayoutShift[])
								if (!entry.hadRecentInput) metrics.cls += entry.value;
						}).observe({ type: "layout-shift", buffered: true });
					});
					const cdp = await context.newCDPSession(page);
					await cdp.send("Network.enable");
					await cdp.send("Network.emulateNetworkConditions", {
						offline: false,
						latency: settings.latency,
						downloadThroughput: settings.downloadThroughput,
						uploadThroughput: settings.uploadThroughput,
					});
					await cdp.send("Emulation.setCPUThrottlingRate", {
						rate: settings.cpuThrottle,
					});
					await page.goto(target.url, { waitUntil: "load" });
					await page.waitForFunction(
						() =>
							document.readyState === "complete" &&
							document.querySelectorAll("astro-island[ssr]").length === 0 &&
							Boolean(window.swup),
					);
					await page.waitForLoadState("networkidle");
					const metrics = await page.evaluate(() => {
						const resources = performance.getEntriesByType(
							"resource",
						) as PerformanceResourceTiming[];
						const navigation = performance.getEntriesByType(
							"navigation",
						)[0] as PerformanceNavigationTiming;
						return {
							...window.__performanceMetrics,
							dcl: navigation.domContentLoadedEventEnd,
							load: navigation.loadEventEnd,
							jsBytes: resources
								.filter((r) => /\.js(?:[?#]|$)/.test(r.name))
								.reduce((sum, r) => sum + r.decodedBodySize, 0),
							cssBytes: resources
								.filter((r) => /\.css(?:[?#]|$)/.test(r.name))
								.reduce((sum, r) => sum + r.decodedBodySize, 0),
							requests: resources.length,
							iconifyRequests: resources.filter((r) =>
								r.name.includes("iconify.design"),
							).length,
							pagefindRequests: resources.filter((r) =>
								r.name.includes("pagefind.js"),
							).length,
						};
					});
					samples.push({
						variant: target.variant,
						width,
						run,
						...metrics,
						errors,
					});
				} finally {
					await context.close();
				}
			}
		}
	}
	const median = (values: number[]) =>
		[...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
	const summary = variants.flatMap(({ variant }) =>
		[1365, 390].map((width) => {
			const group = samples.filter(
				(sample) => sample.width === width && sample.variant === variant,
			);
			return {
				variant,
				width,
				lcp: median(group.map((s) => s.lcp)),
				dcl: median(group.map((s) => s.dcl)),
				jsBytes: median(group.map((s) => s.jsBytes)),
				cssBytes: median(group.map((s) => s.cssBytes)),
				cls: median(group.map((s) => s.cls)),
			};
		}),
	);
	const report = {
		label: variants.length > 1 ? "paired-alternating" : "after-final-valid",
		url,
		variants,
		browser: browser.version(),
		readiness: "load + complete + no SSR islands + window.swup + networkidle",
		settings,
		samples,
		summary,
	};
	await fs.mkdir("docs/performance-20261203", { recursive: true });
	await fs.writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
	console.log(
		JSON.stringify(
			{ summary, errors: samples.flatMap((s) => s.errors) },
			null,
			2,
		),
	);
} finally {
	await browser.close();
}
