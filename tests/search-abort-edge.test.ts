import assert from "node:assert/strict";
import test from "node:test";
import { loadResultPage } from "../src/utils/search-results";

test("synchronous abort inside data preserves its reason and handles late rejection", async () => {
	const controller = new AbortController();
	const reason = new Error("cancelled during data invocation");
	let calls = 0;
	await assert.rejects(
		loadResultPage(
			[
				{
					data: () => {
						calls++;
						controller.abort(reason);
						return Promise.reject(new Error("late fragment rejection"));
					},
				},
				{ data: async () => ++calls },
			],
			0,
			2,
			4,
			controller.signal,
		),
		(error) => error === reason,
	);
	assert.equal(calls, 1);
});

test("a synchronous data exception stops later workers", async () => {
	let calls = 0;
	const error = new Error("synchronous loader failure");
	await assert.rejects(
		loadResultPage(
			[
				{
					data: () => {
						calls++;
						throw error;
					},
				},
				{ data: async () => ++calls },
			],
			0,
			2,
		),
		(caught) => caught === error,
	);
	assert.equal(calls, 1);
});

test("an empty page installs no abort listener", async (context) => {
	const signal = new AbortController().signal;
	const add = context.mock.method(signal, "addEventListener");
	assert.deepEqual(await loadResultPage([], 0, 20, 4, signal), []);
	assert.equal(add.mock.callCount(), 0);
});

for (const outcome of ["success", "failure", "abort"] as const) {
	test(`abort listener is removed after ${outcome}`, async (context) => {
		const controller = new AbortController();
		const add = context.mock.method(controller.signal, "addEventListener");
		const remove = context.mock.method(
			controller.signal,
			"removeEventListener",
		);
		const error = new Error(outcome);
		const pending = loadResultPage(
			[
				{
					data: () =>
						outcome === "success"
							? Promise.resolve(1)
							: outcome === "failure"
								? Promise.reject(error)
								: new Promise<number>(() => {}),
				},
			],
			0,
			1,
			4,
			controller.signal,
		);
		if (outcome === "success") assert.deepEqual(await pending, [1]);
		else {
			const rejected = assert.rejects(pending, (reason) => reason === error);
			if (outcome === "abort") controller.abort(error);
			await rejected;
		}
		assert.equal(add.mock.callCount(), 1);
		assert.equal(remove.mock.callCount(), 1);
		assert.equal(add.mock.calls[0].arguments[0], "abort");
		assert.equal(
			remove.mock.calls[0].arguments[1],
			add.mock.calls[0].arguments[1],
		);
	});
}
