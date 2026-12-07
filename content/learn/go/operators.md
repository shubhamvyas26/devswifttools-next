---
title: Operators
summary: >-
  Arithmetic that wraps silently, integer division, bit operations including
  Go's &^, short-circuit logic, why ++ is a statement, and the precedence
  rules that differ from C.
status: published
updated: '2026-12-06'
level: beginner
---

# Operators

A binary search over a huge sorted file works for months, then starts returning garbage. The midpoint line was the classic one:

```go
mid := (lo + hi) / 2
```

When `lo + hi` passes the largest `int`, Go doesn't raise an error. Integer arithmetic wraps around, the sum turns negative, and so does `mid`. The safe form is `lo + (hi-lo)/2`. Go's operators look like C's, but a few details, like this one, are worth knowing exactly.

## The operator families

| Group | Operators | Notes |
|---|---|---|
| Arithmetic | `+ - * / %` | `+` also joins strings. Integer overflow wraps silently. |
| Comparison | `== != < <= > >=` | Both sides must have the same type. The result is a `bool`. |
| Logical | `&& \|\| !` | Short-circuit: the right side runs only if it's needed. |
| Bitwise | `& \| ^ &^ << >>` | AND, OR, XOR, AND NOT, shifts. Unary `^x` flips every bit. |
| Assignment | `= += -= *= /= %= &= \|= ^= <<= >>= &^=` | `a, b = b, a` swaps without a temporary. |
| Increment | `x++`, `x--` | Statements, not expressions. |
| Pointer | `&x`, `*p` | Address of; follow the pointer. |
| Channel | `ch <- v`, `<-ch` | Send and receive, covered in the concurrency module. |

## Arithmetic

```go
17 / 5  // 3: integer division drops the fraction
17 % 5  // 2
-17 / 5 // -3: rounds toward zero
-17 % 5 // -2: the sign follows the left side
```

Dividing an integer by a zero *variable* panics with `integer divide by zero`. Dividing by a zero *constant* doesn't even compile. Floats are different: `1.0 / 0` with a float variable gives `+Inf`, following IEEE-754.

Overflow is never an error at run time. `math.MaxInt64 + 1` wraps to `math.MinInt64`. When values come from outside, such as sizes from a file header or counts from a request, check the range before you multiply or add, or use `math/bits` functions like `bits.Add64` that report the carry.

## Comparison and equality

Both sides of `==` must have the same type, so `int(3) == int64(3)` doesn't compile without a conversion. You can compare numbers, strings, booleans, pointers, channels, and structs or arrays whose fields are all comparable. Slices, maps and functions can only be compared with `nil`; use `slices.Equal` and `maps.Equal` for their contents.

## Logical operators short-circuit

```go
if user != nil && user.IsAdmin() { ... }
if b != 0 && a/b > 2 { ... }
```

`&&` stops at the first `false` and `||` at the first `true`, so the guard on the left protects the call on the right. Order your conditions so the cheap or protective check comes first.

![Flowchart: in user != nil && user.IsAdmin(), the left side is checked first; if user is nil the whole condition is false and IsAdmin is never called, so the guard protects the call](/diagrams/go/operators.svg)

## Bitwise operators

```go
x, y := 0b1100, 0b1010

x & y  // 1000: 1 where both are 1
x | y  // 1110: 1 where either is 1
x ^ y  // 0110: 1 where they differ
x &^ y // 0100: AND NOT, clears in x every bit set in y
1 << 3 // 8: shift left multiplies by powers of 2
16 >> 2 // 4
```

`&^`, "bit clear", is Go's own: `flags &^= Write` turns the `Write` flag off. It's the same as `flags & ^Write`, written as one operator. Together with `|` to set and `&` to test, it's everything you need for bit flags:

```go
perm |= Write             // set
perm &^= Write            // clear
hasWrite := perm&Write != 0 // test
```

## ++ is a statement

`x++` stands alone on a line. There's no `++x`, and you can't write `y = x++` or `arr[i++]`. Go removed them on purpose: expressions that change a variable while being read are a classic source of bugs about evaluation order.

## Precedence

Go has five levels for binary operators, highest first:

| Level | Operators |
|---|---|
| 5 | `* / % << >> & &^` |
| 4 | `+ - \| ^` |
| 3 | `== != < <= > >=` |
| 2 | `&&` |
| 1 | `\|\|` |

Unary operators bind tighter than all of them. The table is shorter than C's, and one difference is a relief: bitwise `&` binds tighter than `==`, so `perm&Write != 0` means `(perm & Write) != 0`, as you'd hope. In C you'd need the parentheses.

`gofmt` even uses spacing to show precedence: it writes `a + b*c`, not `a + b * c`. When in doubt, add parentheses anyway.

## Questions interviewers ask

- **What happens on integer overflow in Go?** It wraps around silently. No panic, no error.
- **What does `&^` do?** AND NOT: clears every bit in the left operand that's set in the right one.
- **Can you write `y = x++`?** No. `++` and `--` are statements, and there's no prefix form.
- **What does integer division by zero do?** Panics at run time for a variable; doesn't compile for a constant. Float division by zero gives `±Inf`.
- **Can you compare two slices with `==`?** No, only with `nil`. Use `slices.Equal`.
- **How is `a & b == 0` parsed in Go?** As `(a & b) == 0`, because `&` binds tighter than `==`. In C it's the other way round.
- **Why write `lo + (hi-lo)/2` instead of `(lo+hi)/2`?** The first can't overflow when `lo` and `hi` are both large.
