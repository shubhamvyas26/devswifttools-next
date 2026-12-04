---
name: DevSwiftTools
description: Free developer tools that run entirely in your browser.
colors:
  ground: "#0a0b0d"
  raise: "#111318"
  raise-2: "#16191f"
  well: "#0d0f13"
  line: "#23262d"
  line-2: "#30343c"
  line-hover: "#454a54"
  ink: "#eceef1"
  mute: "#a0a7b1"
  dim: "#8a919b"
  accent: "#cc7c5e"
  accent-edge: "#4e3329"
  accent-wash: "#1b1615"
  glow: "#31221d"
  ok: "#6fe3b0"
  warn: "#e8c268"
  err: "#ff8a8a"
  syntax-string: "#a5e8a0"
  light-ground: "#f6f7f9"
  light-raise: "#ffffff"
  light-raise-2: "#eef0f3"
  light-well: "#f1f3f5"
  light-line: "#e2e5e9"
  light-line-2: "#d1d5db"
  light-ink: "#14171c"
  light-mute: "#4b535e"
  light-dim: "#616a76"
  light-accent: "#a8532f"
  light-accent-edge: "#dcbaac"
  light-accent-wash: "#f9f3f0"
  light-ok: "#0b7a4c"
  light-warn: "#7a6200"
  light-err: "#bf3328"
  light-syntax-string: "#1c7536"
typography:
  wordmark:
    fontFamily: "Audiowide, Manrope, sans-serif"
    fontSize: "22px"
    fontWeight: 400
    letterSpacing: "-0.01em"
  display:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(40px, 5.4vw, 68px)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.04em"
  tool-title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.2vw, 42px)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.01em"
  code:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.7
  status:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    fontFeature: "tnum"
  prose-heading:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  prose:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16.5px"
    fontWeight: 400
    lineHeight: 1.75
rounded:
  xs: "4px"
  sm: "7px"
  md: "9px"
  lg: "12px"
  xl: "16px"
  pill: "99px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "20px"
  gutter: "32px"
  lg: "48px"
  section: "104px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "#ffffff"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  button-quiet-hover:
    backgroundColor: "{colors.raise}"
  panel-button:
    backgroundColor: "{colors.raise-2}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "30px"
  panel-button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.sm}"
    height: "30px"
  panel-button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.mute}"
    rounded: "{rounded.sm}"
    height: "30px"
  chip:
    backgroundColor: "{colors.raise-2}"
    textColor: "{colors.mute}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "30px"
  chip-pressed:
    backgroundColor: "{colors.raise-2}"
    textColor: "{colors.ink}"
  chip-ready:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.accent}"
  chip-error:
    backgroundColor: "#1d1214"
    textColor: "{colors.err}"
  segmented-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.sm}"
    height: "26px"
  pane-tab-selected:
    backgroundColor: "{colors.raise-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "28px"
  field:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "40px"
  panel:
    backgroundColor: "{colors.raise}"
    rounded: "{rounded.xl}"
  status-strip:
    textColor: "{colors.dim}"
    typography: "{typography.status}"
    height: "36px"
    padding: "0 14px"
  pill:
    backgroundColor: "transparent"
    textColor: "{colors.mute}"
    rounded: "{rounded.pill}"
    padding: "0 9px"
    height: "24px"
  code-pane:
    backgroundColor: "{colors.raise}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.lg}"
  sign-in-panel:
    backgroundColor: "{colors.raise}"
    rounded: "{rounded.xl}"
    padding: "36px 32px 28px"
---

# Design System: DevSwiftTools

## Overview

**Creative North Star: "The Paste Box"**

One quiet room with one working object in it, dark by default with a light twin. The home page and every tool page share the same panel: a raised near-black surface with a hairline border and a 16px corner, a top bar of option chips, input on the left, result on the right, and a mono status strip along the bottom. A tool page is that home paste box given one job. Everything around the panel is typography and 1px hairlines; there are no cards, tiles or illustrations competing with it. Pages without a tool (docs, the Knowledge Hub, legal pages, settings, sign-in) are the same room with the panel taken away: a page head, a reading column, and hairline rows.

Density is that of a working instrument: 13px bold labels, 30px controls, mono data at 14px/1.7. Persuasion comes from the panel working, not from decoration. The only atmosphere is a soft warm radial glow behind the first viewport. Motion is limited to a short exponential ease-out reveal of fresh output and small hover transitions.

**Key Characteristics:**
- Near-black ground (or, in the light theme, a cool off-white one) with two tonal raise steps and a darker input well; depth by tone and hairline, one heavy shadow under the panel.
- One terracotta (#CC7C5E) reserved for valid, ready and focus.
- Manrope 800 with tight negative tracking for headlines; JetBrains Mono for every piece of data and every measured number.
- Pill chips for options, a white primary button, quiet outline buttons.
- Lists are hairline rows, never card grids.
- Editors and text boxes wrap long lines and scroll only vertically.

## Colors

A near-monochrome dark palette: graphite neutrals, one terracotta accent, and three muted state colors.

### Primary
- **Terracotta** (accent): the single accent. It means valid, ready or focus: the format chip once input parses, the focus outline, the text caret, the range-slider thumb, the current-page dot in sibling lists. Its edge (accent-edge) and wash (accent-wash) build the ready chip and the focused field border; a 12% alpha of it forms the field focus halo.

### Neutral
- **Ground** (ground): the page.
- **Raise** (raise): the panel, the output pane, the command palette, the header search.
- **Raise 2** (raise-2): chips, panel buttons, selected tabs, inline code.
- **Well** (well): the input pane, form fields, line-number gutters; slightly darker than the panel so the place you type reads as recessed.
- **Hairline** (line) and **Strong Hairline** (line-2): row dividers and pane borders use line; panel borders, control borders and the top rule of a list use line-2. line-hover is the border on hover.
- **Ink** (ink), **Mute** (mute), **Dim** (dim): primary text, secondary text, tertiary text and metadata.
- **Glow** (glow): only inside the first-viewport radial gradient.

### State
- **OK** (ok): the "Runs in this tab" badge, passing verdicts, diff additions.
- **Warn** (warn): diff modifications, in-development tags and build meters.
- **Err** (err): parse errors, failing verdicts, diff removals.
- Syntax: keys use accent, strings syntax-string, numbers warn, punctuation dim.

### Named Rules
**The Terracotta Rule.** #CC7C5E means valid, ready or focus, and nothing else. It never fills a button, never marks a pressed option and never decorates a heading. A pressed option chip is ink text on raise-2.

**The Earned Tint Rule.** State color appears only where the state lives: an error tints the chip and the problem text, a diff addition tints only the cell holding the added line.

### Light theme
The same roles, re-valued under `html.light .dst` at the end of `site.css`: off-white ground (#F6F7F9), white raise, a deeper terracotta (#A8532F) that holds AA on white, and darker state colors. Every color in the site CSS and the CodeMirror theme reads a token, so a new rule must use a token too; the only literal is the white behind diagram images. Tints are `color-mix()` of a token, never alpha hex. The theme is dark by default (System and Light are opt-in) (next-themes, `storageKey` `devswifttools-theme`); the header switch and Settings override it. Article code blocks switch between transparent oneDark and oneLight after mount.

## Typography

**Display Font:** Manrope (self-hosted variable 200–800, ui-sans-serif fallback)
**Mono Font:** JetBrains Mono (self-hosted, ui-monospace fallback)

**Character:** A geometric sans set heavy and tight for headlines, quiet at 400 for prose; the mono carries all data, counts and keyboard hints so measured facts look measured.

### Hierarchy
- **Display** (800, clamp 40–68px, 1.02, -0.04em): the home hero only, balanced wrap, second clause in mute.
- **Tool Title** (800, 34px, 1.1, -0.03em): each tool page's name in a compact band, followed by a 15px mute claim with one ink-bold phrase. Kept small on purpose: on a tool page the input and output are the page, and the panel fills the rest of the viewport.
- **Headline** (800, clamp 30–42px, 1.08, -0.035em): section titles on the home page.
- **Title** (700, 16–18px, -0.01 to -0.015em): row heads, notes heads, empty-state heads. Larger hairline rows use 800 at 24px.
- **Body** (400, 16px, 1.6): prose in mute, capped near 38–44em.
- **Label** (700, 13px): chips, panel buttons, pane heads, group heads. Sentence case, never uppercase.
- **Code** (400, 14px, 1.7): input and output panes. **Status** (400, 12px, tabular numbers): status strips, pane meta, counts.

### Named Rules
**The Measured Mono Rule.** Every number the product measures (bytes, lines, request counts, diff stats) is set in JetBrains Mono with tabular figures.

## Layout

A single 1200px column with a 32px gutter (20px under 760px). Home sections are bands of 104px vertical padding (72px on mobile) separated by a 1px top hairline; each opens with a headline left and an optional control right (the catalogue filter).

Tool pages: breadcrumb, then a band with the title and claim left and quiet buttons (Load sample, Docs) right, then the panel 32px below. The two-pane panel height is `clamp(420px, 100vh - 380px, 720px)` so it fills to the fold. Below it, sibling tools and docs notes sit 72px down as hairline lists.

Reading pages (docs, articles, legal, settings): the page head (breadcrumb, 52px title, mute claim, quiet actions right), then a two-column grid 56px below: a 220px sticky "On this page" outline and the content, 72px apart. Prose is capped at 72ch. Pages with two or fewer sections drop the outline and run as a single column. The Knowledge Hub lists articles in two hairline-row columns 48px apart. Sign-in is a single 440px column.

Breakpoints: at 1060px the reading outline hides and the content takes the full column; the header nav trims, the catalogue drops to two columns and title bands stack; at 760px panes stack (input 240px/42vh min, output 300px min), notes and rows go single column, and full-width CTA buttons split the row.

## Elevation & Depth

Depth is tonal: ground, raise, raise-2, with the input well dropping below raise. Borders, not shadows, separate surfaces. Exactly one object casts a real shadow: the paste panel (and the command palette over a dimmed backdrop).

### Shadow Vocabulary
- **Panel lift** (`box-shadow: 0 1px 0 #ffffff0d inset, 0 40px 80px -20px #000c, 0 12px 24px -8px #0009`): the home paste box and every tool-page panel.
- **Palette lift** (`box-shadow: 0 40px 100px #000e`): the ⌘K command palette and mobile menu (`0 20px 40px #000a`).
- **Sign-in lift** (`box-shadow: 0 40px 100px #000a`): the sign-in panel, which is that page's one object.
- **Focus halo** (`box-shadow: 0 0 0 3px #cc7c5e1f`): focused fields and the catalogue filter.

### Named Rules
**The One Object Rule.** Only the panel floats. Lists, notes, rows and sections sit flat on the ground, divided by hairlines. On a page with no tool panel, at most one object may float (the sign-in panel); docs and articles float nothing.

## Shapes

Soft rectangles scaled to size: 16px for the panel and the sign-in panel (12px on mobile), 12px for code panes and boxed notes, 9px for page buttons and fields, 7px for panel buttons and tabs, 4px for inline code and focus outlines, full pills for option chips and sample chips. Borders are always 1px; kbd hints carry a 2px bottom border as the only bevel. Chevrons and arrows are drawn as rotated border corners or inline SVG.

## Components

### Buttons
- **Shape:** gently rounded (9px page-level, 7px inside the panel).
- **Primary:** ink fill with ground text, 44px tall on the page, 30px in the panel bar; hover goes to pure white. One per band.
- **Quiet:** 1px strong-hairline outline, ink text; hover lifts the border and fills with raise.
- **Panel ghost:** no border, mute text; hover draws the border.
- **Press:** 1px downward nudge. Disabled at 45% opacity.

### Chips
- **Style:** 30px pill, raise-2 fill, strong-hairline border, 13px bold mute text, optional 8px status dot.
- **Pressed (toggle options):** ink text and ink dot on raise-2. Never terracotta.
- **Ready (format chip):** accent text and dot on accent-wash with accent-edge border, reading e.g. "Valid JSON" the moment input parses.
- **Error:** err text and dot on a dark red wash.
- **Stepper chips** embed a 3ch mono number between two small step buttons.

### Segmented control
A well-filled track with 2px inset; the selected segment inverts to ink fill with ground text.

### Panel (signature component)
- Raise background, strong-hairline border, 16px radius, panel lift shadow.
- **Bar:** 52px minimum, chips and panel buttons left, a single "Runs in this tab" badge (ok green, lock icon) pushed right.
- **Panes:** input pane in the well, output pane on raise, divided by a hairline. Pane heads are 44px with a 13px mute label, view tabs (selected: raise-2 with inset strong hairline), and mono meta right.
- **Output reveal:** fresh output fades and rises 6px from a 3px blur over 0.5s on `cubic-bezier(.16,1,.3,1)`.
- **Problem state:** an error replaces the output with a problem panel: err bold title, mono message in mute, sample chips to recover.
- **Status strip:** 36px mono line, status left, measured network count right ("0 network requests since your last edit"), counted from the browser's resource timing since the last input or paste in the panel.

### Inputs / Fields
- **Style:** 40px, well fill, strong-hairline border, 9px radius, mono 14px value; selects use the sans at 600 with an inline SVG chevron.
- **Focus:** border to accent-edge plus the accent focus halo. Read-only generated values sit on raise in terracotta.

### Brand mark
A 32-unit rounded tile (8 of 32 corner) in raise with a 1.5 strong-hairline border, holding an ink prompt chevron and a accent underscore cursor: the prompt is ready. It is the one decorative use of terracotta the Terracotta Rule allows, because the cursor literally means ready. The same SVG is the favicon, the Apple touch icon (flattened on ground) and `favicon.ico`. The tile keeps its dark fill in both themes, so the mark is the same object everywhere. The wordmark beside it is the original lowercase Audiowide "devswifttools": "devswift" in ink, "tools" in terracotta. That accent is the second allowed decorative use of terracotta: it is the brand, not a state.

### Navigation
Sticky 64px header on ground with a bottom hairline; brand mark plus the Audiowide wordmark, then the links (Tools, Docs, Knowledge Hub), mute 15px links that go ink on a raise fill on hover, a 220px search button showing a ⌘K kbd, and a 36px square theme switch (sun in dark, moon in light). Under 760px the links collapse into a details menu. The ⌘K palette is a 620px raise dialog.

### Page head
Breadcrumb in 13px dim with the current page in mute, a 52px 800 title (34px on mobile), a 17px mute claim capped at 44em, and quiet buttons right; under 760px the buttons go full-width below. Shared by every non-tool page. Tool pages use the same grammar as a compact band (20px top padding, 34px title, 15px claim, 36px buttons, panel 20px below) so the panel starts about 200px from the top and its panes fill the rest of the viewport (`100svh - 310px`, 380–960px).

### Tool guide
Under every tool's workbench, a server-rendered `.prose .tool-guide` section (96px above it): "About the <tool>" h2, a lede, How to use it (ol), Good for (ul), and Questions (h4 + answer) with matching FAQPage JSON-LD. Copy lives in `src/data/tool-guides.ts` and must describe what the tool code actually does.

### Reading prose and outline
- **Prose:** 16.5px/1.75 body in a soft ink (#c9cdd3), headings in ink: H2 30px 800 with 72px above, H3 20px 700, H4 16px 700. Links are ink with a line-hover underline that goes ink on hover. Lists keep disc and decimal markers in dim. Blockquotes are a full 1px strong-hairline box on raise, never a side bar. Tables are hairline rows. Images sit in a 12px hairline frame with a dim caption.
- **Definition rows:** a bold term left and its explanation right, as hairline rows; used for options, facts and contact routes.
- **Outline:** the sticky 220px side list, 12.5px dim group heads, 14px mute links; the section in view (scroll-spied) and the current page go ink 700.

### Code pane
A raise box with a 1px strong-hairline border and 12px corner: a 40px header holding the language label in 13px bold mute and a Copy panel button, then 12.5px/1.7 mono. Two-up input/output examples split with a hairline, stacking under 760px. Multi-language blocks put a segmented language switch in the header. Syntax colors follow the panel's syntax set on a dark theme; there is no light code theme.

### Pills
24px outline pills, 12.5px 600 mute: difficulty, status and tool badges. `ok`, `warn` and `err` tint the text and border only where that state is true (Approved, Awaiting review, Not approved).

### Settings rows
Hairline rows with a bold title and a mute description left (capped at 56ch) and the control right: a pressable chip reading On/Off for toggles, a segmented control for choices, a quiet button in err text for destructive actions. Stacks under 760px.

### Sign-in panel
A 440px raise panel with a 16px corner and the sign-in lift: 34px 800 title, mute claim, full-width 46px quiet provider buttons, an err notice boxed in a faint err wash when sign-in fails, and a dim note under a hairline.

### Hairline lists
Catalogue groups, sibling tools, feature notes, articles and question rows are all text rows divided by 1px lines under a strong-hairline top rule. Group heads are 13px bold mute with a mono count. A row link shows a bold title and dim one-line description; hover reveals a small chevron. Notes are three columns of title plus mute paragraph, no icons.

### Diff
Two mono columns with a well-colored line-number gutter. Additions tint only the right cell, removals only the left, modifications both; inline `ins` and `del` carry a stronger tint. The current change gets an inset accent-edge outline.

## Do's and Don'ts

### Do:
- **Do** build every tool surface as the panel: chips bar, input left, output right, status strip.
- **Do** reserve #CC7C5E for valid, ready and focus states.
- **Do** show pressed options as ink on raise-2.
- **Do** prove privacy with the measured request count in the status strip, in mono.
- **Do** put exactly one "Runs in this tab" badge on a page, in the panel bar.
- **Do** tint only the diff cell that holds the changed content.
- **Do** list tools, notes and articles as hairline rows with text only.
- **Do** give every non-tool page the page head, and the reading outline when it has more than two sections.
- **Do** wrap long lines in every editor, text box and output pane; they scroll vertically only.
- **Do** set human-language fields (titles, descriptions, search) in Manrope and keep mono for code and measured numbers.
- **Do** keep the only animation to the output reveal and short hover transitions, all disabled under reduced motion.
- **Do** read every color from a theme token, so the light and dark themes both hold; tints are `color-mix()` of a token.

### Don't:
- **Don't** use terracotta for pressed chips, buttons, decoration or headings.
- **Don't** turn the privacy proof into a slogan, banner or repeated badge.
- **Don't** add stat cards, metric tiles or invented numbers.
- **Don't** put icons or icon tiles in feature notes or fact rows.
- **Don't** lay out tools or features as card grids.
- **Don't** add shadows to anything but the panel and overlays.
- **Don't** make an editor or text box scroll sideways.
- **Don't** mark a blockquote or note with a colored side bar; box it fully or leave it plain.
- **Don't** hard-code a hex color in a component or style rule; the white behind diagram images is the one exception.
- **Don't** let a tool page's header push the panel below the fold; the input and output are the page.
