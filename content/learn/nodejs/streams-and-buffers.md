---
title: Streams and buffers
summary: >-
  Processing data piece by piece instead of all at once: Buffers,
  readable, writable, duplex and transform streams, backpressure,
  pipeline instead of pipe, async iteration and stream helpers, object
  mode, and web streams, with memory measured on a real file.
status: published
updated: '2026-12-06'
level: intermediate
---

# Streams and buffers

An endpoint compresses log files for download:

```js
const data = await readFile(path);
res.end(gzipSync(data));
```

For a 200 MB log, the process's memory jumps to about 250 MB for one request: the whole file, then the whole compressed output, both in memory. Ten concurrent downloads, and the container is killed for running out of memory. Rewritten with streams:

```js
await pipeline(createReadStream(path), createGzip(), res);
```

The same file peaked at 86 MB of resident memory, most of it Node's own baseline, and that figure doesn't grow with file size. Data flows through in 64 KB chunks: read a chunk, compress it, send it, repeat. Streams are how Node handles data larger than memory, or data that arrives over time, such as network requests.

## Buffers

A `Buffer` is a fixed-size chunk of raw bytes, a subclass of `Uint8Array`, allocated outside V8's heap.

```js
const b = Buffer.from("héllo");   // 6 bytes in UTF-8
b.toString("base64");             // encodings: utf8, hex, base64, base64url, latin1
Buffer.alloc(16);                 // zero-filled
Buffer.concat([a, b]);
```

`Buffer.allocUnsafe(n)` skips zeroing for speed and may contain old memory; only use it if you overwrite every byte. Watch for chunk boundaries: a multi-byte UTF-8 character can be split across two chunks, so decode text streams with `setEncoding("utf8")` or a `TextDecoderStream` rather than `chunk.toString()`.

## Four kinds of stream

| Type | Is | Examples |
|---|---|---|
| **Readable** | A source | `fs.createReadStream`, an HTTP request on the server, `process.stdin` |
| **Writable** | A destination | `fs.createWriteStream`, an HTTP response, `process.stdout` |
| **Duplex** | Both, independently | A TCP socket |
| **Transform** | A duplex whose output is computed from its input | `zlib.createGzip()`, `crypto.createHash` stream, a CSV parser |

Streams emit events (`data`, `end`, `error`, `finish`, `close`) and are [event emitters](/learn/nodejs/events-and-eventemitter), but you rarely need the events directly.

## Backpressure

![Flowchart: a fast readable file stream writes into a slow writable network stream; when the writable's buffer passes highWaterMark, write returns false and the source pauses; when the buffer empties, drain fires and the source resumes](/diagrams/nodejs/streams-and-buffers.svg)

If the source is faster than the destination, say a fast disk feeding a slow client, data has to wait somewhere. Each stream has a buffer limit, its `highWaterMark` (64 KB for file streams, 16 objects in object mode). `writable.write(chunk)` returns `false` when the buffer is over that limit; the producer should then stop and wait for the `drain` event.

Ignoring that return value buffers everything in memory, the same problem streams were meant to solve. `pipeline` handles it for you, which is the main reason to use it.

## pipeline, not pipe

```js
import { pipeline } from "node:stream/promises";

await pipeline(
  createReadStream("access.log"),
  countLines,                  // your Transform
  createGzip(),
  createWriteStream("access.log.gz"),
);
```

`pipeline` connects the streams, manages backpressure, and if **any** stream fails, destroys all of them and rejects with the error. The older `readable.pipe(writable)` doesn't forward errors: when the source fails (a missing file, say), the destination is left open and never closed, which leaks file descriptors or leaves HTTP responses hanging. Use `pipeline` everywhere; it also accepts `{ signal }` for cancellation.

## Writing a transform

```js
import { Transform } from "node:stream";

const upper = new Transform({
  transform(chunk, encoding, callback) {
    callback(null, chunk.toString().toUpperCase());
  },
});
```

Often you don't need a class: `pipeline` accepts **async generator functions** as steps:

```js
await pipeline(
  createReadStream("users.ndjson"),
  split2(),                                       // one line per chunk
  async function* (lines) {
    for await (const line of lines) {
      const user = JSON.parse(line);
      if (user.active) yield JSON.stringify(user) + "\n";
    }
  },
  createWriteStream("active.ndjson"),
);
```

## Consuming streams

Readable streams are async iterables, and have array-like helpers:

```js
for await (const chunk of req) { /* … */ }

const evens = await Readable.from([1, 2, 3, 4])
  .filter(x => x % 2 === 0)
  .map(x => x * 10)
  .toArray(); // [20, 40]
```

For a whole request body you do want in memory (a small JSON payload), `await text(req)` or `json(req)` from `node:stream/consumers` collects it. Enforce a size limit first.

**Object mode** streams carry JavaScript values instead of bytes: database rows, parsed records. `Readable.from(iterable)` creates one from any iterable or async iterable.

## Web streams

Node also implements the browser's **web streams** (`ReadableStream`, `WritableStream`, `TransformStream`), used by `fetch`: `response.body` is a web `ReadableStream`. Convert between the two with `Readable.fromWeb(webStream)` and `Readable.toWeb(nodeStream)`. Node streams are still the norm in Node's own APIs; web streams matter for code shared with browsers and edge runtimes.

## Questions interviewers ask

- **Why use streams instead of reading a whole file?** Constant memory regardless of size, and processing starts before all data arrives.
- **What are the four stream types?** Readable, writable, duplex and transform.
- **What is backpressure?** A slow consumer signalling the producer to pause: `write()` returns `false` until `drain`.
- **Why prefer `pipeline` over `.pipe()`?** It propagates errors, destroys every stream on failure, and handles backpressure.
- **What is `highWaterMark`?** The buffer threshold at which a stream signals backpressure: 64 KB for file streams by default.
- **What is a Buffer?** A fixed-size byte array outside the V8 heap, for binary data.
- **How do you avoid corrupting multi-byte characters across chunks?** Decode with `setEncoding` or `TextDecoder` streaming, not `chunk.toString()`.
