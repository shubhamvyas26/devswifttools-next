---
title: Unit testing
summary: >-
  Go's built-in testing: table-driven tests and subtests, helpers and
  cleanup, isolation and parallel tests, temporary files and environment,
  coverage, and the newer helpers T.Context, T.Chdir, T.Output and
  T.ArtifactDir.
status: published
updated: '2026-12-06'
level: intermediate
---

# Unit testing

A test passes on every laptop and fails one CI run in five. Run on its own, it always passes. The cause turns out to be another test in the same package that sets a package-level `defaultCurrency = "EUR"` and never puts it back. Whenever that test happened to run first, the flaky one saw euros.

```bash
go test -shuffle=on ./...
```

`-shuffle=on` runs tests in a random order and prints the seed, so a hidden dependency like this fails reliably and can be replayed. Go's testing package is small and has no framework to learn; the skill is in keeping tests isolated, readable and fast. This lesson covers how.

## The basics

A test is a function named `TestXxx` taking a `*testing.T`, in a file ending in `_test.go`:

```go
func TestDiscount(t *testing.T) {
	got, err := Discount(100, "SAVE10")
	if err != nil {
		t.Fatal(err) // fail and stop this test
	}
	if got != 90 {
		t.Errorf("Discount(100, %q) = %v, want 90", "SAVE10", got) // fail and continue
	}
}
```

```bash
go test ./...                    # everything
go test -run 'TestDiscount' -v   # one test, verbose
go test -race -count=1 ./...     # race detector, skip the result cache
```

There's no assertion library in the standard library, on purpose: `if got != want { t.Errorf(...) }` is plain Go, and the failure message is whatever you need it to be. A good message says what was called, what came back, and what was expected. For comparing structs and slices, `github.com/google/go-cmp/cmp.Diff` prints a readable diff; `testify` is the popular shortcut if your team prefers assertions.

Tests in `package foo` can reach unexported code. Tests in `package foo_test` see only the public API, like a real user; use that for most tests of a library's behaviour.

## Table-driven tests and subtests

The idiomatic shape is a slice of cases and one loop:

```go
func TestDiscount(t *testing.T) {
	tests := []struct {
		name    string
		amount  float64
		code    string
		want    float64
		wantErr bool
	}{
		{"no code", 100, "", 100, false},
		{"ten percent", 100, "SAVE10", 90, false},
		{"unknown code", 100, "BOGUS", 0, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			got, err := Discount(tt.amount, tt.code)
			if (err != nil) != tt.wantErr {
				t.Fatalf("err = %v, wantErr %v", err, tt.wantErr)
			}
			if got != tt.want {
				t.Errorf("Discount(%v, %q) = %v, want %v", tt.amount, tt.code, got, tt.want)
			}
		})
	}
}
```

Adding a case is one line. `t.Run` makes each case a **subtest** with its own name and result, runnable on its own with `-run 'TestDiscount/ten_percent'`. Since Go 1.22, the loop variable `tt` is fresh on each iteration, so parallel subtests capture the right case without the old `tt := tt` line.

![Flowchart: TestDiscount loops over a table of cases and calls t.Run for each, creating subtests named no code, ten percent and unknown code that run in parallel and pass or fail separately](/diagrams/go/testing-strategies.svg)

## Helpers and cleanup

```go
func newTestStore(t *testing.T) *Store {
	t.Helper() // failures report the caller's line, not this one
	s, err := Open(filepath.Join(t.TempDir(), "data.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() }) // runs after the test, even if it fails
	return s
}
```

| Helper | What it gives you |
|---|---|
| `t.Helper()` | Failures point at the line that called the helper. |
| `t.Cleanup(fn)` | Teardown that always runs, in reverse order of registration. |
| `t.TempDir()` | A unique directory, deleted when the test ends. |
| `t.Setenv(k, v)` | Sets a variable and restores it afterwards. Can't be combined with `t.Parallel`. |
| `t.Chdir(dir)` (Go 1.24) | Changes directory for the test and changes back. Also not parallel-safe. |
| `t.Context()` (Go 1.24) | A context cancelled just before cleanup runs: pass it to anything the test starts. |
| `t.Output()` (Go 1.25) | An `io.Writer` whose output is attributed to this test, for logs from code under test. |
| `t.Attr(k, v)` (Go 1.25) | Attaches a key–value attribute to the test's result, for CI tooling. |
| `t.ArtifactDir()` (Go 1.26) | A directory for files worth keeping, such as screenshots or dumps, kept when run with `-artifacts`. |

Input files go in a `testdata/` directory, which the `go` tool ignores when building. For setup shared by a whole package, such as starting a database container once, use `TestMain`:

```go
func TestMain(m *testing.M) {
	stop := startDatabase()
	code := m.Run()
	stop()
	os.Exit(code)
}
```

## Isolation

Each test creates its own state and doesn't depend on any other test or on the order they run in. That means no package-level variables that tests modify, no shared files outside `t.TempDir()`, and no reliance on the clock or the network. `-shuffle=on` catches order dependencies; `-count=10` repeats tests to shake out flakiness; `-race` catches data races, which make tests flaky in the worst way.

When code depends on something slow or external, put a small interface in front of it, defined where it's used (see [interfaces](/learn/go/interfaces)), and pass a fake in tests. Prefer simple hand-written fakes over mocking frameworks: a fake is just a struct with the methods you need.

Time is the other common source of flakiness. Code with timeouts, retries and tickers can be tested quickly and reliably with `testing/synctest`, covered in the [advanced testing lesson](/learn/go/advanced-testing).

## Parallel tests

`t.Parallel()` lets tests within one package run at the same time, up to `-parallel` (default `GOMAXPROCS`). Different packages already run in parallel as separate processes. Parallel tests finish faster and also expose shared state that serial tests hide.

## Coverage

```bash
go test -cover ./...
go test -coverprofile=c.out ./... && go tool cover -html=c.out
```

Coverage shows which lines ran, not whether they were checked. Use it to find untested branches, especially error paths, rather than as a target number. Since Go 1.20, `go build -cover` also builds an instrumented binary, so you can measure coverage from integration tests that run the real program.

## Questions interviewers ask

- **What's a table-driven test?** A slice of input/expected cases checked in one loop, usually with a subtest per case.
- **What's the difference between `t.Error` and `t.Fatal`?** `Error` marks the test failed and continues; `Fatal` also stops the test.
- **What does `t.Helper()` do?** Makes failures inside a helper report the caller's line.
- **How do you find tests that depend on each other?** `go test -shuffle=on`, and remove shared mutable state.
- **What is `t.Cleanup` for?** Teardown that runs after the test and its subtests finish, even on failure.
- **Why is there no assertion library?** Plain `if` checks are ordinary Go with messages you control. `go-cmp` helps for complex values.
- **What does `t.Context()` give you?** A context cancelled when the test ends, so goroutines started by the test stop.
- **Is 100% coverage a good goal?** No. Coverage shows what ran, not what was verified. Use it to find untested branches.
