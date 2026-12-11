---
title: Lexers and tokens
summary: >-
  How a lexer turns raw text into tokens, the longest-match rule, keeping
  positions for good error messages, and the tricky cases: strings, nested
  comments, numbers and Unicode.
status: published
updated: '2026-12-11'
level: beginner
---

# Lexers and tokens

Your small expression language reports `syntax error` for `a>=b`, but `a >= b` works. The tokenizer splits on spaces and then looks at each piece: with spaces it gets `>=`, without them it gets `a>=b` as a single unknown word.

Splitting on whitespace is the most common first attempt at a lexer, and it fails on the first input written without spaces. A real lexer reads one character at a time and always takes the longest token it can.

## Characters in, tokens out

![Flowchart: the 16 characters of if (count >= 10) become six tokens: IF, a keyword; LPAREN; IDENT with the text count; GTE, where >= is read as one token, not two; NUMBER with value 10; and RPAREN. Whitespace and comments are dropped, but each token keeps its line and column for error messages](/diagrams/cc-lex/tokens.svg)

A **token** has a kind, the text it came from, and where it was found:

```go
type Token struct {
	Kind Kind   // IDENT, NUMBER, GTE, IF, ...
	Text string // "count"
	Line, Col int
}
```

The lexer's job is small and well defined: skip whitespace and comments, recognise each token, and report characters that can't start any token. The parser never sees raw characters again, which makes it far simpler.

Keep the position on every token. It's what lets you print `line 3, col 14: expected ')'` with a caret under the problem, instead of "syntax error". Modern compilers like Rust and Elm are loved partly because their error messages point at exactly the right spot.

## The two rules

**Longest match.** When several tokens could start here, take the longest: `>=` rather than `>` followed by `=`, and `iffy` as an identifier rather than the keyword `if` followed by `fy`. This one rule fixes the bug at the top.

**Keywords are identifiers first.** Scan a whole word, then look it up in a keyword table. That's simpler than special-casing each keyword, and it gets `iffy` right for free.

## Scanning one token

![State diagram: scanning a number starts in the integer part on a digit and stays there for more digits; a dot moves to the fraction part, which also consumes digits; on any other character, from either state, the lexer stops and emits a NUMBER token](/diagrams/cc-lex/state.svg)

Each kind of token is a tiny state machine. A hand-written lexer is a loop with a `switch` on the current character:

```go
func (l *Lexer) next() Token {
	l.skipSpaceAndComments()
	c := l.peek()
	switch {
	case isLetter(c):
		return l.identOrKeyword()
	case isDigit(c):
		return l.number()
	case c == '>':
		l.advance()
		if l.peek() == '=' { l.advance(); return l.tok(GTE) }
		return l.tok(GT)
	}
	return l.errorf("unexpected character %q", c)
}
```

Most production compilers, including Go, Rust, Clang and V8, use hand-written lexers like this, because they're fast and easy to give good errors. Generators like `flex`, or regex-based libraries, are fine for small languages.

## The tricky cases

- **Strings** need escape sequences (`\n`, `\"`, `\u{1F600}`), and a clear error for a string that never closes, pointing at where it started.
- **Comments** may nest (`/* /* */ */` in Rust and Swift), which a regex can't handle but a counter can.
- **Numbers** come in many forms: `1_000_000`, `0x1F`, `1e-9`, `10n` for BigInt in JavaScript. Decide which you support and reject the rest clearly.
- **Unicode identifiers**: many languages allow `café` or `变量` as names. Use the Unicode `XID_Start` and `XID_Continue` properties rather than ASCII ranges, and decide whether lookalike characters are allowed, since they've been used to hide malicious code ("Trojan Source").
- **Context-sensitive tokens**: in JavaScript, `/` can start a regex or be division, and only the parser knows which. Template strings and JSX similarly need the lexer and parser to cooperate.
- **Significant indentation**: Python's lexer emits `INDENT` and `DEDENT` tokens by tracking a stack of indentation levels, so the parser can treat blocks like braces.

## Questions interviewers ask

- **What does a lexer do?** It turns characters into tokens and drops whitespace and comments, so the parser works on words, not characters.
- **What is the longest-match rule?** When several tokens could match, take the longest, so `>=` is one token and `iffy` is an identifier.
- **How do you tell keywords from identifiers?** Scan a whole word, then look it up in a keyword table.
- **Why store positions on tokens?** For precise error messages and editor tooling.
- **Why can't a regex lex nested comments?** Nesting needs a counter or a stack, which regular expressions can't express.
- **How does Python lex indentation?** By comparing each line's indentation with a stack and emitting INDENT and DEDENT tokens.
