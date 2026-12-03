import type {} from "../../src/global";

declare global {
	interface Window {
		__loads: number;
		__fragmentCalls: number[];
		__queryCalls: number;
		__sentinel: string;
		__pending: Record<string, () => void>;
		__performanceMetrics: { lcp: number; cls: number };
	}
	interface LayoutShift extends PerformanceEntry {
		value: number;
		hadRecentInput: boolean;
	}
}
