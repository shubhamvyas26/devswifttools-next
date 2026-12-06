# JavaScript and Node version facts (verified 2026-12-06 on Node 26.14.0 / V8 14.6)

Tag recent features with the edition. Only claim what is listed here or verified with
`~/.nvm/versions/node/v26.14.0/bin/node` (default node is 22; call 26 by full path).

- **ES2022:** class fields + `#private`, static blocks, top-level await, `.at()`, `Object.hasOwn`, `Error` `cause`, RegExp `d` flag.
- **ES2023:** `findLast`/`findLastIndex`, change-by-copy `toSorted`/`toReversed`/`toSpliced`/`with`, hashbang, symbols as WeakMap keys.
- **ES2024:** `Object.groupBy`/`Map.groupBy`, `Promise.withResolvers`, resizable `ArrayBuffer`, `Atomics.waitAsync`, RegExp `v` flag, `String.isWellFormed`.
- **ES2025:** iterator helpers (`.map/.filter/.take/.drop/.flatMap/.reduce/.toArray` on iterators, `Iterator.from`), Set methods (`union`, `intersection`, `difference`, `symmetricDifference`, `isSubsetOf`…), `Promise.try`, `RegExp.escape`, `Float16Array`, import attributes + JSON modules, RegExp modifiers, duplicate named groups.
- **ES2026:** `Error.isError`, `Array.fromAsync`, `Math.sumPrecise` (NOT in Node 26 — say so), `Uint8Array.fromBase64`/`toBase64`/hex, JSON.parse source text (`JSON.rawJSON`).
- **Stage 4, spec year 2027 (already shipped in Node 26):** Temporal, explicit resource management (`using`, `await using`, `Symbol.dispose`, `DisposableStack`), `Map.prototype.getOrInsert`/`getOrInsertComputed`, `Iterator.concat`.
- **Node 26:** ships Temporal unflagged; `import.meta.dirname`/`filename`; `Intl.DurationFormat`; `Atomics.pause`.
