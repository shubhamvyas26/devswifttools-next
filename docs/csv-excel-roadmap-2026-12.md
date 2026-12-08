# CSV & Excel tools: feature report and phased roadmap (2026-12-08)

**Status:** report only, nothing built yet. We build it phase by phase.

**Source:** the owner's 90-item feature list. Each item was checked against what the site already ships (`src/data/site-tools.ts`, `src/lib/tools/micro.ts`, `src/lib/tools/data.ts`).

## 1. The problem we are solving

People who work with CSV all day lose time to the same handful of problems. The tools only matter if they make these go away.

| Pain | What usually happens | Our rule |
|---|---|---|
| Excel mangles data | Leading zeros dropped (`00123` → `123`); long IDs turned into `1.23E+15`; `3-4` turned into a date | **Every cell stays text** unless the user asks to convert it. IDs, phone numbers and account numbers are never touched. |
| Keys don't match across files | The same key looks different in each file: `TXN001` vs `txn001 `; `1001` vs `1001.0`. A VLOOKUP silently misses those rows. | Key matching offers **trim**, **ignore case** and **numeric-equal** options, defaulting to trim on. Every join shows its **unmatched count**. |
| Big files | Excel stops at 1,048,576 rows; online tools time out or upload your data | Parsing and every operation run in a **Web Worker**, with a progress bar and a cancel button. The preview grid only renders the rows on screen. |
| Encoding and delimiters | Windows-1252 files come out as `Ã©`; a semicolon CSV opens as one column; Excel shows UTF-8 as garbage | Detect the delimiter and encoding automatically, and let the user change either. Export offers **UTF-8 with BOM (Excel-safe)**, on by default for downloads. |
| Free-text options | Our current tools ask users to type column names ("Columns: name, team") | Column pickers are **chips built from the real headers**, with search, multi-select and drag to reorder. |
| No trust in the result | "Did it work? What changed?" | Every operation shows counts: in/out rows, matched, updated, removed. A before/after preview comes before download. |
| Privacy | Uploading bank or customer files to a random site | Nothing leaves the browser. The libraries are bundled with the site, so no third-party CDN is involved, and no data goes over the network. |

**The bar is "works like a charm":** drop files → see them understood → pick what to do → see the result → download. That should take two clicks and zero typing for the common case.

## 2. The headline scenarios (acceptance tests for the whole suite)

1. **Duplicates by column:** one file, pick `email`; see the groups of duplicate rows with counts, then keep first, keep last or remove all. Download the cleaned file and the duplicate report.
2. **Merge files:** drop 5 monthly exports, some with columns in a different order and one with an extra column. Get one file with a union of headers in the order the user drags them into, plus an optional `source_file` column.
3. **Build one file from three (`txn_id`):**
   - `orders.csv` has `txn_id, amount`; `gateway.xlsx` has `txn_id, status, fee`; `bank.csv` has `ref, settled_on`, where `ref` holds the `txn_id`.
   - The user picks `orders` as the master, maps each file's key column (`txn_id` / `txn_id` / `ref`), and ticks the columns to bring in.
   - Output: one row per order with `amount, status, fee, settled_on`.
   - Report: how many rows matched in each file, which keys were missing, and which keys repeat in a secondary file.
4. **Update a master:** `customers.csv` updated from `changes.csv` by `customer_id`. The user chooses overwrite or fill-blanks-only, and whether to insert new rows. Report: updated / unchanged / inserted / not found.
5. **Reconcile:** internal vs gateway transactions. Each discrepancy class is kept separate (missing in A, missing in B, amount mismatch, duplicate in A/B), each with its own download.

## 3. What we already have (about 20 CSV tools)

All of them are single-input, paste-text tools built on `parseCsv`/`toCsv` in `micro.ts`:
- **No multi-file input.**
- **No XLSX.**
- **The preview stops at 500 rows** (`htmlTable`).
- **Everything runs on the main thread.**

| Existing tool | Covers roadmap item | Gap |
|---|---|---|
| `csv-duplicates` | 1, 21 (partly) | Exact whole-row duplicates only: no column choice, case/trim options or keep first/last |
| `csv-missing` / `csv-analyzer` | 2, 3 (partly) | Report only: no fill (default, previous/next, mean/median), no type-looks-like (email/ID/date) |
| `csv-validator` | 41, 62 (partly) | Structure only (field counts, headers); no rules on values |
| `csv-cleaner` | 14 (partly) | Trim/collapse/empty rows/header case; no title case, special chars or line-break removal per column |
| `csv-sort-filter` | 19, 20 (partly) | One sort key; filter is a typed expression, not a builder |
| `csv-split-column`, `csv-merge-columns` | 11, 12 | Separator only: no fixed width or regex split; no prefix/suffix |
| `csv-studio` | 7 (partly) | Pick/rename/slice columns; no drag reorder, duplicate column or saved order |
| `csv-delimiter-converter`, `tsv-to-csv`, `csv-to-tsv`, `csv-formatter` | 60 | Done |
| `csv-to-json`, `json-to-csv`, `csv-to-sql` | 52, 53, 54 | Exist, but have real correctness bugs (see 3.1). JSON→CSV does **not** flatten nested objects: it writes them as JSON strings. |
| `csv-chart` | 34 (partly) | Has group-by Sum/Average/Count for charts only |
| `mock-csv` | 70 (partly) | Fake rows; no schema relationships |
| `diffchecker` | 40 (partly) | Text diff; not key-based |

### 3.1 Existing tools: quality and performance problems found in the code

These were found by reading the code. They should be fixed whatever happens with the new tools. The **correctness bugs come first**: they silently produce wrong data, which is worse than a missing feature.

**Correctness: wrong output today**

| Tool | Problem (file) | Example | Fix |
|---|---|---|---|
| `csv-to-json` | Has its own parser that splits on `\n` before handling quotes (`src/app/tools/csv-to-json/Tool.tsx`) | A quoted cell containing a newline (addresses, notes) breaks the row in two; `\r\n` files leave a `\r` on the last field | Use the shared RFC 4180 `parseCsv` |
| `csv-to-json` | Comma only | Semicolon or tab files come out as one column | Detect the delimiter (shared `detectDelimiter`), with an override |
| `csv-to-json` | Any value that passes `!isNaN(v)` becomes a number | `00123` → `123`, `0x1A` → `26`, `1e5` → `100000`, and 19-digit IDs lose precision | Strings by default. Opt-in type inference that keeps leading zeros, hex, exponent forms and numbers beyond 2^53 as text. |
| `csv-to-json` | Trims every value; turns empty cells into `null` | `"  indented"` loses its spaces; empty vs missing can't be told apart | Trim and empty → null as explicit options |
| `json-to-csv` | Nested objects become JSON text in one cell; comma only; no BOM | `{"user":{"name":"A"}}` gives a `user` column holding `{"name":"A"}` | Flatten to `user.name` (option: depth/keep JSON); delimiter choice; BOM for Excel |
| `csv-to-sql` | One `INSERT … VALUES` holding every row; ANSI quoting only | 50k rows make one statement too large for many databases; SQL Server caps a `VALUES` list at 1000 rows; MySQL users want backticks | Batch size option (default 500); dialect picker (Postgres/MySQL/SQLite/SQL Server) |
| `csv-duplicates` | Whole-row match only; the "Show duplicates" output loses the original row numbers | Rows that differ only by a trailing space or letter case count as unique | Phase 1 Duplicate Finder (item 1) |
| shared `detectDelimiter` (`micro.ts`) | Counts delimiter characters in the first 5 lines, including inside quotes, and picks the largest total | A comma CSV with a quoted description full of semicolons is detected as semicolon-separated | Pick the delimiter that gives a **consistent field count** across the sampled rows, ignoring quoted text |
| shared `parseCsv` | Drops rows that are a single empty cell | A one-column file with blank values loses those rows, so row counts no longer match the source | Keep them; only drop the final trailing newline |

**Performance: slow or frozen on real files**

| Where | Problem | Effect | Fix |
|---|---|---|---|
| `src/app/tools/[slug]/Tool.tsx` | Micro tools re-run synchronously on **every keystroke** unless flagged `slow`. No CSV tool is flagged. | Pasting a 20 MB CSV re-parses on each key press; the tab freezes | Mark every CSV tool `slow`. In Phase 0, move CSV work into the worker. |
| `parseCsv` | Builds every cell by appending one character at a time | Fine for kilobytes, slow and memory-heavy past about 20 MB | Slice substrings between delimiter indexes. For files: Papa Parse in a worker, streaming in chunks. |
| `htmlTable` (`data.ts`) | Builds the whole table as one HTML string in an iframe, capped at 500 rows | Large previews are slow, and anything past 500 rows can't be seen | Virtualized grid (section 4.4) |
| All CSV tools | Paste only; the whole file goes through a text editor | A 100 MB file in an editor alone can freeze the browser | Drop a file; the data never goes into the editor; only a preview is shown |

**Quality: works, but frustrates**

| Tool | Improvement |
|---|---|
| `csv-studio`, `csv-split-column`, `csv-merge-columns`, `csv-sort-filter`, `csv-chart` | Column names are typed into text fields. Replace them with chips built from the headers; typos become impossible. |
| `csv-sort-filter` | Filter syntax isn't discoverable: add a condition builder and keep the text form as "advanced". Multi-column sort. Natural sort, so `file10` comes after `file9`. |
| `csv-analyzer` / `csv-missing` | Plain-text report: make it a table per column with type, %-empty bar, uniques and top values. Let a user click a column to filter the rows. |
| `csv-validator` | Stops listing at 200 issues and gives no way to export them: add an export of all issues, and the problem rows. Add checks for bad encoding bytes and mixed line endings. |
| `csv-cleaner` | Apply the options per column rather than file-wide. Show how many cells each option changed. |
| All CSV downloads | No UTF-8 BOM, so non-English text shows as garbage when the file is opened in Excel. Add BOM on by default, with a toggle. Name the file after the input file. |
| All CSV tools | No XLSX in or out. Phase 0 adds both to every tool. |

## 4. The shared foundation: build it first ("Data Workbench")

One engine and one page shell, used by every tool below. Each tool is a **mode** of the workbench with its own URL, guide and SEO, which is the pattern the catalogue already uses for aliases. No tool brings its own parser, grid or exporter.

**4.1 Import**
- Drop zone: many files, CSV/TSV/TXT/XLSX/XLS/ODS/JSON.
- Each file becomes a card showing its name, rows × columns, detected delimiter, encoding and sheet, with a sheet picker for workbooks.
- Paste text and "Try sample" stay as the zero-friction way in.
- The header row is auto-detected, with a "First row is data" toggle. Blank and duplicate header names get unique names (`amount`, `amount_2`).

**4.2 Data model**
- Columnar string arrays held in the worker. The UI only receives the rows it is showing.
- Types are inferred for display, profiling and sorting only; the stored cells are never changed.

**4.3 Engine (runs in the worker)**
These operations, written once and reused:
- parse
- filter
- sort (multi-key, natural)
- dedupe
- hash join
- group / aggregate
- pivot
- diff
- validate
- transform column

Every operation reports progress, can be cancelled, and returns stats along with its output.

**4.4 Grid**
- A virtualized table that renders only the rows on screen, so a million rows scroll smoothly.
- Sticky header, right-aligned numbers, column type badge, click to sort the preview.
- Row and cell highlights show what an operation changed: added, removed, changed old → new.

**4.5 Column picker**
- Chips from the real headers, with search, multi-select and drag to reorder.
- Key fields show a sample of their values, so the user can see that `ref` really holds transaction IDs.

**4.6 Export**
- Formats: CSV (delimiter of choice, BOM toggle), XLSX, JSON, TSV.
- Multi-output tools (duplicates, reconcile, compare) offer one file per bucket or one XLSX with a sheet per bucket.
- File names are derived from the input names.

**4.7 Settings and recipes**
- Remember the last options per tool, respecting the site's storage toggle (`src/lib/storage.ts`).
- Phase 3 adds named recipes that can be exported and imported as JSON.

**Library picks**
Each is lazy-loaded and kept out of the server bundle. That uses the same `next.config.ts` server alias that fixed the Worker startup limit.

| Need | Pick | Why / rejected |
|---|---|---|
| CSV parse | **Papa Parse** (MIT, ~45 KB) | Worker plus chunked streaming, encoding via `FileReader`, battle-tested quoting. Our `parseCsv` is fine for paste-size input but builds strings char by char: too slow for 200 MB. Keep it for the existing micro tools. |
| XLSX/XLS/ODS read+write | **SheetJS CE from the official `cdn.sheetjs.com` tarball** (Apache-2.0) | Reads every Excel flavour. **Not the npm `xlsx@0.18.5`**, which is stale and has known prototype-pollution and ReDoS advisories. ExcelJS (MIT) was the alternative: better styling, but heavier, and it reads only XLSX. Revisit it in Phase 3 for styled output. |
| Grid | Our own windowed table (~150 lines), or `@tanstack/react-virtual` (MIT, ~10 KB) | No full data-grid dependency; we need display, not editing |
| Big data / SQL | **DuckDB-Wasm: defer to Phase 3**, as an opt-in "large file mode" | Several MB of WASM. JS hash joins and group-bys in a worker handle the target sizes. |
| Worker RPC | plain `postMessage` | Comlink isn't needed for a handful of message types |
| Formulas | Own small expression parser (Phase 2) | Safe by construction: no `eval`. Formula.js adds 300+ functions nobody asked for. |

**Performance budget**

These are release gates: a tool doesn't ship until it meets them. They're targets, not yet measured. Measure on a mid-range laptop in Chrome, with a fixed benchmark file set checked into the repo as generators, not as data.

| Measure | Budget |
|---|---|
| Typing/clicking while a job runs | Main thread never blocked > 50 ms (all heavy work in the worker) |
| First rows visible after dropping a 100 MB CSV | < 1.5 s (stream the first chunk; finish parsing in the background) |
| Full parse, 100 MB / ~1 M rows × 20 columns | < 4 s |
| Dedupe or join on 1 M × 1 M rows (hash join) | < 3 s |
| Sort 1 M rows on one key | < 2 s |
| Grid scroll on 1 M rows | 60 fps; no more than ~100 rows in the DOM |
| Export 1 M rows to CSV | < 3 s, streamed to a Blob (never one giant string) |
| Memory | Up to about 3× the input file size. Warn before loading over 500 MB; suggest large-file mode (Phase 3). |
| JavaScript cost on pages without the tool | 0 KB added to the shared bundle. Papa Parse, SheetJS and the grid load only on the CSV pages, and only once used. |
| Server Worker bundle | 0 KB added (server alias, as in `next.config.ts`) |

**Quality gates** (every tool, before release)
- **Golden-file tests** run in the self-check, covering:
  - quoted commas and newlines, doubled quotes;
  - CRLF/LF/CR, BOM and no BOM, Windows-1252;
  - an empty file, a header with no rows, duplicate and blank headers, ragged rows;
  - leading-zero IDs, 19-digit IDs, `1e5`, `0x1A`, dates in DD/MM and MM/DD, Indian (`1,00,000`) and European (`1.000,50`) numbers;
  - emoji and right-to-left text.
- **Round-trip test:** CSV → workbench → CSV gives the same bytes, except for opted-in changes. XLSX → CSV keeps the text of IDs.
- **Counts add up:** for every operation, in = kept + removed (or matched + unmatched). This is asserted in the code, not just in tests.
- **No silent coercion:** any change to a value's type is visible in the preview and listed in the stats.

**Existing tools get the foundation for free:** after Phase 0 they accept dropped files and XLSX, and preview beyond 500 rows. Their URLs, guides and samples stay as they are.

## 5. The 90 items: verdict for each

Legend:
- **Have:** already shipped.
- **Upgrade:** exists, needs the listed work.
- **New:** build it.
- **Mode of X:** folded into another tool, with its own landing URL where it earns search traffic.
- **Later/Skip:** with the reason.

### 5.1 Data quality (items 1–5)
| # | Item | Verdict | Notes |
|---|---|---|---|
| 1 | Duplicate Finder | **Upgrade** `csv-duplicates` | Key columns (single or composite), case/trim/ignore-empty options, keep first/last/none, groups with counts. Export uniques, duplicates and a report. |
| 2 | Missing Value Finder | **Upgrade** `csv-missing` | Treat `null`/`NA`/`-`/whitespace as missing (editable list). Remove rows, or fill with a default, previous/next value, or mean/median/zero. |
| 3 | Data Profiler | **Upgrade** `csv-analyzer` | Median, top values, string lengths, date range, a "looks like" guess (ID/email/date/amount/phone) and % invalid |
| 4 | Data Validator | **New** | Rules per column: required, type, regex, range, allowed values, email/phone/date format, unique. Output: valid rows, and invalid rows with a `_errors` column. |
| 5 | Find & Replace | **New** | Whole file or chosen columns; exact/contains/regex, case, a batch list of pairs, replace empties. Shows the count of cells changed and a preview. |

### 5.2 Merge & integration (items 6–10): **the owner's core asks**
| # | Item | Verdict | Notes |
|---|---|---|---|
| 6 | Merger (append rows) | **New** | Match columns by name (case/trim-insensitive), union of headers, map differently named columns, `source_file` column, choose files and columns, drag order |
| 7 | Column Reorder & Extractor | **Upgrade** `csv-studio` | Drag reorder, move to start/end, duplicate a column, rename inline. Remember the order. |
| 8 | Multi-file Joiner | **New** (flagship) | One master and N lookups; a key per file (composite allowed); left/inner/full join. Duplicate keys in a lookup: first, last, all (expand rows) or flag. Matched/unmatched counts and downloads for each file, plus a key-type mismatch hint ("`1001` vs `1001.0`"). |
| 9 | CSV Updater | **New** | Overwrite vs fill-blanks-only, skip blank source values, insert new rows (optional). Counts: updated/unchanged/inserted/not found, and a changed-cell highlight. |
| 10 | Compare two files | **New** | Key-based diff: added/removed/changed rows, with each changed cell's old → new. Compare all columns or chosen ones; ignore case/whitespace/number format. Downloads per bucket. |

### 5.3 Transform (items 11–24)
| # | Item | Verdict | Notes |
|---|---|---|---|
| 11 | Column Splitter | **Upgrade** `csv-split-column` | Add fixed width and regex |
| 12 | Column Merger | **Upgrade** `csv-merge-columns` | Add prefix/suffix and skip-empty |
| 13 | Type Converter | **New** | Text ↔ number (strip `₹ , $` and spaces; Indian/European number formats), booleans, dates to ISO. Invalid values are flagged, never silently zeroed. |
| 14 | Text Transformer | **Upgrade** `csv-cleaner` | Per-column title/upper/lower case, strip special chars, line breaks, NFC normalisation |
| 15 | Date Formatter | **New** | Detect the input format per column (DD/MM vs MM/DD ambiguity shown and asked, never guessed silently); output format; extract year, month or day; invalid-date list |
| 16 | Number Formatter | Mode of 13 | Decimals, rounding, %, thousands separators (Indian lakh grouping too) |
| 17 | Transpose | **New** (small) | |
| 18 | Pivot & Unpivot | **New** (Phase 2) | Rows, columns, values; SUM/COUNT/AVG/MIN/MAX/DISTINCT. Unpivot chooses the id columns. |
| 19 | Row Filter | **Upgrade** `csv-sort-filter` | Visual condition builder (AND/OR groups); keep the typed expression as "advanced" |
| 20 | Sort | **Upgrade** `csv-sort-filter` | Multi-key, natural sort, custom order list |
| 21 | Row Deduplicator | Mode of 1 | Separate landing URL ("remove duplicate rows from CSV") |
| 22 | Row Splitter | **New** (Phase 2) | By row count or by column value. Downloads as a ZIP (`fflate` is already in the project). |
| 23 | Row Sampler | Mode of 19 | Random N or %, top/bottom N |
| 24 | Conditional Column | Mode of 42 | |

### 5.4 Analysis (items 25–34): Phase 2
| # | Item | Verdict | Notes |
|---|---|---|---|
| 25 | Group By & Aggregate | **New** | SUM/COUNT/AVG/MIN/MAX/FIRST/LAST/DISTINCT COUNT. Builds on the existing chart group-by code. |
| 26 | Frequency Counter | Mode of 25 | Count, %, rank |
| 27 | Running Total | Mode of 42 | Cumulative sum, count and average, with an optional group reset |
| 28 | Subtotals | Mode of 25 | Subtotal rows inserted per group |
| 29 | Percentage Calculator | Mode of 25 | % of total, % change, share |
| 30 | Rank & Top N | Mode of 25 | |
| 31 | Cross Tabulation | Mode of 18 | A pivot with COUNT |
| 32 | Outlier Detector | **New** | IQR or z-score, flagged rows |
| 33 | Correlation | Later | Niche; Phase 3 |
| 34 | Distribution | Upgrade 3 | Histogram per numeric column inside the profiler |

### 5.5 Reconciliation (items 35–41): Phase 2, high value for finance users
| # | Item | Verdict | Notes |
|---|---|---|---|
| 35 | Transaction Reconciliation | **New** (flagship) | Two files, key mapping. Classes: matched, missing in A, missing in B, field mismatch, duplicate key in A/B. Never one generic "mismatch". |
| 36 | Amount Reconciliation | Mode of 35 | Choose the columns to compare; absolute or % tolerance; totals per class |
| 37 | Record Matching (fuzzy) | Later | Phase 3. Needs careful UX (confidence scores, manual accept), or it causes wrong matches in money data. |
| 38 | Multi-file Reconciliation | Mode of 35 | N files on one key: a presence matrix (✓/✗ per file) and which file disagrees |
| 39 | Schema Comparison | **New** (small) | Missing/extra columns, order, inferred type differences |
| 40 | Row-level Diff | Mode of 10 | Cell-level highlight view |
| 41 | File Integrity Checker | **Upgrade** `csv-validator` | Add mixed line endings, bad encoding bytes and stray quotes, with the line numbers |

### 5.6 Formulas (items 42–49): Phase 2
| # | Item | Verdict | Notes |
|---|---|---|---|
| 42 | Formula Column | **New** | A small documented language: `+ - * /`, comparisons, `IF`, `AND`/`OR`, `CONCAT`, `LEFT`/`RIGHT`/`MID`, `UPPER`/`LOWER`/`TRIM`, `ROUND`, `ABS`, `DATE_DIFF`, `DATE_ADD`, `YEAR`/`MONTH`/`DAY`, `COALESCE`. Column names are written as `amount` or `[net amount]`. Live preview of the first rows; errors point to the exact position. |
| 43 | IF/ELSE Column | Mode of 42 | A rule-builder UI that writes the formula for you |
| 44 | VLOOKUP/XLOOKUP | Mode of 8 | Its own landing URL ("vlookup between two csv files"), with a big search audience |
| 45 | SUMIF/COUNTIF | Mode of 25 | |
| 46 | Arithmetic | Mode of 42 | |
| 47 | String formulas | Mode of 42 | |
| 48 | Date formulas | Mode of 42 | Includes business days |
| 49 | Sequence Generator | Mode of 42 | `ROW()` plus a pattern (`INV-0001`) |

### 5.7 File utilities (items 50–62)
| # | Item | Verdict | Notes |
|---|---|---|---|
| 50 | CSV → XLSX | **New** (Phase 1) | Typed cells only where the user opts in; IDs stay text. Header bold, frozen header row, autofilter, column widths. |
| 51 | XLSX → CSV | **New** (Phase 1) | Choose the sheets: one CSV, or a ZIP with one CSV per sheet |
| 52, 53 | CSV ↔ JSON | **Have** | Gets file input from Phase 0 |
| 54 | CSV → SQL | **Have** | Add `CREATE TABLE` with inferred types if it's missing |
| 55 | SQL → CSV | Skip | It's ambiguous: it would mean parsing `INSERT` statements. Low demand. Revisit only if users ask. |
| 56 | Sheet Merger | Mode of 6 | Sheets of one workbook are treated as files |
| 57, 58 | Sheet Extractor / Workbook Splitter | **New** (Phase 3) | |
| 59 | Sheet Renamer | Phase 3, with 57 | |
| 60 | Delimiter Converter | **Have** | |
| 61 | Encoding Converter | **New** (Phase 1, small) | Windows-1252/ISO-8859-1/UTF-16 → UTF-8 (± BOM), using `TextDecoder` |
| 62 | Inspector | Mode of 41 | |

### 5.8 Data preparation (items 63–72): Phase 3
| # | Item | Verdict | Notes |
|---|---|---|---|
| 63, 64 | JSON Column Expander / Flattener | **New** | Reuses the JSON→CSV flattening code |
| 65 | Array Exploder | **New** | Split a cell on a separator into rows |
| 66 | Normalizer | Mode of 14 + 5 | A mapping table of variants → canonical values |
| 67 | ID Generator | Mode of 42 | UUID column via `crypto.randomUUID` |
| 68, 69 | Masking / Anonymizer | **New** | Email `a***@x.com`, keep the last 4 digits, consistent pseudonyms per value (salted hash, salt never leaves the page) |
| 70 | Synthetic Data | **Have** `mock-csv` | Schema relationships later |
| 71, 72 | Column Mapping / DB Import Prep | **New** | Map to a target schema, required-field check; ties into 4 and 54 |

### 5.9 Excel internals (items 73–82): Phase 3
SheetJS CE reads formulas, cached values, comments, hyperlinks, defined names and hidden sheets.
- **New, one tool with tabs:** Workbook Inspector (77), covering formulas (73), named ranges (78), hyperlinks (79), comments (80) and blank rows/columns (81).
- **New:** Formula → values (74 = 82, the same thing), using cached values.
- **Later:** conditional formatting (75) and data-validation rules (76). Writing styles needs SheetJS Pro or ExcelJS; decide when Phase 3 starts.

### 5.10 Automation (items 83–90): Phase 3, the long-term differentiator
| # | Item | Verdict | Notes |
|---|---|---|---|
| 86, 88 | History/undo, before/after | **Foundation** | Built into the workbench from Phase 0, not separate tools |
| 84, 87 | Saved configs / export-import | **New** | Recipe = list of `{op, options}` as JSON, stored locally |
| 83 | Pipeline | **New** | Chain recipe steps on the workbench: each step's output feeds the next, and each step shows its counts |
| 85 | Batch | **New** | Run a recipe over N files; download a ZIP |
| 89 | Schema templates | Mode of 71 | |
| 90 | Processing report | **New** (small) | Steps, counts and warnings as Markdown/PDF, using the PDF code the site already has |

## 6. Phases

**Phase 0a: Fix what's broken** (small, do first, ship on its own)

> **Done 2026-12-08** on `feat/csv-phase0a`. Spec: `docs/superpowers/specs/2026-12-08-csv-phase0a-design.md`; plan: `docs/superpowers/plans/2026-12-08-csv-phase0a.md`.

- Fix every correctness bug in 3.1: CSV→JSON parser and coercion, JSON→CSV flattening, CSV→SQL batching and dialects, delimiter detection, dropped blank rows.
- Mark the CSV micro tools `slow` so they stop re-running on every keystroke.
- Add the golden-file tests above to `micro.check.ts`.

**Phase 0b: Foundation** (no new catalogue entries; every existing CSV tool gets better)

> **Done 2026-12-08** on `feat/csv-phase0b`. Spec: `docs/superpowers/specs/2026-12-08-csv-phase0b-design.md`; plan: `docs/superpowers/plans/2026-12-08-csv-phase0b.md`. Shipped: multi-file CSV/TSV input with encoding detection (UTF-8, UTF-16, Windows-1252), worker runs with Cancel, a windowed grid, column chips, export to CSV (± BOM), TSV, JSON and Excel, on all 16 CSV tools. Excel: XLSX/XLSM/XLS/ODS reading with a sheet picker and XLSX export (all cells as text), via SheetJS CE 0.20.3 vendored in `vendor/` (npm here refuses remote tarballs). Not yet: undo.

- Workbench shell: multi-file import, CSV/XLSX/XLS/ODS reading, sheet picker, worker engine, virtualized grid, column-chip picker, export (CSV ± BOM, XLSX, JSON), progress/cancel, undo.
- Move the existing CSV tools onto it.
- Server-bundle alias for the new libraries; a size check on the Worker bundle.
- Self-check tests for the engine: parse edge cases, joins with duplicate keys, the case/trim matching matrix, BOM round-trip, the 1 M-row benchmark.

**Phase 1: The owner's asks and essentials (about 14 tools)**
- 1 Duplicate Finder (+21 landing)
- 6 Merger (+56)
- 7 Column Reorder/Extractor
- 8 Multi-file Joiner (+44 VLOOKUP landing)
- 9 Updater
- 10 Compare (+40)
- 5 Find & Replace
- 4 Validator
- 2 Missing values (fill)
- 3 Profiler upgrade
- 13/16 Type & Number converter
- 15 Date formatter
- 50 CSV → XLSX
- 51 XLSX → CSV
- 61 Encoding converter
- 41/62 Integrity check upgrade
- 11/12/14/19/20 upgrades

**Phase 2: Analysis, reconciliation and formulas**
- 18 Pivot/Unpivot (+31)
- 25 Group By (+26, 28, 29, 30, 45)
- 32 Outliers
- 35 Reconciliation (+36, 38)
- 39 Schema compare
- 42 Formula column (+27, 43, 46–49, 24)
- 17 Transpose
- 22 Row splitter
- 23 Sampler

**Phase 3: Excel internals, data prep, automation, large files**
- 57–59 sheet tools
- 63–69 and 71–72 data prep
- 77/74 Workbook inspector and formula → values
- 83–90 recipes, pipeline and batch
- 37 fuzzy matching
- 33 correlation
- DuckDB-Wasm large-file mode
- 75–76 styled Excel output (library decision first)

## 7. Standards every tool must meet

Every tool must meet the existing site rules: guide, FAQs, sample and self-check. On top of those:
- Works with **zero typing** for the sample, and with **one drop** for real files.
- Never changes a cell the user didn't ask to change; IDs keep their leading zeros, and long numbers aren't turned into scientific notation.
- Shows counts for what it did, and a preview, before download.
- Shows a "Your files stay on this device" note in the header (the existing `LocalBadge`).
- Keyboard-reachable column pickers; the grid can be read by screen readers (real `<table>` semantics on the visible window).
- Errors name the file, row and column, and say what to do.

## 8. Open decisions (owner)

1. **XLSX styling in Phase 3:** either ExcelJS, which is heavier, or keep plain SheetJS output, which gives bold header, freeze row, filter and widths only.
2. **One workbench page with modes, or each tool its own page:** recommended is one engine and shell with many URLs, as the catalogue already does for aliases. Each URL lands in its mode with a matching guide.
3. **Large-file mode (DuckDB-Wasm):** whether it's worth several MB of download for files over about 500 MB. Measure demand after Phase 1.
