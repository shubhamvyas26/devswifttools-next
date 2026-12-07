---
title: Strings and regular expressions
summary: >-
  Strings as immutable UTF-16 text: length versus characters, emoji and
  grapheme clusters, normalisation, the everyday methods, and regular
  expressions with named groups, flags, the stateful g flag, Unicode
  properties and ES2025's RegExp.escape.
status: published
updated: '2026-12-06'
level: beginner
---

# Strings and regular expressions

A product search highlights matches by turning the search box text into a regular expression:

```js
const pattern = new RegExp(query, "i");
```

It works until someone searches for `c++`:

```text
Invalid regular expression: /c++/: Nothing to repeat
```

The whole results page crashes. `+` means "one or more" in a regular expression, and `c++` isn't a valid pattern. Searching for `.` would instead match everything, and a carefully crafted query can make the regex engine run for minutes. User text must be escaped before it becomes a pattern, and since ES2025 there's a built-in for that:

```js
const pattern = new RegExp(RegExp.escape(query), "i");
pattern.test("I write C++"); // true
```

This lesson covers strings, which are trickier than they look once real-world text arrives, and the regular expressions used to search them.

## Strings are immutable UTF-16

![Diagram: the string "hi👍" has length 4, not 3, because the emoji is stored as two UTF-16 code units, a surrogate pair; iterating with for...of or [...str] gives 3 code points](/diagrams/javascript/strings-and-regular-expressions.svg)

Every string method returns a new string; none changes the original. Strings are stored as UTF-16 **code units**, and `length` counts code units, not characters:

```js
"😀".length          // 2: one emoji, two code units
[..."😀"].length     // 1: spreading iterates by code point
"👨‍👩‍👧".length          // 8: one visible "family", several code points joined
```

What a person sees as one character is a **grapheme cluster**. To count or split those correctly, such as for a character limit or truncation, use `Intl.Segmenter`:

```js
const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
[...seg.segment("👨‍👩‍👧")].length // 1
```

Slicing by code units can cut an emoji in half, leaving a broken "lone surrogate". `str.isWellFormed()` detects that, and `toWellFormed()` repairs it (ES2024), which matters before passing text to `encodeURIComponent` or a `TextEncoder`.

### Normalisation

`"café"` can be written as `é` (one code point) or `e` plus a combining accent. They look identical and aren't equal:

```js
"café" === "café"              // false
"café" === "café".normalize()  // true
```

Normalise user input with `normalize("NFC")` before comparing or storing it, for example in usernames.

## Everyday methods

| Task | Method |
|---|---|
| Find | `includes`, `startsWith`, `endsWith`, `indexOf` |
| Extract | `slice(start, end)` (negative indices count from the end), `at(-1)` |
| Change | `replace`, `replaceAll`, `toUpperCase`, `toLowerCase`, `trim`, `padStart` |
| Split and join | `split(",")`, `array.join(", ")` |
| Repeat | `"-".repeat(20)` |

Prefer `slice` over the older `substring` and `substr`. For case-insensitive comparison in a specific language, `a.localeCompare(b, "tr", { sensitivity: "base" })` beats lowercasing (Turkish dotted and dotless i break naive lowercasing).

Template literals interpolate values and can span lines. **Tagged templates** pass the parts to a function, which is how libraries build safe SQL or HTML from them: ``sql`SELECT * FROM users WHERE id = ${id}` ``.

## Regular expressions

```js
const date = /(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})/;
const m = "2026-12-06".match(date);
m.groups.year // "2026"
```

| Flag | Meaning |
|---|---|
| `g` | Global: find all matches |
| `i` | Case-insensitive |
| `m` | `^` and `$` match at line breaks |
| `s` | `.` matches newlines too |
| `u` | Unicode: code points, and `\p{…}` properties |
| `v` | Unicode sets (ES2024): `u` plus set operations in classes |
| `y` | Sticky: match only at `lastIndex` |
| `d` | Indices: report the start and end of each group |

Useful features:

- **Named groups** `(?<name>…)` make matches readable; ES2025 allows the same name in different alternatives.
- **Unicode properties** with `u` or `v`: `/^\p{Lu}/u` matches any uppercase letter in any script, not just A–Z.
- **Modifiers** (ES2025) change flags for part of a pattern: `/(?i:a)b/` matches `Ab` but not `AB`.
- **`matchAll`** returns every match with its groups: `[...text.matchAll(/\d+/g)]`.
- **`replace` with a function** computes each replacement: `s.replace(/\d/g, d => d * 2)`.

### The stateful g flag

A regex with `g` or `y` remembers `lastIndex` between calls to `test` and `exec`:

```js
const re = /a/g;
re.test("a"); // true
re.test("a"); // false: it continued from index 1
```

Reusing one global regex for `test` across many strings gives alternating results. Don't put `g` on a regex used only for `test`.

### Performance and safety

Some patterns backtrack catastrophically: `/(a+)+$/` on a long string of `a`s followed by `b` takes exponential time. With user-controlled input or patterns, that's a denial-of-service bug (ReDoS). Avoid nested quantifiers on overlapping patterns, escape user input with `RegExp.escape`, and limit input length. For parsing URLs, emails or HTML, use real parsers (`URL`, a validation library, the DOM) instead of a regex.

## Questions interviewers ask

- **Why is `"😀".length` 2?** `length` counts UTF-16 code units, and the emoji needs two.
- **How do you count user-visible characters?** `Intl.Segmenter` with grapheme granularity.
- **Why might two identical-looking strings be unequal?** Different Unicode compositions; normalise with `normalize()`.
- **How do you safely build a regex from user input?** `RegExp.escape` (ES2025).
- **Why does a `g` regex give different results on repeated `test` calls?** It keeps `lastIndex` between calls.
- **What is ReDoS?** A regex with catastrophic backtracking that takes exponential time on crafted input.
- **What are named capture groups?** `(?<name>…)`, read from `match.groups.name`.
