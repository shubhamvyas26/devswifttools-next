---
title: Modules and packages
summary: >-
  How Node loads code: ES modules and CommonJS side by side, require() of
  ES modules, package.json's type, exports and imports fields, the dual
  package hazard, npm, semantic versioning and lockfiles, workspaces,
  node --run, and keeping the supply chain safe.
status: published
updated: '2026-12-06'
level: intermediate
---

# Modules and packages

A library ships both an ES module build and a CommonJS build, and keeps a cache of loaded plugins in a module-level `Map`. An app registers a plugin through `import "lib"`, and later a CommonJS dependency calls `require("lib")` to look it up. The plugin isn't there.

Node had loaded the library **twice**: `import` resolved to its `esm.mjs` and `require` to its `cjs.cjs`, two separate files with two separate `Map`s. This is the **dual package hazard**: any module-level state, singletons or `instanceof` checks across the two copies silently break. Library authors avoid it by keeping state in one build and making the other a thin wrapper, or, now that Node can `require()` ES modules, by shipping only ES modules.

Node's module system has two halves that interoperate, and most confusion comes from where they meet.

## ES modules and CommonJS

| | ES modules (ESM) | CommonJS (CJS) |
|---|---|---|
| Syntax | `import` / `export` | `require()` / `module.exports` |
| Files | `.mjs`, or `.js` when `package.json` has `"type": "module"` | `.cjs`, or `.js` otherwise |
| Loading | Parsed and linked before running; top-level `await` allowed | Synchronous, executed when required |
| File info | `import.meta.dirname`, `import.meta.filename` | `__dirname`, `__filename` |
| Bindings | Live, read-only | A copy of `module.exports` at require time |

ES modules are the standard and the default for new code: set `"type": "module"` in `package.json`. The [JavaScript modules lesson](/learn/javascript/modules) covers the language side.

### Interop

- **ESM importing CJS** works: `import pkg from "cjs-lib"` gives `module.exports` as the default export; named imports work when Node can detect them statically.
- **CJS requiring ESM** works since Node 22.12 (and 20.19), as long as the ES module graph has no top-level `await`. Before that, CommonJS had to use `await import()`.

## How Node resolves a bare specifier

![Flowchart: import "lodash" looks for node_modules/lodash in the current directory, then each parent directory up to the root; in the package it reads package.json and uses the exports map to choose the file](/diagrams/nodejs/modules-and-packages.svg)

For `import "lib"`, Node looks in `node_modules/lib` in the current directory, then each parent directory. Inside the package, `package.json` decides what's exposed:

```json
{
  "name": "lib",
  "version": "2.1.0",
  "type": "module",
  "exports": {
    ".": { "import": "./dist/index.js", "require": "./dist/index.cjs" },
    "./utils": "./dist/utils.js"
  },
  "imports": {
    "#db": "./src/db/index.js"
  },
  "engines": { "node": ">=22" }
}
```

- **`exports`** is the package's public interface. Anything not listed can't be imported: `import "lib/dist/internal.js"` fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`. Conditions such as `import`, `require`, `node`, `browser` and `default` pick a file per environment.
- **`imports`** defines private aliases starting with `#`, usable only inside the package: `import { db } from "#db"` instead of `../../../db/index.js`.
- **`engines`** documents the supported Node versions.

## npm and versions

Packages follow **semantic versioning**, `MAJOR.MINOR.PATCH`: breaking changes bump the major, new features the minor, fixes the patch.

| Range | Accepts |
|---|---|
| `^2.1.0` | `>=2.1.0 <3.0.0` (npm's default) |
| `~2.1.0` | `>=2.1.0 <2.2.0` |
| `2.1.0` | Exactly that version |

Ranges are promises that maintainers don't always keep. The **lockfile** (`package-lock.json`, or pnpm's and Yarn's equivalents) records the exact version of every package in the tree, so every install is identical. Commit it. In CI and Docker, install with `npm ci`, which uses the lockfile exactly and fails if it doesn't match `package.json`.

| Field | For |
|---|---|
| `dependencies` | Needed at run time |
| `devDependencies` | Build and test tools only |
| `peerDependencies` | Plugins that must share the host's copy, such as a React component library |

## Scripts and workspaces

`package.json` scripts are run with `npm run build`, or with `node --run build` (Node 22), which starts faster because it skips npm. `npx tool` runs a package's binary without installing it globally.

**Workspaces** (`"workspaces": ["packages/*"]`) manage several packages in one repository, a monorepo, linking them to each other locally. pnpm is popular here for its speed and its strict, disk-efficient `node_modules`.

## Supply-chain safety

Every dependency is code you run with full access to your machine and servers.

- **Audit**: `npm audit` reports known vulnerabilities; automate updates with Dependabot or Renovate.
- **Install scripts**: packages can run `preinstall`/`postinstall` scripts. Disable them by default (`npm config set ignore-scripts true`, or pnpm's allow-list) and enable only for packages that need them.
- **Typosquatting**: double-check names; `lodahs` isn't `lodash`.
- **Provenance**: `npm publish --provenance` links a package to the source and CI run that built it; check for it on critical dependencies.
- **Fewer dependencies**: Node now ships `fetch`, a test runner, `.env` loading, `parseArgs`, `glob`, `styleText` and SQLite. Each package you don't add is one you never have to audit.

## Questions interviewers ask

- **What's the difference between ES modules and CommonJS?** ESM uses `import`/`export`, is linked before running and supports top-level await; CJS uses `require`, loads synchronously and copies exports.
- **Can CommonJS `require()` an ES module?** Yes, since Node 22.12, if the module graph has no top-level await.
- **What does the `exports` field do?** Defines the package's public entry points; anything else can't be imported.
- **What is the dual package hazard?** A package loaded once as ESM and once as CJS, giving two copies with separate state.
- **What do `^` and `~` mean in versions?** `^` allows minor and patch updates; `~` allows only patch updates.
- **Why commit the lockfile and use `npm ci`?** Reproducible installs with exactly the same versions everywhere.
- **What are `#` imports?** Package-private import aliases defined in the `imports` field.
- **How do you reduce supply-chain risk?** Audit, disable install scripts, check provenance, and use fewer dependencies.
