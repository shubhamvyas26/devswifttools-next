---
title: How browsers render pages
summary: >-
  What happens between receiving HTML and showing pixels: the DOM and CSSOM,
  render-blocking resources, script loading, layout and paint, and the
  practical fixes that make pages load and respond faster.
status: published
updated: '2026-12-11'
level: beginner
---

# How browsers render pages

A marketing site's largest image is optimised, compressed and served from a CDN, yet the page's Largest Contentful Paint is 4.8 seconds on phones. The waterfall shows why: the browser can't start rendering until three render-blocking stylesheets and a synchronous analytics script in the `<head>` have downloaded, and it only discovers the hero image late, because it's set as a CSS background.

Fast pages come less from making files smaller than from understanding what the browser has to wait for. Once you know the steps from bytes to pixels, the fixes are usually small changes to markup.

## From bytes to pixels

![Flowchart: HTML is parsed into the DOM as it streams in; CSS becomes the CSSOM and blocks rendering until loaded; style works out which rules apply to each element; layout computes sizes and positions, which is expensive to redo; paint and composite produce pixels, with layers on the GPU](/diagrams/web-render/pipeline.svg)

1. **Parse HTML into the DOM** as bytes arrive. The parser's **preload scanner** looks ahead for images, scripts and stylesheets to fetch early.
2. **Parse CSS into the CSSOM.** CSS is **render-blocking**: the browser won't paint until the stylesheets in `<head>` are loaded, to avoid a flash of unstyled content.
3. **Style**: match CSS rules to elements.
4. **Layout**: compute every element's size and position.
5. **Paint and composite**: draw pixels into layers, and let the GPU combine them.

After the first render, changes re-run part of this pipeline. Changing `transform` or `opacity` only needs compositing (cheap, smooth animations). Changing sizes or content triggers layout again. Reading a layout value such as `offsetHeight` right after changing styles, in a loop, forces repeated layouts (**layout thrashing**), a common cause of janky pages.

## How script tags affect parsing

![Flowchart: a script in the head can be a plain script, which blocks parsing; defer or type=module, which runs after parsing, in order; or async, which runs on arrival, in any order](/diagrams/web-render/scripts.svg)

A plain `<script src>` stops the HTML parser until the script downloads and runs, because the script might change the document. So:

- Use **`defer`** (or `type="module"`, which defers by default) for your application code: it downloads in parallel and runs in order after parsing.
- Use **`async`** for independent scripts like analytics, which can run whenever they arrive.
- Long-running JavaScript on the main thread blocks everything, including responding to clicks, which is what the **INP** metric measures. Break up long tasks, yield to the browser (`scheduler.yield()` where supported), and move heavy work to Web Workers.

## Practical fixes

- **Make the main content discoverable early**: use a real `<img>` for the hero image with `fetchpriority="high"`, not a CSS background, and don't lazy-load it. Lazy-load images below the fold (`loading="lazy"`).
- **Inline critical CSS** for above-the-fold content, and load the rest without blocking. Keep the total CSS small.
- **Preconnect** to critical third-party origins (`<link rel="preconnect">`) and **preload** late-discovered critical resources such as fonts.
- **Fonts**: self-host, subset, use `font-display: swap`, and preload the one or two that matter.
- **Reserve space** for images, ads and embeds with `width`, `height` or `aspect-ratio`, so content doesn't jump (CLS).
- **Images**: modern formats (AVIF, WebP), responsive `srcset`, and correct sizes.
- **Ship less JavaScript**: every kilobyte must be downloaded, parsed and executed, which costs far more on a mid-range phone than on your laptop.

Check with Lighthouse and the DevTools Performance panel, and confirm with real-user data (Core Web Vitals) from actual visitors.

## Questions interviewers ask

- **What is the critical rendering path?** The steps from HTML, CSS and JS to the first pixels: DOM, CSSOM, style, layout and paint.
- **Why is CSS render-blocking?** The browser waits for stylesheets so it doesn't paint unstyled content.
- **defer versus async?** Both download in parallel. Defer runs after parsing in order. Async runs on arrival in any order.
- **What is layout thrashing?** Alternating style writes and layout reads, forcing repeated layout calculations.
- **Which CSS properties animate cheaply?** `transform` and `opacity`, which only need compositing.
- **How would you improve LCP?** Make the main content load early: discoverable, high priority, not lazy, with no render-blocking resources ahead of it.
