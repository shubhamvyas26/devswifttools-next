---
title: Packages, modules and project layout
summary: >-
  How Go code is organised: packages, modules, go.mod and go.sum, exported
  names, internal packages, init order, and how to lay out a service so it
  never hits an import cycle.
status: published
updated: '2026-12-06'
level: beginner
---

# Packages, modules and project layout

Your service has an `order` package and a `payment` package. Orders need to charge payments, and payments need to look up the order they belong to. You add the second import and the build stops:

```text
package github.com/acme/shop/internal/order
	imports github.com/acme/shop/internal/payment
	imports github.com/acme/shop/internal/order: import cycle not allowed
```

In Go, packages form a one-way graph, and the compiler enforces it. That rule, together with a few others about names and directories, decides how every Go project is laid out.

## Packages and modules

A **package** is a directory of `.go` files that all start with the same `package` line. A **module** is a set of packages versioned and released together, described by a `go.mod` file at its root.

```text
shop/
├── go.mod                ← module path and dependencies
├── go.sum                ← checksums of every dependency
├── cmd/
│   └── api/main.go       ← package main: an executable
└── internal/
    ├── order/order.go    ← importable only inside this module
    └── payment/payment.go
```

```go
// go.mod
module github.com/acme/shop

go 1.27

require github.com/jackc/pgx/v5 v5.7.2
```

An import path is the module path plus the directory: `github.com/acme/shop/internal/order`. The last element is normally the package name, and it's what you type at every call site: `order.Total(...)`.

`package main` with a `func main()` builds an executable; any other package name builds a library. When `main` returns, the program ends, even if other goroutines are still running.

## Exported or not: the first letter decides

Go has no `public` or `private` keywords. A name that starts with a capital letter is exported and visible to other packages; anything else is visible only inside its own package.

```go
package order

func Total(items, cents int) int { return items * cents } // exported
func applyDiscount(t int) int    { return t * 9 / 10 }     // package-private
```

This applies to everything: functions, types, struct fields, methods, constants. It's also why `encoding/json` ignores lowercase struct fields: it lives in another package and can't see them.

## Naming packages

The package name is part of every call, so pick it to read well there:

- Short, lowercase, one word, no underscores: `http`, `json`, `order`.
- Don't repeat it in exported names. `order.Total` reads well; `order.OrderTotal` stutters.
- Avoid `util`, `common` and `helpers`. They say nothing about what's inside and grow into dumping grounds that everything imports.

## go.mod, go.sum and go.work

| File | What it holds | Commit it? |
|---|---|---|
| `go.mod` | Module path, minimum Go version, required dependencies with exact versions. Can also hold `replace`, `exclude`, `retract`, `toolchain`, `godebug` and `tool` lines. | Yes |
| `go.sum` | A checksum for every dependency version. The build refuses a download that doesn't match. | Yes |
| `go.work` | A workspace listing several local modules, so you can change two of them together without `replace` lines. | Usually not |

From major version 2, a module path must end in `/v2`, `/v3` and so on. That lets one program import `v1` and `v2` of the same library side by side during a migration.

`go mod vendor` copies every dependency into `./vendor`, for builds that must work without network access.

Since Go 1.24, `go.mod` also tracks developer tools. `go get -tool golang.org/x/tools/cmd/stringer` adds a `tool` line, and `go tool stringer` runs it at the pinned version. This replaces the old `tools.go` file full of blank imports.

## internal packages

Any package under a directory named `internal` can be imported only by code rooted at that directory's parent. The compiler enforces it:

```text
use of internal package github.com/acme/shop/internal/order not allowed
```

Put everything you don't want other modules to depend on under `internal/`. You can then rename and reshape it freely, because nobody outside the module can import it. Many projects also have a `pkg/` directory for public library code. It's a common convention, but it has no special meaning to the Go tools, and the official layout guide doesn't require it.

## Breaking an import cycle

Back to `order` and `payment`. There are two standard fixes.

**Move the shared part down.** If both packages need the same type, put it in a third package that both import and that imports neither:

```text
order ──► domain ◄── payment
```

**Define an interface where it's used.** The lower package declares the small interface it needs, and the higher package satisfies it without the lower one importing it:

```go
package payment

type OrderLookup interface {
	Amount(orderID string) (int, error)
}

func Charge(orders OrderLookup, orderID string) error { /* ... */ }
```

`order` imports `payment` and passes itself in. `payment` never imports `order`. A cycle is usually a sign that two packages are really one, or that a third one is hiding between them.

## Imports with a twist

```go
import (
	pg "github.com/jackc/pgx/v5" // alias: resolves a name clash
	_ "github.com/lib/pq"        // blank: run the package's init only
	. "math"                     // dot: Sqrt instead of math.Sqrt
)
```

Blank imports exist for side effects, such as a database driver registering itself with `database/sql`. Dot imports hide where names come from; keep them out of everything except the occasional test.

## What runs before main

Before `main` starts, Go initialises every package exactly once, in dependency order: imported packages first, then the package's own variables, then its `init` functions, top to bottom:

```go
var appName = setName() // 1. package variables

func setName() string { fmt.Println("1. variable"); return "shop" }

func init() { fmt.Println("2. first init, appName =", appName) }
func init() { fmt.Println("3. second init") } // a file may have several

func main() { fmt.Println("4. main") }
```

```text
1. variable
2. first init, appName = shop
3. second init
4. main
```

![Flowchart: before main runs, Go initialises every imported package first, then the package's own variables, then its init functions from top to bottom, and only then calls main](/diagrams/go/project-structure.svg)

Use `init` sparingly. Work hidden in startup can't return an error, runs in every test that imports the package, and slows every binary that links it. Prefer an explicit constructor that `main` calls.

## Questions interviewers ask

- **What's the difference between a package and a module?** A package is one directory of code; a module is a versioned set of packages with a `go.mod`.
- **How do you make something private in Go?** Start its name with a lowercase letter. Visibility is per package.
- **What does an `internal` directory do?** Only code rooted at its parent can import it, so other modules can't depend on it.
- **Why is `go.sum` committed?** It pins the checksum of every dependency, so a tampered or changed download fails the build.
- **How do you break an import cycle?** Move shared types into a lower package, or have the lower package define an interface the higher one satisfies.
- **In what order does a program initialise?** Imported packages first, then package variables, then `init` functions, then `main`.
- **What is a blank import for?** Running a package's `init` for its side effects, such as registering a database driver.
- **Why does a v2 module path end in `/v2`?** So two major versions can coexist in one build, which makes upgrades gradual.
