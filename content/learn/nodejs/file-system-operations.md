---
title: Working with files
summary: >-
  The fs module done right: promise APIs, reading and writing whole
  files versus streams, atomic writes with rename, recursive mkdir and
  readdir, glob, file handles and await using, watching files, the
  check-then-act race, permissions, and the thread pool underneath.
status: published
updated: '2026-12-06'
level: beginner
---

# Working with files

An app saves its settings by writing a JSON file:

```js
await writeFile("settings.json", JSON.stringify(settings));
```

The machine loses power halfway through a write, or the disk fills up, and on the next start `settings.json` is empty or cut off. `JSON.parse` throws, and the app won't start. `writeFile` truncates the file first and then writes; any interruption in between leaves a partial file.

The fix is the standard **atomic write**: write a temporary file next to it, then rename it over the original. On the same filesystem, `rename` replaces the file in one step, so readers see either the old file or the new one, never half of one:

```js
const tmp = `${file}.${process.pid}.tmp`;
await writeFile(tmp, JSON.stringify(settings));
await rename(tmp, file);
```

For data that must survive a power cut, also `fsync` the file before renaming (open it with `fs.promises.open` and call `filehandle.sync()`). Libraries such as `write-file-atomic` package this.

## Use the promise API

```js
import { readFile, writeFile, mkdir, readdir, rm, stat } from "node:fs/promises";
```

| Task | Call |
|---|---|
| Read a small file | `await readFile(path, "utf8")` |
| Write or replace | `await writeFile(path, data)`; append with `appendFile` |
| Create nested folders | `await mkdir(dir, { recursive: true })` (no error if it exists) |
| List a folder tree | `await readdir(dir, { recursive: true })` (Node 20.1) |
| Find files by pattern | `for await (const f of glob("src/**/*.ts"))` (Node 22) |
| Delete a folder tree | `await rm(dir, { recursive: true, force: true })` |
| Copy a tree | `await cp(src, dest, { recursive: true })` |
| Information | `await stat(path)`: size, times, `isFile()`, `isDirectory()` |

The callback API (`fs.readFile(path, cb)`) and the sync API (`fs.readFileSync`) do the same jobs. Sync calls block the event loop: fine at startup and in CLI scripts, never in request handlers.

## Whole files or streams

`readFile` loads everything into memory. For files that may be large, logs, uploads, exports, use streams (`createReadStream`, `createWriteStream`) so memory stays constant ([streams](/learn/nodejs/streams-and-buffers)). To read a text file line by line:

```js
import { createInterface } from "node:readline";
for await (const line of createInterface({ input: createReadStream("app.log") })) {
  // one line at a time
}
```

## File handles

For several operations on one file, open a **file handle**. It must be closed, or the process slowly runs out of file descriptors (`EMFILE: too many open files`). `await using` (Node 24+) closes it automatically:

```js
{
  await using fh = await open("data.bin", "r");
  const { bytesRead } = await fh.read(buffer, 0, 1024, 0);
} // closed here, even on error
```

## Don't check, then act

```js
if (existsSync(path)) {        // the file exists now…
  const data = await readFile(path); // …but may be gone by now
}
```

Between the check and the use, another process can delete, create or replace the file. This "time-of-check to time-of-use" race is also a security hole when permissions are involved. Instead, just try the operation and handle the error:

```js
try {
  return await readFile(path, "utf8");
} catch (err) {
  if (err.code === "ENOENT") return defaults;
  throw err;
}
```

Use the `wx` flag (`writeFile(path, data, { flag: "wx" })`) to create a file only if it doesn't exist, atomically.

![Sequence diagram: process A checks that a file does not exist, process B creates it in between, then A writes and overwrites B's file; opening with the wx flag makes the check and the create one atomic step that fails with EEXIST](/diagrams/nodejs/file-system-operations.svg)

## Common error codes

| Code | Means |
|---|---|
| `ENOENT` | No such file or directory |
| `EEXIST` | Already exists |
| `EACCES`, `EPERM` | Permission denied |
| `EISDIR`, `ENOTDIR` | Expected a file and got a folder, or the reverse |
| `EMFILE` | Too many open files: something isn't closing handles |
| `ENOSPC` | Disk full |

## Watching files

`fs.watch(path, { recursive: true })` reports changes, and `fs.promises.watch` gives an async iterator. Events differ between operating systems and can arrive more than once, so debounce them and re-read the file instead of trusting the event details. `node --watch` covers the common "restart on change" case without any code.

## Under the hood

File operations run on libuv's thread pool (four threads by default), so thousands of concurrent file operations queue up behind each other and can delay DNS lookups and crypto too ([architecture](/learn/nodejs/nodejs-architecture-deep-dive)). Limit concurrency for bulk file work.

Paths from users must be validated against a root directory before use ([core modules](/learn/nodejs/core-modules)). With the permission model (`node --permission --allow-fs-read=./data`, stable since 23.5), Node itself refuses file access outside the allowed paths with `ERR_ACCESS_DENIED`.

## Questions interviewers ask

- **How do you write a file atomically?** Write to a temporary file in the same folder, then `rename` it over the original.
- **`readFile` or `createReadStream`?** `readFile` for small files; streams when size is large or unknown.
- **Why avoid `existsSync` before reading?** The file can change between check and use; try the operation and handle `ENOENT`.
- **What does `EMFILE` mean?** Too many open file descriptors, usually from handles that are never closed.
- **Why are `*Sync` fs calls bad in servers?** They block the event loop for every request.
- **Where do fs operations run?** On libuv's thread pool.
- **How do you create nested directories?** `mkdir(dir, { recursive: true })`.
