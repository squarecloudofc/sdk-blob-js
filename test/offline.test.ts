import assert from "node:assert/strict";
import {
	SquareCloudBlob,
	SquareCloudBlobError,
	type Stats,
} from "../src/index.ts";

// Offline checks against a stubbed fetch. Run with: pnpm test (no API key needed)

type Call = { method: string; url: URL; body: unknown };
let calls: Call[] = [];

function stub(handler: (call: Call) => [number, unknown]) {
	calls = [];
	globalThis.fetch = async (input, init) => {
		const call = {
			method: init?.method ?? "GET",
			url: new URL(String(input)),
			body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
		};
		calls.push(call);
		const [status, json] = handler(call);
		return new Response(JSON.stringify(json), { status });
	};
}

// Backoff waits are recorded and skipped
const delays: number[] = [];
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = ((fn: () => void, ms: number) => {
	delays.push(ms);
	return realSetTimeout(fn, 0);
}) as typeof setTimeout;

const ok = (response?: unknown) =>
	[200, { status: "success", response }] as [number, unknown];
const blob = new SquareCloudBlob("key", { maxRetries: 2 });

// Booleans go as "true"/"false" (false is meaningful), metadata as JSON, undefined dropped
stub(() => ok({ id: "pub/1/a.txt", size: 600 }));
await blob.put(new Uint8Array(600), {
	name: "a",
	private: false,
	metadata: { k: "v" },
	prefix: undefined,
	filename: "a.txt",
});
const query = calls[0].url.searchParams;
assert.equal(query.get("private"), "false");
assert.equal(query.get("metadata"), '{"k":"v"}');
assert.equal(query.has("prefix"), false);
assert.equal(query.has("filename"), false);
assert.equal(((calls[0].body as FormData).get("file") as File).name, "a.txt");

// 503 is retried, then succeeds
let attempt = 0;
stub(() =>
	attempt++ === 0
		? [503, { status: "error", code: "PUBLIC_STORAGE_UNAVAILABLE" }]
		: ok({ id: "x" }),
);
assert.deepEqual(await blob.info("x"), { id: "x" });
assert.equal(calls.length, 2);

// Any 429 is final, including the deprecated RATE_LIMIT
for (const code of ["RATE_LIMITED", "RATE_LIMIT"]) {
	stub(() => [429, { status: "error", code }]);
	await assert.rejects(blob.info("x"), { status: 429, code });
	assert.equal(calls.length, 1);
}

// 5xx is not retried on a non-idempotent call
stub(() => [500, { status: "error", code: "COPY_FAILED" }]);
await assert.rejects(blob.copy("a", { name: "b" }), { code: "COPY_FAILED" });
assert.equal(calls.length, 1);

// STORAGE_UNAVAILABLE (the storage breaker): retried on GET, then thrown with its code; never on POST
const storageDown = () =>
	[503, { status: "error", code: "STORAGE_UNAVAILABLE" }] as [number, unknown];
stub(storageDown);
await assert.rejects(blob.info("x"), (error) => {
	assert.ok(error instanceof SquareCloudBlobError);
	assert.equal(error.status, 503);
	assert.equal(error.code, "STORAGE_UNAVAILABLE");
	return true;
});
assert.equal(calls.length, 3);
stub(storageDown);
await assert.rejects(blob.put(new Uint8Array(600), { name: "a" }), {
	code: "STORAGE_UNAVAILABLE",
});
assert.equal(calls.length, 1);

// Network errors: retried on GET up to maxRetries, never on POST
const offline = () => {
	throw new TypeError("fetch failed");
};
stub(offline);
await assert.rejects(blob.stats(), { message: "fetch failed" });
assert.equal(calls.length, 3);
stub(offline);
await assert.rejects(blob.copy("a", { name: "b" }), {
	message: "fetch failed",
});
assert.equal(calls.length, 1);

// A body cut off mid-read is a network error: retried on GET, not an UNKNOWN_ERROR
let cut = 0;
globalThis.fetch = async () => {
	if (cut++ > 0) return new Response(JSON.stringify(ok({ id: "x" })[1]));
	const body = new ReadableStream({
		start(controller) {
			controller.enqueue(new TextEncoder().encode('{"status":"succ'));
			controller.error(new TypeError("terminated"));
		},
	});
	return new Response(body);
};
assert.deepEqual(await blob.info("x"), { id: "x" });
assert.equal(cut, 2);

// Backoff: min(8 s, 500 ms * 2^n) * U(0.5, 1.0)
const random = Math.random;
for (const [r, factor] of [
	[0, 0.5],
	[1, 1],
]) {
	Math.random = () => r;
	delays.length = 0;
	stub(() => [503, { status: "error", code: "PUBLIC_STORAGE_UNAVAILABLE" }]);
	await assert.rejects(new SquareCloudBlob("key", { maxRetries: 6 }).stats());
	assert.deepEqual(
		delays,
		[500, 1000, 2000, 4000, 8000, 8000].map((ms) => ms * factor),
	);
}
Math.random = random;

// 4xx is never retried; extra fields and status are exposed
stub(() => [
	400,
	{
		status: "error",
		code: "INVALID_RULE_PREFIX",
		message: "bad",
		prefix: "a/",
	},
]);
await assert.rejects(blob.rules.set([{ prefix: "a/" }]), (error) => {
	assert.ok(error instanceof SquareCloudBlobError);
	assert.equal(error.status, 400);
	assert.equal(error.code, "INVALID_RULE_PREFIX");
	assert.equal(error.message, "bad");
	assert.deepEqual(error.extra, { prefix: "a/" });
	assert.equal(error.isUpgradeRequired(), false);
	return true;
});
assert.equal(calls.length, 1);

// stats() passes `downloads` through as the service sends it (tsc checks the field names)
const downloads: Stats["downloads"] = {
	bytes: 1024,
	count: 3,
	limit_bytes: 2_000_000_000,
	limit_count: 25_000,
	resets_at: "2026-12-11T00:00:00.000Z",
};
stub(() => ok({ downloads }));
assert.deepEqual((await blob.stats()).downloads, downloads);

// Non-JSON error page: the SDK explains it, since the service sent no message
globalThis.fetch = async () => new Response("<html>", { status: 403 });
await assert.rejects(blob.stats(), {
	code: "UNKNOWN_ERROR",
	status: 403,
	message: /^Blob Storage answered HTTP 403 without an error code/,
});

// A path that cannot be opened names the path and keeps the original error
await assert.rejects(blob.put("./missing-file.png", { name: "a" }), (error) => {
	assert.ok(error instanceof Error);
	assert.match(
		error.message,
		/^Cannot open the file "\.\/missing-file\.png"\./,
	);
	assert.ok(error.cause);
	return true;
});

// Chunked: > 90 MB opens, sends every part once, completes without ETags
const big = new Blob([new Uint8Array(100 * 1024 * 1024)]);
const chunk = {
	min_size: 5242880,
	max_size: 33554432,
	max_parts: 2048,
	max_object_size: 0,
};
stub(({ method }) =>
	method === "POST"
		? ok({ upload: "h", id: "prv/1/f.bin", chunk })
		: ok({ id: "prv/1/f.bin", parts: 7 }),
);
const result = await blob.put(big, { name: "f" });
assert.equal(result.parts, 7);
assert.equal(calls[0].url.searchParams.get("filename"), "blob");
const parts = calls
	.filter((c) => c.method === "PUT")
	.map((c) => Number(c.url.searchParams.get("part")))
	.sort((a, b) => a - b);
assert.deepEqual(parts, [1, 2, 3, 4, 5, 6, 7]); // 16 MiB parts
assert.deepEqual(calls.at(-1)?.body, { upload: "h" });
assert.equal(calls.at(-1)?.method, "PATCH");
// No existence check unless overwrite is false
assert.equal(
	calls.some((c) => c.method === "GET"),
	false,
);

// Chunked: a part is retried on network errors, 5xx and TOO_MANY_CONCURRENT_CHUNKS
const tries: Record<string, number> = {};
stub(({ method, url }) => {
	const part = url.searchParams.get("part") ?? "";
	tries[part] = (tries[part] ?? 0) + 1;
	if (method === "POST") return ok({ upload: "h", id: "x", chunk });
	if (part === "3" && tries[part] === 1) offline();
	if (part === "3" && tries[part] === 2)
		return [500, { status: "error", code: "UPLOAD_FAILED" }];
	return ok({ id: "x", parts: 7 });
});
assert.equal((await blob.put(big, { name: "f" })).parts, 7);
assert.equal(tries["3"], 3);
// Each attempt re-sends the whole part (a Blob, readable again)
const resent = calls.filter((c) => c.url.searchParams.get("part") === "3");
for (const { body } of resent) {
	assert.ok(body instanceof Blob);
	assert.equal((await body.arrayBuffer()).byteLength, 16 * 1024 * 1024);
}

for (const k in tries) delete tries[k];
stub(({ method, url }) => {
	const part = url.searchParams.get("part") ?? "";
	tries[part] = (tries[part] ?? 0) + 1;
	if (method === "POST") return ok({ upload: "h", id: "x", chunk });
	if (part === "2" && tries[part] === 1)
		return [429, { status: "error", code: "TOO_MANY_CONCURRENT_CHUNKS" }];
	return ok({ id: "x", parts: 7 });
});
assert.equal((await blob.put(big, { name: "f" })).parts, 7);
assert.equal(tries["2"], 2);

// Chunked: the answer to a part is lost while the service still stores it, so
// the part is refused as busy for longer than maxRetries covers
let copies = 0;
stub(({ method, url }) => {
	if (method === "POST") return ok({ upload: "h", id: "x", chunk });
	if (url.searchParams.get("part") !== "2") return ok({ id: "x", parts: 7 });
	copies++;
	if (copies === 1) offline();
	return copies <= 7
		? [429, { status: "error", code: "TOO_MANY_CONCURRENT_CHUNKS" }]
		: ok();
});
assert.equal((await blob.put(big, { name: "f" })).parts, 7);
assert.equal(copies, 8);

// ...but not forever: past the 2 minutes the service can hold a part, it aborts
const busy = [429, { status: "error", code: "TOO_MANY_CONCURRENT_CHUNKS" }];
const alwaysBusy = ({ method, url }: Call) =>
	method === "POST"
		? ok({ upload: "h", id: "x", chunk })
		: url.searchParams.get("part") === "2"
			? (busy as [number, unknown])
			: ok();
delays.length = 0;
stub(alwaysBusy);
await assert.rejects(blob.put(big, { name: "f" }), {
	code: "TOO_MANY_CONCURRENT_CHUNKS",
});
const waited = delays.reduce((sum, ms) => sum + ms, 0);
assert.ok(waited >= 120_000 && waited <= 128_000, `waited ${waited} ms`);
assert.equal(calls.at(-1)?.method, "DELETE");

// ...and maxRetries: 0 still turns every retry off
stub(alwaysBusy);
await assert.rejects(
	new SquareCloudBlob("key", { maxRetries: 0 }).put(big, { name: "f" }),
	{ code: "TOO_MANY_CONCURRENT_CHUNKS" },
);
assert.equal(
	calls.filter((c) => c.url.searchParams.get("part") === "2").length,
	1,
);

// Chunked: a failed part aborts the upload
stub(({ method, url }) =>
	method === "POST"
		? ok({ upload: "h", id: "x", chunk })
		: method === "PUT" && url.searchParams.get("part") === "3"
			? [400, { status: "error", code: "EMPTY_CHUNK" }]
			: ok(),
);
await assert.rejects(blob.put(big, { name: "f" }), { code: "EMPTY_CHUNK" });
assert.equal(calls.at(-1)?.method, "DELETE");
assert.equal(
	calls.some((c) => c.method === "PATCH"),
	false,
);

// Chunked with overwrite: false: a taken name fails before any part is sent, and the upload is aborted
stub(({ method }) =>
	method === "POST"
		? ok({ upload: "h", id: "pub/1/f.bin", chunk })
		: ok({ id: "pub/1/f.bin" }),
);
await assert.rejects(blob.put(big, { name: "f", overwrite: false }), {
	status: 409,
	code: "OBJECT_ALREADY_EXISTS",
});
assert.deepEqual(
	calls.map((c) => c.method),
	["POST", "GET", "DELETE"],
);
assert.equal(calls[0].url.searchParams.get("overwrite"), "false");
assert.equal(calls[1].url.pathname, "/v1/objects/info");
assert.equal(calls[1].url.searchParams.get("object"), "pub/1/f.bin");
assert.deepEqual(calls[2].body, { upload: "h" });

// ...a free name uploads the parts, and a 409 at complete (taken meanwhile) aborts and throws it
stub(({ method }) =>
	method === "POST"
		? ok({ upload: "h", id: "pub/1/f.bin", chunk })
		: method === "GET"
			? [404, { status: "error", code: "OBJECT_NOT_FOUND" }]
			: method === "PATCH"
				? [409, { status: "error", code: "OBJECT_ALREADY_EXISTS" }]
				: ok(),
);
await assert.rejects(blob.put(big, { name: "f", overwrite: false }), {
	status: 409,
	code: "OBJECT_ALREADY_EXISTS",
});
assert.equal(calls.filter((c) => c.method === "PUT").length, 7);
assert.deepEqual(
	calls.slice(-2).map((c) => c.method),
	["PATCH", "DELETE"],
);

// ...an upload token cannot call info(), so it skips the check instead of spending a request
stub(({ method }) =>
	method === "POST" ? ok({ upload: "h", id: "pub/1/f.bin", chunk }) : ok(),
);
await new SquareCloudBlob("squp_test").put(big, {
	name: "f",
	overwrite: false,
});
assert.equal(
	calls.some((c) => c.method === "GET"),
	false,
);

// ...a 429 from info() aborts before any part (they would all be sent, then refused at complete)
stub(({ method }) =>
	method === "POST"
		? ok({ upload: "h", id: "pub/1/f.bin", chunk })
		: method === "GET"
			? [429, { status: "error", code: "RATE_LIMITED" }]
			: ok(),
);
await assert.rejects(blob.put(big, { name: "f", overwrite: false }), {
	status: 429,
	code: "RATE_LIMITED",
});
assert.deepEqual(
	calls.map((c) => c.method),
	["POST", "GET", "DELETE"],
);

// ...a random hash in the name (private, security_hash) cannot collide: no check. An expiry
// suffix is per minute, not random, so expire alone is still checked.
for (const [options, checked] of [
	[{ private: true }, false],
	[{ security_hash: true }, false],
	[{ expire: "30d" }, true],
] as const) {
	stub(({ method }) =>
		method === "POST"
			? ok({ upload: "h", id: "pub/1/f.bin", chunk })
			: method === "GET"
				? [404, { status: "error", code: "OBJECT_NOT_FOUND" }]
				: ok(),
	);
	await blob.put(big, { name: "f", overwrite: false, ...options });
	assert.equal(
		calls.some((c) => c.method === "GET"),
		checked,
	);
}

// Chunked: the abort waits for the parts still in flight (none lands after it)
const events: string[] = [];
let releasePart2 = () => {};
const part2 = new Promise<void>((resolve) => {
	releasePart2 = resolve;
});
globalThis.fetch = async (input, init) => {
	const part = new URL(String(input)).searchParams.get("part");
	const method = init?.method ?? "GET";
	events.push(`${method} ${part ?? ""}`.trim());
	if (method === "POST") return Response.json(ok({ upload: "h", chunk })[1]);
	if (part === "2") {
		await part2;
		events.push("part 2 done");
	}
	if (part === "3") {
		realSetTimeout(releasePart2, 50);
		return Response.json(
			{ status: "error", code: "EMPTY_CHUNK" },
			{ status: 400 },
		);
	}
	return Response.json(ok()[1]);
};
await assert.rejects(blob.put(big, { name: "f" }), { code: "EMPTY_CHUNK" });
assert.deepEqual(events.slice(-2), ["part 2 done", "DELETE"]);

// A one-id batch delete is normalized to the batch shape
stub(() => [404, { status: "error", code: "OBJECT_NOT_FOUND" }]);
assert.deepEqual(await blob.delete(["a"]), {
	deleted: [],
	not_found: ["a"],
	failed: [],
});
await assert.rejects(blob.delete("a"), { code: "OBJECT_NOT_FOUND" });
// ...a storage failure or a lost race lands in `failed`, as in a real batch
stub(() => [500, { status: "error", code: "DELETE_FAILED" }]);
assert.deepEqual(await blob.delete(["a"]), {
	deleted: [],
	not_found: [],
	failed: [{ id: "a", code: "DELETE_FAILED" }],
});
// ...and any other refusal still throws
stub(() => [401, { status: "error", code: "PERMISSION_DENIED" }]);
await assert.rejects(blob.delete(["a"]), { code: "PERMISSION_DENIED" });

// list() follows the cursor
stub(({ url }) =>
	url.searchParams.get("cursor")
		? ok({ objects: [{ id: "b" }] })
		: ok({ objects: [{ id: "a" }], continuationToken: "c1" }),
);
const ids: string[] = [];
for await (const object of blob.list()) ids.push(object.id);
assert.deepEqual(ids, ["a", "b"]);

// S3 credentials are fetched once
stub(() => ok({ access_key_id: "k" }));
await blob.s3Credentials();
await blob.s3Credentials();
assert.equal(calls.length, 1);

console.log("All offline checks passed");
