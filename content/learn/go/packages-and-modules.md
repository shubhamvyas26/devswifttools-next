---
title: Modules and dependencies in depth
summary: >-
  How Go picks dependency versions with minimal version selection, semantic
  import versioning, replace and exclude, workspaces, build tags, private
  modules, and the exact order a program initialises in.
status: published
updated: '2026-12-06'
level: intermediate
---

# Modules and dependencies in depth

A bug in a library you depend on is fixed in your fork. You add a `replace` line to *your library's* `go.mod`, tag a release, and tell the team to upgrade. Their services still have the bug.

`replace` only works in the main module, the one you run `go build` in. In a dependency's `go.mod` it's ignored, by design: a library can't silently swap code underneath the programs that use it. The fix has to go upstream, or into each service's own `go.mod`. Go's dependency system is small and strict like this throughout, and once you know its rules it rarely surprises you.

## Minimal version selection

Most package managers pick the newest version that satisfies everyone's constraints, which is why their builds need a lock file to stay reproducible. Go does the opposite. With **minimal version selection** (MVS), for each module it picks the highest version that some `go.mod` in the build *explicitly requires*, and never anything newer.

```text
your service requires  lib v1.2.0
dependency A requires  lib v1.4.0
dependency B requires  lib v1.3.0
→ the build uses lib v1.4.0, even if v1.9.0 exists
```

![Graph: your service requires lib v1.2.0, dependency A requires v1.4.0 and dependency B requires v1.3.0, so minimal version selection builds with v1.4.0, the highest version anyone explicitly requires, even though v1.9.0 exists](/diagrams/go/packages-and-modules.svg)

A new release of `lib` changes nothing until someone raises a requirement. Builds are reproducible from `go.mod` alone, with no lock file; `go.sum` only verifies that downloads haven't been tampered with.

## Semantic import versioning

Versions follow `vMAJOR.MINOR.PATCH`. A breaking change needs a new major version, and from v2 on, the major version is part of the import path:

```go
import (
	"example.com/lib"    // v1
	libv2 "example.com/lib/v2"
)
```

Because the paths differ, v1 and v2 are different modules to Go and can live in one build. That's what makes a gradual migration possible: one package moves to v2 while the rest stay on v1.

## Commands you'll use

| Command | What it does |
|---|---|
| `go get pkg@v1.2.3` | Add or change a requirement. `@latest`, `@none` (remove) also work. |
| `go get -u ./...` | Upgrade direct and indirect dependencies to their latest minor and patch versions. |
| `go mod tidy` | Add missing requirements and remove unused ones. Run it before committing. |
| `go mod why pkg` | Show which of your packages pulls something in. |
| `go list -m all` | Every module in the build, with its version. |
| `go list -m -u all` | The same, with available updates. |
| `go mod graph` | The raw requirement graph. |

## replace, exclude and retract

```go
// go.mod of the main module
replace example.com/lib => ../lib          // a local checkout
replace example.com/lib => example.com/fork v1.2.4 // a fork
exclude example.com/lib v1.3.0              // never use this version
```

`replace` and `exclude` apply only in the main module. A library author who publishes a broken version uses `retract` in their own `go.mod` instead; `go get` then avoids it and warns anyone already on it.

## Workspaces

Editing two modules together used to mean temporary `replace` lines that someone always committed by accident. A workspace does it without touching `go.mod`:

```bash
go work init ./shop ./payments
```

That writes a `go.work` file listing both directories, and builds inside it use the local copies of each. It's usually not committed, since it describes your machine.

## Build constraints

A `//go:build` line at the top of a file decides whether the file is compiled:

```go
//go:build linux && amd64

//go:build !windows

//go:build integration
```

Custom tags like `integration` are switched on with `go build -tags integration` or `go test -tags integration`, which is a common way to keep slow tests out of the default run. File names work too: `file_linux.go`, `file_windows_amd64.go`, and `_test.go` for test files.

Since Go 1.25, an `ignore` directive in `go.mod` makes the `go` command skip directories such as `node_modules` when matching `./...`.

## Private modules

By default, modules are downloaded through `proxy.golang.org` and checked against the public checksum database. For your company's code, tell Go to skip both:

```bash
go env -w GOPRIVATE='github.com/yourco/*'
```

Then give `git` credentials (SSH keys or `.netrc`), or since Go 1.24, configure them through `GOAUTH`. Larger companies run their own module proxy and point `GOPROXY` at it.

## Initialisation, precisely

Go initialises packages bottom-up: a package starts only after everything it imports has finished. Inside one package:

1. Package-level variables are initialised in **dependency order**, not file order. If `a` uses `b`, `b` goes first, wherever they're written.
2. Then each `init()` runs, in the order files are given to the compiler (alphabetical by file name with the `go` command), top to bottom within a file.
3. Finally `main.main` runs.

```go
var total = price * qty // third: needs price and qty
var price = load()      // first
var qty = 3             // second
```

Each package is initialised exactly once, in a single goroutine. A real cycle between package variables is a compile error.

Package-level variables are convenient, but they're shared state that every test sees and every goroutine can race on. Prefer building dependencies in `main` and passing them in.

## Questions interviewers ask

- **How does Go choose dependency versions?** Minimal version selection: the highest version anyone explicitly requires, never newer.
- **Why doesn't Go need a lock file?** MVS is deterministic from the `go.mod` files, so the same requirements always give the same build. `go.sum` only checks integrity.
- **Why does a v2 module have `/v2` in its import path?** So different major versions are different modules that can coexist in one build.
- **Why doesn't a `replace` in my library affect its users?** `replace` and `exclude` only apply in the main module.
- **What is a Go workspace for?** Developing several local modules together without editing their `go.mod` files.
- **How do you exclude a file from some builds?** A `//go:build` constraint or an OS/architecture file-name suffix.
- **In what order are package variables initialised?** In dependency order, then `init` functions by file name, then `main`.
- **How do you use private modules?** Set `GOPRIVATE` so they skip the public proxy and checksum database, and give `git` credentials.
