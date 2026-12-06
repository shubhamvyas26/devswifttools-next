---
title: Context
summary: >-
  context.Context carries cancellation, deadlines and request-scoped values
  through a call chain. How cancellation flows from an HTTP request down to a
  database query, the With functions, cancel causes, and the rules for passing
  context around.
status: published
updated: '2026-12-06'
level: intermediate
---

# Context

A user opens a report page, waits two seconds, gets bored and closes the tab. Your handler doesn't know. It keeps going: a 20-second database query, three calls to other services, then it renders a page for a browser that's gone. Multiply by a few hundred impatient users and your database spends its day answering questions nobody is waiting for.

`context.Context` is how Go tells work that it's no longer wanted. The HTTP server cancels the request's context when the client disconnects. If every function in the chain passes that context along and respects it, the query and the service calls stop too.

![Without context, the user cancels but the API and database keep working. With context, the cancel signal propagates down to the API call and the database query, and they stop.](/diagrams/go-blogs/context-package/diagram-01.svg)

## What a context carries

A `Context` carries three things down a call chain:

- **A cancellation signal**: `ctx.Done()` is a channel that closes when the work should stop.
- **A deadline**: `ctx.Deadline()` says when it will be cancelled automatically, if ever.
- **Request-scoped values**: a request ID or an authenticated user, read with `ctx.Value(key)`.

After `Done` closes, `ctx.Err()` says why: `context.Canceled` or `context.DeadlineExceeded`.

## Pass it as the first argument

The convention is fixed, and linters check it: a function that does I/O or might take a while takes a `ctx context.Context` as its first parameter.

```go
func (s *Store) Report(ctx context.Context, userID string) (*Report, error) {
	rows, err := s.db.QueryContext(ctx, reportSQL, userID)
	if err != nil {
		return nil, fmt.Errorf("report query: %w", err)
	}
	defer rows.Close()
	// ...
}
```

Don't store a context in a struct, and don't pass `nil`. If you truly have no context yet, as in `main` or a test, start from `context.Background()`. In tests, use `t.Context()` (Go 1.24), which is cancelled when the test finishes, so anything the test started gets told to stop.

In an HTTP handler, the context comes with the request:

```go
func (h *Handler) report(w http.ResponseWriter, r *http.Request) {
	rep, err := h.store.Report(r.Context(), userID(r))
	// ...
}
```

![A request arrives, the handler gets r.Context(), adds a timeout, and passes it down to each call, which checks it at every step.](/diagrams/go-blogs/context-package/diagram-03.svg)

## Deriving contexts

Contexts form a tree. You never change one; you derive a child that adds something, and cancelling a parent cancels all of its children.

```go
ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
defer cancel()

profile, err := fetchProfile(ctx, id) // gets at most 3 s, less if the client leaves first
```

| Function | The child is cancelled when |
|---|---|
| `WithCancel(parent)` | you call `cancel()`, or the parent is cancelled |
| `WithTimeout(parent, d)` | `d` passes, or the above |
| `WithDeadline(parent, t)` | the clock reaches `t`, or the above |
| `WithCancelCause(parent)` | you call `cancel(err)`; `context.Cause(ctx)` returns `err` |
| `WithoutCancel(parent)` | never; it keeps the parent's values but not its cancellation |

Always call the `cancel` function, normally with `defer` right after you create the context. It releases the timer and the child's registration with its parent. Forgetting it leaks those until the parent is done, and `go vet` warns when a cancel function is dropped.

A child can only shorten its parent's deadline, never extend it. `WithTimeout` for 10 s under a parent with 2 s left still ends in 2 s.

## Saying why it was cancelled

`ctx.Err()` only says "canceled" or "deadline exceeded". When you need the reason, use a cause (Go 1.20 and 1.21):

```go
ctx, cancel := context.WithCancelCause(parent)
// later, somewhere that knows why:
cancel(fmt.Errorf("upstream %s failed: %w", name, err))

// anywhere downstream:
if errors.Is(context.Cause(ctx), ErrQuotaExceeded) { ... }
```

`WithTimeoutCause` and `WithDeadlineCause` attach a cause to the automatic expiry too. Since Go 1.26, `signal.NotifyContext` cancels with a cause that names the signal, so a graceful shutdown can log that it stopped because of `SIGTERM`.

## Respecting cancellation in your own code

Library calls such as `QueryContext` and `http.NewRequestWithContext` watch the context for you. In your own loops and goroutines, check it yourself:

```go
for _, item := range items {
	if err := ctx.Err(); err != nil {
		return err // stop between items
	}
	process(item)
}
```

And whenever a goroutine blocks on a channel, give it a way out:

```go
select {
case out <- result:
case <-ctx.Done():
	return ctx.Err()
}
```

Without that `ctx.Done()` case, a goroutine whose reader has gone away blocks forever. That's the most common [goroutine leak](/learn/go/goroutine-leaks).

`context.AfterFunc` (Go 1.21) runs a function when a context is cancelled, for code that can't sit in a `select`, such as closing a connection to unblock a read.

## Work that must outlive the request

Sometimes a handler starts work that should finish even after the response is sent, such as writing an audit log. If that work uses `r.Context()`, it's cancelled the moment the handler returns. `context.WithoutCancel(r.Context())` (Go 1.21) keeps the request's values (trace ID, user) but drops its cancellation. Give the result its own timeout so the work can't run forever.

## Values: use sparingly

`context.WithValue` attaches a key and value, and the context carries it down the tree:

```go
type ctxKey struct{}

func WithRequestID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, ctxKey{}, id)
}

func RequestID(ctx context.Context) string {
	id, _ := ctx.Value(ctxKey{}).(string)
	return id
}
```

Use an unexported key type, as here, so no other package can collide with or overwrite your key. Wrap access in small functions so the type assertion lives in one place.

Values are for request-scoped data that crosses API boundaries without being part of them: request and trace IDs, the authenticated user, a logger. They're not for passing a function's real inputs. A database handle or a config option hidden in a context is a parameter nobody can see in the signature.

## Questions interviewers ask

- **What is `context.Context` for?** Carrying cancellation, deadlines and request-scoped values across API boundaries and goroutines.
- **Why must you call the cancel function?** To release the context's resources (timers, its link to the parent) as soon as the work is done.
- **What happens to children when a parent context is cancelled?** They're all cancelled too. Cancellation flows down the tree, never up.
- **Can a child context have a later deadline than its parent?** No. The earlier deadline wins.
- **How do you get the reason a context was cancelled?** `context.Cause(ctx)`, with `WithCancelCause` or the `...Cause` variants.
- **When is `WithValue` appropriate?** For request-scoped metadata like trace IDs, with an unexported key type. Not for optional parameters.
- **How do you keep work running after a request ends?** Derive with `context.WithoutCancel`, and give it its own timeout.
