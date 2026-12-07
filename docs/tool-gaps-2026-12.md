# Tools people look for that we don't have (2026-12-08)

How this was made: popular tools from IT-Tools, DevToys and CyberChef, from the big "500+ tools" sites (ToolsACE, EveryFreeTool, ToolMonk, Fieldari), and from 2026 roundups of developer tools. Each was checked against `SITE_TOOLS` (549 entries). Most sources don't publish search volumes. The only hard figure found is "heic to jpg" at about 246,000 searches a month (Semrush snapshot, June 2025).

Every entry below can run in the browser, so none of them break the privacy-first rule. Size is S (an afternoon), M (a day) or L (several days, or a large lazy-loaded library).

## Tier 1: high demand, cheap to build

| Tool | Why | Size | How |
|---|---|---|---|
| HEIC to JPG / PNG | ~246k searches a month; iPhone photos | M | `heic2any` (libheif WASM), lazy-loaded |
| Image to Text (OCR) | top utility search on every tools site | M | `tesseract.js`, lazy-loaded |
| Text to Speech | very common search | S | Web Speech API `speechSynthesis` |
| Speech to Text | common search | S | Web Speech API (Chrome/Edge; others show a notice) |
| Typing Speed Test | perennial search | S | pure UI |
| Mic Test / Webcam Test | common "test" searches | S | reuse `MediaCapture.tsx` |
| Spin the Wheel / Team Generator | common searches | S | extend Random Picker |
| Pregnancy Due Date / Ovulation | top health-calculator searches | S | date maths |
| Water Intake / Body Fat | health calculators | S | formulas |

## Tier 2: developer tools that IT-Tools or DevToys have and we don't

| Tool | Size |
|---|---|
| Bcrypt hash and verify | S (`bcryptjs`) |
| ULID generator | S |
| TOML ⇄ JSON / YAML | S (`smol-toml`) |
| docker run → Docker Compose | M |
| JSON → Go / Java / Python / C# (we have TypeScript) | M |
| Gzip / Deflate compress and decompress | S (CompressionStream) |
| X.509 certificate / CSR decoder | M (`pkijs` or an ASN.1 parser) |
| htpasswd and HTTP Basic Auth generator | S |
| Punycode / IDN converter | S (`url.domainToASCII`) |
| Markdown table generator | S |
| Mermaid / PlantUML live editor | M (`mermaid`, lazy-loaded) |
| Regex visualizer (railroad diagram) | M |
| LLM token counter and cost calculator | M (`gpt-tokenizer`; Claude counts are estimates) |
| Math expression evaluator | S |
| robots.txt / sitemap.xml / .htaccess / nginx config generators | S each |
| Meta tag and schema.org JSON-LD generator | S |
| CSS flexbox / grid playground, cubic-bezier editor, clip-path maker, px ⇄ rem | S each |
| PGP encrypt, decrypt and keys | M (`openpgp`, lazy-loaded) |
| IBAN validator, BIP39 mnemonic, MAC address generator | S each |
| SAML response decoder | S |
| Zalgo / "fancy" Unicode text | S |

## Tier 3: high demand but hard or risky in the browser

| Tool | Problem |
|---|---|
| Currency converter | needs live rates: a public rates feed fetched by the browser, with the date shown |
| Word / Excel / PPT → PDF, PDF → Word | the layouts come out poor; skipped before for the same reason |
| AI background remover, AI upscaler | 40–200 MB models (`@imgly/background-removal`); possible as opt-in downloads |
| Grammar check, paraphraser, plagiarism checker | need a server-side model; out of scope for privacy-first |
| WHOIS / DNS / SSL checker | need a server; DNS-over-HTTPS is possible for DNS only |
| Income tax / PPF / FD (India) | rules change every year; needs upkeep |

Suggested next step: build Tier 1 first. It has the most searches for the least code, and every tool in it fits the existing `micro.ts` and FileTool patterns.

## Status (built 2026-12-08)

The catalogue now has 600 tools. Libraries swapped from the plan: `heic-to` instead of `heic2any` (current libheif), and `api.frankfurter.dev` (ECB rates) for the currency converter.

### Tier 1
- ✅ HEIC to JPG / PNG: `/tools/heic-to-jpg`, `/tools/heic-to-png`
- ✅ Image to Text (OCR): `/tools/image-to-text`
- ✅ Text to Speech: `/tools/text-to-speech`
- ✅ Speech to Text: `/tools/speech-to-text`
- ✅ Typing Speed Test: `/tools/typing-test`
- ✅ Mic Test: `/tools/mic-test`; Webcam Test: `/tools/webcam-test`
- ✅ Spin the Wheel: `/tools/spin-the-wheel`
- ✅ Team Generator: `/tools/team-generator` (already existed as an alias of Random Picker)
- ✅ Pregnancy Due Date: `/tools/pregnancy-due-date`; Ovulation: `/tools/ovulation-calculator`
- ✅ Water Intake: `/tools/water-intake-calculator`; Body Fat: `/tools/body-fat-calculator`

### Tier 2
- ✅ Bcrypt: `/tools/bcrypt-generator`
- ✅ ULID: `/tools/ulid-generator`
- ✅ TOML ⇄ JSON / YAML: `/tools/toml-converter`
- ✅ docker run → Compose: `/tools/docker-run-to-compose`
- ✅ JSON → Go / Java / Python / C#: `/tools/json-to-go`, `/tools/json-to-java`, `/tools/json-to-python`, `/tools/json-to-csharp`
- ✅ Gzip / Deflate: `/tools/gzip-compressor`
- ✅ X.509 / CSR decoder: `/tools/x509-decoder`
- ✅ htpasswd and Basic Auth: `/tools/htpasswd-generator`, `/tools/basic-auth-generator`
- ✅ Punycode / IDN: `/tools/punycode-converter`
- ✅ Markdown table: `/tools/markdown-table-generator`
- ✅ Mermaid live editor: `/tools/mermaid-editor`
- ✅ Regex visualizer: `/tools/regex-visualizer`
- ✅ LLM token counter: `/tools/llm-token-counter`
- ✅ Math evaluator: `/tools/math-evaluator`
- ✅ robots.txt, sitemap, .htaccess, nginx, meta tags, schema.org: `/tools/robots-txt-generator`, `/tools/sitemap-generator`, `/tools/htaccess-generator`, `/tools/nginx-config-generator`, `/tools/meta-tag-generator`, `/tools/schema-markup-generator`
- ✅ Flexbox, grid, cubic-bezier, clip-path: `/tools/flexbox-playground`, `/tools/css-grid-generator`, `/tools/cubic-bezier-generator`, `/tools/clip-path-generator`
- ➖ px ⇄ rem: already existed, not rebuilt
- ✅ PGP: `/tools/pgp-tool`
- ✅ IBAN: `/tools/iban-validator`; BIP39: `/tools/bip39-generator`; MAC address: `/tools/mac-address-generator`
- ✅ SAML decoder: `/tools/saml-decoder`
- ✅ Zalgo text: `/tools/zalgo-text`

### Tier 3
- ✅ Currency converter: `/tools/currency-converter`
- ✅ DNS lookup (DNS over HTTPS): `/tools/dns-lookup`
- ✅ AI background remover: `/tools/ai-background-remover`

### Left out, with the reason
- Grammar check, paraphraser, plagiarism checker: need a server-side model.
- WHOIS and SSL checker: need a server (DNS was built through DNS over HTTPS).
- Word / Excel / PPT ⇄ PDF: the layouts come out poor.
- Income tax / PPF / FD (India): rules change every year and need upkeep.
- AI upscaler: not built; it was not in the spec scope.
