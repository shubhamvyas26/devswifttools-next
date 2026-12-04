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

<!-- impeccable:design-map -->
Name: DevSwiftTools
Colors: primary: accent #cc7c5e; neutral: ground #0a0b0d; state: ok #6fe3b0; primary: accent-edge #4e3329; primary: accent-wash #1b1615; primary: glow #31221d; primary: light-accent #a8532f (+27 more in the sidecar)
Fonts: Audiowide (wordmark); Manrope (display, tool-title, headline, title, body, label, prose-heading, prose); JetBrains Mono (code, status)
Spacing: xs 8px, sm 12px, md 20px, gutter 32px, lg 48px, section 104px
Radius: xs 4px, sm 7px, md 9px, lg 12px, xl 16px, pill 99px
North Star: "The Paste Box"
Rules:
- The Terracotta Rule. #CC7C5E means valid, ready or focus, and nothing else.
- The Earned Tint Rule. State color appears only where the state lives: an error tints the chip and the problem text, a diff addition tints only the cell holding the added line.
- The Measured Mono Rule. Every number the product measures (bytes, lines, request counts, diff stats) is set in JetBrains Mono with tabular figures.
- The One Object Rule. Only the panel floats.
Elevation:
- Panel lift: 0 1px 0 #ffffff0d inset, 0 40px 80px -20px #000c, 0 12px 24px -8px #0009
- Palette lift: 0 40px 100px #000e
- Sign-in lift: 0 40px 100px #000a
- Focus halo: 0 0 0 3px #cc7c5e1f
Don't:
- Don't use terracotta for pressed chips, buttons, decoration or headings.
- Don't turn the privacy proof into a slogan, banner or repeated badge.
- Don't add stat cards, metric tiles or invented numbers.
- Don't put icons or icon tiles in feature notes or fact rows.
- Don't lay out tools or features as card grids.
- Don't add shadows to anything but the panel and overlays.
- Don't make an editor or text box scroll sideways.
- Don't mark a blockquote or note with a colored side bar; box it fully or leave it plain.
- Don't hard-code a hex color in a component or style rule; the white behind diagram images is the one exception.
- Don't let a tool page's header push the panel below the fold; the input and output are the page.
Do:
- Do build every tool surface as the panel: chips bar, input left, output right, status strip.
- Do reserve #CC7C5E for valid, ready and focus states.
- Do show pressed options as ink on raise-2.
- Do prove privacy with the measured request count in the status strip, in mono.
- (+8 more)
Map: src/data/tool-guides.ts
Full: .impeccable/design-full.md (read a section when you need its detail)
