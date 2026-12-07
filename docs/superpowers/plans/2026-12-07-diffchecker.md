# Diffchecker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `/tools/diffchecker` with a client-side diff checker that picks line, prose, JSON, YAML or CSV comparison automatically and refines changes down to words or characters only when lines are clearly the same line edited.

**Architecture:** Pure functions in `src/lib/diff/` (no React, Node-testable) build a single `Result`; a Web Worker runs `compare()`; `Tool.tsx` renders side-by-side, unified, change-list and table views from that `Result`.

**Tech Stack:** Next.js 15 client component, TypeScript, `diff` v8 (`diffLines`, `diffWordsWithSpace`, `diffArrays`, `diffChars`), `yaml`, `fflate`, `pdfjs-dist` via existing `pdfjs()` in `@/lib/tools/pdf`, `Intl.Segmenter`.

**Spec:** `docs/superpowers/specs/2026-12-07-diffchecker-design.md`

## Global Constraints

- Branch `feat/learn-hub`; never merge to main. Commit only files this plan names (another session has staged files; always `git commit -- <paths>`).
- No new npm packages. Everything runs in the browser; nothing is uploaded.
- Thresholds start at: pair similarity ≥ 0.5; character refinement when edit-distance ratio ≥ 0.6 and both words ≤ 40 chars; moved lines ≥ 12 chars; DP cap 200×200; skip char refinement on lines > 2,000 chars; 5 MB per side.
- Array match keys, in order: `id`, `key`, `name`, `uuid`, `slug`.
- CSV delimiters: `,` `;` tab `|`; consistent on ≥ 90% of first 50 non-empty lines.
- Prose: median non-empty line ≥ 120 chars, or ≥ 60% of lines end in `. ! ? :` with low code signals.
- Tests are `*.check.ts` using `node:assert`, run with `node --no-warnings --experimental-strip-types <file>`; relative imports use `.ts` extensions (see `src/lib/learn/byte.check.ts`).
- Site copy style: plain sentences, no exclamation marks.

## Review Focus

1. Empty side (one input blank): everything is added or removed, no crash, stats correct. → Task 2 test `emptySide`.
2. Windows line endings on one side only with ignore line endings on: no changes. → Task 2 test `crlfOnly`.
3. JSON valid on one side and broken on the other: falls back to Lines with an error naming line and column. → Task 7 test `brokenJsonFallsBack`.
4. CSV with a quoted field containing the delimiter and a newline: parsed as one cell. → Task 5 test `quotedNewline`.
5. A 5,000-char single line changed by one char: no char refinement, still marked changed, finishes fast. → Task 2 test `hugeLine`.

---

### Task 1: Shared types and similarity

**Files:** Create `src/lib/diff/types.ts`, `src/lib/diff/similar.ts`; Test `src/lib/diff/similar.check.ts`

**Interfaces:**
- Produces (types.ts):
```ts
export type Mode = 'lines' | 'prose' | 'json' | 'yaml' | 'csv';
export type Opts = { ignoreWhitespace: boolean; ignoreCase: boolean; ignoreEol: boolean; ignoreBlank: boolean; ignoreArrayOrder: boolean; trimCells: boolean };
export const DEFAULT_OPTS: Opts; // ignoreEol true, rest false
export type Seg = { t: 'eq' | 'add' | 'del'; s: string };
export type Row = { kind: 'same' | 'changed' | 'del' | 'add' | 'moved'; a?: string; b?: string; aNo?: number; bNo?: number; segA?: Seg[]; segB?: Seg[]; moveId?: number };
export type TreeChange = { path: string; kind: 'added' | 'removed' | 'changed' | 'moved' | 'type'; old?: unknown; new?: unknown; segA?: Seg[]; segB?: Seg[]; from?: number; to?: number };
export type CsvRow = { kind: 'same' | 'changed' | 'add' | 'del'; key?: string; a?: string[]; b?: string[]; cells?: (null | { a: Seg[]; b: Seg[] })[] };
export type CsvResult = { columns: { name: string; status: 'same' | 'added' | 'removed' }[]; key: string | null; rows: CsvRow[] };
export type Stats = { changed: number; added: number; removed: number; moved: number };
export type Result = { mode: Mode; detected: Mode; label: string; error?: string; stats: Stats; rows?: Row[]; changes?: TreeChange[]; csv?: CsvResult };
```
- Produces (similar.ts): `tokens(s: string): string[]` (words and single punctuation, whitespace dropped); `similarity(a: string, b: string): number` = `2·LCS(tokens)/(|ta|+|tb|)`, 1 for two empty strings; `editRatio(a: string, b: string): number` = `1 − levenshtein/max(len)`; `inline(a: string, b: string): { a: Seg[]; b: Seg[] }` = `diffWordsWithSpace`, then each adjacent removed/added word pair with `editRatio ≥ 0.6` and both ≤ 40 chars replaced by `diffChars` pieces.

- [ ] **Step 1: Write failing tests** in `similar.check.ts`:
```ts
assert.equal(similarity('', ''), 1);
assert.ok(similarity('const a = getUser(id);', 'const a = getUsers(id);') >= 0.5);
assert.ok(similarity('return total * rate;', 'throw new Error("no");') < 0.5);
assert.ok(editRatio('getUser', 'getUsers') >= 0.6);
const t = inline('call getUser now', 'call getUsers now');
assert.deepEqual(t.b.filter(x => x.t === 'add').map(x => x.s), ['s']);
const w = inline('the cat sat', 'the dog sat');
assert.deepEqual(w.b.filter(x => x.t === 'add').map(x => x.s), ['dog']);
console.log('similar ok');
```
- [ ] **Step 2: Run** `node --no-warnings --experimental-strip-types src/lib/diff/similar.check.ts` → FAIL (module not found).
- [ ] **Step 3: Implement** `types.ts` and `similar.ts`.
- [ ] **Step 4: Run** → `similar ok`.
- [ ] **Step 5: Commit** `git add <files> && git commit -m "diff: shared types and similarity" -- <files>`

### Task 2: Lines mode

**Files:** Create `src/lib/diff/lines.ts`; Test `src/lib/diff/lines.check.ts`

**Interfaces:**
- Consumes: Task 1 `similarity`, `inline`, `Row`, `Opts`, `Stats`.
- Produces: `normalize(s: string, o: Opts): string` (case, whitespace collapse; comparison only, rows keep original text); `pairRuns(del: string[], add: string[]): ([number, number] | [number, null] | [null, number])[]` (order-preserving DP maximising summed similarity over pairs ≥ 0.5; beyond 200×200 pair by position when similarity ≥ 0.5); `diffLinesMode(a: string, b: string, o: Opts): { rows: Row[]; stats: Stats }`.
- Rules: split on `\r?\n` when `ignoreEol`, else `\n`; drop blank lines from comparison when `ignoreBlank`; diff normalised lines (`diffArrays`) mapped back to original lines; each removed/added run → `pairRuns`; pairs become `changed` rows with `inline()` segs (no segs when either line > 2,000 chars); unpaired → `del`/`add`; a removed line equal (normalised) to an added line elsewhere, ≥ 12 chars, becomes two `moved` rows sharing `moveId` (counted once in `stats.moved`).

- [ ] **Step 1: Failing tests** in `lines.check.ts`:
  - `typo`: `'a\nconst x = getUser();\nb'` vs `'a\nconst x = getUsers();\nb'` → exactly one `changed` row; its `segB` add pieces join to `'s'`.
  - `rewrite`: `'return total * rate;'` vs `'throw new Error("no");'` → one `del`, one `add`, no `changed`.
  - `moved`: `['alpha line one','beta line two','gamma line three']` vs `['beta line two','gamma line three','alpha line one']` → `stats.moved === 1`, added and removed 0.
  - `emptySide`: `''` vs `'x\ny'` → `stats.added === 2`, `stats.removed === 0`.
  - `crlfOnly`: `'a\r\nb'` vs `'a\nb'` with `DEFAULT_OPTS` → all rows `same`.
  - `ignoreCase`: `'Hello'` vs `'hello'` with `ignoreCase` → all `same`.
  - `hugeLine`: 5,000 `'x'` vs same ending `'y'` → one `changed` row, `segA` undefined, under 200 ms.
- [ ] **Step 2: Run** → FAIL. **Step 3:** implement. **Step 4:** → `lines ok`. **Step 5:** commit.

### Task 3: Prose mode

**Files:** Create `src/lib/diff/prose.ts`; Test `src/lib/diff/prose.check.ts`

**Interfaces:**
- Consumes: Task 1 `inline`; Task 2 `pairRuns`, `normalize`.
- Produces: `sentences(text: string): string[]` (paragraphs split on blank lines, inner newlines → space, whitespace collapsed, `Intl.Segmenter('en', { granularity: 'sentence' })`, trimmed, empty dropped); `diffProse(a: string, b: string, o: Opts): { rows: Row[]; stats: Stats }` (`diffArrays` over normalised sentences, runs paired with `pairRuns`, `changed` rows get `inline()` segs).

- [ ] **Step 1: Failing tests:** `rewrap` (3-sentence paragraph vs same text with different line breaks → all `same`); `oneWord` (`'The cache is warm. It serves reads.'` vs `'The cache is cold. It serves reads.'` → one `changed` row with add piece `'cold'`); `newSentence` (append `' It also expires.'` → one `add`).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `prose ok`. **Step 5:** commit.

### Task 4: JSON and YAML tree diff

**Files:** Create `src/lib/diff/tree.ts`; Test `src/lib/diff/tree.check.ts`

**Interfaces:**
- Consumes: Task 1 `inline`, `similarity`, types.
- Produces: `parseTree(text: string, mode: 'json' | 'yaml'): { ok: true; value: unknown } | { ok: false; error: string }` (error text includes `line L, column C`; JSON position from the native error, YAML from `parseDocument(...).errors[0].linePos`); `diffTree(a: unknown, b: unknown, o: Opts): { changes: TreeChange[]; stats: Stats }`; `canonical(v: unknown): string` (pretty JSON, keys sorted recursively).
- Rules: objects by key, order ignored; paths `a.b[2].c`, awkward keys as `["k-1"]`; arrays of objects where a key from `id, key, name, uuid, slug` is present and unique on both sides → match by it, segment `[id=7]`, index change → `moved` with `from`/`to`; otherwise LCS on `canonical` of items, leftovers paired by `similarity(canonical)` ≥ 0.5 and recursed, rest added/removed; `ignoreArrayOrder` → arrays as multisets; differing types → `type`; changed strings get `inline()` segs.

- [ ] **Step 1: Failing tests:** `keyOrder` (`{"a":1,"b":2}` vs `{"b":2,"a":1}` → 0 changes); `byId` (`[{"id":1,"v":"x"},{"id":2,"v":"y"}]` vs reversed → two `moved`, nothing added/removed); `nested` (`{"spec":{"containers":[{"name":"api","image":"a:1"}]}}` vs `a:2` → one change, path `spec.containers[name=api].image`, kind `changed`); `typeChange` (`{"a":1}` vs `{"a":"1"}` → kind `type`); `yamlError` (`parseTree('a: [1, 2', 'yaml')` → `ok:false`, error matches `/line \d+, column \d+/`).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `tree ok`. **Step 5:** commit.

### Task 5: CSV parse and table diff

**Files:** Create `src/lib/diff/csv.ts`; Test `src/lib/diff/csv.check.ts`

**Interfaces:**
- Consumes: Task 1 `inline`, `similarity`, types.
- Produces: `sniffDelimiter(text: string): string | null`; `parseCsv(text: string, delim: string): string[][]` (RFC 4180: quotes, `""`, delimiter and newlines inside quotes, `\r\n`); `diffCsv(a: string, b: string, o: Opts, key?: string | null): { csv: CsvResult; stats: Stats }`.
- Rules: header when first-row cells are all non-numeric and unique on both sides, else columns `1..n`; columns matched by name; key = given, else first common column non-empty and unique on both sides, `null` = row order; keyed rows match by value; unkeyed: LCS on joined rows, leftovers paired by `similarity` ≥ 0.5; changed cells get `inline()` segs, compared after `trimCells`.

- [ ] **Step 1: Failing tests:** `quotedNewline` (`'a,b\n"x, y\nz",2'` → `parseCsv(...)[1][0] === 'x, y\nz'`); `sniff` (`'a;b;c\n1;2;3'` → `';'`); `columnsReordered` (`'id,name,age\n1,Ann,30'` vs `'id,age,name\n1,30,Ann'` → all `same`, stats zero); `keyedRows` (rows `1,Ann`/`2,Bob` swapped with Bob → Rob → `csv.key === 'id'`, one `changed` row key `'2'`); `addedColumn` (extra `email` on b → status `added`).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `csv ok`. **Step 5:** commit.

### Task 6: Mode detection

**Files:** Create `src/lib/diff/detect.ts`; Test `src/lib/diff/detect.check.ts`

**Interfaces:**
- Consumes: Task 4 `parseTree`; Task 5 `sniffDelimiter`.
- Produces: `detectOne(text: string, filename?: string): Mode`; `detect(a: string, b: string, names?: [string?, string?]): Mode` (agree → that mode; else prose if either is prose, otherwise lines; an empty side takes the other side's mode).
- Order: extension (`.json` json, `.yaml/.yml` yaml, `.csv/.tsv` csv, `.docx/.pdf` prose); JSON parses to object/array → json; YAML root is map or seq → yaml; `sniffDelimiter` → csv; prose rule with code signal (share of lines ending `{ } ; )` or starting with ≥ 2 spaces/tab) < 0.3 → prose; else lines.

- [ ] **Step 1: Failing tests:** `'{"a":1}'`→json; `'a: 1\nb: [2]'`→yaml; `'hello there'`→lines; `'a,b\n1,2\n3,4'`→csv; three 150-char sentences → prose; a 10-line JS function → lines; `detect('{"a":1}', 'a: 1')` → lines; `detectOne('', 'x.docx')` → prose; `detect('', '{"a":1}')` → json.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `detect ok`. **Step 5:** commit.

### Task 7: compare(), file readers, worker, test script

**Files:** Create `src/lib/diff/compare.ts`, `src/lib/diff/read.ts`, `src/app/tools/diffchecker/diff.worker.ts`; Modify `package.json`; Test `src/lib/diff/compare.check.ts`, `src/lib/diff/read.check.ts`

**Interfaces:**
- Consumes: Tasks 2–6.
- Produces: `compare(a: string, b: string, o: Opts, force?: Mode | null, names?: [string?, string?], csvKey?: string | null): Result` with `label` exactly `Lines`, `Prose (sentences)`, `JSON (meaning)`, `YAML (meaning)`, `CSV (rows by "<key>")` or `CSV (rows in order)`. A json/yaml mode (forced or detected) that fails to parse → `mode:'lines'` with `error`. For json/yaml, `rows` also holds `diffLinesMode(canonical(a), canonical(b))` for the familiar tab.
- `read.ts`: `docxParagraphs(xml: string): string[]` (pure regex: each `<w:p>` → joined `<w:t>` text, `<w:tab/>` → `\t`, empty paragraphs dropped); `readFile(f: File): Promise<string>` (> 5 MB → throw `File is over 5 MB.`; `.docx` → fflate `unzipSync`, `word/document.xml` → `docxParagraphs().join('\n\n')`; `.pdf` → `pdfjs()` page text, items joined, newline on `hasEOL`, blank line between pages; else `f.text()`).
- Worker: `onmessage = ({ data: { id, a, b, o, force, names, csvKey } }) => postMessage({ id, result: compare(...) })`.
- `package.json` script: `"diff:test": "for f in src/lib/diff/*.check.ts; do node --no-warnings --experimental-strip-types $f || exit 1; done"`.

- [ ] **Step 1: Failing tests:** `compare.check.ts`: `brokenJsonFallsBack` (`compare('{"a":1', '{"a":2}', DEFAULT_OPTS, 'json')` → `mode === 'lines'`, `error` matches `/line \d+/`); `labels` (`'id,name\n1,Ann'` vs `'id,name\n1,Ann'` → label `CSV (rows by "id")`); `autoJson` (key-reordered JSON → mode `json`, stats zero). `read.check.ts`: `docxParagraphs('<w:body><w:p><w:r><w:t>Hello</w:t></w:r><w:r><w:t xml:space="preserve"> world</w:t></w:r></w:p><w:p><w:r><w:t>Two</w:t></w:r></w:p></w:body>')` → `['Hello world', 'Two']`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `npm run -s diff:test` → exit 0. **Step 5:** commit.

### Task 8: The page

**Files:** Rewrite `src/app/tools/diffchecker/Tool.tsx`; Delete `src/lib/diff/wordDiff.ts`; Modify `src/app/site.css` (keyframes top level only) and the diffchecker guide (`grep -rn diffchecker src/data/guides`) so intro, steps and FAQs describe the modes.

**Interfaces:** Consumes `compare` via `new Worker(new URL('./diff.worker.ts', import.meta.url))`, `readFile`, `DEFAULT_OPTS`, `Result`.

Behaviour (spec, Screen):
- Two inputs (existing `ToolInput` in `Workbench`); each accepts a dropped or picked file, shows a badge `name · size` (PDF adds `text only, layout ignored`) and puts the extracted text in the box.
- Diff reruns 250 ms after typing stops, in the worker; replies with an older `id` are ignored.
- Bar: `Compared as: <label>` with override select (Auto, Lines, Prose, JSON, YAML, CSV); Options popover (six `Opts`); CSV key select in csv mode; Swap; Clear.
- Summary `N changed · N added · N removed · N moved`; previous/next buttons and keys `n` `p` `]` `[` (ignored while focus is in a text field).
- Views: Side by side (default, synced scroll) and Unified for rows; Change list for json/yaml plus their Lines tab; Table for csv. Unchanged runs over 7 rows collapse to `… N unchanged lines`, keeping 3 context rows each side; click expands.
- Exports: Copy patch (`createTwoFilesPatch`) for lines/prose; Download HTML report (self-contained) for all; Copy change list as JSON for json/yaml.
- `result.error` shown above results; "No differences" when stats are zero; empty state when both sides are empty.

- [ ] **Step 1:** Implement; `npx tsc --noEmit -p .` and `npx eslint src/app/tools/diffchecker src/lib/diff` clean.
- [ ] **Step 2: Browser check** (isolated context) at `/tools/diffchecker`: typo shows a single-letter highlight; rewritten line shows plain remove/add; reordered JSON keys show "No differences"; CSV with swapped columns shows no changes; dark and light; 390 px wide.
- [ ] **Step 3: Commit** Tool.tsx, removed wordDiff.ts, site.css, guide file.
