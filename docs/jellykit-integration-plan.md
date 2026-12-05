# jellykit.site → DevSwiftTools: tool inventory and integration plan

Source: the 13 category pages on https://jellykit.site, read 2026-12-04. The site lists **548 unique tools**. Its per-category counts add up to 698 because 150 tools appear in more than one category. Each tool below is listed once, under the first category it appears in. Its URL is `https://jellykit.site/tools/<slug>/`.

> Copy the *ideas*, not the site. Write our own names, descriptions, guides and UI. Do not lift their text, icons or layout.

## Progress

- **2026-12-05: Phase 0 and Phase 1 done.**
  - The shared tool registry is in `src/lib/tools/micro.ts`, served by `src/app/tools/[slug]`.
  - There are 13 categories in `src/data/site-tools.ts`, each with a page at `/tools/category/<id>`. The home page shows 6 tools per category and links to the rest.
  - All 84 P1 tools are live, plus 25 alias pages built on that logic. The self-check also confirms the catalogue and the code agree.
  - Run the self-check with `node --experimental-strip-types src/lib/tools/micro.check.ts`.
  - Not done yet: aliases of the hand-built tools (`url-decoder`, `json-validator`, `unix-timestamp`…), SHA-1/384/512 + HMAC in the hash tool, and UUID v7.
- **2026-12-05: Phase 2 and Phase 3 done.**
  - P2 is in `dev.ts`, `ref.ts`, `net.ts` and `crypto.ts`; Keyboard Tester has its own route.
  - P3 is in `design.ts` (CSS generators, color, type, SVG, OG image, sizing) and `data.ts` (CSV studio/analyze/clean/split/merge/sort-filter/chart, Markdown editor). SVG to PNG is the first file tool.
  - Chart library decision: none. Charts are hand-written SVG (`chart()` in `data.ts`), with PNG export through the existing `png` option.
  - Markdown uses `micromark` + GFM (now direct dependencies). Raw HTML is escaped unless the user ticks Allow raw HTML.
  - Previews can read the input via `Opts.input`.
  - Catalogue: groups now belong to a **section** (`SECTIONS` in `site-tools.ts`). The home page renders by section with a jump nav, and the filter hides empty sections. New phases add a section: P4–P6 → "Files & media", P7 → "Everyday".
  - Phase 4 was next; it is now done (below).
- **2026-12-05: Phase 4 done.**
  - All 75 P4 tools plus 27 aliases are live, in a new **Files & media** section with 6 groups: Image basics, Image converters, Photo effects & filters, Edit, annotate & mockups, Icons & image info, Files & archives. QR Code Scanner sits in the QR group.
  - `pixels.ts` holds the pure pixel and byte math: color matrices, blur, sharpen, edges, halftone, CVD, chroma key, k-means palette, a GIF decoder, an ICO writer and lossless JPEG/PNG metadata stripping. The self-check tests it in Node, including a gifenc → decodeGif round trip and MD5 against node:crypto.
  - `image.ts` is the canvas engine (load → edit → encode). Format pairs, batch presets and effect presets are the same tool with different defaults (`preset()`). `files.ts` holds hex, hashes (MD5/SHA/CRC32), sniffing, AES-GCM file encryption (`DSTF` header), ZIP via fflate, folder sizes, rename, duplicates and compare.
  - FileTool gained `directory` (a folder picker, plus folder drop that keeps paths). The PNG export option `png: -1` uses the SVG's own size.
  - Shortcuts, to upgrade later: crop and redact take numbers rather than a drag-to-select box; the QR scanner reads image files, not the live camera; background removal is a color key, not an AI cutout.
  - Phase 5 was next; it is now done (below).
- **2026-12-05: Phase 5 done.**
  - All 56 P5 tools plus 3 aliases (pdf-to-jpg/png/webp) are live, in a new **PDF** section with 7 groups: View & edit, Convert, Organize pages, Page layout & print, Stamp & sign, Protect & clean, Inspect & analyze.
  - `pdf.ts` is the engine: pdf-lib (the @cantoo fork, which adds AES-256) for editing, and pdf.js for rendering and text.
    - The self-check runs every pdf-lib tool in Node, with exact page orders, rotation maths and protection round trips. Poppler also opened the outputs, including encrypted ones.
  - Decisions:
    - **No qpdf.** The @cantoo fork encrypts with AES-256 (V5 R6) and decrypts by password. Unlocking must delete the orphaned /Encrypt dictionary, which `open()` does.
    - **No in-place page removal.** pdf-lib keeps removed pages' objects in the file, so delete, split and extract copy only the kept pages into a fresh document. The self-check asserts that deleted text is gone.
    - **Secure redaction** turns the matched pages into images with black boxes (the text is gone) and copies the other pages untouched. Boxes are placed by measured text width, because per-character estimates left letters visible.
    - **Compression** re-encodes images only (RGB JPEG, Flate RGB/Gray/Indexed), keeps an image only when it gets smaller, and returns the original when nothing shrinks.
  - New `FileTool.paste` field: typed text becomes a file (text-to-pdf, markdown-to-pdf, html-to-pdf).
  - Hand-built pages in `src/components/tools/pdf/`:
    - PdfViewer: lazy pages, zoom, search and full-screen presentation. Used by pdf-viewer and pdf-presentation.
    - PdfEditor: text, box, highlight, white-out, image, and page reorder/rotate/delete. Used by pdf-editor, and by pdf-annotate and pdf-studio, which are catalogued as aliases.
  - Shortcuts, to upgrade later:
    - Standard fonts only (WinAnsi), so non-Latin text prints "?".
    - HTML to PDF ignores CSS.
    - Crop hides content (crop box) rather than removing it.
    - The viewer has no selectable text layer.
    - The editor has no undo history.
  - Phase 6 was next; it is now done (below).
- **2026-12-05: Phase 6 done.**
  - All 37 P6 tools are live, in a new **Audio & video** section ("Files & media" is now "Images & files") with 5 groups: Edit audio, Generate sound, Inspect & visualize, Edit video, Record & capture.
  - `media.ts`:
    - Pure code: the WAV codec (8, 16, 24 and 32-bit PCM and float in; 16-bit out), the DSP (gain, normalize, fade, resample, WSOLA time-stretch, pitch shift, silence removal, channels, join), the generators, an FFT, waveform and spectrogram images, and an MP4 box parser.
    - The self-check runs the audio tools end to end on WAV, and measures tempo and pitch by zero crossings.
    - The browser decodes other formats with `decodeAudioData`.
  - Decisions:
    - **No ffmpeg.wasm.** Video edits (trim, crop, resize, compress, rotate/flip, speed, mute, convert) play the file into a canvas and record it with MediaRecorder. That is one code path with no 30 MB download.
      - Cost: it runs in real time with the tab visible.
      - It must finish on the `ended` event, because `requestVideoFrameCallback` stops after the last frame.
    - Audio output is always WAV (lossless; there is no MP3 encoder).
    - The PNG encoder moved to `files.ts` (it uses CompressionStream) and is shared by PDF and media.
  - Generators are FileTools with `accept: ''`. The page hides the drop zone and shows their options as a form.
  - The recorders (screen, webcam, voice, webcam photo) are hand-built pages using `src/components/tools/MediaCapture.tsx`.
  - Shortcuts, to upgrade later:
    - Video re-encoding runs in real time, and its WebM output carries no duration header.
    - Square, saw and triangle tones are not band-limited.
    - Normalization is by peak, not LUFS.
    - Sample-rate conversion is linear.
    - The recorders were checked by rendering only; real capture needs a permission prompt.
  - Next: Phase 7 (everyday, in the "Everyday utilities" section). Then the leftovers: aliases of hand-built tools, and UUID v7.
- **2026-12-05: Phase 7 and the leftovers done. Every planned tool is live: 547 catalogue entries, each with a guide.**
  - P7 is in `everyday.ts`:
    - 16 calculators, 17 money, 10 business and 10 document tools (PDFs via pdf-lib).
    - Health and life tools.
    - Social text tools and Code 128 / EAN-13 / UPC-A barcodes.
  - The 4 social image tools (meme, resizer, profile picture, maker) are in `image.ts`.
  - Stopwatch, timer, Pomodoro and metronome are hand-built in `src/components/tools/Clocks.tsx`.
  - New groups under Everyday utilities: Calculators, Money & finance, Business, Invoices & documents, Health, home & time, Social & fun text. Barcodes joined the QR group.
  - Leftovers:
    - 38 aliases. Registry ones are presets: fancy styles, social sizes, window frames, rsa-key-generator, decrypt-text.
    - The hand-built ones are route pages that render the base component: url-decoder and base64-decode open in Decode mode, then json/xml validators, json-minifier, unix-timestamp, jwt-inspect, text/markdown diff.
    - UUID v7 is `uuidv7()` in `micro.ts`, offered as a version picker on the UUID page.
    - SHA-1/384/512 and HMAC were already covered by `sha-hash` and `hmac-generator`.
  - Built differently from the plan:
    - The 7 unit converters are registry tools in `everyday.ts`. The hand-built Unit Converter has no speed, area, volume or bytes.
    - `mock-csv` and `random-name` are registry generators in `micro.ts`, because the Mock Data Generator only fills in fixed sample values.
  - Shortcuts, to upgrade later:
    - Document PDFs use standard Helvetica (WinAnsi), so ₹ and non-Latin text print as "?" (INR shows "Rs").
    - The documents have no logo.
    - Barcodes have no quiet-zone text for UPC-E or add-on codes.
    - The json/xml validator and diff alias pages keep the base tool's heading.
- **Adding a text-in/text-out tool:** one entry in `MICRO`, one row in `TOOL_GROUPS`. The check fails if either is missing.

## Status key

| Mark | Meaning |
|---|---|
| ✅ | We already have it (our route in the Notes column) |
| 🔁 | Alias: an SEO landing page for logic we already have or plan to build. It is one registry entry, not new code |
| P1–P7 | Build phase (see the plan below) |
| ✗ | Skip (reason in Notes) |

## Where we stand

Counted from the tables below (`grep -c` on the status column):

| Status | Tools |
|---|---|
| ✅ Have | 29 |
| 🔁 Alias | 109 |
| P1 Micro-tools (text in → text out) | 84 |
| P2 Developer tools with their own UI | 35 |
| P3 Design, CSS and data studio | 37 |
| P4 Images and files | 75 |
| P5 PDF | 56 |
| P6 Media | 37 |
| P7 Calculators, business and social | 82 |
| ✗ Skip | 4 |
| **Total** | **548** |

Things we have that jellykit doesn't: JSON5 formatter, JSON → YAML, Base64 → Image, AI humanizer, the interview platform and the blog.

---

## Integration plan

### Principle

Most of the 548 tools are thin: 13 case variants, 10 image-format pairs, 7 unit converters, 10 social image sizes. Each one is a separate URL so it can rank in search. We get the same reach without 548 hand-built pages if **one tool page can be driven by a registry entry**. Phase 0 builds that. After it, most P1 tools and every 🔁 alias cost one entry each.

### Phase 0: infrastructure (do this first)

1. **Micro-tool registry and one dynamic route.**
   - `src/lib/tools/micro.ts` holds a list of `{ slug, name, desc, group, keywords, sample, run(input, opts) }`. `run` is a pure function, like the ones already in `src/lib/tools/devtools.ts`.
   - `src/app/tools/[slug]/page.tsx` uses `generateStaticParams` over that registry, so every page is pre-rendered. It renders the existing `ToolHeader` + `Workbench` + `ToolInput`/`ToolOutput`, the same way `case-converter/Tool.tsx` does.
   - Existing hand-built routes win, because static segments take precedence over `[slug]`.
   - An alias entry reuses another entry's `run` with preset options. For example, `snake-case` is `convertCases` limited to one case.
2. **The registry feeds the catalogue.** `src/data/site-tools.ts`, the ⌘K palette, `src/app/sitemap.ts` and `src/lib/seo/tool-page.tsx` read from it, so a new entry shows up everywhere. `TOOL_GROUPS` grows from 4 groups to the categories below.
3. **`FileWorkbench` component** for file in → file out: drop zone, preview, download, and batch download as a ZIP. Phases 4–6 all use it.
4. **Catalogue at scale.** Once there are 150+ tools, the home grid needs category pages (`/tools/c/<category>`) and the existing `CatalogueFilter` search. Without them it becomes a wall of cards.
5. **Self-check.** Extend `devtools.check.ts`, or add `micro.check.ts`, with one assert per `run` function.

### Phase 1: micro-tools (84 tools, no new dependencies except `turndown`)

These are text-in/text-out encoders, decoders, JSON utilities, line and text cleaners, extractors, counters, random generators and date formatters. Each is a pure function plus a registry entry. This is the biggest win for the effort and fits the developer audience best. Also extend two existing tools: Hash Generator (add SHA-1/384/512 and HMAC through WebCrypto) and UUID Generator (add v7).

### Phase 2: developer tools that need their own UI (35 tools)

- **Reference pages** as static data: HTTP status codes, MIME types, HTTP headers, git commands, the ASCII table, a regex pattern library.
- **Code generators:** cURL ⇄ fetch/axios/HTTPie, gitignore, conventional commits, SQL INSERT, query-string and UTM builders.
- **JSON:** viewer (tree), JSONPath (`jsonpath-plus`), diff (we already have `diff`), schema inference.
- **Networking:** subnet/CIDR/IPv6 math, written by hand.
- **Crypto with WebCrypto:** JWT signing, key pairs, SSH/RSA keys, TOTP, encrypting text.
- **Playgrounds:** HTML/CSS/JS in a sandboxed `iframe` with `sandbox="allow-scripts"` and no same-origin access.
- **Other:** QR generator (`qrcode`), code-to-image.

### Phase 3: design, CSS and data studio (37 tools)

- CSS generators with a live preview: gradients, shadows, glassmorphism, patterns, `clamp()` and so on. These build on the existing color converter.
- SVG viewer and optimizer (`svgo`), palette tools, a color-blindness simulator.
- CSV studio: analyze, clean, sort and filter, chart. Charts need a chart library, so decide on that here.
- Markdown editor (reuses `react-markdown`) and the OG image maker.

### Phase 4: images and files (75 tools)

Everything here runs on Canvas and `FileWorkbench`, entirely in the browser.
- One image engine covers compress, convert, resize, crop, rotate, effects and mockups. The 10 format pairs and ~16 single effects are aliases of it.
- EXIF read and strip: `exifr`.
- ZIP: `fflate`, which is smaller than `jszip`.
- File encryption: WebCrypto AES-GCM.
- Favicons and app icons, file inspection and hashing, QR scanner (`BarcodeDetector`, with `jsQR` as a fallback).

### Phase 5: PDF (56 tools)

- `pdf-lib` handles merge, split, reorder, rotate, watermark, numbering, metadata and n-up.
- `pdfjs-dist` handles viewing, rendering pages to images and extracting text.
- **Hard ones, decide case by case:**
  - Password protect/unlock/restrict needs encryption, which `pdf-lib` doesn't do. That means a qpdf WASM build (~2 MB).
  - Secure redaction means really removing the text, not drawing a black box over it. Ship it only if we can do it properly.
  - Compression only helps through re-encoding images.

### Phase 6: media (37 tools)

- Audio uses Web Audio plus WAV encoding (trim, fade, volume, speed, spectrogram, tone generators).
- Recorders use `MediaRecorder`.
- Video work (trim, crop, compress, convert, GIF) needs `ffmpeg.wasm`: about 30 MB, lazy-loaded on those pages only. The single-thread core avoids the COOP/COEP headers that would break OAuth popups and third-party embeds.

### Phase 7: calculators, business and social (82 tools)

Off-brand for a developer site. They're cheap (one registry entry or one small form each), but they dilute the "developer tools" positioning. **Product decision:** add them under a separate "Everyday" section, or leave them out. Invoices, receipts and quotes need a PDF template, which Phase 5's `pdf-lib` makes easy.

### Skipped (4 tools, plus the empty Career page)

| Tool | Why |
|---|---|
| `http-client` | A browser can only call APIs that allow CORS. Making it really work needs a server proxy, which is an SSRF risk and breaks the privacy-first rule in `CLAUDE.md` |
| `latex-editor` | TeX Live in WASM is 100+ MB |
| `docx-to-pdf`, `pptx-to-pdf` | Client-side rendering quality is poor. People would get wrong layouts |
| Career page | It has no tools, only a sponsor card |

### New dependencies, by phase

P1: `turndown`. P2: `jsonpath-plus`, `qrcode`. P3: `svgo`, plus a chart library. P4: `exifr`, `fflate`, `jsqr`. P5: `pdf-lib`, `pdfjs-dist`, and optionally a qpdf WASM build. P6: `@ffmpeg/ffmpeg`. Each one is imported only by the pages that use it, so the shared bundle stays the same size.

### Suggested order and size

Phase 0 → P1 → P2 makes DevSwiftTools the most complete developer toolset, which is the core audience. Then P3/P4. Do P5/P6 only if the traffic data says people want them; they carry the most dependency weight. Leave P7 until the product decision is made.

---

## Full inventory (548)

### Developer (134)

| Slug | Name | Status | Notes |
|---|---|---|---|
| regex-tester | Regex Tester | ✅ | /tools/regex-tester |
| regex-library | Regex Patterns | P2 | reference data |
| diff-checker | Diff Checker | ✅ | /tools/diffchecker |
| jwt-decoder | JWT Decoder | ✅ | /tools/jwt-decoder; add HMAC verify (P2) |
| base64 | Base64 Encoder | ✅ | /tools/base64-generator |
| base64-decode | Base64 Decoder | 🔁 | of base64-generator |
| url-encoder | URL Encoder | ✅ | /tools/url-encoder |
| url-decoder | URL Decoder | 🔁 | of url-encoder |
| html-entities | HTML Encoder | P1 | |
| html-decode | HTML Decoder | P1 | |
| hash-generator | Hash Generator | ✅ | /tools/hash-generator; extend in P1 |
| uuid-generator | UUID Generator | ✅ | /tools/uuid-generator; add v7 in P1 |
| nanoid-generator | Nano ID Generator | P1 | |
| timestamp-converter | Timestamp Converter | ✅ | /tools/timestamp-converter |
| sql-formatter | SQL Formatter | ✅ | /tools/sql-formatter |
| sql-minifier | SQL Minifier | P1 | |
| yaml-formatter | YAML Formatter | ✅ | /tools/yaml-formatter |
| yaml-json | YAML ⇄ JSON | ✅ | /tools/yaml-to-json + /tools/json-to-yaml |
| xml-formatter | XML Formatter | ✅ | /tools/xml-formatter |
| xml-validator | XML Validator | 🔁 | of xml-formatter |
| cron-helper | Cron Expression Helper | ✅ | /tools/cron-expression |
| http-status | HTTP Status Codes | P2 | reference |
| mime-lookup | MIME Type Lookup | P2 | reference |
| user-agent | User-Agent Inspector | P2 | |
| browser-info | Browser Info | P2 | |
| keyboard-tester | Keyboard Inspector | P2 | |
| hex-encoder | Hex Encoder | P1 | |
| hex-decoder | Hex Decoder | P1 | |
| binary-converter | Text ⇄ Binary | P1 | |
| ascii-converter | Text ⇄ ASCII Codes | P1 | |
| octal-converter | Text ⇄ Octal | P1 | |
| unicode-converter | Unicode Escape Converter | P1 | |
| code-point-converter | Text ⇄ Unicode Code Points | P1 | |
| base32-encoder | Base32 Encode / Decode | P1 | |
| rot13 | ROT13 | P1 | |
| morse-code | Morse Code Translator | P1 | |
| unicode-inspector | Unicode Character Inspector | P1 | |
| json-minifier | JSON Minifier | 🔁 | of json-formatter |
| json-sort-keys | JSON Sort Keys | P1 | |
| json-flatten | JSON Flatten | P1 | |
| json-unflatten | JSON Unflatten | P1 | |
| json-escape | JSON Escape | P1 | |
| json-unescape | JSON Unescape | P1 | |
| json-path | JSONPath Tester | P2 | jsonpath-plus |
| json-to-typescript | JSON to TypeScript | ✅ | /tools/json-to-typescript |
| url-parser | URL Parser | P1 | |
| url-cleaner | URL Cleaner | P1 | |
| utm-cleaner | UTM Cleaner | 🔁 | of url-cleaner |
| query-string-builder | Query String Builder | P2 | |
| query-string-parser | Query String Parser | P1 | |
| utm-builder | UTM Link Builder | P2 | |
| http-client | HTTP Client | ✗ | CORS; a proxy means SSRF |
| curl-converter | cURL Converter | P2 | |
| curl-generator | cURL Generator | P2 | |
| fetch-generator | fetch() Code Generator | 🔁 | of curl-generator |
| axios-generator | Axios Code Generator | 🔁 | of curl-generator |
| httpie-generator | HTTPie Command Generator | 🔁 | of curl-generator |
| http-headers-reference | HTTP Headers Reference | P2 | reference |
| git-commands | Git Command Reference | P2 | reference |
| ascii-table | ASCII Table | P2 | reference |
| gitignore-generator | Gitignore Generator | P2 | template data |
| conventional-commit | Conventional Commit Builder | P2 | |
| git-branch-name | Git Branch Name Generator | P1 | |
| semver-calculator | SemVer Calculator | P2 | |
| semver-parser | SemVer Parser | P1 | |
| github-url-parser | GitHub URL Parser | P1 | |
| csv-to-sql | CSV to SQL INSERT | P1 | reuse json-to-sql logic |
| json-to-sql | JSON to SQL INSERT | ✅ | /tools/json-to-sql |
| sql-insert-generator | SQL INSERT Generator | P2 | |
| sql-in-clause | SQL IN Clause Generator | P1 | |
| mock-data-generator | Mock Data Generator | ✅ | /tools/mock-data-generator |
| mock-json | Mock JSON Generator | ✅ | /tools/schema-generator |
| mock-csv | Mock CSV Generator | 🔁 | of mock-data-generator |
| html-formatter | HTML Formatter | ✅ | /tools/html-formatter |
| html-minifier | HTML Minifier | P1 | |
| css-formatter | CSS Formatter | P1 | prettier is already installed |
| css-minifier | CSS Minifier | P1 | |
| html-playground | HTML / CSS / JS Playground | P2 | sandboxed iframe |
| css-playground | CSS Playground | 🔁 | of html-playground |
| javascript-playground | JavaScript Playground | 🔁 | of html-playground |
| regex-escape | Regex Escape | P1 | |
| regex-splitter | Regex Splitter | P1 | |
| regex-match-extractor | Regex Match Extractor | P1 | |
| jwt-generator | JWT Generator / Signer | P2 | WebCrypto |
| subnet-calculator | Subnet / CIDR Calculator | P2 | |
| cidr-splitter | Subnet Splitter | P2 | |
| ip-range-to-cidr | IP Range to CIDR | P2 | |
| ipv6-calculator | IPv6 Calculator | P2 | |
| ip-converter | IP Address Converter | P1 | |
| chmod-calculator | chmod Calculator | P2 | |
| code-to-image | Code to Image | P2 | |
| favicon-generator | Favicon Generator | P4 | |
| app-icon-generator | App Icon Generator | P4 | |
| sprite-sheet-generator | Sprite Sheet Generator | P4 | |
| placeholder-image | Placeholder Image Generator | P4 | |
| image-to-base64 | Image to Base64 | P4 | reverse of /tools/base64-to-image |
| html-to-pdf | HTML to PDF | P5 | |
| json-studio | JSON Studio | ✅ | /tools/json-formatter |
| json-formatter | JSON Formatter | ✅ | /tools/json-formatter |
| json-validator | JSON Validator | 🔁 | of json-formatter |
| json-viewer | JSON Viewer | P2 | tree view |
| json-schema | JSON Schema Generator | P2 | infer a schema from a sample |
| json-diff | JSON Diff | P2 | |
| unix-timestamp | Unix Timestamp | 🔁 | of timestamp-converter |
| camel-case | camelCase | 🔁 | of case-converter |
| pascal-case | PascalCase | 🔁 | of case-converter |
| snake-case | snake_case | 🔁 | of case-converter |
| kebab-case | kebab-case | 🔁 | of case-converter |
| slug-generator | Slug Generator | P1 | |
| whitespace-visualizer | Whitespace Visualizer | P1 | |
| constant-case | CONSTANT_CASE | 🔁 | of case-converter |
| dot-case | dot.case | 🔁 | of case-converter |
| path-case | path/case | 🔁 | of case-converter |
| lowercase | lowercase | 🔁 | of case-converter |
| uppercase | UPPERCASE | 🔁 | of case-converter |
| title-case | Title Case | 🔁 | of case-converter |
| sentence-case | Sentence case | 🔁 | of case-converter |
| color-tools | Color Picker | ✅ | /tools/color-converter |
| contrast-checker | Contrast Checker | ✅ | inside /tools/color-converter |
| clamp-generator | CSS clamp() Generator | P3 | |
| hex-viewer | Hex Viewer | P4 | |
| px-to-rem | px ⇄ rem / em Converter | P3 | |
| viewport-calculator | Viewport Unit Calculator | P3 | |
| grid-calculator | 8px Grid Calculator | P3 | |
| golden-ratio | Golden Ratio Calculator | P3 | |
| number-base-converter | Number Base Converter | P1 | |
| random-string | Random String Generator | P1 | |
| secret-generator | Secret Key Generator | P1 | |
| file-hash | File Hash / Checksum | P4 | |
| totp-generator | 2FA Code Generator (TOTP) | P2 | |
| key-pair-generator | Key Pair Generator | P2 | WebCrypto |
| ssh-key-generator | SSH Key Generator | 🔁 | of key-pair-generator |
| rsa-key-generator | RSA Key Generator | 🔁 | of key-pair-generator |
| og-image-maker | Open Graph Image | P3 | |

### Data (19)

| Slug | Name | Status | Notes |
|---|---|---|---|
| csv-studio | CSV Studio | P3 | |
| csv-analyzer | CSV Analyzer | P3 | |
| csv-cleaner | CSV Cleaner | P3 | |
| csv-chart | CSV Charts | P3 | needs a chart library |
| csv-duplicates | Duplicate Row Finder | P1 | |
| csv-missing | Missing Value Analyzer | 🔁 | of csv-analyzer |
| csv-split-column | Column Splitter | 🔁 | of csv-cleaner |
| csv-merge-columns | Column Merger | 🔁 | of csv-cleaner |
| csv-sort-filter | Sort & Filter Data | P3 | |
| csv-to-json | CSV to JSON | ✅ | /tools/csv-to-json |
| json-to-csv | JSON to CSV | ✅ | /tools/json-to-csv |
| tsv-to-csv | TSV to CSV | 🔁 | of csv-delimiter-converter |
| csv-to-tsv | CSV to TSV | 🔁 | of csv-delimiter-converter |
| csv-delimiter-converter | CSV Delimiter Converter | P1 | |
| csv-validator | CSV Validator | P1 | |
| csv-formatter | CSV Formatter | P1 | |
| statistics-calculator | Statistics Calculator | P1 | |
| standard-deviation | Standard Deviation Calculator | 🔁 | of statistics-calculator |
| percentile-calculator | Percentile Calculator | 🔁 | of statistics-calculator |

### Text (55)

| Slug | Name | Status | Notes |
|---|---|---|---|
| markdown-editor | Markdown Editor | P3 | react-markdown is already installed |
| markdown-preview | Markdown Preview | 🔁 | of markdown-editor |
| latex-editor | LaTeX Editor | ✗ | TeX Live WASM is too heavy |
| text-cleaner | Text Cleaner | P1 | |
| text-analyzer | Text Analyzer | P1 | |
| word-counter | Word Counter | 🔁 | of text-analyzer |
| character-counter | Character Counter | 🔁 | of text-analyzer |
| reading-time | Reading Time | 🔁 | of text-analyzer |
| remove-duplicate-lines | Remove Duplicate Lines | P1 | |
| sort-lines | Sort Lines | P1 | |
| reverse-lines | Reverse Lines | P1 | |
| remove-empty-lines | Remove Empty Lines | P1 | |
| extract-urls | Extract URLs | P1 | |
| extract-emails | Extract Emails | P1 | |
| extract-hashtags | Extract Hashtags | P1 | |
| extract-mentions | Extract Mentions | P1 | |
| case-converter | Case Converter | ✅ | /tools/case-converter |
| lorem-ipsum | Lorem Ipsum | P1 | |
| text-diff | Text Diff | 🔁 | of diffchecker |
| find-replace | Find & Replace | P1 | |
| line-numbers | Line Numbers | P1 | |
| markdown-to-html | Markdown to HTML | ✅ | /tools/md-to-html |
| html-to-markdown | HTML to Markdown | P1 | turndown |
| markdown-toc | Markdown TOC Generator | P1 | |
| markdown-link-extractor | Markdown Link Extractor | P1 | |
| markdown-formatter | Markdown Formatter | P1 | prettier |
| duplicate-word-finder | Duplicate Word Finder | P1 | |
| repeated-phrase-finder | Repeated Phrase Finder | P1 | |
| shuffle-lines | Shuffle Lines | P1 | |
| trim-whitespace | Trim Whitespace | P1 | |
| remove-extra-spaces | Remove Extra Spaces | P1 | |
| strip-html-tags | Strip HTML Tags | P1 | |
| smart-quotes | Smart Quotes to Straight | P1 | |
| extract-numbers | Extract Numbers | P1 | |
| extract-phone-numbers | Extract Phone Numbers | P1 | |
| sentence-counter | Sentence Counter | 🔁 | of text-analyzer |
| paragraph-counter | Paragraph Counter | 🔁 | of text-analyzer |
| line-counter | Line Counter | 🔁 | of text-analyzer |
| markdown-diff | Markdown Diff | 🔁 | of diffchecker |
| fancy-text-generator | Fancy Text Generator | P7 | |
| bold-text-generator | Bold Text Generator | 🔁 | of fancy-text-generator |
| italic-text-generator | Italic Text Generator | 🔁 | of fancy-text-generator |
| cursive-text-generator | Cursive Text Generator | 🔁 | of fancy-text-generator |
| strikethrough-text | Strikethrough Text | 🔁 | of fancy-text-generator |
| upside-down-text | Upside Down Text | 🔁 | of fancy-text-generator |
| small-caps-text | Small Caps Text | 🔁 | of fancy-text-generator |
| bubble-text | Bubble Text | 🔁 | of fancy-text-generator |
| fancy-to-plain-text | Fancy Text to Plain Text | P7 | |
| image-to-ascii | Image to ASCII Art | P4 | |
| pdf-to-text | PDF to Text | P5 | |
| text-to-pdf | Text to PDF | P5 | |
| markdown-to-pdf | Markdown to PDF | P5 | |
| text-redactor | Text Redactor | P1 | |
| encrypt-text | Encrypt Text | P2 | WebCrypto AES-GCM |
| decrypt-text | Decrypt Text | 🔁 | of encrypt-text |

### Security (20)

| Slug | Name | Status | Notes |
|---|---|---|---|
| password-generator | Password Generator | ✅ | /tools/password-generator |
| passphrase-generator | Passphrase Generator | P2 | needs the EFF wordlist |
| exif-viewer | EXIF Viewer | P4 | exifr |
| exif-remover | EXIF Remover | P4 | |
| jwt-inspect | Token Inspector | 🔁 | of jwt-decoder |
| random-hex | Random Hex Generator | 🔁 | of secret-generator |
| random-base64 | Random Base64 / Key Generator | 🔁 | of secret-generator |
| pin-generator | PIN Generator | P1 | |
| encrypt-file | Encrypt File | P4 | WebCrypto |
| decrypt-file | Decrypt File | 🔁 | of encrypt-file |
| image-metadata | Image Metadata | 🔁 | of exif-viewer |
| remove-metadata | Remove Metadata | 🔁 | of exif-remover |
| image-redact | Blur & Redact | P4 | |
| pdf-remove-metadata | Remove PDF Metadata | P5 | |
| pdf-redact | Redact PDF (secure) | P5 | hard: must really remove the text |
| pdf-unlock | Unlock PDF | P5 | needs qpdf WASM |
| pdf-protect | Protect PDF | P5 | needs qpdf WASM |
| pdf-change-password | Change PDF Password | P5 | needs qpdf WASM |
| pdf-restrict | Restrict PDF Permissions | P5 | needs qpdf WASM |
| file-inspector | File Inspector | P4 | |

### Design (31)

| Slug | Name | Status | Notes |
|---|---|---|---|
| palette-generator | Palette Generator | P3 | |
| gradient-generator | Gradient Generator | P3 | |
| css-shadow | Shadow Generator | P3 | |
| border-radius | Border Radius | P3 | |
| type-scale | Type Scale | P3 | |
| font-pairing | Font Pairing | P3 | |
| font-inspector | Font Preview | P3 | |
| svg-tools | SVG Viewer | P3 | |
| svg-optimizer | SVG Optimizer | P3 | svgo |
| svg-to-png | SVG to PNG | P3 | |
| svg-inspector | SVG Inspector | 🔁 | of svg-tools |
| spacing-calculator | Spacing Calculator | P3 | |
| text-shadow-generator | Text Shadow Generator | P3 | |
| glassmorphism-generator | Glassmorphism Generator | P3 | |
| neumorphism-generator | Neumorphism Generator | P3 | |
| neo-brutalism-generator | Neo-Brutalism Generator | P3 | |
| css-button-generator | CSS Button Generator | P3 | |
| css-blob-generator | CSS Blob Generator | P3 | |
| css-noise-generator | CSS Noise Generator | P3 | |
| responsive-font-calculator | Responsive Font Calculator | 🔁 | of clamp-generator |
| color-blindness-simulator | Color Blindness Simulator | P3 | |
| background-generator | Background Generator | P3 | |
| mesh-gradient-generator | Mesh Gradient Generator | P3 | |
| pattern-generator | Pattern Generator | P3 | |
| noise-texture-generator | Noise Texture Generator | 🔁 | of css-noise-generator |
| css-pattern-generator | CSS Pattern Generator | 🔁 | of pattern-generator |
| color-extractor | Color Extractor | P4 | |
| image-palette | Palette from Image | 🔁 | of color-extractor |
| text-favicon | Letter / Emoji Favicon | P4 | |
| aspect-ratio | Aspect Ratio Calculator | P3 | |
| dpi-calculator | DPI & Print Size | P3 | |

### Utilities (81)

| Slug | Name | Status | Notes |
|---|---|---|---|
| scientific-calculator-pro | Scientific Calculator Pro | P7 | |
| unit-converter | Unit Converter | ✅ | /tools/unit-converter |
| length-converter | Length Converter | 🔁 | of unit-converter |
| weight-converter | Weight Converter | 🔁 | of unit-converter |
| temperature-converter | Temperature Converter | 🔁 | of unit-converter |
| speed-converter | Speed Converter | 🔁 | of unit-converter |
| area-converter | Area Converter | 🔁 | of unit-converter |
| volume-converter | Volume Converter | 🔁 | of unit-converter |
| bytes-converter | Bytes Converter | 🔁 | of unit-converter |
| percentage-calculator | Percentage Calculator | P7 | |
| percentage-change | Percentage Change | P7 | |
| ratio-calculator | Ratio Calculator | P7 | |
| compound-interest | Compound Interest | P7 | |
| cagr-calculator | CAGR Calculator | P7 | |
| loan-calculator | Loan Calculator | P7 | |
| emi-calculator | EMI Calculator | P7 | |
| discount-calculator | Discount Calculator | P7 | |
| tip-calculator | Tip Calculator | P7 | |
| time-calculator | Time Calculator | P1 | |
| date-difference | Date Difference | P1 | |
| timezone-converter | Time Zone Converter | ✅ | /tools/timezone-converter |
| resolution-calculator | Resolution Calculator | P3 | |
| scientific-calculator | Scientific Calculator | P7 | |
| simple-interest | Simple Interest | P7 | |
| sip-calculator | SIP Calculator | P7 | |
| inflation-calculator | Inflation Calculator | P7 | |
| savings-goal | Savings Goal Calculator | P7 | |
| rule-of-72 | Rule of 72 | P7 | |
| unit-price | Unit Price Comparison | P7 | |
| vat-calculator | VAT / GST / Sales Tax | P7 | |
| average-calculator | Average Calculator | 🔁 | of statistics-calculator |
| weighted-average | Weighted Average | P7 | |
| prime-checker | Prime Number Checker | P7 | |
| gcd-lcm | GCD & LCM Calculator | P7 | |
| factorial-calculator | Factorial Calculator | P7 | |
| exponent-calculator | Exponent & Root Calculator | P7 | |
| logarithm-calculator | Logarithm Calculator | P7 | |
| modulo-calculator | Modulo Calculator | P7 | |
| quadratic-solver | Quadratic Equation Solver | P7 | |
| fraction-calculator | Fraction Calculator | P7 | |
| split-bill | Split Bill Calculator | P7 | |
| proportion-calculator | Proportion Calculator | P7 | |
| mortgage-calculator | Mortgage Calculator | P7 | |
| world-clock | World Clock | P2 | reuse the time zone converter |
| qr-generator | QR Code Generator | P2 | qrcode |
| wifi-qr | Wi-Fi QR Code | 🔁 | of qr-generator |
| vcard-qr | Contact QR Code (vCard) | 🔁 | of qr-generator |
| qr-scanner | QR Code Scanner | P4 | |
| barcode-generator | Barcode Generator | P7 | |
| ean-barcode | EAN-13 Barcode | P7 | |
| upc-barcode | UPC-A Barcode | P7 | |
| week-number | Week Number | P1 | |
| iso-8601-formatter | ISO 8601 Formatter | P1 | |
| relative-time | Relative Time | P1 | `relative()` already exists in devtools.ts |
| countdown-timer | Countdown | P7 | |
| duration-calculator | Duration Calculator | P1 | |
| working-days | Working Days Calculator | P1 | |
| add-days | Add / Subtract Days | P1 | |
| random-number | Random Number Generator | P1 | |
| random-color | Random Color Generator | P1 | |
| random-name | Random Name Generator | 🔁 | of mock-data-generator |
| random-picker | Random Picker | P7 | |
| dice-roller | Dice Roller & Coin Flip | P7 | |
| roman-numerals | Roman Numeral Converter | P1 | |
| number-to-words | Number to Words | P7 | |
| amount-in-words | Amount in Words (Cheque) | P7 | |
| stopwatch | Stopwatch | P7 | |
| timer | Countdown Timer | P7 | |
| pomodoro-timer | Pomodoro Timer | P7 | |
| bmi-calculator | BMI Calculator | P7 | |
| calorie-calculator | Calorie Calculator (TDEE) | P7 | |
| age-calculator | Age Calculator | P7 | |
| fuel-cost-calculator | Fuel Cost Calculator | P7 | |
| electricity-cost-calculator | Electricity Cost Calculator | P7 | |
| pace-calculator | Running Pace Calculator | P7 | |
| tone-generator | Tone Generator | P6 | |
| noise-generator | White / Pink / Brown Noise | P6 | |
| metronome | Metronome | P7 | |
| salary-calculator | Hourly / Annual Salary | P7 | |
| roi-calculator | ROI Calculator | P7 | |
| freelance-rate-calculator | Freelance Rate Calculator | P7 | |

### Files (11)

| Slug | Name | Status | Notes |
|---|---|---|---|
| batch-images | Batch Image Processor | P4 | |
| zip-tool | ZIP Extractor | P4 | fflate |
| zip-create | ZIP Creator | P4 | |
| file-type-detector | File Type Detector | 🔁 | of file-inspector |
| file-size-analyzer | File Size Analyzer | P4 | directory picker |
| batch-rename | Batch Rename | P4 | |
| duplicate-files | Duplicate File Finder | P4 | |
| file-compare | File Compare | P4 | |
| folder-inspector | Folder Overview | 🔁 | of file-size-analyzer |
| zip-browser | Archive Browser | 🔁 | of zip-tool |
| contact-sheet | Contact Sheet | P4 | |

### Images (78)

| Slug | Name | Status | Notes |
|---|---|---|---|
| photo-editor | Photo Editor | P4 | the largest single build |
| screenshot-studio | Screenshot Studio | P4 | |
| image-compress | Image Compressor | P4 | |
| image-convert | Image Converter | P4 | |
| image-resize | Image Resizer | P4 | |
| image-crop | Image Cropper | P4 | |
| image-rotate | Image Rotator | P4 | |
| image-optimizer | Image Optimizer | 🔁 | of image-compress |
| batch-resize | Batch Resize | 🔁 | of batch-images |
| batch-convert | Batch Converter | 🔁 | of batch-images |
| batch-compress | Batch Compressor | 🔁 | of batch-images |
| image-pixelate | Pixelate | 🔁 | of image-redact |
| image-split | Image Splitter | P4 | |
| image-combine | Image Combiner | P4 | |
| image-dimensions | Image Dimensions | 🔁 | of exif-viewer |
| image-compare | Image Compare | P4 | |
| image-watermark | Image Watermark | P4 | |
| image-filters | Image Filters | P4 | one filter engine |
| image-effects | Image Effects | P4 | the effects below are presets of this |
| grayscale-image | Grayscale Image | P4 | preset |
| sepia-filter | Sepia Filter | P4 | preset |
| invert-image | Invert Colors | P4 | preset |
| duotone-generator | Duotone Effect | P4 | preset |
| posterize-image | Posterize Image | P4 | preset |
| threshold-image | Black & White Threshold | P4 | preset |
| emboss-image | Emboss Effect | P4 | preset |
| edge-detection | Edge Detection | P4 | preset |
| photo-to-sketch | Photo to Pencil Sketch | P4 | preset |
| halftone-generator | Halftone Generator | P4 | preset |
| pixel-art-maker | Pixelate Image | P4 | preset |
| colorize-image | Colorize Image | P4 | preset |
| vignette-effect | Vignette | P4 | preset |
| film-grain | Film Grain | P4 | preset |
| blur-image | Blur Image | P4 | preset |
| sharpen-image | Sharpen Image | P4 | preset |
| gamma-correction | Gamma Correction | P4 | preset |
| hue-shift | Hue Shift | P4 | preset |
| solarize-image | Solarize | P4 | preset |
| image-color-blindness | Color Blindness Check (Image) | 🔁 | of color-blindness-simulator |
| image-viewer | Image Viewer | P4 | |
| image-transform | Rotate, Flip & Crop (Batch) | 🔁 | of batch-images |
| image-flip | Image Flipper | 🔁 | of image-rotate |
| batch-rotate | Batch Rotate | 🔁 | of batch-images |
| batch-crop | Batch Crop to Ratio | 🔁 | of batch-images |
| image-border | Add Border & Frame | P4 | |
| rounded-corners | Rounded Corners | P4 | |
| circle-crop | Circle Crop | 🔁 | of image-crop |
| screenshot-stitch-vertical | Stitch Screenshots (Vertical) | 🔁 | of image-combine |
| screenshot-stitch-horizontal | Stitch Images (Side by Side) | 🔁 | of image-combine |
| browser-mockup | Browser Mockup | P4 | |
| macos-window-frame | macOS Window Frame | 🔁 | of browser-mockup |
| windows-window-frame | Windows Window Frame | 🔁 | of browser-mockup |
| phone-mockup | Phone Mockup | P4 | |
| laptop-mockup | Laptop Mockup | P4 | |
| jpg-to-png | JPG to PNG | 🔁 | of image-convert |
| png-to-jpg | PNG to JPG | 🔁 | of image-convert |
| jpg-to-webp | JPG to WebP | 🔁 | of image-convert |
| png-to-webp | PNG to WebP | 🔁 | of image-convert |
| webp-to-jpg | WebP to JPG | 🔁 | of image-convert |
| webp-to-png | WebP to PNG | 🔁 | of image-convert |
| avif-to-jpg | AVIF to JPG | P4 | AVIF decode support varies by browser |
| avif-to-png | AVIF to PNG | P4 | |
| bmp-to-png | BMP to PNG | P4 | |
| gif-to-png | GIF to PNG | P4 | |
| gif-maker | GIF Maker | P4 | needs a GIF encoder |
| image-to-ico | Image to ICO | P4 | |
| remove-background | Remove Solid Background | P4 | |
| remove-white-background | Remove White Background | P4 | |
| signature-extractor | Signature Extractor | P4 | |
| green-screen-remover | Green Screen Remover | P4 | |
| meme-generator | Meme Generator | P7 | |
| add-caption | Add Caption to Image | P4 | |
| add-text-to-image | Add Text to Image | P4 | |
| images-to-pdf | Images to PDF | P5 | |
| pdf-to-images | PDF to Images | P5 | |
| pdf-images | Extract PDF Images | P5 | |
| gif-frames | GIF Frame Extractor | P4 | |
| webcam-photo | Webcam Photo | P6 | |

### PDF (48)

| Slug | Name | Status | Notes |
|---|---|---|---|
| pdf-editor | PDF Editor | P5 | the largest PDF build |
| pdf-studio | PDF Studio | P5 | |
| pdf-viewer | PDF Viewer | P5 | pdfjs-dist |
| pdf-compress | Compress PDF | P5 | only helps through re-encoding images |
| pdf-merge | Merge PDF | P5 | pdf-lib |
| pdf-split | Split PDF | P5 | |
| pdf-extract | Extract Pages | P5 | |
| pdf-delete-pages | Delete Pages | P5 | |
| pdf-reorder | Reorder Pages | P5 | |
| pdf-rotate | Rotate Pages | P5 | |
| pdf-duplicate | Duplicate Pages | P5 | |
| pdf-reverse | Reverse Pages | P5 | |
| pdf-organizer | Page Organizer | P5 | |
| pdf-annotate | PDF Annotator | P5 | |
| pdf-sign | Sign PDF | P5 | |
| pdf-inspector | PDF Metadata | P5 | |
| pdf-size-analyzer | PDF Size Analyzer | P5 | |
| pdf-watermark | Add Watermark | P5 | |
| pdf-page-numbers | Add Page Numbers | P5 | |
| pdf-screenshot | PDF Screenshot | P5 | |
| pdf-delete-blank | Remove Pages by Range | P5 | |
| pdf-compare | Compare PDFs | P5 | |
| pdf-header-footer | PDF Header & Footer | P5 | |
| pdf-add-date | Add Date to PDF | P5 | |
| pdf-bates | Bates Numbering | P5 | |
| pdf-flatten | Flatten PDF Form | P5 | |
| pdf-structure | PDF Structure Inspector | P5 | |
| pdf-page-counter | PDF Page Counter | P5 | |
| pdf-page-dimensions | PDF Page Size & Orientation | P5 | |
| pdf-version | PDF Version Checker | P5 | |
| pdf-fonts | PDF Font Inspector | P5 | |
| pdf-attachments | PDF Attachment Extractor | P5 | |
| pdf-color-space | PDF Color Space Inspector | P5 | |
| docx-to-pdf | Word to PDF | ✗ | poor client-side quality |
| pptx-to-pdf | PowerPoint to PDF | ✗ | poor client-side quality |
| pdf-word-counter | PDF Word Counter | P5 | |
| pdf-to-html | PDF to HTML | P5 | |
| pdf-presentation | PDF Presentation Mode | P5 | |
| pdf-to-webp | PDF to WebP | 🔁 | of pdf-to-images |
| pdf-to-jpg | PDF to JPG | 🔁 | of pdf-to-images |
| pdf-to-png | PDF to PNG | 🔁 | of pdf-to-images |
| pdf-extract-odd-even | Extract Odd or Even Pages | P5 | |
| pdf-n-up | N-up PDF (Pages per Sheet) | P5 | |
| pdf-booklet | PDF Booklet Maker | P5 | |
| pdf-crop | Crop PDF | P5 | |
| pdf-resize | Resize PDF Pages | P5 | |
| pdf-margins | Add Margins to PDF | P5 | |
| pdf-interleave | Merge Front & Back Scans | P5 | |

### Media (35)

| Slug | Name | Status | Notes |
|---|---|---|---|
| audio-inspector | Audio Inspector | P6 | |
| audio-waveform | Waveform Viewer | P6 | |
| audio-trimmer | Audio Trimmer | P6 | |
| video-inspector | Video Metadata | P6 | |
| video-frames | Video Frame Extractor | P6 | |
| video-thumbnails | Video Thumbnails | P6 | |
| video-to-gif | Video to GIF | P6 | ffmpeg.wasm |
| audio-spectrogram | Audio Spectrogram | P6 | |
| extract-audio | Extract Audio from Video | P6 | |
| audio-volume | Change Audio Volume | P6 | |
| audio-fade | Audio Fade In / Out | P6 | |
| video-trim | Trim Video | P6 | ffmpeg.wasm |
| video-crop | Crop Video | P6 | ffmpeg.wasm |
| video-compress | Compress Video | P6 | ffmpeg.wasm |
| video-resize | Resize Video | P6 | ffmpeg.wasm |
| mute-video | Remove Audio from Video | P6 | |
| gif-maker-media | Images to GIF | 🔁 | of gif-maker |
| screen-recorder | Screen Recorder | P6 | MediaRecorder |
| webcam-recorder | Webcam Recorder | P6 | |
| voice-recorder | Voice Recorder | P6 | |
| audio-speed | Change Audio Speed | P6 | |
| audio-tempo | Change Tempo (Keep Pitch) | P6 | |
| audio-pitch | Pitch Shifter | P6 | |
| reverse-audio | Reverse Audio | P6 | |
| normalize-audio | Normalize Audio | P6 | |
| remove-silence | Remove Silence | P6 | |
| stereo-to-mono | Stereo / Mono | P6 | |
| audio-converter | Audio to WAV Converter | P6 | |
| audio-joiner | Audio Joiner | P6 | |
| frequency-sweep | Frequency Sweep | P6 | |
| binaural-beats | Binaural Beats | P6 | |
| dtmf-generator | DTMF Tone Generator | P6 | |
| video-rotate | Rotate / Flip Video | P6 | |
| video-speed | Change Video Speed | P6 | |
| video-converter | Video Converter (WebM / MP4) | P6 | |

### Business (20)

| Slug | Name | Status | Notes |
|---|---|---|---|
| invoice-generator | Invoice Generator | P7 | |
| receipt-generator | Receipt Generator | P7 | |
| quote-generator | Quote / Estimate Generator | P7 | |
| bill-generator | Simple Bill Generator | P7 | |
| expense-report | Expense Report | P7 | |
| packing-slip | Packing Slip | P7 | |
| profit-margin | Profit Margin Calculator | P7 | |
| markup-calculator | Markup Calculator | P7 | |
| break-even-calculator | Break-even Calculator | P7 | |
| revenue-calculator | Revenue Calculator | P7 | |
| commission-calculator | Commission Calculator | P7 | |
| roas-calculator | ROAS Calculator | P7 | |
| conversion-rate | Conversion Rate Calculator | P7 | |
| ctr-calculator | CTR Calculator | P7 | |
| cpm-calculator | CPM Calculator | P7 | |
| cpc-calculator | CPC Calculator | P7 | |
| invoice-hours | Timesheet to Invoice | P7 | |
| purchase-order | Purchase Order Generator | P7 | |
| proforma-invoice | Proforma Invoice | P7 | |
| credit-note | Credit Note | P7 | |

### Social (16)

| Slug | Name | Status | Notes |
|---|---|---|---|
| social-image-maker | Social Image Maker | P7 | |
| social-image-resizer | Social Image Resizer | P7 | |
| instagram-post-image | Instagram Post (1080x1080) | 🔁 | of social-image-maker |
| instagram-story-image | Instagram Story (1080x1920) | 🔁 | of social-image-maker |
| x-post-image | X / Twitter Post Image (1600x900) | 🔁 | of social-image-maker |
| x-header-image | X / Twitter Header (1500x500) | 🔁 | of social-image-maker |
| linkedin-post-image | LinkedIn Post (1200x627) | 🔁 | of social-image-maker |
| linkedin-banner-image | LinkedIn Banner (1584x396) | 🔁 | of social-image-maker |
| youtube-thumbnail-image | YouTube Thumbnail (1280x720) | 🔁 | of social-image-maker |
| youtube-banner-image | YouTube Banner (2560x1440) | 🔁 | of social-image-maker |
| profile-picture-maker | Profile Picture Maker | P7 | |
| social-character-counter | Social Character Counter | P7 | |
| caption-formatter | Caption Formatter | P7 | |
| line-break-formatter | Line Break Formatter | P7 | |
| hashtag-formatter | Hashtag Formatter | P7 | |
| thread-splitter | Thread Splitter | P7 | |

### Career (0)

The page has no tools, only a sponsor card.
