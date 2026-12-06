# LLD course plan

Low-level design: classes, responsibilities and how they collaborate inside one
program. Same voice as the rest of /learn: open with a real scenario, plain
prose, runnable code in go, javascript, python and java (each block prints
"ok"), and end with "Questions interviewers ask".

## Modules

| Module | Lessons |
|---|---|
| Start here | how-an-lld-interview-runs |
| Principles | solid-principles, oop-principles, kiss-dry-yagni (merge the three drafts) |
| Patterns: creating objects | factory-method, builder, singleton |
| Patterns: structure | adapter, decorator, composite |
| Patterns: behaviour | strategy, observer, state, command |
| Designs | parking-lot, lru-cache-design*, rate-limiter, vending-machine, elevator, library-management, movie-ticket-booking, splitwise, logger, in-memory-kv-store |
| Concurrency in LLD | thread-safe-designs (locks, atomic check-and-set, per-key locking) |

\* links to the DSA lesson for the data structure; the LLD lesson covers the
interface, eviction policy as a strategy, and thread safety.

## Design lesson shape

The problem → Requirements (functional, non-functional, out of scope) → Core
entities → Class diagram (existing SVG only, else a text diagram) → Patterns
used and why → The code (four tabs, tests print "ok") → How the code works →
A walk through one scenario → Complexity → Extensions and follow-ups →
Questions interviewers ask.

## Pattern lesson shape

A bug or a change request the pattern solves → The pattern in one paragraph →
Before/after code (four tabs) → When not to use it → Related patterns →
Questions interviewers ask.

## Existing drafts

- parking-lot: good; fix /interview links, make the extension snippet a
  `text` block or runnable, publish.
- solid-principles + solid-principles-complete-guide: merge into one lesson.
- oop/kiss/dry/yagni guides: long, older voice, /blogs links; rewrite to the
  course voice and shorten.

## Status

Complete (2026-12-07): all modules above published; principle drafts replaced by oop-basics and kiss-dry-yagni.
