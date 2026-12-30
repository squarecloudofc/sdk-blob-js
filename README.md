<p align="center">
  <a href="https://squarecloud.app/en/blob"><img alt="Square Cloud Blob Storage SDK for JavaScript" src="https://cdn.squarecloud.app/png/github/cover/sdk-blob.png" width="100%"></a>
</p>

<h1 align="center">Square Cloud Blob Storage SDK for JavaScript</h1>

<p align="center"><code>@squarecloud/blob</code> is the official client for <a href="https://squarecloud.app/en/blob">Square Cloud Blob Storage</a>, an S3-compatible object storage. Upload, list, share and delete files from Node.js and the browser, in JavaScript or TypeScript.</p>

<div align="center">
  <a href="https://www.npmjs.com/package/@squarecloud/blob"><img alt="npm Version" src="https://img.shields.io/npm/v/@squarecloud/blob"></a>
  <img alt="License" src="https://img.shields.io/npm/l/@squarecloud/blob">
  <img alt="Downloads" src="https://img.shields.io/npm/dw/@squarecloud/blob">
</div>

- It has **zero runtime dependencies** and weighs about 9 KB (3 KB gzipped), as ESM and CommonJS. `@aws-sdk/client-s3` is an optional peer that only `s3()` loads, so bundlers such as webpack, esbuild, Vite and Metro build without it.
- It runs on **Node.js 20+ and in browsers**, since it only needs `fetch`, `FormData` and `Blob`. File paths need Node.js, so a browser uploads with an [upload token](#uploading-from-the-browser).
- It covers **every Blob Storage endpoint** plus the **S3 gateway**.
- Files above 90 MiB are uploaded in **parallel parts**, up to 10 GiB, and file paths are streamed from disk.
- Every refusal from Blob Storage throws **one error type**, `SquareCloudBlobError`.

<table>
<tr>
<td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/tile/cloud-dark.png"><img alt="A cloud that takes an upload" src="https://cdn.squarecloud.app/png/github/tile/cloud-light.png" width="100%"></picture><br><b>Upload</b><br>From Node.js and from the browser.</td>
<td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/tile/parts-dark.png"><img alt="The parts of a large file" src="https://cdn.squarecloud.app/png/github/tile/parts-light.png" width="100%"></picture><br><b>Large files</b><br>Parallel parts, up to 10 GiB.</td>
<td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/tile/linkReady-dark.png"><img alt="A link" src="https://cdn.squarecloud.app/png/github/tile/linkReady-light.png" width="100%"></picture><br><b>Share</b><br>Public addresses and links that expire.</td>
</tr>
<tr>
<td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/tile/rules-dark.png"><img alt="A folder and what its rules keep" src="https://cdn.squarecloud.app/png/github/tile/rules-light.png" width="100%"></picture><br><b>Rules</b><br>Files that expire on their own.</td>
<td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/tile/s3-dark.png"><img alt="A terminal with an S3 client" src="https://cdn.squarecloud.app/png/github/tile/s3-light.png" width="100%"></picture><br><b>S3 gateway</b><br>Works with the tools you already use.</td>
<td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/tile/network-dark.png"><img alt="A world map" src="https://cdn.squarecloud.app/png/github/tile/network-light.png" width="100%"></picture><br><b>On a global CDN</b><br>Close to every visitor, with no egress fees.</td>
</tr>
</table>

[Documentation](https://docs.squarecloud.app/en/sdks/blob/client) · [Releases](https://github.com/squarecloudofc/sdk-blob-js/releases)

To manage applications and databases, use the Square Cloud API SDKs: [JavaScript and TypeScript](https://github.com/squarecloudofc/sdk-api-js) · [Python](https://github.com/squarecloudofc/sdk-api-py) · [Go](https://github.com/squarecloudofc/sdk-api-go). From the terminal, the [CLI](https://github.com/squarecloudofc/cli) has `squarecloud blob`. To serve your files on your own domain, see [Blob Proxy](https://github.com/squarecloud-education/blobproxy-web).

**On this page:** [Installation](#installation) · [API key](#api-key) · [Quick start](#quick-start) · [Configuration](#configuration) · [API](#api) · [Usage](#usage) · [Errors](#errors) · [Retries, timeouts and rate limits](#retries-timeouts-and-rate-limits) · [Development](#development)

## Installation

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/install-dark.png"><img alt="One command installs the SDK" src="https://cdn.squarecloud.app/png/github/band/install-light.png" width="100%"></picture></p>

```bash
npm install @squarecloud/blob
yarn add @squarecloud/blob
pnpm add @squarecloud/blob
bun add @squarecloud/blob
```

The SDK requires Node.js 20 or newer. To use `s3()`, also install `@aws-sdk/client-s3`.

## API key

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/key-dark.png"><img alt="An API key, its scopes and what it can reach" src="https://cdn.squarecloud.app/png/github/band/key-light.png" width="100%"></picture></p>

Create an API key in the [Square Cloud dashboard](https://squarecloud.app/account/security). Blob Storage reads two scopes. `blob:read` covers listing, object details, download links, stats, rules and the share list, and `blob:write` covers everything that writes. Copying, moving, sharing and making a private object public need both, and `s3Credentials()` takes either. A key without the scope a call needs gets `403 MISSING_SCOPE`, and a key restricted to specific applications gets `403 RESOURCE_NOT_ALLOWED`.

Blob Storage needs an active plan. Without one, every call fails with `401 PERMISSION_DENIED`, reads and deletes included, the S3 gateway refuses every operation, and the account's temporary and share links stop working. When an account has had no active plan for 30 days or more, its files are deleted, and deleted files cannot be recovered.

Never ship the API key to a browser. Mint a short-lived **upload token** (`squp_...`) on your server instead. An upload token can only upload, and every other method fails with `403 UPLOAD_TOKEN_NOT_ALLOWED`. See [Uploading from the browser](#uploading-from-the-browser). Minting a token can fail with `403 PERMISSION_DENIED` when the credential cannot mint tokens, and with `403 UPGRADE_REQUIRED` for an option your plan lacks.

## Quick start

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/blobquick-dark.png"><img alt="Your code uploads a file and gets its address" src="https://cdn.squarecloud.app/png/github/band/blobquick-light.png" width="100%"></picture></p>

```js
import { SquareCloudBlob } from "@squarecloud/blob";

const blob = new SquareCloudBlob(process.env.SQUARECLOUD_API_KEY);

const { id, url } = await blob.put("./photo.png", {
  name: "photo",
  prefix: "avatars",
});
console.log(id, url);

for await (const object of blob.list({ prefix: "avatars/" })) {
  console.log(object.id, object.size);
}
```

CommonJS works too, with `const { SquareCloudBlob } = require("@squarecloud/blob");`.

## Configuration

```js
new SquareCloudBlob(credential, { maxRetries: 2 });
```

| Option | Default | Notes |
|---|---|---|
| `credential` (1st argument) | required | An API key, or an upload token that can only call `put()`. |
| `maxRetries` | `2` | How many times a failed read or chunked part is sent again. Only network errors and `5xx` are retried, and never a `429` except `TOO_MANY_CONCURRENT_CHUNKS` on a part, which has its own limit of about 2 minutes. `0` turns retries off. See [Retries, timeouts and rate limits](#retries-timeouts-and-rate-limits). |

The SDK sends every call to `https://blob.squarecloud.app` with the global `fetch`, so a browser page with a Content Security Policy must allow that origin in `connect-src`. Options and results use the API's own field names. Most are snake_case, such as `security_hash`, `expires_at` and `max_downloads`, and a few are not, such as `continuationToken`. The [API reference](https://docs.squarecloud.app/en/blob-reference/authentication) therefore applies as it is.

## API

| Group | Methods |
|---|---|
| `blob` | `put(file, options)`, `list(options)` (async iterator), `listPage(options)`, `info(id)`, `downloadUrl(id, options)`, `update(ids, changes)`, `copy(source, destination, { overwrite, move })`, `move(source, destination, { overwrite })`, `delete(ids)`, `stats()`, `s3Credentials()`, `s3()` |
| `blob.shares` | `create(object, options)`, `list()`, `revoke(id)` |
| `blob.rules` | `get()`, `set(rules)` |
| `blob.uploadTokens` | `create(options)` |

Every method returns plain data, except `s3()`, which returns an `S3Client`. The package also exports `SquareCloudBlobError`, the `BlobErrorCode` union, and the option and result types, such as `PutOptions`, `PutResult`, `ListedObject`, `ObjectInfo`, `Share` and `Rule`.

## Usage

### Object ids

An object's `id`, such as `pub/<owner>/avatars/photo.png`, is opaque. Store it as returned, and never build or parse it. **Making an object public or private, or changing its expiration, changes its id**, so always replace your stored id with the one a call returns. Use the `url` of a response instead of building URLs. A private object has `url: null`, and [`downloadUrl()`](#object-details-and-download-links) gives you a link to it.

### Uploading

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/blobparts-dark.png"><img alt="A large file goes up in parallel parts" src="https://cdn.squarecloud.app/png/github/band/blobparts-light.png" width="100%"></picture></p>

```js
const { id, url } = await blob.put("path/to/photo.png", {
  name: "photo", // without extension: ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$
  prefix: "avatars", // optional, up to 8 segments
  private: false, // a private object always gets a security hash
  security_hash: true, // appends _<hash> to the name
  expire: "30d", // "30", "30d" or "168h", from 7 to 1825 days
  overwrite: false, // fails with OBJECT_ALREADY_EXISTS if the name is taken
});
```

`put()` takes a file path in Node.js, a `Blob` or `File`, or bytes as a `Uint8Array`, `Buffer` or `ArrayBuffer`. A path is opened with `fs.openAsBlob` and streamed from disk, never read into memory. The extension comes from `filename`, then from the path's basename or the `File`'s name. Bytes and a plain `Blob` have no name, so pass `filename`, such as `"data.json"`, when you upload them. `mime_type` only picks the extension when the file name has none. The service derives the Content-Type from the extension, and it serves `html`, `svg` and `xml` as `application/octet-stream`.

The other options are `disposition`, `auto_download`, `cache_control`, `metadata` and `checksum_sha256`. `metadata` needs a Pro or Enterprise plan and takes up to 5 keys. With `checksum_sha256`, a file that does not match fails with `CHECKSUM_MISMATCH`, and nothing is stored. When `private`, `expire` or `cache_control` is omitted, the [rule](#rules) for the prefix decides.

`cache_control` takes `"immutable"`, `"max-age=<seconds>"` from 60 to 31536000, or `"no-cache"` on Enterprise. Outside Enterprise, a `max-age` under 1 day is raised to 86400 seconds without an error. A public object without a setting of its own is cached for 1 year (`public, max-age=31536000`), and a name with a security hash is cached as immutable.

> [!WARNING]
> Overwriting a public object under the same name refreshes the CDN, but a browser that already downloaded the file can keep the old one for as long as its cache allows, which is **1 year by default**. For a file you replace in place, set a shorter `cache_control`, or upload with `security_hash: true` and store the new URL.

An upload that does not fit your storage limit fails with `403 STORAGE_QUOTA_EXCEEDED`. The limit is the storage your plan includes, plus the overage cap when overage is on. Delete objects, or turn on overage in the dashboard. [`stats()`](#account-stats) reports both.

A file must be at least 512 bytes. A file above exactly 90 MiB goes through a chunked upload automatically. The SDK sends it in 16 MiB parts, 6 at a time, up to 10 GiB, and a rule, an upload token's `max_size` or your storage limit can lower that size. If the chunked upload fails, the parts in flight finish and the SDK aborts the upload. An account can have at most 32 chunked uploads open at once. A chunked upload does not check `checksum_sha256`.

A chunked upload respects `overwrite: false`. The SDK checks the name with `info()` before it sends any part, which costs one request from the account's [rate limit](#retries-timeouts-and-rate-limits). If the object exists, the SDK aborts the upload and throws `409 OBJECT_ALREADY_EXISTS`. A `429` from `info()` aborts it too, because the service would refuse to complete it. The service checks the name again on completion, and on that `409` the SDK aborts the upload, which frees its slot and discards the parts. Without `blob:read`, or on any other `info()` failure, only the check on completion applies. There is no early check with an upload token, nor with `private: true` or `security_hash: true`, because their random hash keeps the name from being taken.

### Uploading from the browser

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/browser-dark.png"><img alt="The browser uploads with a short-lived token" src="https://cdn.squarecloud.app/png/github/band/browser-light.png" width="100%"></picture></p>

Mint a token on your server and upload with it in the browser, so the API key never leaves your server.

```js
// Server
const { token } = await blob.uploadTokens.create({
  prefix: "avatars/",
  security_hash: true, // always on unless the token fixes `name`
  max_size: 5 * 1024 * 1024,
  allowed_extensions: ["png", "jpg"],
});

// Browser
const upload = new SquareCloudBlob(token);
const { url } = await upload.put(input.files[0], { name: "avatar" });
```

The token fixes every option it was minted with. It alone decides whether its upload can replace an object, and only a token with a fixed `name` and `security_hash: false` can, so `overwrite` has no effect with a token. A token lives `expires_in` seconds, from 60 to 3600 with a default of 900, and allows `max_uses` uploads, from 1 to 100 with a default of 1. After its last use it fails with `UPLOAD_TOKEN_USED`. Chunked uploads work with a token too. Revoking or regenerating the API key that minted a token stops the token.

### Listing

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/listing-dark.png"><img alt="The files of a folder, page by page" src="https://cdn.squarecloud.app/png/github/band/listing-light.png" width="100%"></picture></p>

```js
// Every object, following the cursor (the order is not guaranteed)
for await (const object of blob.list({ prefix: "avatars/" })) {
  console.log(object.id, object.url);
}

// A single page, with folders
const { objects, folders, continuationToken } = await blob.listPage({
  delimiter: "/",
});
```

The filters are `prefix`, `delimiter: "/"`, which adds `folders`, `private`, and `limit`, from 1 to 1000 with a default of 1000. `listPage()` also takes `cursor`. Pass the previous page's `continuationToken`, which is absent on the last page.

### Object details and download links

```js
const info = await blob.info(id); // size, content type, headers, metadata, expiration

const { url, expires_at } = await blob.downloadUrl(id, { expires: 3600 });
```

A public object returns its permanent URL on the global edge CDN, with `expires_at: null`. A private object, or a call with `disposition` or `filename`, returns a temporary link that lives `expires` seconds, from 60 to 86400 with a default of 3600. A temporary link cannot be revoked on its own. It stops working early when the API key that created it is revoked, regenerated or expires, when the session that created it logs out, and when the object is overwritten, moved, deleted, or made public or private. For links that you can revoke one by one, protect with a password or cap by downloads, use [shares](#shares). Downloads through temporary and share links count toward the [daily download limit](#retries-timeouts-and-rate-limits), and public URLs do not.

### Updating objects

`update()` changes the visibility, expiration, cache, disposition or metadata of one object or of up to 50. The result is always an array, and each item reports its own success:

```js
const [result] = await blob.update(id, { private: true, expire: null });

if (result.ok) {
  id = result.id; // the id changed
} else {
  console.log(result.code);
}
```

`null` removes a setting, except that `cache_control: null` returns a public object to the 1-year default. For `metadata`, `{ key: null }` removes one key, and `null` removes all of them. An item with the code `OBJECT_BUSY` was being changed by another request at the same moment, so try it again.

### Copying, moving and renaming

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/moving-dark.png"><img alt="A file moves from one folder to another" src="https://cdn.squarecloud.app/png/github/band/moving-light.png" width="100%"></picture></p>

```js
await blob.copy(id, { name: "photo_copy", prefix: "archive" }); // counts toward your quota
await blob.move(id, { name: "renamed" }); // does not
```

`name` has no extension, because the destination keeps the source's. The destination also takes `prefix`, `private`, `security_hash` and `expire`. Without `prefix`, the object lands at the root, not in the source's folder. Without `expire`, it keeps the source's expiration, and `null` removes it. Pass `{ overwrite: true }` to replace an existing object. `copy()` also takes `{ move: true }`, which is what `move()` sends.

A copy that does not fit your storage limit fails with `403 STORAGE_QUOTA_EXCEEDED`. A copy or a move fails with `409 OBJECT_BUSY` when another request is changing the object at the same moment, so try it again. The rules of the destination prefix, such as `extensions` and `max_size`, apply as they do to an upload.

### Deleting

Deletion is immediate and permanent. There is no trash.

```js
await blob.delete(id); // throws OBJECT_NOT_FOUND if missing

const { deleted, not_found, failed } = await blob.delete([id1, id2]); // up to 100
```

An array never throws for a missing object. It reports the id in `not_found` instead. An id in `failed` may still exist, so try it again. Its code is `OBJECT_BUSY` when another request was deleting or replacing the object at the same moment, and another code when storage failed. A single `delete(id)` reports both cases as `500 DELETE_FAILED`.

When you delete, overwrite or make private a public object, the CDN usually drops the old content within about 60 seconds. A copy that was opened with query parameters, such as `?v=2`, may stay on the CDN until its cache time ends, which is 1 year by default.

### Shares

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/shares-dark.png"><img alt="A link with a deadline for the person you choose" src="https://cdn.squarecloud.app/png/github/band/shares-light.png" width="100%"></picture></p>

```js
const share = await blob.shares.create(id, {
  expires_in: 86400, // seconds, from 60 to 2592000 (default 86400)
  max_downloads: 10, // from 1 to 10000
  password: "secret123", // 8 to 128 characters, Pro and Enterprise
});

const shares = await blob.shares.list();
await blob.shares.revoke(share.id);
```

> [!WARNING]
> If `share.object_is_public` is `true`, the link redirects to the object's permanent public URL, so the password, download cap and expiration **do not protect the file**. Make the object private first with `blob.update(id, { private: true })`.

A share link stops working when its object is moved, deleted, overwritten, or made public or private. It also stops when the API key that created it is revoked, regenerated or expires, and when the session that created it logs out. An account can have up to 1000 active share links, and `list()` leaves out the ones that stopped working, which no longer count.

### Rules

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/rules-dark.png"><img alt="A rule removes old files on its own" src="https://cdn.squarecloud.app/png/github/band/rules-light.png" width="100%"></picture></p>

A rule sets defaults and limits for one prefix, with `private`, `expire`, `max_size`, `extensions`, `cache_control` and `delete_after_days`. `set()` replaces the whole list and returns it. Pro allows up to 10 rules, Enterprise up to 20, and every other plan up to 5.

```js
const rules = await blob.rules.get();

await blob.rules.set([
  { prefix: "tmp/", delete_after_days: 7 }, // deletion starts 24 h after saving
  { prefix: "avatars/", max_size: 5 * 1024 * 1024, extensions: ["png", "jpg"] },
]);
```

### S3

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/s3-dark.png"><img alt="Your S3 client talks to Blob Storage" src="https://cdn.squarecloud.app/png/github/band/s3-light.png" width="100%"></picture></p>

The S3-compatible gateway works with any S3 client. With `@aws-sdk/client-s3` installed, `blob.s3()` returns a ready client. Use it on a server only, because the S3 key pair comes from an API key, which never goes to a browser.

```js
import { ListObjectsV2Command } from "@aws-sdk/client-s3";

const s3 = await blob.s3();
await s3.send(new ListObjectsV2Command({ Bucket: "public" }));
```

The gateway has two buckets, `public` and `private`. To set up another client, call `blob.s3Credentials()`. It returns the key pair, the `endpoint`, which is `https://s3-blob.squarecloud.app`, the `region`, which is `auto`, the buckets, and what the pair can access. Configure the client with path-style addressing. The pair needs an API key, so an upload token gets `UPLOAD_TOKEN_NOT_ALLOWED`. The SDK fetches the pair once per client, and the pair stops working when the API key is revoked or regenerated. A `PutObject` of up to 100 MiB is stored as one object, so its `ETag` is the MD5 of the content. `GetObject` counts toward the account's [daily download limit](#retries-timeouts-and-rate-limits), and past it the gateway answers `403 AccessDenied` until 00:00 UTC.

### Account stats

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/stats-dark.png"><img alt="What your account stores" src="https://cdn.squarecloud.app/png/github/band/stats-light.png" width="100%"></picture></p>

```js
const stats = await blob.stats();

console.log(stats.usage.objects); // total objects
console.log(stats.usage.storage); // storage used, in bytes
console.log(stats.overage.limit); // what uploads can reach, in bytes
console.log(stats.downloads.bytes, stats.downloads.limit_bytes); // downloaded today, and the daily limit
```

Sizes are in bytes and prices in BRL. The service caches stats for up to 60 seconds.

| Field | Contents |
|---|---|
| `usage` | `objects` and `storage`. |
| `plan` | `included`, the storage your plan includes, and `legacy`, your previous quota (`included`, `until`) while it lasts, or `null`. |
| `overage` | `enabled`, `cap`, `suspended`, `limit`, which is what uploads can reach, and `max_gb`, the highest cap your plan allows, where `0` means no overage and `null` means no ceiling. |
| `billing` | `extraStorage`, `billable`, `storagePrice`, `objectsPrice`, `totalEstimate`, `pricePerGB`, `tierGB`, `tierPricePerGB` and `minimum`. |
| `month` | `days`, `average_storage` and `daily`, one `{ day, storage, billable }` per day of this month so far, in UTC. |
| `downloads` | Today's downloads against the [daily download limit](#retries-timeouts-and-rate-limits): `bytes`, `count`, `limit_bytes`, `limit_count` and `resets_at`, the next 00:00 UTC. |

Overage lets your storage grow past what your plan includes, up to the cap, and bills the difference. You turn it on and off in the dashboard, not through the SDK. With overage on, `billing.totalEstimate` projects what this month's overage will cost. It leaves out `billing.minimum`, which applies to the whole usage invoice, and overage is billed on your plan's cycle.

## Errors

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/errors-dark.png"><img alt="One error type, with its code and message" src="https://cdn.squarecloud.app/png/github/band/errors-light.png" width="100%"></picture></p>

Every refusal from Blob Storage throws a `SquareCloudBlobError` with these fields:

- `status` is the HTTP status.
- `code` is the error code, such as `OBJECT_NOT_FOUND` or `RATE_LIMITED`, typed as `BlobErrorCode`.
- `message` is the service's explanation. When the service sends none, it is the code.
- `extra` holds any other fields of the error body, such as `prefix` on a rule error.
- `isUpgradeRequired()` returns `true` for `UPGRADE_REQUIRED`, the code of every plan refusal. The message says which limit or feature your plan lacks. An account without an active plan gets `401 PERMISSION_DENIED` instead, for which it returns `false`.

```js
import { SquareCloudBlobError } from "@squarecloud/blob";

try {
  await blob.shares.create(id, { password: "secret123" });
} catch (error) {
  if (error instanceof SquareCloudBlobError && error.isUpgradeRequired()) {
    console.error(error.message); // your plan lacks this feature or limit
  }
}
```

- A response without an error code, such as an error page from a proxy or any other non-JSON body, throws `UNKNOWN_ERROR` with the real `status` and a message that explains it. A `2xx` without `status: "success"` also throws.
- A request that gets no complete response is **not** wrapped. A DNS failure, a reset connection or a body cut off mid-read throws the `fetch` error itself, after the retries on reads and chunked parts.
- In Node.js, an upload path that cannot be opened throws a plain `Error` that names the path, with the original error in `cause`. Outside Node.js, any path throws a plain `Error` that asks for a `Blob`, a `File` or bytes instead.
- When `@aws-sdk/client-s3` cannot be loaded, `s3()` throws a plain `Error` that says how to install it.
- A batch `update()` or `delete()` reports per-object failures in its result instead of throwing.

## Retries, timeouts and rate limits

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://cdn.squarecloud.app/png/github/band/retries-dark.png"><img alt="A call that waits, tries again and works" src="https://cdn.squarecloud.app/png/github/band/retries-light.png" width="100%"></picture></p>

- **Retries:** the SDK only retries what is safe to repeat. Network errors and `5xx` are retried on reads (list, info, download links, stats, rules, the share list and S3 credentials) and on chunked upload parts, because each part number can be sent again. A call is retried up to `maxRetries` times, 2 by default, with exponential backoff. The wait is `min(8 s, 500 ms·2ⁿ)`, and jitter keeps 50 to 100 % of it. The API sends `Retry-After` only when an operation passes its own limit, and the SDK does not read it. Every other call gets one attempt, including simple uploads, starting and completing a chunked upload, `update()`, `copy()`, `move()`, `delete()`, `rules.set()`, token and share creation, and share revocation. A `429` is never retried, and neither is any other `4xx`. The one exception is `TOO_MANY_CONCURRENT_CHUNKS` on a chunked part. The service stores nothing of a refused part, so the SDK sends it again for about 2 minutes, which is how long the service can take to finish an earlier copy of the part. These tries do not count toward `maxRetries`, except that `0` turns them off too, and each refusal still counts toward the limit of 60 parts per 10 seconds. The SDK sends 6 parts at a time, which is the service's limit for parts in flight, so large uploads that run at the same time on one account wait for each other.
- **Storage outages:** `503 STORAGE_UNAVAILABLE` means storage is briefly unreachable, and the service refuses object calls in windows of about 10 seconds. Reads and chunked parts retry it within `maxRetries`, which may not outlast the window, since the default 2 retries take under 2 seconds. Other calls get one attempt. When it still fails, try again after about 10 seconds. A chunked upload refused this way when it completes is aborted like any other failure, so run the whole `put()` again after about 10 seconds. A temporary link or an S3 `GetObject` also answers `503` when storage cannot read that one object at the moment or does not start sending it within 20 seconds. Try it again later.
- **Timeouts:** there is no client timeout and no way to cancel a call. A request lasts as long as `fetch` waits.
- **Rate limits:** every call with an API key also counts against the account-wide limit shared with `api.squarecloud.app`. That limit depends on the plan, starting at 30 calls a minute on the smallest one. Going over it is `429 RATE_LIMITED` and blocks the account for 30 minutes. An IP that sends more than 30 API keys of unknown accounts in a minute gets the same code for 5 minutes, and a valid key sent from it can be refused too. Uploads up to 90 MiB and chunked upload parts skip the account-wide limit. An upload token has its own limit of 60 requests a minute, and going over it blocks the token for 5 minutes. On top of that, each operation has its own limit per account, or per upload token for uploads made with one, and going over it is `429 RATE_LIMITED` for one full window:

| Operation | Limit |
|---|---|
| Upload up to 90 MiB | 5/s on Hobby and 10/s on Standard (no limit per second on Pro and Enterprise), and 4 at a time per account. Past 4, `429 TOO_MANY_CONCURRENT_UPLOADS`. |
| Chunked upload | 5 per 10 s to start and to complete, 60 parts per 10 s, 10 aborts per 10 s |
| List | 30 per 30 s |
| Info | 60/min |
| Download link | 60/min |
| Update | 50 objects per 10 s |
| Copy and move | 10 per 10 s |
| Delete | 1000 objects per 10 s |
| Rules (set) | 10/min |
| Stats | 20/min |
| Upload tokens (create) | 120/min |
| Shares | 30/min to create, 20/min to list |
| S3 credentials | 10/h |
| Reads through S3 and temporary links | One limit per account and minute for S3 `GetObject` and `HeadObject` and for temporary links. It grows with the number of objects you store, up to a ceiling that is higher on bigger plans. |
| Other S3 requests (per 10 s) | Hobby 100, Standard 200, Pro 400, Enterprise 600, plus 20 copies and 2000 deleted keys |
| S3 transfers | 64 downloads and 64 uploads at a time, or 256 each on Enterprise. Past that, a download waits a few seconds for its turn before `SlowDown`, and an upload gets `SlowDown` at once. |
| Temporary links (visitors) | 60/min per IP, and 64 downloads at a time across the account's links, or 256 on Enterprise |
| Share links (visitors) | 300/min per link to a public object, 60/min per link to a private one |
| Daily downloads | Per UTC day, a number of downloads and an amount of data, which is a multiple of what the account stores and never under 1 GB. Both are larger on bigger plans, and `stats().downloads` reports them with today's use. S3 `GetObject` and temporary and share links count, and public URLs on the CDN never do. |

A link past its limit answers a plain `429` page, not a JSON error. Past the daily download limit, the S3 gateway answers `403 AccessDenied` and links answer `429` with `Retry-After`, the seconds until 00:00 UTC. The download that crosses the limit is still served, a refused download does not count, and bytes a download did not send are given back.

## Development

```bash
pnpm install
pnpm lint    # biome check --write .
pnpm test    # offline: fetch is stubbed, no API key needed
pnpm build   # lib/ (ESM + CJS + d.ts)
```

The tests run the TypeScript sources directly, so they need a Node.js version with type stripping, which is 22.18 or newer. The live suite runs a round trip against the real API and reads the key from `.env`:

```bash
echo "SQUARECLOUD_API_KEY=..." > .env
pnpm test:live   # node --env-file=.env test/live.test.ts
```

> **Warning:** the live suite uploads, reads and deletes a real object (`sdk-test/sdk_live_test_<hash>.txt`) on the key's account, which needs an active plan. It fails without `.env`, and it never runs in CI.

## Contributing

Issues and pull requests are welcome at [squarecloudofc/sdk-blob-js](https://github.com/squarecloudofc/sdk-blob-js).

## License

MIT, see [LICENSE](LICENSE).

## Authors

Maintained by [Square Cloud](https://squarecloud.app).

Contributors:

- João Otávio Stivi ([@JoaoOtavioS](https://github.com/JoaoOtavioS))
- João Gabriel Tonaco ([@joaotonaco](https://github.com/joaotonaco))

<p align="center">
  <a href="https://squarecloud.app/en/signup"><img alt="Square Cloud: all-in-one cloud hosting. Applications, databases, storage, network and AI in one place" src="https://cdn.squarecloud.app/png/github/cover/footer-en.png" width="100%"></a>
</p>
