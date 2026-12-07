---
title: Control structures
summary: >-
  if with a short statement, switch without fallthrough, the one loop
  keyword and its four shapes, range over integers and functions, and the
  labelled break you need when a switch sits inside a loop.
status: published
updated: '2026-12-06'
level: beginner
---

# Control structures

A worker reads messages until it gets a "stop" message. It never stops:

```go
for msg := range messages {
	switch msg.Kind {
	case "stop":
		break // leaves the switch, not the loop
	case "job":
		handle(msg)
	}
}
```

In Go, `break` inside a `switch` (or a `select`) leaves the `switch`. The loop carries on to the next message. The fix is a label: name the loop and break out of it by name. That's one of a handful of small differences from C and Java in Go's control flow. Go has `if`, `switch`, `for`, and that's nearly all of it: no `while`, no `do … while`, no `?:`.

## if

```go
if v, err := strconv.Atoi(input); err != nil {
	fmt.Println("not a number")
} else if v < 0 {
	fmt.Println("negative")
} else {
	fmt.Println("ok", v)
}
// v and err don't exist here
```

No parentheses around the condition, and the braces are required, even for one line. The optional statement before the condition declares variables that exist only inside the `if` and its `else` branches, which keeps helper values from leaking into the rest of the function.

Idiomatic Go keeps the main path unindented: handle the error or the special case first and `return`, rather than nesting the normal path inside an `else`.

```go
if err != nil {
	return err
}
// carry on with the normal case here
```

There's no ternary operator. Write the `if`; it's two more lines and nobody has to decode it.

## switch

```go
switch day {
case "sat", "sun":
	fmt.Println("weekend")
case "fri":
	fmt.Println("almost")
default:
	fmt.Println("weekday")
}
```

Cases are checked top to bottom and the first match runs. There's no automatic fall-through, so no `break` at the end of each case. A case can list several values. The rare time you want to continue into the next case, write `fallthrough` explicitly.

A `switch` with no value is a cleaner `if`/`else if` chain:

```go
switch {
case score >= 90:
	grade = "A"
case score >= 75:
	grade = "B"
default:
	grade = "F"
}
```

A type switch chooses a branch by the concrete type stored in an interface. It's covered in the [interfaces lesson](/learn/go/interfaces):

```go
switch v := x.(type) {
case int:
	fmt.Println("int", v+1)
case string:
	fmt.Println("string", len(v))
}
```

## for, the only loop

```go
for i := 0; i < 3; i++ { }     // classic three-part loop
for n < 100 { n *= 2 }         // a "while" loop
for { }                        // infinite: leave with break or return
for i, v := range items { }    // range
for i := range 5 { }           // 0, 1, 2, 3, 4 (Go 1.22)
```

`range` works on several kinds of value:

| Ranging over | You get |
|---|---|
| Slice or array | Index and a copy of the element |
| String | Byte offset and rune, decoding UTF-8 |
| Map | Key and value, in random order every time |
| Channel | Each value until the channel is closed |
| Integer `n` (Go 1.22) | 0 to n-1 |
| Iterator function (Go 1.23) | Whatever the function yields, as in `for k, v := range maps.All(m)` |

Drop what you don't need: `for i := range items` for indexes only, `for _, v := range items` for values only.

The value in a `range` loop is a copy. Changing `v` doesn't change the slice; write `items[i].Done = true` instead.

Since Go 1.22, each iteration gets its own loop variable. Closures and goroutines started in the loop see the value from their own iteration, not the last one. The [goroutines lesson](/learn/go/go-concurrency) shows what used to go wrong.

## break, continue and labels

`break` leaves the innermost `for`, `switch` or `select`. `continue` skips to the next iteration of the innermost loop. To act on an outer loop, label it:

```go
loop:
	for msg := range messages {
		switch msg.Kind {
		case "stop":
			break loop // leaves the for, not just the switch
		case "job":
			handle(msg)
		}
	}
```

![Flowchart: the loop labelled loop ranges over messages and switches on the kind; a job is handled and the loop continues with the next message, while stop runs break loop, which leaves the for loop itself; a plain break there would only leave the switch](/diagrams/go/control-structures.svg)

The same works for nested loops:

```go
search:
	for r, row := range grid {
		for c, v := range row {
			if v == target {
				fmt.Println("found at", r, c)
				break search // a plain break would only leave the inner loop
			}
		}
	}
```

Often the cleaner fix is to move the loop into its own function and `return`. Go also has `goto`, but labelled `break` and `continue` cover the real cases.

## Questions interviewers ask

- **Does Go have a while loop?** No. `for cond { }` is the while loop, and `for { }` is the infinite loop.
- **Do switch cases fall through?** No. Each case ends on its own; use `fallthrough` explicitly to continue into the next.
- **What does `break` inside a `switch` inside a `for` do?** It leaves the switch only. Use a labelled `break` to leave the loop.
- **In what order does `range` visit a map?** Randomised on purpose, different each time. Sort the keys if you need an order.
- **What changed about loop variables in Go 1.22?** Each iteration gets its own variable, so closures and goroutines capture the right value.
- **What can `range` iterate over since Go 1.23?** Iterator functions, such as `maps.Keys(m)` or your own `iter.Seq`.
- **Is there a ternary operator?** No. Write an `if`.
