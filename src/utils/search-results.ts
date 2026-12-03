export type ResultLoader<T> = { data: () => Promise<T> };

/** One shared validity gate for typing, searches, pagination and unmount. */
export function createRequestGate() {
	let current = Symbol("search-request");
	return {
		invalidate: () => {
			current = Symbol("search-request");
			return current;
		},
		isCurrent: (request: symbol) => request === current,
	};
}

/**
 * Load one page atomically. Stop scheduling on failure or cancellation.
 * Abort cancels this batch promptly; Pagefind data() itself has no abort API,
 * so already-started underlying requests may still finish in the background.
 */
export async function loadResultPage<T>(
	items: ResultLoader<T>[],
	start: number,
	size: number,
	concurrency = 4,
	signal?: AbortSignal,
): Promise<T[]> {
	if (
		![start, size, concurrency].every(Number.isInteger) ||
		start < 0 ||
		size < 1 ||
		concurrency < 1
	) {
		throw new RangeError("Invalid result page bounds");
	}
	signal?.throwIfAborted();
	const page = items.slice(start, start + size);
	const results: T[] = new Array(page.length);
	if (page.length === 0) return results;
	let next = 0;
	let stopped = false;
	let rejectAbort: ((reason: unknown) => void) | undefined;
	const aborted = signal
		? new Promise<never>((_, reject) => {
				rejectAbort = reject;
			})
		: undefined;
	// data() may abort synchronously before a worker has attached its race.
	// Consume that rejection even when every worker exits without awaiting it.
	void aborted?.catch(() => {});
	const onAbort = () => {
		stopped = true;
		rejectAbort?.(signal?.reason);
	};
	signal?.addEventListener("abort", onAbort, { once: true });
	try {
		signal?.throwIfAborted();
		await Promise.all(
			Array.from({ length: Math.min(concurrency, page.length) }, async () => {
				while (!stopped && next < page.length) {
					const index = next++;
					try {
						const result = page[index].data();
						results[index] = aborted
							? await Promise.race([result, aborted])
							: await result;
					} catch (error) {
						stopped = true;
						signal?.throwIfAborted();
						throw error;
					}
				}
			}),
		);
		signal?.throwIfAborted();
		return results;
	} finally {
		signal?.removeEventListener("abort", onAbort);
	}
}
