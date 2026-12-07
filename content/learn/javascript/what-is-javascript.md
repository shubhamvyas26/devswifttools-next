---
title: What JavaScript is
summary: >-
  JavaScript the language versus the places it runs: engines, browsers and
  server runtimes, how ECMAScript is standardised every year through
  TC39's stages, scripts versus modules, strict mode, and how to run code
  as you follow this course.
status: published
updated: '2026-12-06'
level: beginner
---

# What JavaScript is

A developer copies a helper from a front-end project into a Node.js script and runs it:

```text
ReferenceError: document is not defined
```

The code is valid JavaScript. It just assumed it was running in a browser. `document`, `window` and `fetch` buttons on a page aren't part of the JavaScript *language*; they're things a browser gives the language. Node gives it different things: `process`, the file system, network servers.

That split, between the language and the environment hosting it, explains most of the confusion beginners have about JavaScript. This lesson sorts it out, along with how the language itself changes every year.

## The language and its hosts

![Diagram: the same ECMAScript core, with syntax, objects, promises and modules, runs inside different hosts: the browser adds the DOM, fetch and events; Node.js adds fs, http and process; Deno and Bun add their own APIs](/diagrams/javascript/what-is-javascript.svg)

| Part | What it is | Examples |
|---|---|---|
| **ECMAScript** | The language standard: syntax, types, objects, functions, promises, modules | `let`, `class`, `Array.prototype.map`, `Promise` |
| **Engine** | A program that runs ECMAScript | V8 (Chrome, Node, Deno), SpiderMonkey (Firefox), JavaScriptCore (Safari, Bun) |
| **Host / runtime** | Wraps an engine and adds APIs for its world | Browsers add the DOM, `fetch`, `localStorage`; Node adds `fs`, `http`, `process` |

The language has no built-in way to read a file, draw on a screen, or even wait for a timer: `setTimeout` comes from the host. What the language does define is how code runs, including the job queue that makes promises work. The [event loop lesson](/learn/javascript/event-loop-and-call-stack) shows how host and engine cooperate.

`globalThis` is the one name for the global object everywhere. In a browser it's `window`; in Node it isn't, which is why `typeof globalThis.window` prints `undefined` there.

## Where JavaScript runs

- **Browsers**: every web page. The only language browsers run natively, alongside WebAssembly.
- **Node.js**: servers, command-line tools, build tools. Covered in the [Node.js course](/learn/nodejs).
- **Deno** and **Bun**: newer server runtimes with built-in TypeScript, testing and tooling.
- **Elsewhere**: desktop apps (Electron), mobile (React Native), edge functions, databases and editors that embed an engine.

## How the language changes

ECMAScript is standardised by a committee called **TC39**, made up of browser vendors, companies and invited experts. A new edition is published every June: ES2015 (the big one, often called ES6), then ES2016, ES2017, and so on to ES2026.

Each feature goes through stages:

| Stage | Meaning |
|---|---|
| 0–1 | An idea, then a proposal with a champion |
| 2 | The design is chosen; details are being worked out |
| 2.7 | The spec text is complete; tests are being written |
| 3 | Recommended for implementation; engines start shipping it |
| 4 | Finished: two engines ship it, and it joins the next edition |

So a feature often works in Node and browsers before the edition that contains it is published. Temporal and `using` declarations, for example, reached stage 4 in 2026 and already ship in Node 26, but are slated for the ES2027 edition. This course tags recent features with their edition, and notes where support differs.

Old features are never removed, because removing one would break existing websites. That's why JavaScript keeps its quirks, like `typeof null === "object"`, and why "don't use that part" is common advice.

## Scripts, modules and strict mode

JavaScript code is loaded either as a classic **script** or as a **module**:

| | Script | Module |
|---|---|---|
| Loaded by | `<script src>`, `node file.js` (by default) | `<script type="module">`, `.mjs` files, `"type": "module"` in `package.json` |
| `import`/`export` | No | Yes |
| Strict mode | Only with `"use strict"` | Always |
| Top-level variables | Can become globals | Local to the module |

**Strict mode** turns silent mistakes into errors. In a script, assigning to an undeclared name quietly creates a global variable; in a module it throws:

```js
x = 5; // in a module: ReferenceError: x is not defined
```

Write modules. Modern tools and runtimes default to them, and the [modules lesson](/learn/javascript/modules) covers them in depth.

## Running code as you learn

- **Browser console**: open developer tools (F12), type code, press Enter. Good for quick experiments with the DOM.
- **Node**: save a file as `example.mjs` and run `node example.mjs`. Use a current LTS release; examples here were checked on Node 26.
- **An online playground** works too, as long as it uses a current engine.

A word on TypeScript: it's JavaScript with type annotations, checked before running and removed afterwards. Everything in this course applies to it, and Node 23.6+ can run `.ts` files directly by stripping the types.

## Questions interviewers ask

- **What's the difference between JavaScript and ECMAScript?** ECMAScript is the language standard; JavaScript is the common name for the language and its implementations.
- **Is `setTimeout` part of JavaScript?** No. It's provided by the host environment: browsers and Node.
- **What is V8?** Google's JavaScript engine, used by Chrome, Node.js and Deno.
- **How does a new feature get into JavaScript?** Through TC39's stages; at stage 4 it joins the next yearly edition.
- **Why does JavaScript keep its old quirks?** Removing anything would break existing websites, so the language only adds.
- **What does strict mode change?** It turns silent errors into thrown errors, such as assigning to undeclared variables. Modules are always strict.
- **What is `globalThis`?** The standard name for the global object in every environment.
