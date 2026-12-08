# CSV Phase 0a: fix what's broken

Date: 2026-12-08 · Status: approved · Source: `docs/csv-excel-roadmap-2026-12.md` §3.1 and §6

## Why
Several existing CSV tools silently produce wrong data: dropped rows, IDs turned into numbers, and the wrong delimiter guessed. Wrong data is worse than a missing feature, and Phases 0b and 1 build on this code, so it gets fixed first.

## Scope
1. **Shared parser** (`src/lib/tools/micro.ts`):
   - `parseCsv` keeps rows that are a single empty cell; only the final trailing newline is dropped.
   - `detectDelimiter` picks the candidate that gives a consistent field count across sampled rows, ignoring delimiters inside quotes.
2. **CSV → JSON** (`src/app/tools/csv-to-json/Tool.tsx`):
   - Use the shared `parseCsv`, with delimiter detection and an override.
   - Values stay strings by default.
   - Opt-in type inference leaves these as text: leading zeros, hex, exponent forms, and integers beyond 2^53.
   - Trim and empty → `null` become explicit options, both off.
3. **JSON → CSV**:
   - Flatten nested objects to dotted keys (`user.name`), with a "keep as JSON" option.
   - Delimiter choice.
   - UTF-8 BOM on downloads, on by default.
4. **CSV → SQL**:
   - Batch size option, default 500.
   - Dialect picker: Postgres, MySQL (backticks), SQLite, SQL Server (at most 1000 rows per `VALUES`).
5. **Every CSV micro tool is marked `slow`**, so it stops re-running on every keystroke.
6. **Golden-file tests in `micro.check.ts`**:
   - quoted commas and newlines; CRLF, LF and CR line endings; BOM;
   - blank one-column rows; a delimiter inside quotes;
   - leading-zero, 19-digit, `1e5` and `0x1A` values through CSV → JSON;
   - nested JSON flattening; SQL batching per dialect.

## Non-goals
- No new tools or URLs.
- No file drop, no XLSX and no Web Worker; those are Phase 0b.
- No visual redesign; new options use the tools' existing option controls.

## Anti-goals
- Changing a default in a way that alters output for existing users without a visible option. The exceptions are the bug fixes themselves (dropped rows, wrong numbers, wrong delimiter).

## Approaches
There was one sensible way: fix the shared code in place and point the outlier tools at it. Two alternatives were rejected:
- Bringing in Papa Parse now: that's Phase 0b, and pasted text doesn't need it.
- Patching each tool separately: it would keep the duplicate parsers.

## Left to the builder
- Exact option labels.
- Whether the flatten depth is configurable or always full.
- Test file layout inside the self-check.
