---
title: Cancellation with context
summary: >-
  How Go's context carries deadlines and cancellation through a request,
  stopping database queries and HTTP calls when the client goes away,
  context trees, causes, and the rules for using context well.
status: published
updated: '2026-12-11'
level: intermediate
---

# Cancellation with context

Users of a reporting page click "Generate", wait a few seconds, give up and click again. Each click starts a 40-second database query. The users have long gone, but the queries keep running, and on a busy morning the database is running 300 abandoned reports and everything else slows down.

The server knew each client had disconnected: Go's HTTP server cancels the request's context the moment the connection closes. The handler just never passed that context to the database call. **Context** is how cancellation and deadlines travel through a Go program, and it only works if every call along the way takes it.

## A client gives up, the work stops

![Sequence diagram: the client sends GET /report; the handler calls QueryContext with ctx and a slow query; the client closes the connection; the request context is cancelled so the query is cancelled; the database returns context canceled](/diagrams/con-ctx/flow.svg)

```go
func report(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	rows, err := db.QueryContext(ctx, reportSQL, r.URL.Query().Get("month"))
	if errors.Is(err, context.Canceled) {
		return // client left; nothing to send
	}
	// ...
}
```

`database/sql`, `net/http`, gRPC and almost every serious Go library accept a `context.Context` as their first argument. Pass it, and a cancelled request cancels the query on the database server, closes the outgoing HTTP connection, and wakes up anything waiting.

## Context trees

![Flowchart: the request context, cancelled when the client disconnects, has a child WithTimeout of 2 seconds, which is used by a database query via QueryContext and an HTTP call via req.WithContext; a background goroutine selects on ctx.Done of the request context. Cancelling a parent cancels its children](/diagrams/con-ctx/tree.svg)

Contexts form a tree. `WithCancel`, `WithTimeout` and `WithDeadline` create a child that's cancelled when its parent is, or earlier. Cancelling a child never affects the parent. So a 2-second timeout for one dependency sits inside the request's overall deadline, and a client disconnect cancels everything under it.

Your own goroutines and loops must check for cancellation:

```go
for {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case job := <-jobs:
		handle(ctx, job)
	}
}
```

Newer additions worth knowing:

- `context.WithCancelCause` and `context.Cause(ctx)` (Go 1.20) record *why* something was cancelled, which makes logs far more useful than "context canceled".
- `context.WithoutCancel` (Go 1.21) keeps values but drops cancellation, for work that must finish after the response, such as writing an audit log.
- `context.AfterFunc` (Go 1.21) runs cleanup when a context is cancelled.

## Rules for using context

- **First parameter, named `ctx`**, on every function that does I/O or may block.
- **Don't store it in a struct.** Pass it per call, so each call has the right deadline.
- **Always call `cancel`**, usually with `defer`, or the timer and child context leak until the parent ends.
- **Never pass `nil`.** Use `context.Background()` at the top of `main` and in tests, and `context.TODO()` where you haven't wired one yet.
- **Values are for request-scoped data** that crosses API boundaries: trace IDs, the authenticated user. Not for optional parameters, and use an unexported key type to avoid collisions.
- **Set deadlines at the edge.** Each inbound request gets an overall deadline, and outgoing calls get shorter ones. gRPC sends the remaining deadline along to the next service automatically.

## Questions interviewers ask

- **What is `context.Context` for?** Carrying cancellation, deadlines and request-scoped values across API boundaries and goroutines.
- **What happens when a parent context is cancelled?** All its children are cancelled. Children never cancel the parent.
- **Why must you call the cancel function?** To release the context's resources, such as its timer, as soon as the work is done.
- **How does a goroutine notice cancellation?** By selecting on `ctx.Done()` and returning `ctx.Err()`.
- **What does the HTTP server do with the request context?** Cancels it when the client disconnects or the handler returns.
- **Should you put a context in a struct?** No. Pass it explicitly as the first argument of each call.
