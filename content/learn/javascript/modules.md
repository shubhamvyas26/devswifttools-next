---
title: Modules
summary: >-
  ES modules in depth: named and default exports, live bindings, how
  modules load in three phases, circular imports and the TDZ error they
  cause, dynamic import, top-level await, import.meta, JSON modules with
  import attributes, and living alongside CommonJS.
status: published
updated: '2026-12-06'
level: intermediate
---

# Modules

A refactor moves a currency setting into `config.js`. `config.js` imports a formatter from `format.js`, and `format.js` imports the currency from `config.js`. On startup:

```text
ReferenceError: Cannot access 'CURRENCY' before initialization
```

The two modules import each other, a **cycle**. When the app imports `config.js`, the loader first runs its dependency `format.js`. `format.js` immediately builds a string from `CURRENCY` at its top level, but `config.js` hasn't run yet, so `CURRENCY` is still in its temporal dead zone. The fix is to break the cycle: move `CURRENCY` into a third module both can import, or read it lazily inside a function instead of at the top level.

Every modern JavaScript file is a module, so it pays to know how they load. This lesson covers ES modules, the standard, and how they coexist with Node's older CommonJS.

## Exporting and importing

```js
// money.js
export const CURRENCY = "USD";
export function format(cents) { … }
export default class Money { … }

// app.js
import Money, { format, CURRENCY as currency } from "./money.js";
import * as money from "./money.js"; // a namespace object
```

- **Named exports** are imported by name, and renamed with `as`. Prefer them: names are checked, and editors and bundlers handle them well.
- **A default export** is imported under any name, which makes renames across a codebase inconsistent. Many style guides avoid defaults.
- `export { format } from "./money.js"` re-exports, for index files that gather a package's API.

Every module has its own scope, runs in strict mode, and is evaluated **once**, however many times it's imported; later imports get the same instance. That makes a module a natural singleton.

## Imports are live bindings

An import isn't a copy of the value; it's a read-only view of the exporting module's variable:

```js
// counter.js
export let count = 0;
export function inc() { count++; }

// main.js
import { count, inc } from "./counter.js";
inc();
count; // 1: the import sees the updated value
count = 5; // TypeError: assignment to an import
```

## How modules load

![Flowchart: loading ES modules happens in three phases: construction fetches and parses every file in the import graph, linking connects each import to the exporting module's live binding, and evaluation runs each module's top-level code once, dependencies first](/diagrams/javascript/modules.svg)

| Phase | What happens |
|---|---|
| 1. Parse | Read each file, find its `import` statements, fetch dependencies, recursively |
| 2. Link | Connect every import to its export, before any code runs; a missing export is an error now |
| 3. Evaluate | Run module bodies, dependencies first (depth-first) |

Because imports are resolved before running, static `import` declarations must be at the top level with literal paths. Bundlers rely on this to remove unused exports (**tree shaking**).

Cycles are allowed, because linking connects the bindings first. Evaluation then runs one module of the cycle before the other, so top-level code that *uses* an import from the not-yet-run module hits the temporal dead zone, as in the opening. Functions that use imports only when called are fine. Keep cycles out of your design; tools like `madge` find them.

## Dynamic import

`import()` loads a module at run time and returns a promise:

```js
const { renderChart } = await import("./chart.js");
```

Use it for code splitting (load a heavy feature only when needed), for paths decided at run time, and to load ES modules from CommonJS.

## Top-level await

Modules can `await` at the top level:

```js
const config = await loadConfig();
export const db = await connect(config.dbUrl);
```

Modules that import this one wait until it finishes. That's convenient for startup work, but a slow top-level await delays everything that depends on the module, so keep it to genuine initialisation.

## import.meta

`import.meta.url` is the module's own URL. In Node, `import.meta.dirname` and `import.meta.filename` give its directory and path, replacing CommonJS's `__dirname` and `__filename`. Bundlers add their own fields, such as Vite's `import.meta.env`.

## JSON and other module types

Import attributes (ES2025) tell the host what kind of module to expect:

```js
import data from "./data.json" with { type: "json" };
```

The attribute is required for JSON, a security measure: a server can't swap a JSON file for executable JavaScript.

## Modules in browsers and Node

**Browsers** load modules with `<script type="module">`. Those scripts are deferred, run in strict mode, and need imports with full URLs or relative paths (`./money.js`, including the extension), unless an **import map** maps bare names like `"lodash"` to URLs.

**Node** has two module systems:

| | ES modules | CommonJS |
|---|---|---|
| Files | `.mjs`, or `.js` with `"type": "module"` in `package.json` | `.cjs`, or `.js` by default |
| Syntax | `import`/`export` | `require()` and `module.exports` |
| Loading | Async-capable, linked before running | Synchronous, run on `require` |
| Interop | Can `import` CommonJS | Can `require()` ES modules without top-level await (Node 22.12+) |

New Node code should use ES modules. The [Node.js course](/learn/nodejs) covers packaging libraries for both.

## Questions interviewers ask

- **What's the difference between named and default exports?** Named exports are imported by their exact name; a default export can be imported under any name.
- **What is a live binding?** An import is a read-only view of the exporter's variable, so it sees later changes.
- **How many times does a module run when imported from several files?** Once; every importer shares the same instance.
- **Why can a circular import throw "Cannot access before initialization"?** One module's top-level code uses an import from a module in the cycle that hasn't been evaluated yet.
- **What is tree shaking, and why does it need static imports?** Removing unused exports at build time, which needs imports to be known before running.
- **What is `import()` for?** Loading modules at run time: code splitting and conditional loading.
- **Why does importing JSON need `with { type: "json" }`?** So the host verifies the module type and can't be tricked into running code.
- **ES modules or CommonJS in new Node code?** ES modules.
