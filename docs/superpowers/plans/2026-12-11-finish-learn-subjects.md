# Finish Learn subjects — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clearer, watermarked diagrams for new renders, then turn the networking reading list into a full lesson subject (template for the other 15).

**Architecture:** Tune `tools/diagram-kit` type ramp, faces and add a watermark in `toSvg`. Lessons are markdown in `content/learn/<subject>/`, ordered by `path.yaml`; diagram sources are `.mmd` in `tools/diagram-kit/batch/<lesson>/`, rendered to `public/diagrams/<lesson>/*.svg`.

**Tech Stack:** Node ESM diagram-kit (elkjs, fontkit, subset-font), Next.js 15 Learn pages.

**Spec:** `docs/superpowers/specs/2026-12-11-finish-learn-subjects-design.md`

## Global Constraints
- Do not re-render existing SVGs under `public/diagrams/`; render only new `.mmd` files by path.
- Watermark text exactly `devswifttools.com`.
- Lesson voice = `content/learn/go/` pointers lesson: bug-first opening, plain prose, short snippets, one-line interview answer; frontmatter `title, summary, status, updated, level`.
- Every lesson names current versions (e.g. HTTP/3 RFC 9114, TLS 1.3 RFC 8446, QUIC RFC 9000) and has 2–3 own SVG diagrams with descriptive alt text.
- Commits in owner's name only, no co-author trailers.

## Review Focus
- Long sublabels in the larger font must still wrap inside node boxes (no overflow).
- Watermark must not overlap the legend or bottom callout.
- Dark-mode CSS inversion: watermark stays legible (muted grey inverts fine).
- Old PNG links in rewritten networking lessons must all be replaced, none left broken.
- `path.yaml` must list every lesson file and nothing missing (Learn page builds from it).

---

### Task 1: Diagram kit — clearer text + watermark

**Files:**
- Modify: `tools/diagram-kit/src/svg.mjs` (T ramp line 10, LH line 11, sublabel/label/legend faces, `toSvg`)
- Modify: `tools/diagram-kit/src/fonts.mjs` (add `sans400`, `sans500` faces)
- Modify: `tools/diagram-kit/src/theme.mjs` (`soft` darker)
- Modify: `tools/diagram-kit/src/sequence.mjs` (8/8.5px literals → T values)
- Test: `tools/diagram-kit/src/svg.check.mjs`

- [ ] Step 1: Write `svg.check.mjs`: render a small flowchart via `convert()` from `cli.mjs`; assert output contains `devswifttools.com`, no `font-size` below 10 except tag (≥9), sublabels use `font-family` Geist (not Geist Mono).
- [ ] Step 2: `node src/svg.check.mjs` → fails.
- [ ] Step 3: Implement. `T = { name: 14, sub: 11.5, tag: 9, label: 11, zone: 9.5, legend: 11, title: 28, eyebrow: 10.5, callout: 17, glyph: 17 }`, `LH = { name: 18, sub: 15, label: 14, callout: 21 }`; sublabels, edge labels and legend in `sans400`; `C.soft = '#46506a'`; `NAME_MAX 220, SUB_MAX 240`. In `toSvg`, grow bbox by 22px at bottom and draw `devswifttools.com` right-aligned at bottom-right, `sans500` 10px, fill `rgba(45,49,66,0.45)`.
- [ ] Step 4: Check passes; render one sample to scratchpad and view it.
- [ ] Step 5: Commit `feat(diagram-kit): larger sans labels and site watermark for new diagrams`.

### Task 2: Networking — first lesson for owner review

**Files:**
- Rewrite: `content/learn/networking/how-data-travels-across-the-internet.md`
- Create: `tools/diagram-kit/batch/how-data-travels-across-the-internet/*.mmd` → `public/diagrams/how-data-travels-across-the-internet/*.svg`

- [ ] Rewrite in the approved voice; 3 diagrams (layer encapsulation, packet path router-by-router, DNS→TCP→TLS→HTTP timeline).
- [ ] Render with `node tools/diagram-kit/src/cli.mjs <batch dir> --out public/diagrams`; view the SVGs.
- [ ] Send to owner; stop for approval.

### Task 3: Networking — rest of the subject

Modules and lessons (`path.yaml`), rewriting existing files and adding new ones:
1. Internet basics: how-data-travels-across-the-internet, ip-addressing-and-routing (new), dns-how-names-resolve (new)
2. Transport: tcp-ip-the-foundation-of-internet-communication, udp-when-speed-trumps-reliability, sockets-and-ports (new)
3. Web protocols: http1.1-complete-guide, http2-multiplexing-and-server-push, http3-and-quic-the-future-of-web, websocket-real-time-bidirectional-communication, understanding-rpc
4. Secure transport: tls-mtls-securing-internet-communication

- [ ] Write/rewrite each lesson with 2–3 new SVGs; replace every `/diagrams/*.png` link.
- [ ] `grep -n "\.png)" content/learn/networking/*.md` → empty.
- [ ] Set `status: lessons` for networking in `content/learn/subjects.yaml`.
- [ ] `npm run type-check && npm run build` pass; open `/learn/networking` in dev.
- [ ] Commit `content(networking): full lesson path with new diagrams`.

### Task 4+: Remaining subjects
Repeat Task 3's shape per subject in spec order (os, compilers, languages, concurrency, math, embedded, databases, data-engineering, ai, security, performance, testing, devops, web, tooling), one commit each. Each gets its own short module list decided at its start.
