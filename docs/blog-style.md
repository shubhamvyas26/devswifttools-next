# Knowledge Hub house style

Posts are long on purpose. Edits change voice and presentation, never depth.

## Voice
- Write like an engineer explaining to a colleague: plain, specific, direct.
- Say the thing. No warm-up paragraphs, no hype, no recap of what you just said.
- "We" when walking through code together; "you" for advice. Don't stack both in one sentence.
- Prefer a concrete number, trace or failure story over an adjective.
- Analogies: at most one per section, and only when it carries weight.

## Structure
- The page shows the title and table of contents. Don't repeat either in the post body.
- One `#` (title) at the top, `##` for sections, `###` for subsections. No emoji in headings.
- Sentence case headings: "How the cache gets invalidated", not "How The Cache Gets Invalidated!".
- End with a short "Key takeaways" list only when the post is longer than ~3,000 words.

## Callouts
Use a blockquote that starts with a bold label: `> **Note:**`, `> **Warning:**`, `> **In production:**`.

## Code
- Code only where it teaches: the 10–30 lines that show the idea. No boilerplate, imports-only blocks, or full programs.
- Every fenced block has a language.
- Language-neutral examples are shown in Go, Java, Python, JavaScript (in that order; a Go or Node.js series puts its own language first). Write them as adjacent fenced blocks with only blank lines between: the renderer turns adjacent blocks into tabs. SQL, bash, YAML, JSON and config stay single blocks, with prose between them and any neighbouring block.
- ✅ / ❌ are fine inside comparison lists and code comments, nowhere else.

## Diagrams
- Diagrams are Mermaid sources (`.mmd`) rendered to SVG; the post links the image with real alt text.
- No ASCII box-drawing diagrams. Directory trees in code blocks are fine.
- Keep a diagram to one idea and at most ~12 nodes; split anything larger.
- A diagram must show movement: a flow, a sequence, a decision, or how parts connect. A grid of boxes joined by straight arrows ("problem → fix", "layer → features") is a table drawn badly: write the table instead.
- Diagrams carry plain labels ("Check the cache", not "Cache Lookup Phase") and no decorative subgraph titles.

## Frontmatter
`title`, `description`, `date`, `readtime`, `tags`, `difficulty`, `author`, `category` (and `series`/`part` when part of a series).

## Banned phrases
The lint script reads this block, one phrase per line, matched case-insensitively.

```banned
let's dive in
let's dive deep
dive into
delve
in conclusion
in today's fast-paced
in the ever-evolving
game-changer
game changer
it's worth noting
it is worth noting
whether you're a
seamless
seamlessly
robust solution
unlock the power
the power of
mastering the art
master the art
gold standard
bulletproof
buckle up
without further ado
look no further
at the end of the day
navigate the complexities
a testament to
plays a crucial role
plays a pivotal role
in this comprehensive guide
comprehensive guide
embark on
elevate your
harness the power
```
