---
version: 1
slug: "src-app-tools"
primary_target: "src/app/tools"
related_targets: ["src/components/tools","src/components/formatters"]
---

# Surface: tool pages (formatters, converters, generators, diff)

Mode: Operate. Audience: developers mid-task, usually arriving from a search for this exact tool. Task: paste or generate, get a correct result, copy or download it, leave. Proof: the tool working, plus the measured "0 network requests" status. Constraints: keyboard-first (⌘↵ runs, ⌘K switches tool), WCAG 2.2 AA, 360px up, all processing client-side, existing tool logic and persisted state untouched. Out of scope: interview, blog, docs pages.

## Direction contract

THESIS: Each tool page is the home page's paste box given one job. It refuses the sidebar-plus-toolbar-plus-two-cards admin layout the pages had before.

OWN-WORLD: The landing page's world, unchanged: near-black #0A0B0D ground, a raised #111318 panel with a #30343C border and 16px radius, 1px hairlines, ink #ECEEF1 and mute #A0A7B1, one cold light #7CC4FF for focus, state and the valid-format chip. Manrope for the UI, JetBrains Mono for data. Pill chips for options, a white primary button and quiet outline buttons. No card grids and no colored icon tiles.

STORY: The visitor sees the tool's name and the privacy claim. They paste into the left pane, see the result on the right with its view tabs, then copy or download it. Sibling tools are a hairline list below, and docs are hairline rows.

FIRST VIEWPORT: Breadcrumb (Tools / Group), then a left-aligned title (52px desktop) with a one-line claim, and Load sample plus Docs as quiet buttons on the right of the same band. A soft glow sits behind. Below that, the panel: option chips and a "Runs in this tab" badge in the top bar, input on the left and output on the right (output header carries the view tabs, Copy and Download), and a mono status strip at the bottom. The panel fills to the fold.

FORM: Landing panel, structure 3 of 7 on the ordered list, dealt and locked by the user. seed:92ba15a93204f488. Signature interaction: the format chip turns cold-blue and reads "Valid JSON" the moment input parses, and an error swaps the output for the problem panel. Motion grammar: a short exponential ease-out reveal of the output, and nothing else is animated.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
