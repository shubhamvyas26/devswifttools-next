---
title: Design patterns in Go
summary: >-
  The classic patterns as Go actually writes them: constructors instead of
  factories, functional options, decorators and middleware, strategies as
  function values, repositories and unit of work, state machines, pools
  and range-over-func iterators.
status: published
updated: '2026-12-06'
level: intermediate
---

# Design patterns in Go

A server constructor grows one parameter at a time, as features arrive:

```go
srv := NewServer(":8080", 30*time.Second, logger, true, false, 100)
```

A new team member wants TLS off and compression on, and writes `false, true`. It compiles, because both are `bool`. In production the server comes up with TLS disabled. Nothing about the call says which `bool` is which.

Go's answer is **functional options**, the most Go-specific pattern there is:

```go
srv := NewServer(":8080", WithTLS(cfg), WithCompression())
```

Many classic design patterns shrink in Go, because functions are values and interfaces are satisfied implicitly. Some become a single function type; a few need a name only so you can talk about them. This lesson is the tour.

## Functional options

```go
type Server struct {
	addr    string
	timeout time.Duration
	logger  *slog.Logger
}

type Option func(*Server)

func WithTimeout(d time.Duration) Option { return func(s *Server) { s.timeout = d } }
func WithLogger(l *slog.Logger) Option   { return func(s *Server) { s.logger = l } }

func NewServer(addr string, opts ...Option) *Server {
	s := &Server{addr: addr, timeout: 30 * time.Second, logger: slog.Default()} // defaults
	for _, opt := range opts {
		opt(s)
	}
	return s
}

srv := NewServer(":8080", WithTimeout(5*time.Second))
```

Required arguments stay positional; everything optional has a default and a name at the call site; adding an option later breaks no caller. For configuration with many fields that are mostly set together, a plain `Config` struct is the simpler alternative.

## Creating things

| Pattern | Go form |
|---|---|
| **Factory** | A constructor function: `func NewServer(cfg Config) (*Server, error)`. Return an error when construction can fail. |
| **Abstract factory** | An interface with creation methods, or a registry like `sql.Register` that maps names to implementations. |
| **Builder** | Chained methods ending in `Build()`, as in query builders; `strings.Builder` for strings. Often functional options do the job. |
| **Singleton** | A package-level value initialised once with `sync.OnceValue`. Use sparingly: it's global state, and tests can't replace it. Prefer passing the value in. |

## Wrapping things

| Pattern | Go form |
|---|---|
| **Adapter** | A small type or function type that makes one interface fit another. `http.HandlerFunc` turns a plain function into an `http.Handler`. |
| **Decorator** | A type that implements an interface by wrapping another implementation of it: `bufio.NewReader(r)`, `gzip.NewWriter(w)`. |
| **Proxy** | Same interface plus caching, lazy loading, access control or remote calls. `httputil.ReverseProxy`. |
| **Middleware / chain of responsibility** | `func(http.Handler) http.Handler`, or gRPC interceptors. Each link can handle the request or call `next`. |

A decorator that logs every outgoing HTTP call:

```go
type loggingTransport struct{ next http.RoundTripper }

func (t loggingTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	start := time.Now()
	resp, err := t.next.RoundTrip(r)
	slog.Info("http", "url", r.URL.String(), "took", time.Since(start), "err", err)
	return resp, err
}

client := &http.Client{Transport: loggingTransport{next: http.DefaultTransport}}
```

The code using `client` doesn't know or care. That's the decorator's whole point, and in Go it's an ordinary struct.

![Flowchart: the caller reads from a bufio.Reader, which wraps a gzip.Reader, which wraps an os.File; each one is an io.Reader that calls Read on the one inside it, adding buffering and decompression along the way](/diagrams/go/design-patterns.svg)

## Behaviour as a value

| Pattern | Go form |
|---|---|
| **Strategy** | Pass a function or a small interface: `slices.SortFunc(s, cmp)`. |
| **Command** | A `func(ctx context.Context) error` put on a queue, or a struct with an `Execute` method when it must be serialised. |
| **Observer** | A slice of callbacks, or channels to subscribers. Across services, it becomes pub/sub ([messaging](/learn/go/messaging)). |
| **Visitor** | A type switch over an interface, or a walk function with a callback, as in `ast.Inspect`. |

## Data access

**Repository** hides storage behind a collection-like interface, defined by the business code that uses it:

```go
type UserRepo interface {
	Get(ctx context.Context, id string) (User, error)
	Save(ctx context.Context, u User) error
}
```

SQL stays out of business logic, and tests use an in-memory fake.

**Unit of work** groups several repository calls into one transaction. In Go it's usually a function that runs a callback inside a transaction:

```go
func (s *Store) InTx(ctx context.Context, fn func(r Repos) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := fn(s.reposFor(tx)); err != nil {
		return err
	}
	return tx.Commit()
}
```

## State machines

Behaviour that depends on a current state with defined transitions, such as an order going from pending to paid to shipped, is an `iota` enum plus a transition table that rejects illegal moves:

```go
var allowed = map[Status][]Status{
	Pending: {Paid, Cancelled},
	Paid:    {Shipped, Refunded},
}
```

Lexers and parsers use the other Go form: state functions, `type stateFn func(*lexer) stateFn`, where each state returns the next.

## Pools and iterators

**Object pool**: `sync.Pool` for short-lived buffers ([optimisation](/learn/go/optimization)), a buffered channel for a fixed set of expensive objects, and `sql.DB` for connections.

**Iterator**: since Go 1.23, range-over-function iterators let a collection be walked with `for range` without exposing its structure:

```go
func (l *List[T]) All() iter.Seq[T] {
	return func(yield func(T) bool) {
		for n := l.head; n != nil; n = n.next {
			if !yield(n.val) { // the caller's loop hit break
				return
			}
		}
	}
}

for v := range list.All() {
	// ...
}
```

## Questions interviewers ask

- **What are functional options and why use them?** Variadic `Option` functions applied to a struct with defaults: readable call sites, safe defaults, and new options without breaking callers.
- **How is a decorator written in Go?** A type implementing an interface by wrapping another implementation, such as a logging `http.RoundTripper`.
- **How does Go do the strategy pattern?** By passing a function value or a small interface.
- **Why avoid singletons?** They're hidden global state that tests can't replace. Pass dependencies in.
- **What's the repository pattern for?** Keeping storage details out of business logic and making it testable with fakes.
- **How do you implement a unit of work?** A function that begins a transaction, runs a callback with transaction-bound repositories, and commits or rolls back.
- **How do you write a custom iterator in modern Go?** Return an `iter.Seq` function that calls `yield` for each element and stops when it returns false.
