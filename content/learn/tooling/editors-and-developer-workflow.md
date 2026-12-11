---
title: Editors and the everyday developer workflow
summary: >-
  Getting the most from your editor with language servers and debuggers,
  formatters and linters that run automatically, Git hooks, AI coding
  assistants, and the small habits that save hours each week.
status: published
updated: '2026-12-11'
level: beginner
---

# Editors and the everyday developer workflow

A developer spends twenty minutes adding `console.log` lines to find why a value is wrong, restarting the server each time. A colleague sets a breakpoint, reproduces the request once, and inspects every variable on the call stack in thirty seconds. Both are experienced programmers. One of them invested an hour, once, in learning the debugger.

The tools you use hundreds of times a day compound. Small improvements, such as letting the editor format and check code as you type, catching problems before they're committed, and knowing your debugger, add up to hours each week.

## One language server, many editors

![Flowchart: VS Code, Neovim, and Zed or Helix all talk to the same language server, such as gopls, rust-analyzer or tsserver, which provides completion, go to definition, rename and diagnostics](/diagrams/tool-dx/lsp.svg)

The **Language Server Protocol** (LSP) separates language smarts from the editor: one language server per language (gopls, rust-analyzer, Pyright or basedpyright, the TypeScript server) provides completion, go to definition, find references, rename and diagnostics to any editor that speaks LSP. The **Debug Adapter Protocol** does the same for debuggers.

So the editor choice is mostly about feel: VS Code and its forks (Cursor, Windsurf), JetBrains IDEs (strongest built-in refactoring and analysis), Zed (fast, collaborative), and Neovim or Helix (terminal, keyboard-driven). Whichever you choose, learn:

- **Navigation**: go to definition, find references, symbol search, and jump back.
- **Refactorings**: rename symbol, extract function or variable. Safer than find-and-replace.
- **The debugger**: breakpoints, conditional breakpoints, stepping, watching expressions, and attaching to a running process or test.
- **Multi-cursor editing** and a few keyboard shortcuts for what you do most.

## Catch problems at the cheapest moment

![Flowchart: the editor formats on save and lints as you type; a pre-commit hook formats and lints staged files in seconds; CI runs full tests and type-checks in minutes; review lets humans focus on design](/diagrams/tool-dx/hooks.svg)

Each later stage is slower and more expensive, so push checks as early as possible:

- **Formatter** on save: Prettier or **Biome** for JavaScript and TypeScript, `gofmt`, `rustfmt`, **Ruff** for Python. Commit the config, and never argue about style again.
- **Linter** in the editor: ESLint or Biome, Clippy, golangci-lint, Ruff.
- **Pre-commit hooks** run fast checks on staged files only: Husky with lint-staged, **lefthook**, or the `pre-commit` framework. Keep them quick (seconds), or people skip them with `--no-verify`.
- **CI** runs everything authoritatively, because hooks can be bypassed.
- Add an **`.editorconfig`** for basics such as indentation and line endings across editors.

## AI coding assistants

AI assistants are now part of most workflows: inline completion, chat about the codebase, and agents that edit files, run commands and tests, and open pull requests (GitHub Copilot, Cursor, Claude Code, and others). Use them well:

- Give them **context**: point to the relevant files, conventions and tests. Project instruction files (such as `AGENTS.md` or `CLAUDE.md`) keep shared rules in the repo.
- Keep changes **small and verifiable**: have the assistant write or run tests, and read every diff as you would a colleague's.
- They're excellent for boilerplate, tests, migrations, unfamiliar APIs and explaining code. Stay especially careful with security-sensitive code and with invented APIs or packages (check every new dependency exists and is the one you meant).

## Small habits that compound

- Write a `Makefile`, `justfile` or `mise` tasks for common commands, so nobody memorises long invocations.
- Learn your terminal and Git shortcuts, and use a clipboard history and a launcher.
- Keep the inner loop fast: hot reload, watch mode for tests (`vitest`, `go test` with a watcher, `cargo watch`), and focused test runs.
- Write things down: a short README section for each recurring task, so the next person (often you) doesn't rediscover it.

## Questions interviewers ask

- **What is the Language Server Protocol?** A standard that lets one language server provide code intelligence to many editors.
- **Why use a formatter?** Consistent style with no debate, and smaller, clearer diffs.
- **What belongs in a pre-commit hook?** Fast checks on staged files, such as formatting and linting. Slow tests belong in CI.
- **Why still run checks in CI if hooks exist?** Hooks can be skipped or misconfigured. CI is the authoritative gate.
- **How do you use AI coding assistants safely?** Give context, keep changes small, verify with tests, and review every diff.
