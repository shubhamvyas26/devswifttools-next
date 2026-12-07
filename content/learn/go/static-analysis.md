---
title: Static analysis
summary: >-
  Catching bugs without running the code: gofmt, go vet and its newer
  checks, go fix and the modernizers, staticcheck and golangci-lint,
  govulncheck, writing your own analyzer, and what coverage and mutation
  testing do and don't tell you.
status: published
updated: '2026-12-06'
level: intermediate
---

# Static analysis

A service builds its listen address with `fmt.Sprintf("%s:%d", host, port)`. It works for years. Then the platform team moves to IPv6, `host` becomes `::1`, and the service can't start:

```text
dial tcp: address ::1:8080: too many colons in address
```

IPv6 addresses need brackets: `[::1]:8080`. `net.JoinHostPort` adds them; `Sprintf` doesn't. No test caught it, because every test used `localhost`. But since Go 1.25, `go vet` does:

```text
main.go:10:22: address format "%s:%d" does not work with IPv6 (passed to net.Dial at L11)
```

Static analysis reads code without running it, so it finds bugs on paths your tests never take. Go's toolchain ships a lot of it, and adding the rest to CI costs minutes.

## The toolchain

| Tool | What it does |
|---|---|
| `gofmt` | The formatter. Not configurable, which is the point: no style debates. `gofmt -l .` lists files that need it. |
| `goimports` | `gofmt` plus adding and removing imports. Editors run it on save through `gopls`. |
| `go vet` | Likely mistakes: wrong `Printf` verbs, copied locks, a lost `cancel`, bad struct tags, unreachable code, misuse of `unsafe.Pointer`. A subset runs automatically in `go test`. |
| `go fix` | Automatic rewrites, including the modernizers (Go 1.26). |
| `govulncheck` | Known vulnerabilities in your dependencies and the standard library, reported only when your code calls the affected function. |

### vet checks worth knowing

| Version | Check |
|---|---|
| 1.24 | `tests`: malformed test, benchmark, fuzz and example declarations |
| 1.24 | `printf`: `fmt.Printf(s)` with a non-constant format string |
| 1.25 | `waitgroup`: `wg.Add(1)` inside the goroutine it's counting |
| 1.25 | `hostport`: the IPv6 bug above |
| 1.27 | `stdversion` runs in `go test`: using a standard library API newer than your `go.mod` version |
| 1.27 | `%w` given a pointer to an error value by mistake |

## go fix and the modernizers

Since Go 1.26, `go fix` updates code to current idioms. Given this:

```go
func has(xs []string, x string) bool {
	for _, v := range xs {
		if v == x {
			return true
		}
	}
	return false
}

var v interface{} = 1
wg.Add(1)
go func() {
	defer wg.Done()
	work()
}()
```

`go fix ./...` rewrites it to:

```go
func has(xs []string, x string) bool {
	return slices.Contains(xs, x)
}

var v any = 1
wg.Go(func() {
	work()
})
```

It respects your `go.mod` version, so it never introduces an API you can't use yet. It also hosts an inliner: a library can mark a deprecated function `//go:fix inline`, and `go fix` rewrites every caller to the replacement. Run it after each Go upgrade and review the diff like any other change.

## Third-party linters

- **staticcheck**: the leading analyzer, with hundreds of checks for bugs, performance, simplifications and deprecated APIs. Few false positives.
- **golangci-lint**: runs many linters (vet, staticcheck, errcheck, gosec, revive and more) in one fast pass with one config file. The usual CI entry point. Start with a small set of linters and add more deliberately; enabling everything produces noise people learn to ignore.
- **gosec**: risky patterns such as hard-coded credentials, weak crypto and SQL built by concatenation.

## Vulnerabilities

```bash
govulncheck ./...
```

Unlike scanners that flag every vulnerable module in `go.sum`, `govulncheck` uses the call graph and reports only vulnerabilities in functions your code reaches, which removes most of the noise. Run it on every change and on a schedule, since new vulnerabilities are published against code you didn't change. Pair it with automated update PRs (Dependabot, Renovate).

## Writing your own analyzer

Go code is easy to analyse because the standard library includes the parser and type checker: `go/parser`, `go/ast` and `go/types`. A tiny linter that finds exported functions without a doc comment:

```go
fset := token.NewFileSet()
f, err := parser.ParseFile(fset, "x.go", src, parser.ParseComments)
if err != nil {
	log.Fatal(err)
}
for _, d := range f.Decls {
	fn, ok := d.(*ast.FuncDecl)
	if ok && fn.Name.IsExported() && fn.Doc == nil {
		fmt.Printf("%s: %s has no doc comment\n", fset.Position(fn.Pos()), fn.Name)
	}
}
```

For real use, write it against `golang.org/x/tools/go/analysis`: the same analyzer then runs in `go vet -vettool`, in `gopls` as you type, and in golangci-lint. Teams use this for house rules, such as "never call `time.Now` in the billing package" or "handlers must take a context".

## Coverage and mutation testing

`go test -cover` reports which statements ran; `-coverpkg=./...` counts across packages; `go build -cover` measures coverage from integration tests running the real binary. Coverage shows what *isn't* tested. It can't show that what ran was checked: a test that calls everything and asserts nothing reaches 100%.

**Mutation testing** answers that. A tool such as `gremlins` or `go-mutesting` makes small changes to your code (flipping `<` to `<=`, deleting a statement) and reruns the tests. A change no test notices, a surviving mutant, points at a weak assertion. It's slow, so run it occasionally on important packages rather than on every commit.

## A CI pipeline

```bash
test -z "$(gofmt -l .)"   # formatting
go vet ./...
staticcheck ./...         # or golangci-lint run
go test -race ./...
govulncheck ./...
```

![Flowchart: a CI pipeline runs gofmt, then go vet, then staticcheck or golangci-lint, then go test with the race detector, then govulncheck; any failing step stops the merge](/diagrams/go/static-analysis.svg)

## Questions interviewers ask

- **What does `go vet` catch?** Likely mistakes that compile: bad format verbs, copied locks, lost cancel functions, bad struct tags, IPv6-unsafe address formatting.
- **What does `go fix` do since Go 1.26?** Applies modernizers that rewrite code to current idioms, such as `interface{}` to `any` and `wg.Add`/`Done` to `wg.Go`, plus `//go:fix inline` migrations.
- **Why is `govulncheck` quieter than other scanners?** It reports only vulnerabilities in functions your code actually calls.
- **How would you enforce a team-specific rule?** Write an analyzer with `golang.org/x/tools/go/analysis` and run it in vet, gopls or golangci-lint.
- **Does high coverage mean good tests?** No. It shows code ran, not that results were checked. Mutation testing measures that.
- **Why build addresses with `net.JoinHostPort`?** It brackets IPv6 addresses; `Sprintf("%s:%d")` doesn't.
