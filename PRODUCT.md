# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Deferred. The owner asked to focus on design only for now. Revisit before any build.

## Users

Working backend and full-stack developers in the middle of a task: they have a payload, a diff, a hash or a schema problem in front of them. Most arrive from a search for one specific tool ("json formatter", "yaml to json", "sha256 online"). They want the tool working within seconds, with no signup, no ads and no worry about pasting company data into a third-party server.

A second, smaller audience reads and contributes to the community side: developers preparing for interviews, and engineers reading or writing articles.

## Product Purpose

DevSwiftTools (devswifttools.com) is a free, browser-based suite of developer utilities: formatters, converters, generators and a diff checker. It runs entirely client-side. Alongside the tools are an anonymous interview-experience board and the Open Knowledge Hub of engineering articles, both fed by the community.

Success means a developer pastes input, gets a correct result immediately, trusts that nothing left their machine, and comes back to the same place next time instead of searching again.

## Positioning

Every tool processes data 100% in the browser: no upload, no server logs, no tracking. That is the one real differentiator in a category dominated by ad-heavy "online JSON formatter" sites. The product should show this claim, not just state it: a working tool on the page beats any amount of copy.

## Operating Context

- Entry is usually a search for a single tool. The tool page, or the tools index (/tools), is the real front door. The home page serves people who come back and people who want to browse.
- Primary action: start using the tools → /tools. Secondary: Docs, which are per-tool usage docs (options, limits, how in-browser processing works).
- Tools need no account. Google or GitHub sign-in is only for the community side: posting interview questions, answers, votes and comments.
- Feedback routes ("Suggest a tool", "Report a bug") go to GitHub Issues with pre-filled templates.
- Solo project, built and maintained by Shubham Vyas.

## Capabilities and Constraints

Shipped tools:
- Formatters: JSON, XML, YAML, SQL, HTML, JSON5
- Converters: JSON→SQL, JSON→CSV, JSON→YAML, YAML→JSON, CSV→JSON, Markdown→HTML, Base64→Image, Unit Converter
- Data & security: Schema Generator, Mock Data Generator, UUID/GUID Generator, Password Generator, Base64 Encoder, SHA-256 Hash
- Development: Diff Checker

In development (must always be labelled in progress, never presented as shipped): Resume Builder (~65%), Crontab Generator, Color Palette Tool.

Information architecture is open. The old nav (Docs / Formatters / Converters / Generator / Interview / Diff Checker / Downloads / About / Settings) is not a constraint.

Open decisions:
- GitHub repository URL for Issues. Whether the source code is public is unconfirmed, so do not claim "open source" or "verify the code".

## Brand Commitments

Name: DevSwiftTools. Everything else starts from a clean slate: no palette, type, logo, nav or layout carries over. The work includes a new wordmark, logo and favicon.

## Evidence on Hand

- No photographs and no screenshots of the current app. Any tool UI shown is newly designed and rendered live.
- No usage numbers, start year, testimonials or press. The owner chose to leave these blank. Never invent them.
- The strongest available proof is the product itself: a live, working tool embedded on the page.

## Product Principles

1. Show, don't claim. Prove privacy and speed with a working tool rather than adjectives.
2. One tool, one search away. Optimise for the developer who wants exactly one utility right now.
3. Honest status. Shipped is shipped and in-progress is labelled as such. No numbers we don't have.
4. Zero friction for tools. Accounts exist only where community identity is needed.
5. Nothing leaves the machine. No feature, form or embed may contradict the client-side promise.

## Accessibility & Inclusion

Keyboard-first use matters for this audience: paste, format, copy and tool search must all work without a mouse. Target WCAG 2.2 AA.
