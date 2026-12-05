# Resume Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `/tools/resume-builder`: career templates fix the section order, a stepper walks those sections, and the tool downloads an ATS-safe PDF and .docx, all in the browser.

**Architecture:**
- Pure TypeScript core in `src/lib/resume/`, split into a pipeline:
  - types, templates and section order;
  - `format.ts` turns a `Resume` into a print-ready `Doc` (shared by PDF and Word, so their words match);
  - `layout.ts` measures `Doc` with fontkit and paginates it into `Page[]`;
  - `pdf.ts` draws `Page[]` with pdf-lib;
  - `docx.ts` builds Word from `Doc`.
- The React UI in `src/components/tools/resume/` renders `Page[]` as the preview, so preview = PDF.
- The core is verified by one assert-based self-check run under Node.

**Tech Stack:**
- Next.js 15 App Router, TypeScript strict.
- `@cantoo/pdf-lib` (installed); new: `@pdf-lib/fontkit` ^1.1.1 and `docx` ^9.
- `pdfjs-dist` legacy build (installed) for the round-trip test; `fflate` (installed via pdf-lib) to unzip the .docx in the test.
- Fonts: Source Sans 3, Source Serif 4.

**Spec:** `docs/superpowers/specs/2026-12-05-resume-builder-design.md`

## Global Constraints

- **Privacy:** everything runs in the browser; no network call carries resume data. No server routes.
- **Lazy loading:** `@pdf-lib/fontkit`, `@cantoo/pdf-lib`, `docx` and font files load lazily (dynamic `import()` / `fetch`), never in the editor's first JS chunk.
- **ATS-safe output:**
  - single column, black text;
  - no tables, images, icons, text boxes, or header/footer content;
  - contact details in the body;
  - no page numbers.
- **Dates:** "Mar 2021 – Present", with an en dash surrounded by spaces. Month names: Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec.
- **Page sizes (pt):** A4 595.28×841.89, Letter 612×792. Margins: normal 54, compact 36.
- **Font sizes (pt):**
  - name 20 bold; headline 11;
  - section heading 11 bold, all caps, letter spacing 0.5, a 0.5pt rule #333 under it;
  - entry title semibold;
  - body 10.5 (normal) / 10 (compact); line height 1.25× size;
  - bullet "•" with a hanging indent of 12.
- **Default paper size:** Letter when `navigator.language` ∈ {en-US, en-CA, fr-CA}; A4 otherwise.
- **Storage:** localStorage key `dst.resume.v1`, debounced to 500 ms. Preview relayout is debounced to 150 ms.
- **File names:** `Firstname-Lastname-Resume.pdf|.docx`. Accents are stripped via NFD, then only `[A-Za-z0-9-]` is kept. With no name: `Resume.pdf`.
- **Word fonts:** sans → "Calibri", serif → "Cambria", named only (not embedded).
- **Styling:** follows the site's design system (`.dst` tokens in `src/app/site.css`), with the CSS class prefix `rb-`. No new colors.
- **Imports:** in `src/lib/resume/*` they use explicit `.ts` extensions (the repo runs self-checks with `node --experimental-strip-types`).
- **Check command:** `node --experimental-strip-types src/lib/resume/resume.check.ts` must end by printing `resume: ok`.

## Review Focus

1. **Pasted text from Word or PDF:** "• " bullets, soft hyphens (U+00AD), zero-width spaces (U+200B) and tabs become clean bullets, one per line. This is pinned in Task 2.
2. **Extremely long unbroken strings:** a 120-character URL or a long German compound must wrap without crossing the right margin, breaking after "/" or "-", else hard-breaking. This is pinned in Task 4.
3. **A single entry taller than a page (40 bullets):** pagination terminates and splits it; there is no loop and no empty page. This is pinned in Task 4.
4. **A corrupt or hand-edited saved draft:** invalid JSON, an unknown version or missing fields don't crash; the result is an empty resume plus a notice, with fields coerced. This is pinned in Task 6.
5. **Partial dates:** a start only, an end only, "Present" without a start, or no dates at all print without a dangling dash. This is pinned in Task 2.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/resume/types.ts` | `Resume`, `SectionId`, `TemplateId`, entry types, `Doc` types, `Page` types |
| `src/lib/resume/templates.ts` | `SECTION_KIND`, `DEFAULT_HEADING`, `TEMPLATES`, `sectionOrder`, `switchTemplate`, `emptyResume`, `SAMPLE` |
| `src/lib/resume/format.ts` | dates, paste cleaning, `toDoc(resume): Doc`, `fileName` |
| `src/lib/resume/validate.ts` | `issues(resume, hasGlyph)`, `hiddenData(resume)` |
| `src/lib/resume/fonts.ts` | font loading, `Metrics` |
| `src/lib/resume/layout.ts` | `layout(doc, style, metrics): Page[]` |
| `src/lib/resume/pdf.ts` | `toPdf(...)` |
| `src/lib/resume/docx.ts` | `toDocx(...)` |
| `src/lib/resume/store.ts` | `parseResume`, `loadDraft`, `saveDraft`, `clearDraft` |
| `src/lib/resume/resume.check.ts` | the self-check, grown task by task |
| `src/components/tools/resume/ResumeBuilder.tsx` | shell, state, step rail, autosave, toolbar |
| `src/components/tools/resume/TemplateStep.tsx` | template cards with thumbnails, style, sections toggles |
| `src/components/tools/resume/SectionForm.tsx` | one editor per section kind, entry add/remove/move |
| `src/components/tools/resume/Preview.tsx` | renders `Page[]` |
| `src/components/tools/resume/ReviewStep.tsx` | checklist, hidden-data note, downloads |
| `src/app/tools/resume-builder/page.tsx`, `src/app/tools/cv-builder/page.tsx` | routes (pdf-viewer / json-validator patterns) |
| `public/fonts/resume/*.ttf` + `OFL.txt` | 6 font files |

---

### Task 1: Dependencies, fonts, types, templates and section order

**Files:**
- Create: `src/lib/resume/types.ts`, `src/lib/resume/templates.ts`, `src/lib/resume/resume.check.ts`, `public/fonts/resume/`
- Modify: `package.json`
- Delete: `src/app/resume-builder/` (the empty, untracked `editor-v2` folder)

**Interfaces — Produces:**

```ts
// types.ts
export type TemplateId = 'fresher' | 'experienced' | 'tech' | 'medical' | 'sales' | 'executive' | 'career-change';
export type SectionId = 'contact' | 'summary' | 'experience' | 'internships' | 'volunteering' | 'residency' | 'education'
  | 'projects' | 'research' | 'certifications' | 'licenses' | 'awards' | 'skills'
  | 'achievements' | 'languages' | 'publications' | 'affiliations' | 'interests';
export type Kind = 'contact' | 'paragraph' | 'timeline' | 'education' | 'project' | 'credential' | 'skills' | 'list';
export type YM = { y: number; m: number } | null;            // m 1–12
export type End = YM | 'present';
export type Timeline = { title: string; org: string; location: string; start: YM; end: End; bullets: string[] };
export type Education = { degree: string; field: string; school: string; location: string; start: YM; end: End; expected: boolean; grade: string; bullets: string[] };
export type Project = { name: string; subtitle: string; link: string; date: YM; bullets: string[] };
export type Credential = { name: string; issuer: string; date: YM; id: string; expiry: YM };
export type SkillGroup = { label: string; items: string };
export type Contact = { name: string; headline: string; email: string; phone: string; location: string; links: { label: string; url: string }[] };
export type Style = { font: 'sans' | 'serif'; size: 'compact' | 'normal'; paper: 'A4' | 'Letter' };
export type Resume = {
  v: 1; template: TemplateId; style: Style; enabled: SectionId[]; contact: Contact;
  data: { summary?: string; experience?: Timeline[]; internships?: Timeline[]; volunteering?: Timeline[]; residency?: Timeline[];
    education?: Education[]; projects?: Project[]; research?: Project[]; certifications?: Credential[]; licenses?: Credential[];
    awards?: Credential[]; skills?: SkillGroup[]; achievements?: string[]; languages?: string[]; publications?: string[];
    affiliations?: string[]; interests?: string[] };
};
export type Template = { id: TemplateId; name: string; for: string; order: SectionId[]; required: SectionId[]; headings: Partial<Record<SectionId, string>> };

// templates.ts
export const SECTION_KIND: Record<SectionId, Kind>;
export const DEFAULT_HEADING: Record<SectionId, string>;
export const TEMPLATES: Template[];                      // in the order listed below; 'experienced' is the default
export const templateById: (id: TemplateId) => Template;
export const heading: (t: Template, s: SectionId) => string;
export const optionalOf: (t: Template) => SectionId[];   // order minus required, in order
export const hasData: (r: Resume, s: SectionId) => boolean; // any non-blank content
export function sectionOrder(r: Resume): SectionId[];    // template.order filtered to required ∪ enabled
export function switchTemplate(r: Resume, to: TemplateId): Resume;
export function emptyResume(paper: Style['paper']): Resume; // template 'experienced', style { font:'sans', size:'normal', paper }, enabled []
export const defaultPaper: (lang: string) => Style['paper'];
export const SAMPLE: Resume;                             // "Alex Morgan", realistic, fills every SectionId; template 'tech'
```

**Values (from the spec):**
- `SECTION_KIND`:
  - contact → contact; summary → paragraph;
  - experience, internships, volunteering, residency → timeline;
  - education → education; projects, research → project;
  - certifications, licenses, awards → credential; skills → skills;
  - achievements, languages, publications, affiliations, interests → list.
- `DEFAULT_HEADING`: Contact, Summary, Experience, Internships, Volunteering, Residency & Fellowship, Education, Projects, Research, Certifications, Licenses & Registration, Awards, Skills, Key Achievements, Languages, Publications, Affiliations, Interests.
- `TEMPLATES` (`order` = required then optional, exactly as listed; `headings` overrides in brackets):
  - **fresher** "Fresher / Graduate", for "Students and new graduates":
    - Required: contact, summary [Objective], education, projects, skills.
    - Optional: internships, certifications, awards, volunteering, languages.
  - **experienced** "Experienced Professional", for "Any field, with work history to lead with":
    - Required: contact, summary, experience, skills, education.
    - Optional: certifications, awards, languages, volunteering.
  - **tech** "Software / Tech", for "Developers, data and IT":
    - Required: contact, summary, skills [Technical Skills], experience, projects, education.
    - Optional: certifications, publications, awards.
  - **medical** "Medical / Healthcare", for "Doctors, nurses and allied health":
    - Required: contact, summary [Professional Summary], licenses, experience [Clinical Experience], education, certifications.
    - Optional: residency, research, publications, affiliations, languages.
  - **sales** "Sales & Business Development", for "Sales and account management":
    - Required: contact, summary, achievements, experience, skills, education.
    - Optional: certifications, awards, languages.
  - **executive** "Manager / Executive", for "Team leads up to C-level":
    - Required: contact, summary [Executive Summary], skills [Core Competencies], experience [Leadership Experience], education.
    - Optional: affiliations [Board & Affiliations], certifications, awards, publications.
  - **career-change** "Career Change", for "Moving into a new field":
    - Required: contact, summary, skills [Transferable Skills], projects [Relevant Projects], experience, education.
    - Optional: certifications, volunteering.
- `switchTemplate`: `enabled = r.enabled ∪ optionalOf(new).filter(s => hasData(r, s))`; `data` untouched.

- [ ] **Step 1: Install deps and fonts**

  - Run `npm i @pdf-lib/fontkit@^1.1.1 docx@^9`.
  - Download the static TTFs from the latest GitHub releases:
    - `adobe-fonts/source-sans` (the TTF zip) → `SourceSans3-Regular.ttf`, `SourceSans3-Semibold.ttf`, `SourceSans3-Bold.ttf`;
    - `adobe-fonts/source-serif` (desktop zip, the text optical size — not Caption/Subhead/Display) → `SourceSerif4-Regular.ttf`, `-Semibold.ttf`, `-Bold.ttf`.
  - Put them into `public/fonts/resume/` with the release's `LICENSE.md` as `OFL.txt`.
  - Verify with `ls -la public/fonts/resume`: 6 TTFs, each < 1 MB.

- [ ] **Step 2: Write the failing checks in `resume.check.ts`**

```ts
// Self-check for the resume builder core. Run: node --experimental-strip-types src/lib/resume/resume.check.ts
import assert from 'node:assert/strict';
import { TEMPLATES, SECTION_KIND, DEFAULT_HEADING, sectionOrder, switchTemplate, emptyResume, SAMPLE, optionalOf, templateById, defaultPaper } from './templates.ts';
assert.equal(TEMPLATES.length, 7);
for (const t of TEMPLATES) {
  assert.equal(new Set(t.order).size, t.order.length, `${t.id} duplicates`);
  assert.ok(t.required.every((s) => t.order.includes(s)), `${t.id} required ⊆ order`);
  assert.equal(t.order[0], 'contact');
  for (const s of t.order) assert.ok(SECTION_KIND[s] && DEFAULT_HEADING[s]);
}
const r0 = emptyResume('A4');
assert.deepEqual(sectionOrder(r0), ['contact', 'summary', 'experience', 'skills', 'education']);
assert.deepEqual(sectionOrder({ ...r0, enabled: ['languages', 'certifications'] }), ['contact', 'summary', 'experience', 'skills', 'education', 'certifications', 'languages']);
const s1 = switchTemplate({ ...SAMPLE, template: 'tech', enabled: [] }, 'experienced');
assert.ok(sectionOrder(s1).includes('certifications') && sectionOrder(s1).includes('awards'), 'filled optional sections switch on');
assert.deepEqual(switchTemplate(switchTemplate(SAMPLE, 'medical'), SAMPLE.template).data, SAMPLE.data);
assert.ok(optionalOf(templateById('medical')).includes('residency'));
assert.equal(defaultPaper('en-US'), 'Letter'); assert.equal(defaultPaper('en-GB'), 'A4'); assert.equal(defaultPaper('fr-CA'), 'Letter');
```

- [ ] **Step 3: Run the check; it should fail**

  Run `node --experimental-strip-types src/lib/resume/resume.check.ts`. Expected: FAIL, cannot find `./templates.ts`.

- [ ] **Step 4: Implement `types.ts` and `templates.ts`**

  Implement them per the Interfaces and Values above. Append `console.log('resume: ok')` as the last line of the check, and keep it last as later tasks add checks.

- [ ] **Step 5: Run the check, then tsc**

  The check prints `resume: ok`. `npx tsc --noEmit -p .` is clean.

- [ ] **Step 6: Remove the old folder and commit**

```bash
rm -rf src/app/resume-builder
git add package.json package-lock.json public/fonts/resume src/lib/resume
git commit -m "feat(resume): templates, section order, fonts and deps"
```

---

### Task 2: `format.ts` — dates, paste cleaning, print model

**Files:** Create `src/lib/resume/format.ts`; add the `Doc` types to `types.ts`; extend the check.

**Interfaces:**
- Consumes: Task 1 (`sectionOrder`, `templateById`, `heading`).
- Produces:

```ts
// types.ts additions
export type Item =
  | { k: 'entry'; title: string; org: string; right: string; sub: string; bullets: string[]; link?: string } // title semibold, ", org" regular, right = dates
  | { k: 'para'; text: string }
  | { k: 'skill'; label: string; text: string }   // "Label: text", label bold; label '' → text only
  | { k: 'line'; text: string };                  // a list line, printed as a bullet
export type DocSection = { id: SectionId; heading: string; items: Item[] };
export type Doc = { name: string; headline: string; contact: { text: string; url?: string }[]; sections: DocSection[] };
// format.ts
export const fmtYM: (d: YM) => string;
export const fmtRange: (start: YM, end: End, expected?: boolean) => string;
export const cleanLine: (s: string) => string;
export const splitBullets: (pasted: string) => string[];
export const displayUrl: (u: string) => string;   // drops scheme and a trailing "/"
export const hrefOf: (u: string) => string;       // adds https:// when there is no scheme
export function toDoc(r: Resume): Doc;            // sections in sectionOrder minus 'contact'; empty sections dropped
export const fileName: (name: string, ext: 'pdf' | 'docx') => string;
```

**`toDoc` rules:**
- **Contact,** in order: email, phone, location, then each link as `{ text: displayUrl(url), url: hrefOf(url) }`. Blanks are skipped.
- **Timeline:** `title`, `org`, `sub` = location, `right` = `fmtRange(start, end)`.
- **Education:** `title` = degree + (field ? `, ${field}` : ''); `org` = school; `sub` = location; `right` = `fmtRange(start, end, expected)`. A non-blank grade becomes a first bullet `Grade: {grade}`.
- **Project:** `title` = name; `org` = ''; `sub` = subtitle; `right` = fmtYM(date); `link` = hrefOf(link) when set. The link's display text is appended to `sub` (" · " joined).
- **Credential:** `title` = name; `org` = issuer; `right` = fmtYM(date); `sub` = [`ID ${id}`, `Expires ${fmtYM(expiry)}`] non-blank, joined " · ".
- **Skills → `skill` items; lists → `line` items; summary → one `para` per non-blank paragraph** (split on blank lines).
- **Blank removal:** blank bullets/lines are removed; an entry whose fields are all blank is removed. Every string goes through `cleanLine`, except paragraph text, which only gets soft hyphens and zero-width characters removed.

- [ ] **Step 1: Failing checks**

```ts
import { fmtYM, fmtRange, cleanLine, splitBullets, displayUrl, hrefOf, toDoc, fileName } from './format.ts';
assert.equal(fmtYM({ y: 2021, m: 3 }), 'Mar 2021');
assert.equal(fmtRange({ y: 2021, m: 3 }, 'present'), 'Mar 2021 – Present');
assert.equal(fmtRange({ y: 2019, m: 1 }, { y: 2021, m: 12 }), 'Jan 2019 – Dec 2021');
assert.equal(fmtRange(null, { y: 2020, m: 1 }), 'Jan 2020');
assert.equal(fmtRange({ y: 2020, m: 1 }, null), 'Jan 2020');
assert.equal(fmtRange(null, 'present'), 'Present');
assert.equal(fmtRange(null, null), '');
assert.equal(fmtRange(null, { y: 2026, m: 6 }, true), 'Expected Jun 2026');
assert.equal(cleanLine('\t•  Led­ team of​ 5  '), 'Led team of 5');
assert.deepEqual(splitBullets('• One\n\n- Two\r\n▪ Three\n* Four\n– Five\n◦ Six'), ['One', 'Two', 'Three', 'Four', 'Five', 'Six']);
assert.equal(displayUrl('https://github.com/alex/'), 'github.com/alex');
assert.equal(hrefOf('linkedin.com/in/a'), 'https://linkedin.com/in/a');
assert.equal(fileName("José  O'Neil", 'pdf'), 'Jose-ONeil-Resume.pdf');
assert.equal(fileName('', 'docx'), 'Resume.docx');
const dx = toDoc({ ...SAMPLE, template: 'executive' });
assert.deepEqual(dx.sections.map((s) => s.heading).slice(0, 3), ['Executive Summary', 'Core Competencies', 'Leadership Experience']);
assert.equal(toDoc(emptyResume('A4')).sections.length, 0);
assert.ok(!JSON.stringify(toDoc(emptyResume('A4'))).includes('·'));
```

- [ ] **Step 2: Run the check** — it fails: module not found.
- [ ] **Step 3: Implement `format.ts` and the types.**
- [ ] **Step 4: Run the check** — `resume: ok`.
- [ ] **Step 5: Commit** `feat(resume): print model, dates and paste cleaning`.

---

### Task 3: `validate.ts` — the Review checklist

**Files:** Create `src/lib/resume/validate.ts`; extend the check.

**Interfaces — Produces:**

```ts
export type Issue = { level: 'error' | 'warn'; section: SectionId; text: string };
export function issues(r: Resume, hasGlyph: (cp: number) => boolean): Issue[];       // only over printed sections (sectionOrder)
export function hiddenData(r: Resume): { section: SectionId; heading: string; count: number }[]; // data in sections not in sectionOrder; count = entries/lines (1 for summary)
```

**Messages (exact copy):**
- **Errors:**
  - `Add your name.` (section contact)
  - `"{char}" in {field} can't be printed in this font. Remove or replace it.` — one per distinct unprintable character. `{field}` is "{Heading}: {field label}", e.g. `Experience: title`. Whitespace is exempt.
- **Warnings:**
  - `Add an email or phone number so employers can reach you.`
  - `This email address doesn't look right.` — when the email is non-blank and fails `^[^\s@]+@[^\s@]+\.[^\s@]+$`.
  - `"{title}" has no dates.` — timeline and education entries with a title and neither date.
  - `"{title}" ends before it starts.`
  - `{Heading} is empty and won't be printed.` — each required section except contact with no data.
- **Page count:** the UI adds it as a warning: `Your resume is {n} pages. Most recruiters prefer one or two.`

- [ ] **Step 1: Failing checks**

```ts
import { issues, hiddenData } from './validate.ts';
const all = () => true;
const e0 = issues(emptyResume('A4'), all);
assert.deepEqual(e0.filter((i) => i.level === 'error').map((i) => i.text), ['Add your name.']);
assert.equal(e0.filter((i) => i.text.endsWith("is empty and won't be printed.")).length, 4);
assert.equal(issues(SAMPLE, all).filter((i) => i.level === 'error').length, 0);
const dev = issues({ ...SAMPLE, contact: { ...SAMPLE.contact, name: 'अजय' } }, (cp) => cp < 0x0900);
assert.equal(dev.filter((i) => i.level === 'error').length, 3);          // अ ज य
const back = { ...SAMPLE, data: { ...SAMPLE.data, experience: [{ ...SAMPLE.data.experience![0], start: { y: 2022, m: 5 }, end: { y: 2021, m: 1 } }] } };
assert.ok(issues(back, all).some((i) => i.text.endsWith('ends before it starts.')));
assert.ok(hiddenData(switchTemplate({ ...SAMPLE, template: 'medical' }, 'sales')).some((h) => h.section === 'residency'));
```

- [ ] **Step 2: Run the check** — it fails.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the check** — ok.
- [ ] **Step 5: Commit** `feat(resume): review checks`.

---

### Task 4: `fonts.ts` + `layout.ts` — measurement and pagination

**Files:** Create `src/lib/resume/fonts.ts`, `src/lib/resume/layout.ts`; extend the check.

**Interfaces:**

```ts
// types.ts additions
export type Face = 'regular' | 'semibold' | 'bold';
export type Run = { x: number; y: number; text: string; face: Face; size: number; spacing?: number; link?: string; sec?: SectionId; role?: 'heading' | 'title' }; // pt; y = baseline from page top
export type Rule = { x1: number; x2: number; y: number };
export type Page = { w: number; h: number; runs: Run[]; rules: Rule[] };
// fonts.ts
export type FontBytes = Record<Face, Uint8Array>;
export type Metrics = { width: (face: Face, text: string, size: number, spacing?: number) => number; ascent: number; descent: number; hasGlyph: (cp: number) => boolean }; // ascent/descent per 1pt of size
export const FONT_FILES: Record<Style['font'], Record<Face, string>>;   // '/fonts/resume/SourceSans3-Regular.ttf', …
export async function fetchFonts(font: Style['font']): Promise<FontBytes>; // browser fetch, cached per family
export async function metricsOf(bytes: FontBytes): Promise<Metrics>;     // fontkit (lazy import); width = layout(text).advanceWidth·size/unitsPerEm + spacing·(len−1); hasGlyph = regular face hasGlyphForCodePoint
// layout.ts
export const PAPER: Record<Style['paper'], [number, number]>;          // A4 [595.28, 841.89], Letter [612, 792]
export function layout(doc: Doc, style: Style, m: Metrics): Page[];
```

**Layout algorithm** (the tests don't determine it):
1. **Build a flat list of lines.** Each line has `{ h, runs, rule?, keep, gapAfter }`; `keep = true` means it must share a page with the next line. Runs carry `sec`; heading runs have `role:'heading'`, and entry title-line runs have `role:'title'`. The line types:
   - **Header:** the name (20 bold); the headline (11 regular); the contact items joined " · ", wrapping only at item boundaries (a single item too wide wraps normally). Every header line keeps with the next, except the last, which has `gapAfter` 8.
   - **Section:** `gapAfter` 10 is added to the previous line. Then the heading (11 bold, uppercase, spacing 0.5) with a rule 2pt below its baseline from the left to the right margin, `gapAfter` 4, `keep` true.
   - **Entry:** the title line(s): title semibold, then ", org" regular, wrapped within `width − width(right) − 12`, with `right` drawn right-aligned on the first title line, *after* the left runs. Then the sub line(s), regular body size. All title and sub lines keep. After the last line of the entry: `gapAfter` 4.
   - **Bullet:** "•" at the left margin and the text wrapped at margin + 12. For a bullet of n lines, line i keeps iff `i === 0 || i === n − 2`, so a split leaves ≥ 2 lines on each side. An entry's sub/title keep links it to its first bullet line.
   - **Para:** greedy-wrapped body lines; `gapAfter` 3 between paragraphs.
   - **Skill:** "Label: " in bold followed by the text, wrapped with the continuation at the margin.
   - **Line:** like a bullet.
2. **Wrapping:** greedy on spaces. A word wider than the available width breaks after its last "/" or "-" that fits; else it hard-breaks at the last fitting character.
3. **Pagination:** chains are maximal runs of lines joined by `keep`. Place a chain whole; if it doesn't fit below the current content and the page is non-empty, open a new page. A chain taller than an empty page is placed line by line, opening pages as needed. This always terminates and never makes an empty page.
4. **Coordinates:** line height = 1.25·size; baseline `y` = line top + `m.ascent·size`; `x` is absolute, margins included.

- [ ] **Step 1: Failing checks**

  Add the `nodeFonts(font)` helper in the check, which reads the 6 TTFs with `readFileSync` from `public/fonts/resume/` into a `FontBytes`.

```ts
import { readFileSync } from 'node:fs';
import { metricsOf, FONT_FILES, type FontBytes } from './fonts.ts';
import { layout, PAPER } from './layout.ts';
const nodeFonts = (f: 'sans' | 'serif'): FontBytes => Object.fromEntries(Object.entries(FONT_FILES[f]).map(([k, p]) => [k, new Uint8Array(readFileSync(`public${p}`))])) as FontBytes;
const m = await metricsOf(nodeFonts('sans'));
const style = { font: 'sans', size: 'normal', paper: 'A4' } as const;
const right = PAPER.A4[0] - 54;
const fits = (pp: ReturnType<typeof layout>) => pp.every((p) => p.runs.every((r) => r.x + m.width(r.face, r.text, r.size, r.spacing) <= right + 0.01));
const pages = layout(toDoc(SAMPLE), style, m);
assert.deepEqual(layout(toDoc(SAMPLE), style, m), pages, 'deterministic');
const x0 = SAMPLE.data.experience![0];
const long = { ...SAMPLE, data: { ...SAMPLE.data, experience: Array.from({ length: 12 }, (_, i) => ({ ...x0, title: `Role ${i}` })) } };
const lp = layout(toDoc(long), style, m);
assert.ok(lp.length >= 3 && fits(lp));
for (const p of lp) {
  assert.ok(p.runs.length > 0, 'no empty page');
  const lastY = Math.max(...p.runs.map((r) => r.y));
  assert.ok(!p.runs.some((r) => r.y === lastY && (r.role === 'heading' || r.role === 'title')), 'page ends on a heading or entry title');
}
const giant = { ...SAMPLE, data: { ...SAMPLE.data, experience: [{ ...x0, bullets: Array(40).fill('A bullet long enough to wrap onto a second line of the resume page, really quite long.') }] } };
assert.ok(layout(toDoc(giant), style, m).length >= 2);
const url = { ...SAMPLE, data: { ...SAMPLE.data, summary: 'https://example.com/' + 'ab/'.repeat(40) + ' Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetzrindfleisch' } };
assert.ok(fits(layout(toDoc(url), style, m)), 'long strings wrap inside the margin');
const t = performance.now(); layout(toDoc(long), style, m); console.log(`layout ${(performance.now() - t).toFixed(1)} ms; ₹ in font: ${m.hasGlyph(0x20b9)}`);
```

- [ ] **Step 2: Run the check** — it fails.
- [ ] **Step 3: Implement `fonts.ts` and `layout.ts`.** Load fontkit with `(await import('@pdf-lib/fontkit')).default`.
- [ ] **Step 4: Run the check** — ok; the logged layout time is < 30 ms. Report the ₹ result to the user at the end of the build (it decides whether ₹ shows as an error).
- [ ] **Step 5: Commit** `feat(resume): font metrics and paginated layout`.

---

### Task 5: `pdf.ts` and `docx.ts` — the two downloads

**Files:** Create `src/lib/resume/pdf.ts`, `src/lib/resume/docx.ts`; extend the check.

**Interfaces — Produces:**

```ts
export async function toPdf(pages: Page[], bytes: FontBytes, meta: { name: string; lang: string }): Promise<Uint8Array>;
export async function toDocx(doc: Doc, style: Style): Promise<Uint8Array>;
```

**PDF (`@cantoo/pdf-lib`, lazy-imported):**
- `PDFDocument.create()`, `registerFontkit(fontkit)`, and each face embedded with `{ subset: true }`.
- Per page, `addPage([w, h])`, then for each run in order: `drawText(text, { x, y: h − y, size, font })`. Apply heading spacing with pdf-lib's character spacing option if this fork has one; otherwise drop the spacing. Never draw character by character (it breaks text extraction).
- Rules: `drawLine` with thickness 0.5 and `rgb(0.2, 0.2, 0.2)`.
- Links: for each run with `link`, a Link annotation over the run's box (`Subtype: Link`, `Border [0 0 0]`, `A: { S: URI, URI }`) appended to the page's `Annots`.
- Metadata:
  - `setTitle('{name} – Resume' or 'Resume', { showInWindowTitleBar: true })`;
  - `setAuthor(name)`;
  - creator/producer `DevSwiftTools Resume Builder`;
  - the catalog `Lang` = `meta.lang`.

**DOCX (`docx`, lazy-imported):**
- One section: page size and margins in twips (pt × 20). The default run font is Calibri (sans) / Cambria (serif) at the body size (half-points = pt × 2).
- **Name:** bold, 40 half-points. **Headline:** 22. **Contact:** joined " · ", with `ExternalHyperlink` for URLs.
- **Section heading:** `HeadingLevel.HEADING_1`, with the Heading1 style overridden: 22 half-points, bold, `allCaps`, black. Bottom border single, size 4, color `333333`; spacing before 200, after 80.
- **Entry:** title bold + ", org", then a tab + `right`, with a RIGHT tab stop at the text width. `sub` goes in its own paragraph.
- **Bullets:** use a `numbering` config with a `LevelFormat.BULLET` "•" at left indent 360, hanging 240. **Skill:** a bold label run + text. **Para:** a plain paragraph.
- **Output:** `Packer.toArrayBuffer` (or `toBuffer` in Node if v9 lacks it) → `Uint8Array`.

- [ ] **Step 1: Failing checks**

```ts
import { toPdf } from './pdf.ts';
import { toDocx } from './docx.ts';
import { unzipSync, strFromU8 } from 'fflate';
const pdf = await toPdf(pages, nodeFonts('sans'), { name: 'Alex Morgan', lang: 'en' });
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const pd = await pdfjs.getDocument({ data: pdf.slice() }).promise;
let text = '';
for (let i = 1; i <= pd.numPages; i++) text += (await (await pd.getPage(i)).getTextContent()).items.map((it: any) => it.str + (it.hasEOL ? '\n' : ' ')).join('');
let at = -1;
for (const s of toDoc(SAMPLE).sections) { const i = text.indexOf(s.heading.toUpperCase()); assert.ok(i > at, `PDF order: ${s.heading}`); at = i; }
assert.ok(text.indexOf(x0.title) < text.indexOf('Present', text.indexOf(x0.title) - 1), 'title read before its dates');
assert.equal((await pd.getMetadata()).info.Title, 'Alex Morgan – Resume');
const xml = strFromU8(unzipSync(await toDocx(toDoc(SAMPLE), style))['word/document.xml']);
at = -1;
for (const s of toDoc(SAMPLE).sections) { const i = xml.indexOf(s.heading.replace(/&/g, '&amp;')); assert.ok(i > at, `DOCX order: ${s.heading}`); at = i; }
assert.ok(!xml.includes('<w:tbl>'), 'no tables');
```

- [ ] **Step 2: Run the check** — it fails.
- [ ] **Step 3: Implement both.**
- [ ] **Step 4: Run the check and look at the output**

  The check passes. Write the files to `/private/tmp/claude-501/s/057793648922/scratchpad/Alex-Morgan-Resume.pdf` and `.docx` and look at them:
  - open the PDF in Chrome (devtools `navigate_page` to `file://…`) and take a screenshot;
  - for the .docx, `unzip -p … word/document.xml | head -c 2000`.
- [ ] **Step 5: Commit** `feat(resume): pdf and docx export`.

---

### Task 6: `store.ts` — drafts and file backup

**Files:** Create `src/lib/resume/store.ts`; extend the check.

**Interfaces — Produces:**

```ts
export const KEY = 'dst.resume.v1';
export function parseResume(json: unknown): Resume | null;
export function loadDraft(s: Pick<Storage, 'getItem'>): { resume: Resume | null; error?: string };
export function saveDraft(s: Pick<Storage, 'setItem'>, r: Resume): string | undefined;
export function clearDraft(s: Pick<Storage, 'removeItem'>): void;
```

**Rules:**
- **`parseResume` returns null** when the value is not an object, `v !== 1`, or the template is unknown.
- **Otherwise it coerces the value onto `emptyResume`:**
  - every text field is a string (non-strings → '');
  - arrays keep only objects or strings as appropriate;
  - a `YM` is valid only when `y` is an integer from 1950 to 2100 and `m` is 1–12, else null;
  - `end` may be `'present'`;
  - `enabled` keeps only known SectionIds;
  - unknown `data` keys are dropped;
  - `style` fields fall back to the defaults.
- **`loadDraft`:** a missing key → `{ resume: null }`. Bad JSON or a null parse → `{ resume: null, error: 'Your saved draft could not be read, so a new one was started.' }`.
- **`saveDraft`:** returns `'Your browser is not saving drafts. Save it as a file to keep it.'` when `setItem` throws.

- [ ] **Step 1: Failing checks**

```ts
import { KEY, parseResume, loadDraft, saveDraft } from './store.ts';
const mem = new Map<string, string>();
const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
saveDraft(st, SAMPLE); assert.deepEqual(loadDraft(st).resume, SAMPLE);
mem.set(KEY, '{not json'); assert.equal(loadDraft(st).resume, null); assert.ok(loadDraft(st).error);
assert.equal(parseResume({ v: 2 }), null);
assert.equal(parseResume({ ...SAMPLE, template: 'nope' }), null);
const pr = parseResume({ v: 1, template: 'tech', contact: { name: 'A' }, enabled: ['awards', 'bogus'], data: { experience: [{ title: 'X', start: { y: 3000, m: 1 } }], bogus: [1] } })!;
assert.equal(pr.data.experience![0].start, null); assert.equal(pr.contact.email, '');
assert.deepEqual(pr.enabled, ['awards']); assert.ok(!('bogus' in pr.data));
assert.equal(saveDraft({ setItem: () => { throw new Error('quota'); } }, SAMPLE), 'Your browser is not saving drafts. Save it as a file to keep it.');
```

- [ ] **Step 2: Run the check** — it fails.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the check** — ok.
- [ ] **Step 5: Commit** `feat(resume): drafts and file backup`.

---

### Task 7: The editor UI

**Files:**
- Create: `src/components/tools/resume/{ResumeBuilder,TemplateStep,SectionForm,Preview,ReviewStep}.tsx` and `src/app/tools/resume-builder/page.tsx`.
- Modify: `src/app/site.css`, adding an `rb-` rule block inside `.dst{…}` and the `@font-face` rules for `RB Sans` / `RB Serif` (3 weights each) at the top level, next to the `@keyframes`.

**Interfaces:**
- Consumes: everything above, plus `ToolHeader` (`src/components/tools/ToolHeader.tsx`) and `saveBlob` (`src/components/tools/ToolBits.tsx`).
- Produces: `export default function ResumeBuilder()`.

**Behaviour (from the spec):**
- **Page:** the `pdf-viewer/page.tsx` pattern: `toolPageMetadata('/tools/resume-builder')`, `ToolJsonLd`, `<ResumeBuilder/>`, `ToolGuide`.
- **State:**
  - `useState<Resume>`; on mount, `loadDraft(localStorage)`. Show `error` as a notice; null → `emptyResume(defaultPaper(navigator.language))`. Don't render the form until loaded, so there is no flash of the empty editor.
  - Autosave on change, debounced 500 ms; a `saveDraft` message shows as a notice.
- **Steps:**
  - `['template', ...sectionOrder(r), 'review']`, rendered as `<ol class="rb-steps">` of buttons with `aria-current="step"` on the current one.
  - Each step shows a ✓ when `hasData` holds, or a ! when `issues` lists that section. Every step is clickable. Back/Next sit at the bottom of the form.
  - The rail scrolls horizontally below 900px. Labels use the template's heading.
- **Layout:** ≥ 900px: form | preview (sticky). < 900px: the form only, plus a "Preview" button opening a full-screen `<dialog>` with the preview.
- **Preview:**
  - 150 ms after the last change, run `layout(toDoc(r), r.style, metrics)`. Metrics are loaded once per family (`fetchFonts` → `metricsOf`), with a "Loading fonts…" placeholder until then.
  - Each page is a white box of `w×h` pt, scaled to the column width, with `aria-hidden="true"`, plus a visible note under it: "The download is the real document; this is a preview of it."
  - A run is a `<span>` absolutely positioned at `left:x pt; top:(y − ascent·size) pt`, in the `RB Sans` / `RB Serif` family, with the face weight 400/600/700, `font-size:size pt`, `letter-spacing:spacing pt`, `white-space:pre`. A rule is a 0.5pt #333 line.
  - Clicking a run with `sec` jumps to that step.
  - Page boxes stay white with black text in both site themes.
- **TemplateStep:**
  - 7 cards in a radio group, each with its name, its `for` line, the section order as a small `<ol>` of headings, and a thumbnail: page 1 of `layout(toDoc({ ...SAMPLE, template: t.id }), r.style, metrics)` at 160px wide. Picking a card calls `switchTemplate`.
  - Style: three segmented radio groups (Font Sans/Serif, Size Normal/Compact, Paper A4/Letter).
  - A "Sections" panel with a labeled checkbox per `optionalOf(template)`, in slot order, toggling membership in `enabled`.
- **SectionForm:** an editor per `SECTION_KIND`.
  - All inputs have visible labels.
  - A month/year field is two selects (month; year from the current year + 6 down to 1960), plus a "Present" checkbox on `end`, and an "Expected" checkbox on education.
  - Bullets: a textarea per entry with the hint "One point per line"; on blur, store `splitBullets(value)`.
  - Entries get Add, Remove (`confirm` when the entry has data) and ↑/↓ buttons with aria-labels like `Move "Senior Engineer" up`.
  - An empty section shows one blank entry.
  - Contact links: up to 4 rows (label + URL).
- **ReviewStep:**
  - The full preview.
  - The `issues` list (errors first), plus the page-count warning when `pages.length > 2`, each with a button to its step.
  - The `hiddenData` note: `Not in this template: {Heading} ({n} entries)`.
  - The Sections panel.
  - **Download PDF** (`fetchFonts` → `toPdf(pages, bytes, { name, lang: navigator.language || 'en' })`) and **Download Word** (`toDocx`), each through `saveBlob(blob, fileName(...))`. While any error exists, both are disabled with the text "Fix the errors above to download."
- **Toolbar (in the header actions):**
  - **Save as file:** `saveBlob(JSON, 'resume-draft.json')`.
  - **Open file:** an `<input type=file accept=".json,application/json">` → `parseResume`; null → notice `That file isn't a resume saved from this tool.`
  - **Start over:** `confirm` → `clearDraft` + `emptyResume`.

- [ ] **Step 1: Implement the components and CSS.**
- [ ] **Step 2: Run tsc and eslint**

  `npx tsc --noEmit -p .` is clean, and `npx eslint src/components/tools/resume src/lib/resume src/app/tools/resume-builder` reports no problems.
- [ ] **Step 3: Check it in the browser** (dev server on :3001, chrome-devtools):
  - **Every template:** the step rail matches the spec's order, and toggling an optional section lands it in its slot.
  - **Template switch:** fill Certifications on Software/Tech → switch to Experienced → Certifications is still on and printed.
  - **Paste:** pasting "• a\n• b" into bullets → two bullets after blur.
  - **Persistence:** reload → the draft is restored. Set `localStorage['dst.resume.v1']='x'` and reload → the notice shows and the editor is empty.
  - **Errors:** a Devanagari name → the error is listed, and both downloads are disabled.
  - **Downloads:** download both files. The PDF opened in Chrome has the same page breaks as the preview. `unzip -p` on the .docx shows the headings in order.
  - **Sizes and themes:** 1440 and 390px, dark and light; no horizontal overflow at 390 (`document.documentElement.scrollWidth === innerWidth`).
  - **Network:** the Network panel shows only font and JS fetches.
- [ ] **Step 4: Commit** `feat(resume): stepper editor, preview and downloads`.

---

### Task 8: Catalogue, alias, guide, redirects

**Files:**
- Modify:
  - `src/data/site-tools.ts`: group `docs` gets label `Resumes, invoices & documents` and blurb `ATS-friendly resumes, and clean PDF invoices, receipts and quotes, made in your browser.`;
  - `src/data/guides/everyday.ts`: add `'resume-builder'`;
  - `src/data/guides/aliases.ts`: add `'cv-builder'`, following its pattern;
  - `next.config.*` `redirects()`.
- Create: `src/app/tools/cv-builder/page.tsx` (the `json-validator` alias pattern, rendering `ResumeBuilder`).

**Rows (prepend to the `docs` group):**

```ts
['Resume Builder', 'An ATS-friendly resume as PDF and Word, from career templates.', '/tools/resume-builder', 'resume cv builder ats template pdf word docx fresher'],
['CV Builder', 'Build a CV as PDF and Word, ATS-friendly.', '/tools/cv-builder', 'cv curriculum vitae builder ats pdf word', 1],
```

**Redirects (permanent):** `/resume-builder` and `/resume-builder/:path*` and `/resume-builder-console` → `/tools/resume-builder`.

**Guide** `G` tuple; every claim must match the code:
- **Intro:** what it makes; 7 career templates, each setting the section order; PDF + Word; in the browser.
- **Steps:** pick a template → fill each step → review the checklist → download.
- **Good for:** a first resume, switching careers, tailoring per application.
- **FAQs:**
  - Is my data uploaded? (no; the draft stays in this browser's storage; Save as file to move it)
  - What makes it ATS-friendly? (single column, standard headings, real text, no tables/images/headers)
  - Can I change the section order? (the template sets it; optional sections go into fixed slots; switch templates for another order)
  - PDF or Word? (both, same content; some portals prefer Word)
  - Can I get a .doc file? (.docx; Word, Google Docs and ATS read it)
  - Which characters can it print? (Latin, Greek, Cyrillic; anything else is flagged before download)
  - Why no photo or columns? (ATS parsing)

- [ ] **Step 1: Add the rows, alias page, guides and redirects.**
- [ ] **Step 2: Run the repo checks**
  - `node --experimental-strip-types src/lib/tools/micro.check.ts` passes.
  - `node --experimental-strip-types src/lib/resume/resume.check.ts` prints `resume: ok`.
  - `npx tsc --noEmit -p .` is clean.
  - `npx eslint src` shows only the existing `blog-utils.ts` warning.
- [ ] **Step 3: Check in the browser**
  - `/resume-builder` redirects to `/tools/resume-builder`.
  - ⌘K "cv" lists both tools.
  - The guide renders under the tool.
  - The home page's PDF & documents section shows the renamed group.
- [ ] **Step 4: Run `npm run build`**

  It succeeds. The `/tools/resume-builder` first-load JS must be in line with `/tools/pdf-viewer`'s (docx, pdf-lib and fontkit are not in it).
- [ ] **Step 5: Commit** `feat(resume): catalogue, guide, cv alias and redirects`.
