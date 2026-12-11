---
title: The command line
summary: >-
  How the shell finds and runs programs, pipes and redirection, environment
  variables and PATH, exit codes, and writing small shell scripts that fail
  safely instead of silently.
status: published
updated: '2026-12-11'
level: beginner
---

# The command line

A deploy script runs `cd /srv/app/releases/$VERSION` and then deletes everything in the current directory. One day `VERSION` is empty because of a typo in CI, so the `cd` goes to `/srv/app/releases/`, and the cleanup deletes every previous release, including the one production was about to roll back to. Bash didn't complain: by default an unset variable is just an empty string, and a script carries on after a failed command.

The shell is the most-used developer tool, and it rewards knowing how it actually works: how commands are found, how programs are wired together, and how to make scripts stop at the first sign of trouble.

## How a command is found and run

![Flowchart: when you type node server.js, the shell checks aliases and functions first; then searches PATH in order, such as ~/.local/bin, /opt/homebrew/bin and /usr/bin; then fork and exec start a child process that gets a copy of exported environment variables; the exit status, 0 for success, is read with $?](/diagrams/tool-sh/env.svg)

- The shell splits your line into words, expands variables (`$HOME`), globs (`*.log`) and substitutions (`$(date)`), then looks the command up: aliases and functions, then built-ins such as `cd`, then each directory in **`PATH`** in order. `type node` or `command -v node` shows which one wins, which is the first thing to check when "the wrong version" runs.
- It starts the program as a **child process**, which gets a *copy* of the **exported** environment variables. A child can't change its parent's environment, which is why `cd` must be a shell built-in, and why a script that sets variables needs to be `source`d to affect your shell.
- Every program returns an **exit status**: `0` means success, anything else is failure. `$?` holds the last one, and `&&` and `||` chain on it.

## A pipeline is processes joined by streams

![Flowchart: cat access.log sends stdout to grep ' 500 ', which keeps matching lines, then to awk '{print $7}', which prints the URL column, then to sort | uniq -c | sort -rn, which counts them with the most first; stderr skips the pipe and goes to the terminal](/diagrams/tool-sh/pipe.svg)

Every process has three standard streams: **stdin** (0), **stdout** (1) and **stderr** (2). A pipe `|` connects one program's stdout to the next one's stdin, and all of them run at the same time:

```bash
# top URLs returning 500
grep ' 500 ' access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head
```

- `> file` redirects stdout (overwriting), `>> file` appends, `2> err.log` redirects stderr, and `2>&1` sends stderr wherever stdout goes. `< file` feeds stdin.
- Errors go to stderr so they don't pollute data flowing through a pipe. Your own tools should do the same.
- Small, composable tools are worth learning well: `grep` (or the faster `rg`), `find` (or `fd`), `sed`, `awk`, `sort`, `uniq`, `xargs`, `jq` for JSON, and `curl`.

## Scripts that fail safely

Start every Bash script with:

```bash
#!/usr/bin/env bash
set -euo pipefail
```

- `-e`: exit when a command fails.
- `-u`: treat unset variables as errors. That alone would have saved the deploy above.
- `-o pipefail`: a pipeline fails if any part fails, not just the last.

Then:

- **Quote variables**: `"$file"`, not `$file`, so spaces and empty values don't split into surprising words. Use `"${VERSION:?VERSION must be set}"` to fail with a clear message.
- Use `trap cleanup EXIT` to remove temporary files whatever happens.
- Run **ShellCheck** on every script. It catches most quoting and logic bugs.
- When a script passes 50 lines or needs real data structures, rewrite it in Python, Go or TypeScript (Bun and Deno run TypeScript scripts directly).

## A comfortable shell

Use a modern shell setup (zsh, the default on macOS, or fish), a fuzzy finder such as `fzf` for history search (Ctrl-R), `zoxide` for jumping between directories, and `tmux` or your terminal's panes to keep sessions running. Keep your dotfiles in a Git repository so a new machine is one clone away.

## Questions interviewers ask

- **What does `set -euo pipefail` do?** Exits on errors, on unset variables, and when any command in a pipeline fails.
- **stdout versus stderr?** Normal output versus errors and diagnostics, so they can be redirected separately.
- **What does `2>&1` mean?** Send stderr to wherever stdout currently goes.
- **Why can't a script change your shell's current directory?** It runs as a child process, and children can't change their parent's state unless sourced.
- **How do you find which binary runs for a command?** `command -v` or `type`, which follow PATH order.
- **Why quote shell variables?** To prevent word splitting and glob expansion of their values.
