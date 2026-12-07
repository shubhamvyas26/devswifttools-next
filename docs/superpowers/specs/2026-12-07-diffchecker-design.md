# Diffchecker: design

Branch `feat/learn-hub` (never merged to main). Replaces `/tools/diffchecker`.

## Intent

One diff checker for anything a developer compares: plain text, code, JSON, YAML, CSV, DOCX and PDF, pasted or dropped as files. The point of the tool is the matching: it decides by itself whether to compare by line, sentence, word, character or meaning, so the result reads like a careful human marked it up. It says which mode it used and lets the person override it.

## Goals

- Pick the right comparison unit automatically, per input, and per change.
- No noise: highlight inside a line only when the two lines are clearly the same line edited; otherwise show a plain removed line and an added line.
- Meaning-aware diffs for JSON, YAML and CSV (key order, row order and column order don't count as changes unless asked).
- Files in, text out: DOCX and PDF become paragraphs and are compared as prose.
- Everything runs in the browser. No file or text leaves the machine (CLAUDE.md privacy rule).

## Non-goals

- XLSX, images, binary files (no reader installed; later).
- Three-way merge, editing or applying changes, saving or sharing a diff by link.
- Syntax-tree diffing for code.

## Anti-goals

- Highlight confetti: dozens of tiny coloured fragments in a line that was really rewritten.
- A reflowed paragraph showing as every line changed.
- A JSON file with keys reordered showing as changed.
- Any upload to a server.

## Approaches

- **A, chosen: our own engine on the installed `diff` library (v8), with one reader per format.** Small, private, and full control of the matching rules, which are the product.
- B: a ready-made code-editor diff view. Polished for code, but line plus character only; no prose, JSON-meaning or CSV modes.
- C: syntax-aware diffing compiled to WebAssembly. Strong on code structure, heavy, and no help for documents or CSV.

No new packages: `diff`, `yaml`, `fflate` (DOCX is a zip), `pdfjs-dist` are already installed.

## Choosing the mode (the core)

Detection runs on both sides; if they disagree, use the more general mode (meaning modes fall back to text). File extension wins over sniffing when a file is dropped.

| Input looks like | Mode | Unit |
|---|---|---|
| Both parse as JSON | JSON | key paths (meaning) |
| Both parse as YAML **with a map or list at the root** (plain text also parses as a YAML string, so that does not count) | YAML | key paths (meaning) |
| `.csv`/`.tsv`, or a delimiter (`,` `;` tab `|`) appears the same number of times (≥1) on ≥90% of the first 50 non-empty lines | CSV | rows, then cells |
| `.docx`, `.pdf`, or prose: median non-empty line ≥ 120 chars, or ≥60% of lines end in sentence punctuation, and code signals are low (lines ending `{ } ; )`, leading indentation) | Prose | sentences, then words |
| Anything else | Lines | lines, then words, then characters |

The mode chip reads "Compared as: JSON (meaning)" with an override menu: Lines, Prose, JSON, YAML, CSV. Overriding to a meaning mode that fails to parse shows the parse error with line and column and stays in Lines.

## Matching rules per mode

### Lines (code and line-based text)

1. Line diff with `diffLines` (Myers).
2. Each hunk is a run of removed lines R and added lines A. Pair them in order with a small alignment (dynamic programming on similarity, capped at 200×200; past the cap pair by position).
3. Similarity of two lines: shared-token ratio on words and punctuation, `2·|common| / (|a|+|b|)` from a token LCS.
4. Pair with similarity ≥ 0.5 → one **changed** line, shown side by side with word highlights (`diffWordsWithSpace`).
5. Inside a changed line, a removed word next to an added word that are near-identical (edit-distance ratio ≥ 0.6, both ≤ 40 chars) are shown as a character diff instead (typos, a changed digit, `getUser` → `getUsers`).
6. Pairs below 0.5 → plain removed + added lines, no inner highlights.
7. **Moved lines:** a removed line exactly equal (after the chosen normalisation) to an added line elsewhere, at least 12 characters long, is marked moved with a link between the two, not as a delete and an add.

### Prose (long text, DOCX, PDF)

1. Split into paragraphs (blank lines; DOCX `w:p`; PDF lines joined by layout), then sentences with `Intl.Segmenter` (`granularity: 'sentence'`). Line breaks inside a paragraph are ignored, so rewrapping isn't a change.
2. Diff the sentence sequence (`diffArrays`), pair changed sentences with the same 0.5 rule, then word diff inside, with the same character fallback for near-identical words.

### JSON and YAML (meaning)

1. Parse both; compare as trees.
2. Objects: by key; key order ignored.
3. Arrays: if every item on both sides is an object sharing a unique field among `id`, `key`, `name`, `uuid`, `slug` (first that is unique on both sides), match by it and report reorders as **moved** (index change). Otherwise LCS on a stable hash of each item, then pair leftovers by similarity (≥ 0.5) as changed items.
4. Output a change list: path (`spec.containers[name=api].image`), kind (added, removed, changed, moved, type changed), old and new values. String values that changed get the word/character highlight.
5. A second tab shows both documents pretty-printed with keys sorted, diffed in Lines mode, for people who want the familiar view.

### CSV

1. Own small RFC 4180 parser (quotes, escaped quotes, newlines in quotes, detected delimiter). First row is a header when its cells are all non-numeric and unique.
2. Columns match by header name, so reordered, added or removed columns are reported once, not as every row changed.
3. Rows match by a key column: the first column whose values are non-empty and unique on both sides; the person can pick another or "row order". Without a key: LCS on row hashes, leftovers paired by similarity.
4. Table view: changed cells highlighted, character/word diff inside the cell; added and removed rows tinted; counts per column.

### Options (all modes where they make sense)

Ignore whitespace changes, ignore case, ignore line endings (on by default), ignore blank lines, ignore array order (JSON/YAML), trim cells (CSV). Options re-run the diff live.

## Screen

```
[ Original  (paste or drop) ] [ Changed  (paste or drop) ]   file badges: report.docx · 12 KB
Compared as: CSV (rows by "id")  [change ▾]   Options ▾    Swap   Clear
Summary: 4 changed · 2 added · 1 removed · 1 moved                [◀ prev] [next ▶]
-------------------------------------------------------------------------------
side-by-side (synced scroll) | unified | change list (JSON/YAML) | table (CSV)
unchanged runs collapsed to "… 38 unchanged lines" with 3 lines of context
```

Keyboard: `n` / `p` next and previous change, `]` / `[` same. Export: copy as unified patch (Lines/Prose), download HTML report, copy change list as JSON (meaning modes).

## Limits and performance

- Diffing runs in a Web Worker so typing never freezes the page; results stream in when ready.
- Up to 5 MB per side; above that, refuse politely. Character-level refinement is skipped for lines over 2,000 characters.
- PDF text order can be imperfect; the PDF badge says "text only, layout ignored".

## Structure (builder's call within this)

- `src/lib/diff/` pure functions, no React: `detect.ts`, `lines.ts` (pairing, moved), `prose.ts`, `tree.ts` (JSON/YAML), `csv.ts` (parser + table diff), `similar.ts` (similarity, edit distance), `read.ts` (DOCX via fflate + DOMParser, PDF via pdfjs, text files).
- `src/app/tools/diffchecker/` page, worker and view components; the old `src/lib/diff/wordDiff.ts` and its UI are replaced.
- Tests: `*.check.ts` beside each module, run with `node --experimental-strip-types`, added to a `diff:test` npm script. Required cases: typo gets a character diff; rewritten line gets no inner highlight; rewrapped paragraph in Prose shows no change; reordered JSON keys show no change; array of objects reordered by `id` shows moved; CSV with columns reordered shows no change; CSV row matched by key across reordering; plain sentence is not detected as YAML; detection table above, one case per row.

## Left to the builder

Exact colours and layout within the site's existing tool styles (`site.css`, Workbench), worker message format, HTML report styling, and thresholds tuned by the tests (start from the numbers above).
