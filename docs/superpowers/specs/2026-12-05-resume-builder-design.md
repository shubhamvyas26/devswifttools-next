# Resume Builder — design

Date: 2026-12-05 · Status: draft for approval

## Intent

A resume builder on DevSwiftTools that anyone can use: developers, freshers, experienced professionals, medical staff, managers, sales people, and so on. A visitor picks a template that matches their career, fills in the sections one step at a time, and downloads a resume they can send without fixing anything. The download is a **PDF and a Word (.docx)** file, both readable by applicant tracking systems (ATS).

Why it matters: a resume is professional and high-stakes. A wrong page break, a misparsed heading, a stray character or a lost entry costs someone a job application. The owner's bar is "we cannot slack anything; everything should be perfect".

## Goals

- **Templates fit careers.** Each template is a career profile that defines which sections appear and in what order. The section order is the template's own, and it is the most important part of the design.
- **Sections as a stepper.** The editor walks through the template's sections in order: one step per section, then a final Review & download step.
- **Order is controlled by the template.** (Owner's decision.) Users can't drag sections around. They can switch off an optional section, or add one from a short per-template list. Each added section goes into a fixed slot the template defines, never wherever the user wants.
- **Output passes ATS:**
  - A single column.
  - Standard section headings ("Experience", "Education", "Skills", …).
  - Real, selectable text in reading order.
  - No tables, columns, text boxes, icons, images, graphics or header/footer content in PDF or Word.
  - Contact details sit in the body, not in a page header.
  - Dates use one consistent format.
- **What you see is what you get.** The preview is drawn from the same layout that writes the PDF, so the page breaks in the preview are the PDF's page breaks.
- **Private.** Everything happens in the browser. Nothing is uploaded, and there is no account.
- **Work survives a refresh.** A draft autosaves to `localStorage` and restores on return. One action clears it.
- **Works on a phone.** The editor is usable at 390px wide.

## Non-goals

- Photo, logo or icons on the resume (not ATS-safe).
- Two-column, sidebar or "creative" designs.
- AI writing, keyword scoring against a job post, or cover letters.
- Cloud sync, accounts or sharing links.
- Importing an existing resume (PDF or LinkedIn) — maybe later, not now.
- Free drag-and-drop section reordering. The owner chose template order instead.

## Anti-goals (a failure even if it "works")

- An ATS reads the PDF out of order, merges words, or can't extract text.
- The preview and the downloaded PDF break pages differently.
- A section heading is left alone at the bottom of a page. An entry's title line is split from its first line of detail.
- A character the user typed disappears or prints as "?" in either format.
- The PDF and the Word file differ in content or order.
- A user loses their draft through refresh or navigation.

## Constraints

- Next.js 15 App Router, TypeScript strict, the site's existing design system (`.dst`, `site.css` tokens). It must look like the rest of the site, not like the deleted indigo/violet builder.
- Hand-built tools live at `src/app/tools/<slug>/page.tsx`. The page wraps the client component in `toolPageMetadata`, `ToolJsonLd` and `ToolGuide`, following the `src/app/tools/pdf-viewer/page.tsx` pattern.
- The tool must be added to the catalogue in `src/data/site-tools.ts`, group `docs` ("Invoices & documents"); rename that group's label to "Resumes, invoices & documents".
- Every tool needs a guide in `src/data/guides/`: intro, steps, use cases and FAQs, where every claim matches the code.
- `@cantoo/pdf-lib` 2.11.1 is already installed. Without a font kit it can only use the standard 14 fonts (WinAnsi, Latin only).
- Performance:
  - PDF, font and docx code loads lazily, so the editor's first load stays light.
  - The preview relayout is debounced and must stay smooth while typing on a mid-range phone.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | **Our own layout engine.** It measures text with the real font metrics, wraps lines and paginates. The preview renders that layout as positioned HTML/SVG, and the PDF is drawn from the same layout with pdf-lib. | The most code. In exchange, the PDF is deterministic and identical across browsers and on mobile, and its text is real and ordered, so ATS can read it. | **Chosen** |
| B | An HTML preview that the browser prints to PDF. | Little code and any font works. But the user must pick "Save as PDF" and turn off headers and footers, Chrome, Safari and Firefox paginate differently, and mobile output is poor. The output is out of our control. | Rejected |
| C | Rendering the PDF on a server. | Uploads personal data, which breaks the site's privacy promise. | Rejected |

Word export is built from the same resume data with the `docx` library, a new dependency loaded on demand. The owner requires both PDF and Word.

## The design

### Route and old code

- The tool lives at `/tools/resume-builder`.
- The old URLs `/resume-builder`, `/resume-builder/:path*` and `/resume-builder-console` permanently redirect there (`next.config` `redirects()`).
- Drafts saved by the old builder (its Zustand persist store) are not imported; the owner said to replace the old code outright. *(Builder-check call.)*
- The empty leftover folder `src/app/resume-builder/editor-v2/` is deleted. The previous builder was already deleted in commit `715682b`; nothing of it is reused.

### Data model (one source of truth)

```ts
type Resume = {
  v: 1;                                  // schema version, for migrating saved drafts
  template: TemplateId;                  // decides section order
  style: { font: 'sans' | 'serif'; size: 'compact' | 'normal'; paper: 'A4' | 'Letter' };
  enabled: SectionId[];                  // which optional sections are on; order is always derived from the template
  contact: { name; headline; email; phone; location; links: { label; url }[] };
  data: Partial<Record<SectionId, SectionData>>; // shape per section kind (below)
};
```

- Section **order is never stored**: it is always `template.order.filter(s => isRequired(s) || enabled.includes(s))`. That rule makes "order is according to the template" hold by construction.
- **Switching templates keeps every piece of data.** Data in a section the new template doesn't use is kept but hidden, and the Review step shows a note: "Not in this template: Publications (3 entries)". Nothing is silently deleted. Sections that mean the same thing share one `SectionId` and so carry over: e.g. "Experience", "Clinical Experience" and "Leadership Experience" are all `experience`, and the template only changes the heading.
- **Switching templates turns on any optional section of the new template that already holds data,** so filled-in entries never silently drop out of the download. `enabled` is recomputed on switch as: the sections enabled before ∪ the new template's optional sections that have data. *(Builder-check call.)*
- **Default paper size:** Letter when the browser locale is US or Canada (`en-US`, `en-CA`, `fr-CA`), A4 otherwise. The user can change it.

### Section kinds

| Kind | Fields | SectionIds |
|---|---|---|
| Contact | name (required), headline, email, phone, city/country, up to 4 links (label + URL) | contact |
| Paragraph | text | summary (printed as Summary, Objective, Professional Summary or Executive Summary, per template; one ID so the text carries over between templates) |
| Timeline entry | title, organization, location, start (month/year), end (month/year or "Present"), bullets | experience (Experience, Clinical Experience, Leadership Experience), internships, volunteering, residency (Residency & Fellowship) |
| Education entry | degree, field, institution, location, start (optional), end/graduation (month/year or "Expected …"), grade (optional), bullets (optional) | education |
| Project entry | name, subtitle (role or tech line), link, date (optional), bullets | projects (Projects, Relevant Projects), research |
| Credential entry | name, issuer, date, ID/number (optional), expiry (optional) | certifications, licenses (Licenses & Registration), awards |
| Skill groups | label (optional) and a comma list, e.g. "Languages: TypeScript, Go" | skills (printed as Skills, Technical Skills, Core Competencies or Transferable Skills) |
| Simple list | lines | achievements (Key Achievements), languages, publications, affiliations (Affiliations, Board & Affiliations), interests |

### Templates (career profiles)

Each template is `{ id, name, for, order: SectionId[], required: SectionId[], headings: Partial<Record<SectionId,string>> }`. Everything in `order` that is not `required` is optional: off by default, and switching it on puts it in its slot. The template list is data. Adding a template is a new entry, not new code.

Starting set (bold = required, shown and stepped by default; the rest are optional, in their slots):

| Template | For | Section order (headings as printed) |
|---|---|---|
| Fresher / Graduate | students, new grads | **Contact · Objective · Education · Projects · Skills** · Internships · Certifications · Awards · Volunteering · Languages |
| Experienced Professional | the general default, any field | **Contact · Summary · Experience · Skills · Education** · Certifications · Awards · Languages · Volunteering |
| Software / Tech | developers, data, IT | **Contact · Summary · Technical Skills · Experience · Projects · Education** · Certifications · Publications · Awards |
| Medical / Healthcare | doctors, nurses, allied health | **Contact · Professional Summary · Licenses & Registration · Clinical Experience · Education · Certifications** · Residency & Fellowship · Research · Publications · Affiliations · Languages |
| Sales & Business Development | sales, account management | **Contact · Summary · Key Achievements · Experience · Skills · Education** · Certifications · Awards · Languages |
| Manager / Executive | team leads up to C-level | **Contact · Executive Summary · Core Competencies · Leadership Experience · Education** · Board & Affiliations · Certifications · Awards · Publications |
| Career Change | people moving fields | **Contact · Summary · Transferable Skills · Relevant Projects · Experience · Education** · Certifications · Volunteering |

- Headings use ATS-standard wording (e.g. "Experience", not "Where I've been"). Medical uses "Clinical Experience" and "Licenses & Registration", both common in healthcare ATS. The headings above are each template's `headings` override; others use the default name.
- "Experienced Professional" is the default selection.

### Visual style (one look, two families)

All templates share one ATS-safe look; templates differ in sections and order, not in styling.

- **Name:** 20pt bold. Below it, the headline (11pt), then one contact line joined by " · " (email · phone · location · links shown as their URL without `https://`).
- **Section heading:** 11pt bold, all caps with +0.5pt letter-spacing, and a 0.5pt rule under it in dark gray (#333). Black text otherwise; no color accents.
- **Entry header:** title in bold, organization regular, joined by ", "; dates right-aligned on the same line. Location goes on the second line, if any.
- **Body:** 10.5pt (normal) or 10pt (compact). Line height is 1.25. Bullets use a "•" glyph with a hanging indent of 12pt.
- **Margins:** 0.75in (normal) or 0.5in (compact).
- **Font choice:** "sans" or "serif", from the bundled fonts below.

### Editor UX (stepper)

```
┌ Template ──┬─ Contact ─┬─ Summary ─┬─ Experience ─┬─ … ─┬─ Review & download ┐
│  step rail (scrolls on mobile), each step shows ✓ done / ! needs attention     │
├──────────────────────────────────────┬─────────────────────────────────────────┤
│  Form for the current section        │  Live page preview (paginated, A4/Letter)│
│  entries: add / remove / move up-down│  click a block → jump to its step         │
│  within the section (entry order is  │                                          │
│  the user's; section order isn't)    │                                          │
│  [Back]                       [Next] │                                          │
└──────────────────────────────────────┴─────────────────────────────────────────┘
```

- **Step 1, Template:**
  - The template cards show each template's section order as a list, plus a thumbnail drawn by the real layout engine with sample data.
  - Style choices (font, compact or normal size, paper) go here too.
  - A "Sections" panel lists this template's optional sections as toggles, each shown in its slot.
- **Step rail:** you can jump to any step at any time; Next/Back are a convenience, not a gate. "Done" means the step's required fields are filled; "needs attention" means a validation issue below.
- **Inside a section,** entries can be reordered with up/down buttons (keyboard-accessible; no drag library). Most recent first is suggested but not forced. An empty required section shows one blank entry ready to fill.
- **Mobile (below 900px):** the form takes the full width, and a "Preview" button opens the paginated preview in a full-screen sheet.
- **Review & download:**
  - A full preview.
  - The "Sections" panel again.
  - A checklist of problems, each linking to its step:
    - Errors that block both downloads (PDF and Word, so the two files always carry the same text): a missing name, or a character the font can't print. *(Builder-check call.)*
    - Warnings that don't block:
      - no email and no phone;
      - an invalid email;
      - an entry with no dates;
      - an end date before its start date;
      - more than 2 pages;
      - required sections left empty, which are left out of the output.
  - The buttons: Download PDF, Download Word.
- **File naming:** `Firstname-Lastname-Resume.pdf` / `.docx`. Characters outside letters, digits and "-" are dropped; when there is no name, the file is `Resume.pdf`.
- **Accessibility:** the step rail is an ordered list with `aria-current="step"`. Every field has a visible label. The preview has `aria-hidden` with a note that the download is the real document.

### Validation and correctness rules

- **Email and phone:** basic format checks. A URL without a scheme gets `https://` added for the PDF link annotation, and the visible text drops the scheme.
- **Dates:** month and year selects, printed in one format: "Mar 2021 – Present" (en dash). An end date earlier than its start date gives a warning.
- **Pasted text:**
  - Bullet glyphs at the start of a line are stripped: "•", "-", "*", "◦", "▪", "–".
  - Soft hyphens, zero-width characters, tabs and repeated spaces are removed.
  - Smart quotes are kept.
  - Pasted multi-line text in a bullet field becomes one bullet per line.
- **Empty fields never print:** no empty headings, no orphan separators (" · " with nothing next to it), and no "–" with a missing date.

### Layout engine (`src/lib/resume/layout.ts`)

- **Input:** a `Resume` plus font metrics. **Output:** `Page[]`, where each page is a list of positioned runs `{x, y, text, font, size, link?}` and rules (heading underlines).
- **Pure and deterministic:** the same input always gives the same output. It can be unit-tested without a browser (fonts loaded from disk in the check).
- **Text measurement:** it uses the embedded fonts' metrics (via fontkit's `layout()` advance widths, kerning included), and the same metrics drive both the preview and the PDF.
- **Line breaking:** at spaces, and after "/" or "-" when a word is too long. Hyphenation is not used.
- **Pagination rules:**
  - A section heading must have at least its first entry header plus one line under it on the same page, or it moves to the next page.
  - An entry header (title, org, dates, location) stays with its first bullet.
  - A bullet may split across pages only if at least 2 lines go on each side.
  - The name and contact block are never split.
- **No running content:** pages 2+ repeat nothing, with no header, footer or page numbers, since ATS-safe means no running content.
- **Text direction:** left-to-right only in v1. Right-to-left scripts are flagged as unsupported by the font check.

### Preview rendering

- The preview renders the layout's `Page[]` as absolutely positioned spans inside fixed-size page boxes (pt → px at a scale that fits the column), using the same font files via `@font-face`. Because positions come from the layout, line breaks match the PDF even if the browser's own text shaping differs.
- Layout runs on the main thread, debounced to 150 ms after typing stops. Move it to a Web Worker only if a 2-page resume takes over 30 ms to lay out on a throttled 4× CPU in DevTools.

### Fonts

- **Sans:** Source Sans 3. **Serif:** Source Serif 4. Both are SIL OFL and cover Latin, Latin Extended, Greek and Cyrillic, in Regular, Semibold (titles) and Bold (name and headings).
- **Embedding:** fonts are embedded with `@pdf-lib/fontkit` (new dependency) and subsetted on write. The full TTF files sit in `/public/fonts/resume/` and are fetched lazily when the editor first lays out a page.
- **Unsupported characters:** before layout, every typed character is checked against the font's cmap. A character it can't print (e.g. Devanagari, CJK, emoji) is listed on Review as an error with the field it came from. It is never silently swapped for "?".
- **PDF metadata:** document Title is "Firstname Lastname – Resume" and Author is the name. Creator and Producer are "DevSwiftTools Resume Builder". Lang is taken from `navigator.language` (default `en`).
- **Reading order:** text is drawn top to bottom, left to right, one text-show per line. Right-aligned dates are drawn after the left text on the same line, so extraction reads "Senior Engineer, Acme … Mar 2021 – Present". Links become link annotations over the visible URL text.

### Word export (`src/lib/resume/docx.ts`)

- Built with the `docx` library (new dependency, dynamic `import()` on click). It uses the same section order and the same text-formatting helpers as the layout (`src/lib/resume/format.ts`), so the words are identical.
- **Word styling:**
  - Real Word paragraphs with a "Heading 1" style for section titles, so ATS sees headings.
  - Real bullet numbering (not "•" characters).
  - Right-aligned dates via a right tab stop at the text width (not a table).
  - Contact info in the body, not the Word header.
- **Fonts:** fonts are named, not embedded: sans → "Calibri", serif → "Cambria". They are on every Word install and Google Docs, and they keep the file small.
- **Page settings:** paper size, margins, font sizes and spacing match the PDF. Word may break pages differently from the PDF; that is accepted, because Word re-flows on the reader's machine.

### "doc" format

The owner asked for "doc, or word formats". We ship **.docx**, which modern Word, Google Docs, LibreOffice and every current ATS read. Legacy binary `.doc` is not produced: no maintained browser library writes it, and portals that say "Word document" accept .docx. The guide FAQ states this.

### Persistence

- **Autosave:** the draft autosaves to `localStorage` key `dst.resume.v1`, debounced to 500 ms. It loads on mount and passes through a `migrate()` step.
- **Unavailable storage:** if storage is unavailable or full, a notice says so and the editor keeps working.
- **Start over:** asks for confirmation, then clears the draft.
- **JSON backup:** "Save as file" exports the draft as `.json`, and "Open file" restores it after validation, rejecting unknown shapes with a clear message. This allows moving between devices without an account.

### Catalogue, SEO, guide

- **Catalogue entries:**
  - `['Resume Builder', 'An ATS-friendly resume as PDF and Word, from career templates.', '/tools/resume-builder', 'resume cv builder ats template pdf word docx fresher']`
  - An alias `['CV Builder', …, '/tools/cv-builder', …, 1]`, which redirects to `/tools/resume-builder` (alias rows need a real page or redirect).
- **Guide:** a guide in `src/data/guides/everyday.ts` covering what ATS-friendly means here, the steps, the template list, and FAQs: is my data uploaded; why no photo or columns; PDF or Word; .doc vs .docx; which characters print; how to move my draft to another device.
- **Paste box:** no change to the landing paste box `ROUTES`.

### Testing / self-check

`src/lib/resume/resume.check.ts`, run with `node --experimental-strip-types`, asserting:

- **Templates:** every template's `order` has no duplicates; `required` ⊆ `order`; every SectionId in `order` has a kind and default heading.
- **Section order:** enabling an optional section puts it in the template's slot; the derived order always follows the template.
- **Template switching:** switching templates and back loses no data.
- **Layout:**
  - On a long sample resume, no page ends with a heading, and no entry header is separated from its first bullet.
  - The same input gives deep-equal output.
- **Formatting:** dates format correctly; the paste-cleaning rules hold; empty fields produce no separators.
- **PDF round-trip:** text extracted with pdf.js from the generated PDF of a sample resume contains every section heading and entry title in template order.
- **Word:** the generated .docx (unzipped with `fflate`) has `document.xml` with every section heading, in template order.

Manual browser check: every template, in both site themes, at 1440 and 390px. Download both formats; open the PDF in a browser viewer and the .docx in Google Docs or LibreOffice.

## Left to the builder

- Exact component split, file names under `src/components/tools/resume/`, and CSS class names within the design system.
- Exact sample content for template thumbnails, which must look realistic and be clearly sample ("Alex Morgan").
- Exact debounce values, within the bounds above.
