---
title: Core modules
summary: >-
  A tour of the standard library you'll use every day: path and URL
  (and the path traversal bug), os, util, crypto, timers/promises,
  Buffer, process and its environment, parseArgs for CLIs, and the
  newer built-ins (sqlite, glob, styleText, zstd) that replace packages.
status: published
updated: '2026-12-06'
level: beginner
---

# Core modules

A file server returns user uploads by name:

```js
const file = path.join("/srv/uploads", req.query.name);
res.sendFile(file);
```

A request for `?name=../etc/passwd` gets `/srv/etc/passwd`. `path.join` does exactly what it says: it joins and normalises, and `..` is a perfectly valid segment. Nothing in `path` knows that `/srv/uploads` was meant to be a boundary. You have to check:

```js
const root = "/srv/uploads";
function safePath(name) {
  const p = path.resolve(root, name);
  if (!p.startsWith(root + path.sep)) throw new Error("outside root");
  return p;
}
safePath("a/b.png");        // /srv/uploads/a/b.png
safePath("../etc/passwd");  // throws
safePath("/etc/passwd");    // throws: resolve treats it as absolute
```

Node's standard library is large and mostly sharp-edged in this way: it does what you ask, precisely. This lesson tours the modules you'll use most. Import them with the `node:` prefix (`import path from "node:path"`), which makes it clear they're built in and can't be shadowed by an npm package.

## path and URL

| Function | Does |
|---|---|
| `path.join(...parts)` | Joins and normalises; `..` segments are applied |
| `path.resolve(...parts)` | Builds an absolute path, right to left, from the current directory |
| `path.parse(p)` | `{ root, dir, base, ext, name }`: `report.final.csv` → name `report.final`, ext `.csv` |
| `path.relative(from, to)` | The path from one to the other |

Use `path`, not string concatenation, so code works on Windows (`path.sep` is `\` there). In ES modules, the current file's folder is `import.meta.dirname` (Node 20.11).

For URLs, use the WHATWG `URL` class, global in Node and browsers: `new URL("../x", "https://a.com/b/c/d").href` is `https://a.com/b/x`. `URLSearchParams` parses query strings (`getAll("a")` for repeated keys), and `url.fileURLToPath` converts `file://` URLs, decoding `%20` and friends.

## process

![Diagram: the process object exposes argv for command-line arguments, env for configuration, signals such as SIGTERM through process.on, and exitCode for reporting success or failure](/diagrams/nodejs/core-modules.svg)

- `process.env` holds environment variables, always as strings. Load a `.env` file with `node --env-file=.env app.js` (Node 20.6), or `--env-file-if-exists` (22.9); no `dotenv` needed.
- `process.argv` is the command line; `process.exitCode = 1` sets the exit status without cutting off pending output, unlike `process.exit(1)`.
- `process.on("SIGTERM", ...)` lets a server shut down gracefully ([deployment](/learn/nodejs/deployment-cicd)).
- `process.memoryUsage()`, `process.cpuUsage()` and `process.hrtime.bigint()` give quick diagnostics.

## util

- `util.parseArgs` (18.3) parses CLI flags: `parseArgs({ args, options: { port: { type: "string", short: "p" }, verbose: { type: "boolean" } } })`.
- `util.promisify` turns a callback-style function into a promise-returning one; most core APIs already have promise versions (`node:fs/promises`, `node:timers/promises`, `node:dns/promises`, `node:stream/promises`).
- `util.styleText("red", "failed")` (20.12) colours terminal output and respects `NO_COLOR`; no `chalk` needed.
- `util.inspect` controls how objects print; `util.types` checks for promises, proxies and other internal types; `util.isDeepStrictEqual` compares structures.

## timers/promises

```js
import { setTimeout as sleep, setInterval } from "node:timers/promises";
await sleep(500);
for await (const _ of setInterval(1000)) {
  if (await poll()) break; // stops the interval too
}
```

Both accept `{ signal }` for cancellation.

## crypto

| Need | Use |
|---|---|
| A random ID | `crypto.randomUUID()` (also global in Node and browsers) |
| Random bytes, tokens | `crypto.randomBytes(32).toString("base64url")` |
| A hash (checksums, cache keys) | `createHash("sha256").update(data).digest("hex")` |
| Password storage | `scrypt` (or `argon2` from npm), async, with a salt; never a plain hash |
| Signing | `createHmac("sha256", key)`; compare with `crypto.timingSafeEqual` |
| Encryption | AES-256-GCM via `createCipheriv`, or Web Crypto (`crypto.subtle`), shared with browsers |

Async variants run on libuv's thread pool; the sync ones block the event loop ([what Node is](/learn/nodejs/what-is-nodejs)).

## Buffer

A `Buffer` is a `Uint8Array` subclass for raw bytes: file contents, network data, binary formats. Lengths are in bytes, not characters: `"héllo".length` is 5, `Buffer.from("héllo").length` is 6. `Buffer.from("aGk=", "base64").toString()` decodes Base64. [Streams and buffers](/learn/nodejs/streams-and-buffers) goes deeper.

## os

`os.availableParallelism()` (18.14) is the number of CPUs to size worker pools by, respecting CPU affinity. `os.tmpdir()`, `os.homedir()`, `os.EOL` and `os.platform()` cover portable scripts.

## Newer built-ins worth knowing

| Module | Replaces | Since |
|---|---|---|
| `node:sqlite` (`DatabaseSync`) | `better-sqlite3` for simple use | 22.5 |
| `fs.glob` / `fs/promises.glob` | `glob`, `fast-glob` | 22 |
| `node:zlib` zstd functions | zstd packages | 23.8 |
| `node:test` | Jest, Mocha for many projects | 18+ |
| `fetch`, `WebSocket` | `node-fetch`, `ws` client | 18, 22 |
| `structuredClone` | `lodash.clonedeep` | 17 |

`process.getBuiltinModule("node:fs")` (22.3) loads a core module from code that can't use `import`, such as a library that runs in several runtimes.

## Questions interviewers ask

- **Why use the `node:` prefix?** It marks built-in modules explicitly and can't be shadowed by npm packages.
- **How do you prevent path traversal?** Resolve the path and check it still starts with the allowed root plus a separator.
- **`path.join` versus `path.resolve`?** `join` concatenates and normalises; `resolve` produces an absolute path, starting from the current directory.
- **How do you load `.env` files without a package?** `node --env-file=.env`, or `process.loadEnvFile()`.
- **How should passwords be hashed in Node?** `scrypt` or argon2 with a salt, asynchronously; never a plain SHA hash.
- **Why does `Buffer.from(str).length` differ from `str.length`?** Buffer length counts UTF-8 bytes; string length counts UTF-16 code units.
- **How do you compare secrets safely?** `crypto.timingSafeEqual`, so timing doesn't leak how many bytes matched.
