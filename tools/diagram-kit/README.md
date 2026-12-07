# diagram-kit

Converts the Learn diagrams' Mermaid sources (`.mmd`) into SVGs in the approved editorial style
(paper background, Geist / Geist Mono / Instrument Serif embedded as subset fonts, orthogonal rounded
connectors, one orange focus, zones, legend). Runs locally; no model tokens per diagram.

```bash
cd tools/diagram-kit && npm install
node src/cli.mjs batch --out out     # convert files or folders → out/<topic>/<name>.svg
node src/showcase.mjs                # showcase/index.html: current Mermaid SVG vs new, light/dark
./preview.sh out/*/*.svg             # PNG at natural size, for review
node src/parse.check.mjs             # self-check
```

Supports `flowchart` / `graph`, `sequenceDiagram`, `stateDiagram-v2` (513 of the 528 current files).
Mindmap, ER, class, timeline and journey diagrams stay on Mermaid for now.

## Extra detail lines

Mermaid ignores `%%` comments, so these can live in the same `.mmd` without breaking the old renderer:

| Line | Effect |
|---|---|
| `%% @title: …` / `%% @eyebrow: …` | Serif title and small caps eyebrow inside the SVG |
| `%% @focal: R, DB` | Orange focus on up to 2 nodes / participants |
| `%% @node: R \| sub: … \| tag: CACHE \| kind: store \| name: …` | Override sublabel, tag, kind, name |
| `%% @zone: Storage: RC, DB` | Group nodes in a labelled zone |
| `%% @hot: C>E, E>R` (flow) / `%% @hot: 4` (sequence) | Key path in orange |
| `%% @col: C=0, E=1, R=2` | Pin nodes to columns when the automatic layout reads badly |
| `%% @note: …` | One-line italic takeaway under the diagram |
| `%% @direction: LR` · `%% @legend: off` · `%% @numbers: off` | Layout direction, legend, sequence step numbers |

Without any of these, kinds and tags are inferred from shape and words (`[( )]` → store, Redis → CACHE, …).
