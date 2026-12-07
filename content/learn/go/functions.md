---
title: Functions
summary: >-
  Multiple results, named results, variadic parameters, functions as
  values, closures that keep state, and defer: when it runs, in what order,
  and why it doesn't belong in a long loop.
status: published
updated: '2026-12-06'
level: beginner
---

# Functions

An import job processes 20,000 files and crashes halfway with `too many open files`. Every file is closed, or so it looks:

```go
func importAll(paths []string) error {
	for _, p := range paths {
		f, err := os.Open(p)
		if err != nil {
			return err
		}
		defer f.Close() // runs when importAll returns, not at the end of this iteration
		if err := load(f); err != nil {
			return err
		}
	}
	return nil
}
```

`defer` runs when the surrounding *function* returns. In a loop, every file stays open until the whole import finishes. Moving the loop body into its own function fixes it, and that's a good summary of functions in Go: they're small, they're values, and knowing exactly when each part runs matters.

## Declaring functions

```go
func divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, errors.New("division by zero")
	}
	return a / b, nil
}
```

Parameters of the same type can share it (`a, b float64`). Results come after the parameters, in parentheses when there's more than one. Arguments are always passed by value: the function gets a copy, so to change the caller's data you pass a pointer, or a slice or map that already points at shared data. The [pointers lesson](/learn/go/pointers) covers this.

## Multiple results

Returning several values is ordinary in Go, and the `value, err` pair is how functions report failure:

```go
q, err := divide(10, 4)
if err != nil {
	return err
}
```

Use `_` for a result you don't need: `_, err := divide(1, 0)`. The [error handling lesson](/learn/go/error-handling) is all about that second value.

## Named results

Results can have names. They start at their zero value, and a bare `return` returns them:

```go
func minMax(nums []int) (lo, hi int) {
	lo, hi = nums[0], nums[0]
	for _, n := range nums {
		lo, hi = min(lo, n), max(hi, n)
	}
	return
}
```

Names document what two results of the same type mean. Bare returns, though, get hard to follow in anything longer than a few lines; in a long function, write `return lo, hi`. The one place named results are needed is when a deferred function has to change the result, shown below.

## Variadic functions

A final parameter `...T` accepts any number of arguments, and inside the function it's a `[]T`:

```go
func sum(nums ...int) int {
	total := 0
	for _, n := range nums {
		total += n
	}
	return total
}

sum()           // 0
sum(1, 2, 3)    // 6
sum(scores...)  // spread an existing slice
```

`fmt.Println` and `append` are variadic. When you spread a slice with `...`, the function receives that same slice, not a copy, so a variadic function that writes to its parameter changes your slice.

## Functions are values

A function can be stored in a variable, passed as an argument, returned, or kept in a map:

```go
square := func(n int) int { return n * n } // function literal

func apply(f func(int) int, v int) int { return f(v) }

apply(square, 5) // 25

handlers := map[string]func(){
	"start": start,
	"stop":  stop,
}
```

Functions that take or return functions are everywhere in Go: `slices.SortFunc`, `http.HandlerFunc`, middleware. Naming a function type makes signatures readable, and a named function type can even have methods, which is exactly how `http.HandlerFunc` turns a plain function into an `http.Handler`:

```go
type HandlerFunc func(ResponseWriter, *Request)

func (f HandlerFunc) ServeHTTP(w ResponseWriter, r *Request) { f(w, r) }
```

## Closures

A function literal can use variables from the function around it. It keeps them alive and shares them, so state survives between calls:

```go
func newCounter() func() int {
	count := 0
	return func() int {
		count++
		return count
	}
}

next := newCounter()
next(), next(), next() // 1 2 3
other := newCounter()
other()                // 1: a separate count
```

Each call to `newCounter` creates a new `count`. Closures capture variables, not values: if the outer code changes the variable later, the closure sees the change. That's what used to bite goroutines started in loops before Go 1.22.

## defer

`defer` schedules a call to run when the surrounding function returns, however it returns: normally, through an early `return`, or during a panic. Deferred calls run last in, first out:

```go
func copyFile(dst, src string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()

	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer out.Close() // runs first, then in.Close()

	_, err = io.Copy(out, in)
	return err
}
```

![Diagram: copyFile defers in.Close() after opening the source and out.Close() after creating the destination; the deferred calls sit on a stack, so when the function returns out.Close() runs first and in.Close() second](/diagrams/go/functions.svg)

Put the `defer` right after the thing you need to clean up succeeds. The open and the close then sit together, and no later `return` can skip the cleanup.

Three rules cover the surprises:

- **It runs at function exit, not block exit.** In a loop, wrap the body in a function so each iteration cleans up:

  ```go
  for _, p := range paths {
  	if err := importOne(p); err != nil { // importOne opens, defers Close, loads
  		return err
  	}
  }
  ```

- **Arguments are evaluated immediately.** `defer fmt.Println(x)` prints `x` as it was when the `defer` line ran. To use the value at exit, defer a closure: `defer func() { fmt.Println(x) }()`.
- **A deferred closure can change named results.** That's how you report an error from `Close` without losing the main one: `defer func() { err = errors.Join(err, f.Close()) }()`.

Since Go 1.14, `defer` costs almost nothing in the common case, so there's no performance reason to avoid it.

## Recursion

A function can call itself. Go doesn't optimise tail calls, but goroutine stacks grow as needed (up to 1 GB on 64-bit systems by default), so deep recursion works until it hits that limit. For depth that depends on untrusted input, such as nested JSON, prefer a loop with your own stack, or cap the depth.

## Questions interviewers ask

- **Does Go pass arguments by value or by reference?** By value, always. Pointers, slices and maps share data because the copied value points at it.
- **When does a deferred call run?** When the surrounding function returns, including on panic, in last-in, first-out order.
- **Why is `defer` in a loop a problem?** Nothing is cleaned up until the function returns, so resources pile up. Move the body into a function.
- **When are a deferred call's arguments evaluated?** When the `defer` statement runs, not when the call runs.
- **What is a closure?** A function literal that captures variables from its surroundings and keeps them alive between calls.
- **Why use named results?** To document the results, and so a deferred function can modify them.
- **How do you pass a slice to a variadic function?** `f(s...)`. The function receives the same slice, not a copy.
