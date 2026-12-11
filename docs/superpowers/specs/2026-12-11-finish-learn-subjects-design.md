# Finish the reading-list Learn subjects

**Intent.** 16 Learn subjects still show only a reading list. Turn each into real lessons, one subject at a time, in the owner's order. New diagrams must read clearly and carry the site watermark.

**Goals**
- Per subject: 8–12 lessons in the approved voice (bug-first, plain prose, short snippets, one-line interview answers), latest versions noted, 2–3 own diagrams per lesson, `path.yaml` modules, `status: lessons`; `resources.yaml` stays as further reading.
- Existing posts (networking, databases, web, devops, security) are rewritten, not discarded.
- Diagram kit: text sizes ~9–14px, Geist Sans for sublabels/edge labels (mono only for short tags), slightly darker muted text, `devswifttools.com` watermark bottom-right.

**Non-goals.** Re-rendering existing SVGs. Copying images from sources.

**Order.** networking, os, compilers, languages, concurrency, math, embedded, databases, data-engineering, ai, security, performance, testing, devops, web, tooling.

**Approaches.** (a) Tune diagram-kit defaults and render only new diagrams (picked: one renderer, old files untouched since they are committed SVGs). (b) Separate "v2" renderer: duplicate code. (c) Hand-draw each SVG: slow, inconsistent.

**Process.** Work on `main`; one commit per subject, owner's name only. First networking lesson + diagrams go to the owner for review before the rest.
