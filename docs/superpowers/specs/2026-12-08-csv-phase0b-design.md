# CSV Phase 0b: the table foundation

Date: 2026-12-08 · Status: approved (owner: "just continue with the plan") · Source: `docs/csv-excel-roadmap-2026-12.md` §4 and §6

## Why
Every CSV tool today:
- is paste-only, so a 50 MB file has to go through a text editor;
- runs on the main thread, so the tab freezes;
- can't read or write Excel;
- shows at most 500 rows.

Phase 1's new tools (merge, join, compare and so on) need file input, a big-table grid, column pickers and export anyway. This phase builds those once, and the 16 existing CSV tools get them for free.

## What ships
1. **Files in.** Every CSV tool takes dropped or picked files: `.csv .tsv .txt .xlsx .xls .ods`, several at once.
   - Each file shows as a card: name, rows × columns, encoding and delimiter, and a sheet picker for workbooks.
   - One file (or the pasted text) is the active input.
   - Pasting and "Load sample" keep working.
2. **Encoding.**
   - UTF-8 (with or without a BOM) and UTF-16 (detected by its BOM).
   - Windows-1252 is the fallback when the bytes aren't valid UTF-8.
3. **Runs in a Web Worker.** The tool's existing `run()` executes off the main thread.
   - A **Cancel** button terminates the worker.
   - Reading large files shows progress.
4. **Output grid.**
   - Tools whose output is a table show it in a windowed `<table>`: only the visible rows are in the DOM, with a sticky header and right-aligned numbers.
   - The grid scrolls through every row, with no 500-row cap.
   - A Text tab still shows the raw output.
5. **Export** of table output:
   - CSV (with an Excel-safe BOM toggle, on by default) and TSV;
   - XLSX: every cell written as text so IDs keep their zeros, plus an autofilter and column widths;
   - JSON (array of objects).
   - File names are derived from the input file name.
6. **Column chips.** Options that take column names become chips built from the real headers: click to add or remove, with search.
7. **Faster `parseCsv`.** It slices substrings instead of appending one character at a time.

## Decisions (the builder's calls; the owner skipped the Q&A)
- **No Papa Parse.** Files are decoded to text and the tools' own `parseCsv` handles them. With the speed-up in item 7 that's enough; 0 KB added.
- **SheetJS CE 0.20.3** from the official `cdn.sheetjs.com` tarball (Apache-2.0). It's loaded only inside the worker and aliased away from the server bundle.
- **No grid library.** An own windowed table, about 100 lines.
- **Undo/history and engine operations are deferred.** Filter, join, group and the rest land with the Phase 1 tool that first needs each one. The existing tools are pure functions of their input, so undo adds nothing for them yet.
- **The data stays in the worker.** The main thread receives only the visible page of rows, plus text output capped at 1 MB for display; the full output is available through Download.

## Non-goals
- New catalogue tools, recipes, or DuckDB.
- Styled XLSX: no bold header or frozen row, since SheetJS CE can't write styles.

## Anti-goals
- **Any data leaving the browser.** No CDN at runtime; the library is bundled.
- **Any change to the 16 tools' text output** for the same input.
- **Adding JavaScript to pages without a CSV tool.**
