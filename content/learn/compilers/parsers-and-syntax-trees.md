---
title: Parsers and syntax trees
summary: >-
  How a parser turns tokens into a tree, grammars and precedence, writing a
  recursive descent parser, Pratt parsing for operators, and recovering from
  errors so you can report more than one.
status: published
updated: '2026-12-11'
level: intermediate
---

# Parsers and syntax trees

Back to the rules language from the first lesson: `price > 10 and not discounted or vip`. Its evaluator split the string on `or` first, then on `and`, then looked for `not`, and so it read `not discounted or vip` as one piece. Customers who weren't VIPs but were discounted slipped through.

The bug is **precedence**: which operators bind tighter. A parser built from a grammar gets it right by construction, and makes the decision visible in the shape of a tree, where the regex version hid it in the order of string splits.

## Structure as a tree

![Flowchart: the expression 1 + 2 * 3 as a tree; the root is +, evaluated last; its left child is 1; its right child is *, which binds tighter so it sits lower, with children 2 and 3. Evaluating bottom up gives 2 * 3 = 6, then 1 + 6 = 7](/diagrams/cc-parse/ast.svg)

A parser reads tokens and builds an **abstract syntax tree** (AST). Parentheses, commas and semicolons shape the tree and then disappear. Operators that bind tighter sit lower, so they're evaluated first. Once you have the tree, everything else, evaluation, type checking, formatting, linting, is a walk over it.

The rules come from a **grammar**, usually written in a BNF-like notation:

```
expression = term (("+" | "-") term)*
term       = factor (("*" | "/") factor)*
factor     = NUMBER | IDENT | "(" expression ")"
```

Each level handles one precedence: `expression` handles `+`, `term` handles `*`, so multiplication ends up deeper in the tree. Writing `(a)*` loops on the same level makes the operators **left-associative**, so `1 - 2 - 3` means `(1 - 2) - 3`.

## Recursive descent

The most common way to write a parser by hand is **recursive descent**: one function per grammar rule, each calling the next.

![Sequence diagram parsing 1 + 2 * 3: expression calls term, which calls factor and gets Number(1); term sees no * and returns 1; expression sees + and calls term again; term parses factor 2, sees *, parses factor 3 and returns Mul(2, 3); expression builds Add(1, Mul(2, 3))](/diagrams/cc-parse/descent.svg)

```go
func (p *Parser) term() Expr {
	left := p.factor()
	for p.at(STAR) || p.at(SLASH) {
		op := p.advance()
		right := p.factor()
		left = &Binary{Op: op, Left: left, Right: right}
	}
	return left
}
```

It's easy to read, easy to debug, and easy to give good errors, which is why Go, Rust, Clang, TypeScript, V8 and most other production compilers use hand-written recursive descent rather than a generated parser.

For languages with many operators, **Pratt parsing** (precedence climbing) handles all of them in one loop with a table of binding powers, instead of one function per level. It's the usual choice for expression-heavy languages, and an elegant thing to know for interviews.

Parser **generators** (ANTLR, Bison, Lark, tree-sitter) build a parser from a grammar file. They're a good fit for data formats and DSLs, where getting a correct parser quickly matters more than polished errors.

## Errors that help

A parser that stops at the first error is frustrating: fix one, recompile, find the next. Good parsers **recover**: on an error they record it, skip ahead to a safe point such as the next `;` or `}` (**synchronisation**), and keep going, so one run reports every error. Editors go further and need a tree even for half-typed code, which is why tree-sitter and IDE parsers are built to be error-tolerant and incremental.

## Mistakes that bite

### Left recursion

A rule like `expression = expression "+" term` makes a recursive descent parser call itself forever. Rewrite it as a loop, as in the grammar above.

### Ambiguous grammars

`if a then if b then x else y`: which `if` owns the `else`? This "dangling else" has to be decided, and most languages attach it to the nearest `if`. Decide such cases on purpose and write tests for them.

### Recursion depth

Deeply nested input such as `((((...))))` can overflow the stack, a real denial-of-service risk for parsers of untrusted input, JSON included. Set a nesting limit.

## Questions interviewers ask

- **What does a parser produce?** A syntax tree that captures the structure of the program according to a grammar.
- **How is precedence handled?** One grammar level per precedence, or a binding-power table in a Pratt parser. Tighter operators end up deeper in the tree.
- **What is recursive descent?** A hand-written parser with one function per grammar rule, calling each other recursively.
- **Why do most production compilers hand-write their parsers?** Control over error messages, recovery and speed.
- **What is left recursion, and why is it a problem?** A rule that starts with itself makes recursive descent recurse forever. Rewrite it as a loop.
- **How does a parser report multiple errors?** It recovers by skipping to a synchronisation point and continuing.
