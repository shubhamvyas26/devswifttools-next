# Node.js version facts (verified 2026-12-06 on Node 26.14.0 LTS "Lithium")

Present and working in Node 26 (version introduced in brackets; tag features with it):
- Global `fetch` (18, stable 21), global `WebSocket` client (22), `navigator` (21), web streams, `URLPattern` global (24).
- `require()` of ES modules without top-level await (22.12 / 20.19; `process.features.require_module`).
- TypeScript type stripping: `node file.ts` works by default (23.6; erasable syntax only).
- Permission model `--permission` (stable 23.5): fs access denied → `ERR_ACCESS_DENIED`.
- `--env-file` (20.6), `--env-file-if-exists` (22.9), `process.loadEnvFile` (21.7), `node --run` (22), `--watch` (stable 22).
- `node:sqlite` `DatabaseSync` (22.5), `fs.glob`/`fs.promises.glob` (22), zstd in `node:zlib` (23.8), `util.styleText` (20.12), `util.parseArgs` (18.3), `process.getBuiltinModule` (22.3).
- `node:test` with mocks, fake timers, snapshots (`t.assert.snapshot`, `--test-update-snapshots`), coverage via `--experimental-test-coverage`.
- Single executable applications (`node:sea`), `AsyncLocalStorage`, `diagnostics_channel.tracingChannel`.
