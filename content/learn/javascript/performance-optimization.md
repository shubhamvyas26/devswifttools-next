---
title: Performance
summary: >-
  Making JavaScript apps fast where users notice: Core Web Vitals (LCP,
  INP, CLS), measuring before changing, long tasks and yielding, layout
  thrashing, shipping less JavaScript, network and caching, efficient
  algorithms and data structures, and Node-side performance basics.
status: published
updated: '2026-12-06'
level: advanced
---

# Performance

A list lets users expand all rows at once. Each row's height is set to match its content:

```js
for (const row of rows) {
  row.classList.add("expanded");         // write: changes layout
  row.style.height = row.scrollHeight + "px"; // read: needs up-to-date layout
}
```

With 500 rows, clicking "expand all" freezes the page for over a second. Each `scrollHeight` read forces the browser to recalculate the layout of the whole page, because the previous line changed it. Five hundred writes interleaved with five hundred reads means five hundred full layouts. This is **layout thrashing**. Batch the reads and the writes:

```js
for (const row of rows) row.classList.add("expanded");     // all writes
const heights = rows.map(row => row.scrollHeight);         // one layout, all reads
rows.forEach((row, i) => (row.style.height = heights[i] + "px")); // all writes
```

One layout instead of five hundred. Performance problems in JavaScript are rarely about the speed of the language itself. They're about doing work at the wrong time, doing it too often, or shipping and running more code than needed.

## Measure what users feel

Google's **Core Web Vitals** are the standard user-centred metrics:

| Metric | Measures | Good |
|---|---|---|
| **LCP**, Largest Contentful Paint | When the main content appears | ≤ 2.5 s |
| **INP**, Interaction to Next Paint | How quickly the page responds to clicks, taps and keys | ≤ 200 ms |
| **CLS**, Cumulative Layout Shift | How much content jumps around while loading | ≤ 0.1 |

Measure in the lab with Chrome DevTools' Performance panel and Lighthouse, and in the field with real-user monitoring (the `web-vitals` library sends them to your analytics). Field data matters more: your laptop and fast network are not your users'.

For code-level timing, `performance.now()` gives high-resolution timestamps, and `performance.mark()` with `performance.measure()` puts named spans into the DevTools timeline. Profile before changing anything; intuition about what's slow is usually wrong.

## Keep the main thread free

![Diagram: a 300 millisecond task blocks the main thread so a click waits until it finishes; splitting the work into chunks that yield with scheduler.yield lets the click run between chunks](/diagrams/javascript/performance-optimization.svg)

The main thread runs your JavaScript, handles input and renders, one at a time ([event loop](/learn/javascript/event-loop-and-call-stack)). Any task over 50 ms is a **long task** and delays the next interaction, which is what INP measures.

- **Break up long work** and yield between chunks with `scheduler.yield()` or `setTimeout`.
- **Move heavy computation to a Web Worker**: parsing large files, image processing, search indexing.
- **Debounce** handlers for rapid input such as typing and resizing ([higher-order functions](/learn/javascript/higher-order-functions)).
- **Do visual updates in `requestAnimationFrame`**, and animate `transform` and `opacity`, which the compositor handles without layout.
- **Render less**: virtualise long lists so only visible rows exist in the DOM.

## Ship less JavaScript

Every kilobyte of JavaScript must be downloaded, parsed, compiled and executed, which costs far more on a mid-range phone than on a developer machine.

- **Code-split** with dynamic `import()` so each route loads only its own code ([modules](/learn/javascript/modules)).
- **Check what you ship** with a bundle analyser. One date library or icon set imported wholesale can outweigh your own code.
- **Prefer the platform**: `Intl` for formatting, `fetch`, native `<dialog>`, CSS for animations, `structuredClone`, Temporal.
- **Use ES modules and named imports**, so bundlers can remove unused code.
- **Load third-party scripts** (analytics, chat widgets) with `async`/`defer`, or after the page is interactive.

## Network and caching

- Serve compressed (Brotli or gzip) assets over HTTP/2 or HTTP/3.
- Cache static files long-term with content hashes in their names, and `Cache-Control: max-age=31536000, immutable`.
- `<link rel="preload">` the hero image and critical fonts; `preconnect` to third-party origins you'll need.
- Size images correctly, use modern formats (AVIF, WebP), lazy-load below-the-fold images with `loading="lazy"`, and always set `width` and `height` to avoid layout shifts.

## Algorithms and data structures still matter

The engine is fast, but it can't fix a quadratic algorithm:

| Slow | Faster |
|---|---|
| `array.includes(x)` inside a loop (O(n²)) | Build a `Set` once, then `set.has(x)` |
| `array.find` by ID repeatedly | A `Map` keyed by ID |
| String concatenation in a huge loop | Collect parts in an array and `join` |
| Re-sorting on every render | Sort once, or memoise |
| Deep-cloning large state on every change | Structural sharing: copy only the changed path |

Write code engines like: consistent object shapes, stable types, no `delete` on hot objects ([engines](/learn/javascript/javascript-engines)). And keep memory flat, since garbage collection work grows with live heap size ([memory](/learn/javascript/memory-management)).

## On the server

In Node, the same single thread serves every request, so CPU-heavy work in a handler delays everyone. Use streaming instead of buffering large payloads, worker threads for CPU-bound tasks, connection pooling for databases, and caching for repeated work. Profile with `node --cpu-prof` or `--inspect`, and load-test before guessing. The [Node.js course](/learn/nodejs) covers this in depth.

## Questions interviewers ask

- **What are the Core Web Vitals?** LCP (loading), INP (responsiveness) and CLS (visual stability).
- **What is layout thrashing?** Interleaving DOM writes with layout reads, forcing repeated synchronous layouts; batch reads and writes.
- **What is a long task and why does it matter?** A main-thread task over 50 ms; it delays input handling and hurts INP.
- **How do you reduce JavaScript bundle size?** Code splitting, tree shaking, removing heavy dependencies, and using platform APIs.
- **When would you use a Web Worker?** For CPU-heavy work that would otherwise block the main thread.
- **Why does `array.includes` in a loop get slow?** It's O(n) per call, making the loop O(n²); use a `Set`.
- **How do you prevent layout shift from images?** Set explicit `width` and `height` (or `aspect-ratio`).
