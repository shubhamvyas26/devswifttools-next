---
title: Advanced functions
summary: >-
  What a closure really captures and what it costs, composing functions into
  middleware chains, method values, and the three defer rules, including
  how to stop a deferred Close from swallowing a write error.
status: published
updated: '2026-12-06'
level: intermediate
---

# Advanced functions

A report generator writes a file, returns `nil`, and the file on disk is half empty. The code looked careful:

```go
func save(path string, data []byte) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = f.Write(data)
	return err
}
```

On many file systems, especially network ones, a write can succeed into a buffer and the real failure, such as a full disk, only shows up when the file is closed. `defer f.Close()` throws that error away. The fix needs two things from this lesson: named results, and a deferred closure that can change them.

## Closures capture variables, not values

A function literal can see every variable visible where it's *written*, not where it's called. That's lexical scoping, and a function value that keeps those variables alive is a closure:

```go
func makeMultiplier(factor int) func(int) int {
	return func(n int) int { return n * factor }
}

double, triple := makeMultiplier(2), makeMultiplier(3)
double(5), triple(5) // 10 15: each closure has its own factor
```

![Diagram: makeMultiplier is called twice; double is a function value pointing at its own captured factor, 2, and triple at its own factor, 3; because the closures outlive the call, each factor moves to the heap](/diagrams/go/advanced-functions.svg)

The closure holds the variable itself, not a snapshot. If the outer code changes the variable later, the closure sees the new value. When a closure outlives the function that created it, the variables it captured must outlive it too, so the compiler moves them to the heap: one small allocation per closure. When the closure doesn't escape, or the compiler inlines the whole thing, there's no extra cost at all. `go build -gcflags=-m` shows which happened.

A function value's zero value is `nil`, and calling a nil function panics. Function values can only be compared with `nil`, not with each other.

## Composing functions

Because functions are values, you can build bigger behaviour out of small pieces. HTTP middleware is the everyday example: each layer takes a handler and returns a new handler that wraps it.

```go
type Middleware func(http.Handler) http.Handler

func Chain(h http.Handler, ms ...Middleware) http.Handler {
	for i := len(ms) - 1; i >= 0; i-- { // wrap from the inside out
		h = ms[i](h)
	}
	return h
}

handler := Chain(api, logging, auth, rateLimit)
// a request passes through logging, then auth, then rateLimit, then api
```

The same idea works for any pipeline of transformations:

```go
type Transform func(string) string

func compose(fs ...Transform) Transform {
	return func(s string) string {
		for _, f := range fs {
			s = f(s)
		}
		return s
	}
}

clean := compose(strings.TrimSpace, strings.ToLower)
clean("  ASHA ") // "asha"
```

Callbacks are the other common shape: a function you hand over to be called later, such as a comparator for `slices.SortFunc`, a visitor for `filepath.WalkDir`, or the function `time.AfterFunc` runs.

## Method values

`obj.Method` without the call is a function value bound to `obj`:

```go
var b strings.Builder
write := b.WriteString // remembers &b
write("hello, ")
write("world")
b.String() // "hello, world"
```

This is handy for passing a method as a callback: `http.HandleFunc("/users", s.listUsers)` hands over a function that already knows its server `s`.

## The three defer rules

Every `defer` puzzle comes down to three rules:

1. **Arguments are evaluated when the `defer` statement runs**, not when the deferred call does.
2. **Deferred calls run last in, first out.**
3. **A deferred closure runs after `return` has set the results**, and can change named results.

```go
func rules() (result int) {
	x := 1
	defer fmt.Println("deferred arg:", x) // rule 1: prints 1
	x = 2

	for i := 0; i < 3; i++ {
		defer fmt.Print(i, " ") // rule 2: prints 2 1 0
	}

	defer func() { result *= 2 }() // rule 3: 21 becomes 42
	return 21
}
```

Rule 3 is what fixes the opening bug. Name the error result, and let the deferred close report its error unless an earlier one already happened:

```go
func save(path string, data []byte) (err error) {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer func() {
		if cerr := f.Close(); err == nil {
			err = cerr
		}
	}()
	_, err = f.Write(data)
	return err
}
```

`errors.Join(err, f.Close())` in the deferred closure is a shorter version that keeps both errors when both happen. For files where you need to know the data reached the disk, call `f.Sync()` before closing.

### What defer costs

Since Go 1.14 the compiler turns most defers into plain code at each return point ("open-coded defers"), so they cost about as much as a direct call. The exception is a `defer` inside a loop: it can't be open-coded, and nothing it defers runs until the function returns. Move the loop body into its own function.

## Variadic calls and recursion, under the hood

For `f(1, 2, 3)` on a variadic `f`, the compiler builds a temporary slice, usually on the stack. For `f(xs...)`, it passes your slice directly, with no copy, so the callee can modify your elements. Calling with no arguments passes a nil slice.

Go doesn't eliminate tail calls, so every recursive call uses a stack frame. Stacks grow automatically, but for deep or hot recursion a loop with an explicit stack is faster and can't run out of stack. For recursion that repeats the same sub-problems, cache the results (memoise) in a map.

## Questions interviewers ask

- **What does a closure capture?** The variables themselves, by reference. Later changes to them are visible inside the closure.
- **Do closures allocate?** Only when they escape and capture variables that must outlive their function. Otherwise they're free.
- **When are a deferred call's arguments evaluated?** When the `defer` statement executes.
- **In what order do deferred calls run?** Last in, first out.
- **How can a deferred function change a return value?** Through a named result: it runs after `return` sets the result and can overwrite it.
- **Why can `defer f.Close()` lose data?** A write can fail only at close time, and a bare deferred `Close` discards that error.
- **What is a method value?** `obj.Method` used without calling it: a function value bound to that receiver.
- **Does Go optimise tail calls?** No. Use a loop for deep recursion.
