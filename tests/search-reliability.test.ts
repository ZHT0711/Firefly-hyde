import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { loadResultPage } from "../src/utils/search-results";

test("fragment failure stops scheduling the rest of a page", async () => {
	const calls: number[] = [];
	const release: (() => void)[] = [];
	const failure = new Error("fragment unavailable");
	const items = Array.from({ length: 20 }, (_, index) => ({
		data: () => {
			calls.push(index);
			if (index === 0) return Promise.reject(failure);
			if (index < 4)
				return new Promise<number>((resolve) =>
					release.push(() => resolve(index)),
				);
			return Promise.resolve(index);
		},
	}));
	await assert.rejects(
		loadResultPage(items, 0, 20),
		(error) => error === failure,
	);
	for (const finish of release) finish();
	await setImmediate();
	assert.deepEqual(calls, [0, 1, 2, 3]);
});

test("aborting a pending page rejects promptly and starts no more fragments", async () => {
	const controller = new AbortController();
	const release: (() => void)[] = [];
	const calls: number[] = [];
	const reason = new Error("superseded query");
	const items = Array.from({ length: 20 }, (_, index) => ({
		data: () => {
			calls.push(index);
			return index < 4
				? new Promise<number>((resolve) => release.push(() => resolve(index)))
				: Promise.resolve(index);
		},
	}));
	let settled = false;
	const outcome = loadResultPage(items, 0, 20, 4, controller.signal).then(
		(value) => {
			settled = true;
			return value;
		},
		(error: unknown) => {
			settled = true;
			return error;
		},
	);
	controller.abort(reason);
	try {
		await setImmediate();
		assert.equal(
			settled,
			true,
			"cancellation must not wait for the non-cancellable underlying data promises",
		);
		assert.equal(await outcome, reason);
	} finally {
		for (const finish of release) finish();
		await outcome;
	}
	await setImmediate();
	assert.deepEqual(calls, [0, 1, 2, 3]);
});

test("an already-aborted page does not invoke data at all", async () => {
	const controller = new AbortController();
	controller.abort();
	let calls = 0;
	await assert.rejects(
		loadResultPage([{ data: async () => ++calls }], 0, 1, 4, controller.signal),
		{ name: "AbortError" },
	);
	assert.equal(calls, 0);
});
