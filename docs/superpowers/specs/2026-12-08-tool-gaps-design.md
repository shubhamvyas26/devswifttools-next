# Tool gaps: build the tools people search for (short design, approved 2026-12-08)

**Why:** DevSwiftTools should cover what people search for beyond the jellykit port. The research is in `docs/tool-gaps-2026-12.md`.

**Scope:** about 50 tools.
- Tier 1, all of it: HEIC, OCR, TTS/STT, typing test, mic/webcam test, wheel/teams, pregnancy/ovulation, water/body fat.
- Tier 2, all of it: the developer gaps.
- From Tier 3, only:
  - currency converter: public rates fetched by the browser, with the rate date shown;
  - DNS lookup: DNS-over-HTTPS;
  - AI background removal: the model downloads only when the user opts in.

**Non-goals:**
- anything that needs our own server: grammar, paraphrase, plagiarism, WHOIS, SSL;
- Office to PDF (bad layouts);
- India tax tools (they need yearly rule updates).

**Anti-goals:**
- sending user data to any server;
- growing the shared bundle;
- a tool page with no guide.

**Approaches considered:**
1. **Reuse the existing registry (picked).** Use `micro.ts`-style modules for text tools, FileTool for files, and their own routes for interactive tools. It matches the 549 tools already there, and the self-check covers it.
2. A separate "extras" app or section with its own patterns. This would mean duplicate infrastructure and inconsistent pages.
3. Wrapping third-party hosted APIs. This breaks the privacy-first rule.

**Design:**
- Each tool gets:
  - a row in `src/data/site-tools.ts`;
  - a guide (intro, steps, good-for, FAQs) in `src/data/guides/`;
  - a check in the self-check, wherever the logic is pure.
- Heavy libraries are dynamically imported, only on their own page: `heic2any`, `tesseract.js`, `mermaid`, `openpgp`, `@imgly/background-removal`, `gpt-tokenizer`. Small ones (`bcryptjs`, `smol-toml`) are imported normally.
- Build order: Tier 1, then Tier 2 by section, then the three Tier 3 tools.
- Commits: one per batch on `main`, in the owner's name, with no push until the owner says so.

**Left to the builder:**
- each tool's options and UI details, following the neighbouring tools;
- which public rates feed to use;
- the exact grouping in the catalogue.
