---
title: Git workflows that scale
summary: >-
  How Git stores history, small commits with good messages, trunk-based
  development with feature flags, merge versus rebase, and recovering from
  mistakes with reflog, revert and bisect.
status: published
updated: '2026-12-11'
level: intermediate
---

# Git workflows that scale

A team works on long-lived feature branches for six weeks at a time. Merge week takes three days of conflict resolution, two features break each other in ways nobody tested together, and the release slips. The next quarter they switch to merging small changes into `main` daily, behind feature flags, and integration problems shrink to minutes.

Git itself rarely causes trouble. How a team uses it does: branch lifetimes, commit size, and how history is shaped decide whether integration is continuous or a painful event.

## How Git stores history

Git stores **snapshots**, not diffs. A **commit** records a snapshot of the tree, its parent commits, the author and a message, identified by a hash. A **branch** is just a movable pointer to a commit, and `HEAD` points to your current branch. That's why branches are cheap, and why commands that move pointers (reset, rebase) are powerful: the old commits still exist until garbage collection, so almost any mistake can be recovered.

## Commits and messages

- **Small, focused commits**: one logical change each, building and passing tests. Easier to review, revert and bisect.
- **Messages that explain why**: a short summary line (around 50 characters, imperative: "Fix rounding in VAT calculation"), a blank line, then the reason and context. The diff already shows what changed. Many teams use **Conventional Commits** (`fix:`, `feat:`) to generate changelogs.
- `git add -p` stages part of a file, so you can split unrelated edits into separate commits.

## Trunk-based development

![Flowchart: a short-lived branch, lasting hours to a day or two, becomes a pull request with CI and review, merged into main, which is always releasable; a feature flag lets unfinished work be merged but hidden](/diagrams/tst-git/trunk.svg)

**Trunk-based development**: everyone integrates into `main` at least daily, through short-lived branches and pull requests, and `main` is always releasable. Unfinished features ship dark behind **feature flags** (LaunchDarkly, Unleash, OpenFeature-based tools, or a simple config table), so merging and releasing become separate decisions. Research behind the DORA metrics links this practice with higher delivery performance.

**Git Flow**, with long-lived `develop` and release branches, suits software shipped in versions to customers, such as installed apps or libraries with maintained release lines, more than continuously deployed web services.

Protect `main`: require pull requests, passing CI and reviews, and consider a **merge queue** (GitHub, GitLab) that tests each change against the latest `main` before merging, so two individually green PRs can't combine into a red build.

## Merge or rebase?

![Flowchart: when a branch is behind main, git merge main keeps history as it happened and adds a merge commit; git rebase main replays your commits on top for a linear history; never rebase commits others have based work on, or their history diverges](/diagrams/tst-git/rebase.svg)

Both are fine. Pick a team convention:

- **Rebase** your own branch onto `main` to keep a linear history. Use interactive rebase to squash fix-up commits before review.
- **Squash merging** PRs gives one commit per change on `main`, simple and common.
- **Never rewrite shared history**: don't rebase or force-push commits others have built on. On your own branch, use `git push --force-with-lease`, which refuses to overwrite commits you haven't seen.

## Recovering from mistakes

- `git reflog` lists where `HEAD` has been, so you can find a commit after a bad reset or rebase and point your branch back at it.
- `git revert <sha>` creates a new commit undoing an old one. That's the safe way to undo something already pushed.
- `git restore` and `git switch` are the clearer modern replacements for the many jobs of `git checkout`.
- `git bisect` binary-searches history for the commit that introduced a bug, and `git bisect run <test script>` automates it.
- `git worktree` checks out several branches side by side, useful for reviewing a PR without stashing your work.

## Questions interviewers ask

- **What is a Git branch?** A movable pointer to a commit.
- **Merge versus rebase?** Merge preserves history with a merge commit. Rebase replays commits for a linear history but rewrites them.
- **When should you not rebase?** On commits others have already pulled or built on.
- **What is trunk-based development?** Integrating small changes into main at least daily, with feature flags for unfinished work.
- **How do you undo a pushed commit?** `git revert`, which adds a new commit rather than rewriting history.
- **How do you find which commit introduced a bug?** `git bisect`.
