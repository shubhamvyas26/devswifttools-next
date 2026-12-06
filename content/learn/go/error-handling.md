---
title: Error handling in Go
summary: >-
  Errors in Go are ordinary values you return, wrap and inspect. How to add
  context without losing the cause, check what went wrong with errors.Is and
  errors.AsType, and where panic still belongs.
status: published
updated: '2026-12-06'
level: beginner
---

# Error handling in Go

A request fails in production and the log says `error: not found`. Not found where? The user, the order, the config file, a row in some table three calls deep? The error crossed four functions on its way up, and every one of them passed it along without saying what it was doing at the time.

Go makes failure visible: a function that can fail says so in its signature and hands you an `error`. What it can't do is make you add context. That part is on you, and it decides whether an error is a clue or a dead end.

## Errors are values

`error` is an interface with one method:

```go
type error interface {
	Error() string
}
```

Anything with an `Error() string` method is an error. A function that can fail returns one as its last result, and `nil` means it worked:

```go
func parsePort(s string) (int, error) {
	n, err := strconv.Atoi(s)
	if err != nil {
		return 0, fmt.Errorf("parse port %q: %w", s, err)
	}
	if n < 1 || n > 65535 {
		return 0, fmt.Errorf("port %d out of range", n)
	}
	return n, nil
}
```

The caller checks right away:

```go
port, err := parsePort(os.Getenv("PORT"))
if err != nil {
	return err
}
```

Yes, you will write `if err != nil` a lot. The trade is that every place your program can fail is written down where you can see it, and the failure path is ordinary code. Nothing unwinds the stack behind your back, unlike an exception you forgot could be thrown.

Two rules keep this honest. When a function returns an error, treat its other results as garbage unless its docs say otherwise. And never ignore an error by accident: if you really mean to drop one, write `_ = f.Close()` so the next reader knows it was a choice.

## Add context as the error travels up

![An error from os.ReadFile, "no such file", gets wrapped by readConfig, then by loadSettings, then by initApp. errors.Is still finds os.ErrNotExist at the bottom of the chain.](/diagrams/go-blogs/error-handling/diagram-02.svg)

The fix for `error: not found` is to have each layer say what it was trying to do. `fmt.Errorf` with the `%w` verb wraps the error: it builds a new message and keeps a link to the original.

```go
func readConfig(path string) ([]byte, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read config: %w", err)
	}
	return data, nil
}

func initApp() error {
	if _, err := readConfig("/etc/app.yaml"); err != nil {
		return fmt.Errorf("init app: %w", err)
	}
	return nil
}
```

The final message reads like a path through the program:

```text
init app: read config: open /etc/app.yaml: no such file or directory
```

A few habits make these messages good:

- Describe what you were doing, not that it failed. `read config: …` beats `failed to read config: …`, because every layer would otherwise add another "failed to".
- Start lowercase and don't end with punctuation. Messages get joined with `: `, and a capital or a full stop in the middle reads badly.
- Include the values that would help you debug it: the path, the ID, the port. Leave out secrets.
- Don't repeat what the wrapped error already says. `os.ReadFile` already puts the path in its message.

`%v` instead of `%w` produces the same text but cuts the link to the cause. Use `%v` on purpose when the caller shouldn't depend on your internals, for example when a library doesn't want callers matching on which database driver it uses underneath.

## Check what went wrong

Wrapping keeps the cause, so callers can still ask about it. There are two questions: is it this particular error, and is it this kind of error?

### errors.Is: is it this error?

Some errors are fixed values that a package exports, often called sentinel errors: `io.EOF`, `os.ErrNotExist`, `sql.ErrNoRows`. `errors.Is` walks the whole wrapped chain looking for one:

```go
var ErrNotFound = errors.New("not found")

if errors.Is(err, ErrNotFound) {
	http.Error(w, "no such user", http.StatusNotFound)
	return
}
```

Never use `err == ErrNotFound` on an error that might be wrapped; it only compares the outermost layer. And never match on `err.Error()` text: messages change, and your check silently stops working.

### errors.AsType: is it this kind of error?

When the caller needs data from the error, such as which field failed validation, define a type:

```go
type ValidationError struct {
	Field string
	Msg   string
}

func (e *ValidationError) Error() string {
	return e.Field + ": " + e.Msg
}
```

Since Go 1.26, `errors.AsType` finds the first error of that type in the chain and returns it already typed:

```go
if ve, ok := errors.AsType[*ValidationError](err); ok {
	respondBadRequest(w, ve.Field, ve.Msg)
}
```

Older code uses `errors.As`, which needs a variable to fill in:

```go
var ve *ValidationError
if errors.As(err, &ve) {
	respondBadRequest(w, ve.Field, ve.Msg)
}
```

Both walk the same chain. `AsType` is shorter, can't be handed the wrong kind of pointer, and is faster. Use it on Go 1.26 or later.

### Sentinel or type?

| Use a sentinel value | Use an error type |
|---|---|
| The caller only needs to know which case happened | The caller needs details: a field, a status code, a retry delay |
| `io.EOF`, `ErrNotFound`, `ErrClosed` | `*os.PathError`, `*ValidationError`, `*net.OpError` |
| Check with `errors.Is` | Check with `errors.AsType` |

Both become part of your package's API the moment you export them. Callers will write code against them, so export only the errors you're willing to support for years. Everything else can be an unexported error or a plain `fmt.Errorf`.

## Wrapping errors of your own

A custom error type that holds a cause should expose it with an `Unwrap` method, so `errors.Is` and `errors.AsType` can see through it:

```go
type QueryError struct {
	Query string
	Err   error
}

func (e *QueryError) Error() string { return "query " + e.Query + ": " + e.Err.Error() }
func (e *QueryError) Unwrap() error { return e.Err }
```

Without `Unwrap`, the chain stops at `QueryError`, and `errors.Is(err, sql.ErrNoRows)` returns false even when that's exactly what happened.

Watch the receiver. `QueryError` has pointer-receiver methods, so the error is `*QueryError`, and that's the type to return and to ask for. Go 1.27's `go vet` catches a related slip: passing a non-error pointer such as `&e` to a `%w` verb when `e` itself is the error.

## More than one error at once

Sometimes several things fail together: closing three files, or validating five form fields. `errors.Join` (Go 1.20) combines them into one error:

```go
var errs []error
for _, f := range files {
	if err := f.Close(); err != nil {
		errs = append(errs, fmt.Errorf("close %s: %w", f.Name(), err))
	}
}
return errors.Join(errs...) // nil if errs is empty
```

The joined error prints each message on its own line, and `errors.Is` and `errors.AsType` search every branch. `fmt.Errorf` also accepts more than one `%w`, for a single error with two causes.

A common use is a deferred close that shouldn't hide the main error:

```go
func writeReport(path string, data []byte) (err error) {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, f.Close()) }()

	_, err = f.Write(data)
	return err
}
```

If `Write` and `Close` both fail, the caller sees both. If neither fails, `errors.Join(nil, nil)` is `nil`.

## Handle each error once

![At the low level, return a detailed error. In the middle, wrap it with context using %w. At the top, log the full chain once and return a user-friendly message.](/diagrams/go-blogs/error-handling/diagram-03.svg)

An error should be handled exactly once, and "handled" means you did something about it: retried, fell back to a default, logged it and gave up, or answered the user. Passing it up is not handling it.

The classic mistake is logging and returning:

```go
if err != nil {
	log.Printf("load user: %v", err) // logged here…
	return err                        // …and again by every caller
}
```

One failure becomes five log lines, each with part of the story. Instead, let the low levels wrap and return, and log once at the top, in the HTTP handler, the job runner or `main`. There, `log/slog` (Go 1.21) gives you a structured line:

```go
slog.Error("request failed", "path", r.URL.Path, "err", err)
```

The top level is also where internal detail stops. Log the full chain for yourself and send the user something they can act on. A database driver's message tells an attacker more than it tells the user.

## panic is for bugs

`panic` stops normal execution, runs deferred calls on the way up, and crashes the program unless something recovers. It's for situations that mean the program itself is wrong:

- an index out of range, or a nil map write (the runtime panics for you)
- a "can't happen" branch that just happened
- setup that can't continue, such as `regexp.MustCompile` on a pattern hard-coded in your source

It is not for input you didn't like, a missing file or a timed-out request. Those are expected failures, and expected failures are `error` values.

`recover` catches a panic, and only inside a deferred function. Servers use it at the boundary so one bad request doesn't take down the whole process. `net/http` already does this for every handler, and logs the panic and stack. Don't use `panic` and `recover` as `throw` and `catch` inside your own code: the caller can't see it in the signature, which is the very thing Go's errors exist to fix.

## Questions interviewers ask

- **Why does Go return errors instead of throwing exceptions?** So every failure point is visible in the code and the signature, and the error path is ordinary control flow you can read and test.
- **What's the difference between `%w` and `%v` in `fmt.Errorf`?** Both produce the same message. `%w` keeps a link to the cause so `errors.Is` and `errors.AsType` can find it; `%v` cuts the link.
- **When do you use `errors.Is` and when `errors.As` or `errors.AsType`?** `Is` asks "is it this value?", for sentinels. `As`/`AsType` asks "is it this type, and give it to me", when you need fields from it. `AsType` is the generic form added in Go 1.26.
- **Why not compare `err == ErrX` or check `err.Error()`?** `==` misses wrapped errors, and string matching breaks as soon as a message changes.
- **Where should an error be logged?** Once, at the top where it's finally handled. Lower layers wrap and return.
- **When is `panic` right?** For programmer errors and unrecoverable setup, never for expected failures. `recover` belongs at process boundaries such as a request handler.
- **How do you report several failures at once?** `errors.Join`, or several `%w` verbs in one `fmt.Errorf`.
