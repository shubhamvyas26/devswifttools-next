---
title: Advanced testing
summary: >-
  Beyond unit tests: fakes versus mocks, HTTP and database tests, golden
  files, fuzzing, the race detector, deterministic time with
  testing/synctest, and where load, soak and chaos tests fit in the test
  pyramid.
status: published
updated: '2026-12-06'
level: advanced
---

# Advanced testing

A retry function waits 1, 2 and then 4 seconds between attempts. Its test checks that it gives up after four tries, and it really sleeps: seven seconds per run. Someone cuts the delays in the test to a millisecond, and now the test fails one run in fifty on a busy CI machine, because a millisecond sleep and a goroutine racing it don't always finish in the order the test assumed.

Real time makes tests slow, flaky, or both. Since Go 1.25, `testing/synctest` runs the test inside a "bubble" with a fake clock that jumps forward whenever every goroutine in it is blocked:

```go
func TestRetryBacksOff(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		start := time.Now()
		calls := 0
		err := retry(t.Context(), 4, func() error { calls++; return errTemp })

		if calls != 4 || err != errTemp {
			t.Fatalf("calls=%d err=%v", calls, err)
		}
		if got := time.Since(start); got != 7*time.Second {
			t.Fatalf("waited %v, want 7s", got)
		}
	})
}
```

The test checks exactly seven seconds of waiting and finishes in microseconds, every time. This lesson covers synctest and the other tools that go past plain unit tests.

## The test pyramid

| Layer | Count | Speed | What it checks |
|---|---|---|---|
| Unit | Many | Milliseconds | One function or type, dependencies faked |
| Integration | Fewer | Seconds | Real database, real HTTP, in containers |
| End to end | Very few | Minutes | The deployed system through its public interface |

Most bugs should be caught at the bottom, where tests are cheap and precise. Keep end-to-end tests for the critical user journeys: they give the most confidence and break the most often.

![Diagram: the test pyramid has very few end-to-end tests that take minutes at the top, fewer integration tests with real databases taking seconds in the middle, and many unit tests taking milliseconds at the bottom](/diagrams/go/advanced-testing.svg)

## Test doubles

Code that talks to a database, the network or the clock depends on a small interface, defined by the consumer, and tests pass in a substitute:

```go
type UserStore interface {
	Get(ctx context.Context, id string) (User, error)
}

type fakeStore struct{ users map[string]User }

func (f fakeStore) Get(_ context.Context, id string) (User, error) {
	u, ok := f.users[id]
	if !ok {
		return User{}, ErrNotFound
	}
	return u, nil
}

svc := NewService(fakeStore{users: map[string]User{"1": {Name: "Asha"}}})
```

| Double | What it is | When |
|---|---|---|
| **Stub** | Returns canned answers | Forcing one path, such as an error |
| **Fake** | A simple working implementation (a map instead of a database) | The default: robust and readable |
| **Mock** | Also checks how it was called: methods, arguments, counts | When the call itself is the behaviour, such as "sent exactly one email" |

Mocks (`go.uber.org/mock`, `testify/mock`, `mockery`) are useful in small doses. Overused, they tie tests to the implementation: every refactor breaks tests that never caught a bug.

## HTTP

```go
// testing a handler, no network
req := httptest.NewRequest(http.MethodGet, "/health", nil)
rec := httptest.NewRecorder()
healthHandler(rec, req)
if rec.Code != http.StatusOK {
	t.Fatalf("status = %d", rec.Code)
}

// testing a client against a real server (Go 1.27: in-memory network)
srv := httptest.NewTestServer(t, handler)
resp, err := srv.Client().Get(srv.URL + "/health")
```

`httptest.NewServer` starts a real server on a local port. Go 1.27's `httptest.NewTestServer` takes the test, closes itself at the end, and uses an in-memory network by default, which also works inside a synctest bubble.

## Databases

Test against the real engine, not an imitation: SQL dialects differ in exactly the places bugs hide. `testcontainers-go` starts a database in Docker from the test itself. Isolate tests by running each in a transaction rolled back at the end, or in a fresh schema. Keep these out of the default fast run with a build tag (`//go:build integration`) or `if testing.Short() { t.Skip() }`.

## Golden files

For large outputs, such as rendered templates, generated code or a CLI's report, compare against a file stored in `testdata/` and regenerate it on purpose with a flag:

```go
var update = flag.Bool("update", false, "rewrite golden files")

func TestRender(t *testing.T) {
	got := render(input)
	golden := filepath.Join("testdata", "report.golden")
	if *update {
		os.WriteFile(golden, got, 0o644)
	}
	want, _ := os.ReadFile(golden)
	if !bytes.Equal(got, want) {
		t.Errorf("output differs from %s; run go test -update and review the diff", golden)
	}
}
```

Review golden-file diffs in code review like any other change.

## Fuzzing

A fuzz test states a property and lets Go generate inputs:

```go
func FuzzRoundTrip(f *testing.F) {
	f.Add("hello")            // seed corpus
	f.Fuzz(func(t *testing.T, s string) {
		got, err := Decode(Encode(s))
		if err != nil || got != s {
			t.Fatalf("round trip %q: got %q, %v", s, got, err)
		}
	})
}
```

```bash
go test -fuzz=FuzzRoundTrip -fuzztime=60s
```

The engine mutates inputs, keeps the ones that reach new code, and saves any input that fails under `testdata/fuzz/`, where it runs as an ordinary test from then on. Without `-fuzz`, only the seeds and saved failures run, so fuzz tests are cheap in CI. Good targets: parsers, decoders, and anything that should round-trip. Good properties: "never panics", "decode(encode(x)) == x", "sorting twice changes nothing".

## The race detector

`go test -race` instruments every memory access and reports a data race with both goroutines' stacks. It's roughly 5–10 times slower and uses more memory, so it belongs in tests and CI, not production. It only finds races on paths that actually run, so pair it with tests that exercise concurrency, and `-count` to repeat them.

## synctest in more detail

Inside `synctest.Test`, goroutines started by the test belong to the bubble, and `time` uses the bubble's fake clock. Time advances only when every goroutine in the bubble is **durably blocked**: on a channel, a `select`, a `sync.WaitGroup`, `time.Sleep`. `synctest.Wait()` blocks until that happens, so you can check state after background goroutines have done everything they can:

```go
synctest.Test(t, func(t *testing.T) {
	c := NewCache(time.Minute) // entries live one minute
	c.Set("k", "v")
	time.Sleep(61 * time.Second) // instant
	synctest.Wait()              // let the expiry goroutine run
	if _, ok := c.Get("k"); ok {
		t.Fatal("entry should have expired")
	}
})
```

Go 1.27 adds `synctest.Sleep`, which sleeps and then waits in one call. Real network I/O and system calls don't count as durably blocked, which is why the in-memory `NewTestServer` matters.

## Beyond correctness

| Test | Question it answers | Tools |
|---|---|---|
| **Load** | Does it meet latency and error targets at expected load? | k6, vegeta, wrk |
| **Stress** | Where does it break, and how? | Same tools, pushed further; `go test -count=1000` for flaky tests |
| **Soak** | Does it leak over hours or days? | Moderate load for a long time, watching memory and goroutines |
| **Chaos** | Does it degrade gracefully when parts fail? | Chaos Mesh, Toxiproxy: kill pods, add latency, drop packets |
| **Contract** | Does the provider's API still match what consumers use? | Pact |

## Questions interviewers ask

- **Fake or mock?** Prefer fakes; use mocks only when the interaction itself is what you're testing.
- **How do you test an HTTP handler without a network?** `httptest.NewRecorder` and `httptest.NewRequest`, calling the handler directly.
- **How do you test code with timeouts and sleeps quickly?** `testing/synctest`: a fake clock that advances when all goroutines are blocked.
- **What does fuzzing do with a failing input?** Saves it under `testdata/fuzz/`, where it becomes a regression test.
- **What can't the race detector find?** Races on code paths that didn't run during the test.
- **What is a golden file?** Expected output stored in `testdata/`, compared against and regenerated with a flag.
- **Why test against a real database?** Imitations miss dialect and behaviour differences, which is where bugs hide.
- **What's a soak test for?** Slow leaks and exhaustion that only show over hours.
