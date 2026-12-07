---
title: Data types
summary: >-
  Go's basic types, why a string's length isn't its number of characters,
  explicit conversions and the overflow they can hide, and defined types
  that stop you mixing up a UserID and an OrderID.
status: published
updated: '2026-12-06'
level: beginner
---

# Data types

You cut display names to 10 characters with `name[:10]`. It works in every test. Then a user called "Zoë Müller-Lüdenscheidt" signs up, and their name shows up as `Zoë Müll�`. The slice cut a character in half.

`name[:10]` means the first 10 *bytes*, not the first 10 characters. In Go, a string is a sequence of bytes, and outside plain English a character can take two, three or four of them. Knowing what each basic type really holds is what keeps bugs like this out.

## The basic types

Go is statically typed: every variable has exactly one type, known at compile time, and Go never converts between types behind your back.

| Kind | Types | Use |
|---|---|---|
| Boolean | `bool` | `true` or `false`. Not interchangeable with integers. |
| Signed integers | `int8`, `int16`, `int32`, `int64`, `int` | `int` is 64 bits on 64-bit machines. Use it unless you need a specific size. |
| Unsigned integers | `uint8` … `uint64`, `uint` | Bit manipulation and binary formats. Avoid for counts: `0 - 1` wraps to a huge number. |
| Floating point | `float32`, `float64` | Use `float64` by default. Never for money. |
| Complex | `complex64`, `complex128` | Rare outside signal processing. |
| Text | `string` | Immutable bytes, normally UTF-8. |
| Aliases | `byte` = `uint8`, `rune` = `int32` | One raw byte; one Unicode code point. |
| Address | `uintptr` | An integer big enough for an address. Only for `unsafe` code. |

Floats are binary fractions, so most decimals can't be stored exactly:

```go
a, b := 0.1, 0.2
fmt.Println(a+b == 0.3) // false
```

For money, store whole cents (or the smallest unit) in an `int64`, or use a decimal library.

## Strings, bytes and runes

A string is a read-only sequence of bytes. In UTF-8, English letters take one byte and other characters take two to four:

```go
s := "héllo, 世"

len(s)                    // 11: bytes, not characters
s[1]                      // 195: the first byte of 'é'
utf8.RuneCountInString(s) // 8: characters (runes)
```

| Operation | Works on |
|---|---|
| `len(s)`, `s[i]`, `s[a:b]` | Bytes |
| `for i, r := range s` | Runes: decodes UTF-8 one character at a time; `i` is the byte offset |
| `[]byte(s)` | A mutable copy of the bytes |
| `[]rune(s)` | A copy as code points; `len` of it is the character count |

![Diagram: the string héllo, 世 is 11 bytes but 8 runes: h takes 1 byte, é takes 2 (195 and 169), l, l, o, comma and space take 1 each, and 世 takes 3](/diagrams/go/data-types.svg)

So the fix for the name bug is to cut on runes:

```go
func shorten(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}
```

Use `[]byte` for files, network data and anything that isn't human text. Use runes when you care about characters a person would count. (Strictly, some things that look like one character, such as flags or emoji with skin tones, are several runes. For those you need a grapheme library; for most text, runes are enough.)

Strings can't be changed in place. To edit one, convert to `[]rune` or `[]byte`, change it, convert back. To build a long string from many pieces, use `strings.Builder` rather than `+` in a loop.

## Conversions are always explicit

```go
var i int = 42
var f float64 = float64(i)    // you must write the conversion
n, err := strconv.Atoi("123") // text to number is parsing, not conversion
s := strconv.Itoa(456)        // number to text
```

Go won't even add an `int` to an `int64` without a conversion. It's noisy, but every place a value changes type is visible. The conversions themselves have sharp edges:

```go
big := 300
fmt.Println(uint8(big)) // 44: the high bits are lost, no error

x := -2.7
fmt.Println(int(x)) // -2: cuts toward zero, doesn't round

fmt.Println(string(rune(65))) // "A"
```

- Converting to a smaller integer loses the high bits silently. Check the range yourself before converting values that come from outside.
- Converting a float to an integer cuts toward zero. Use `math.Round` first if you meant rounding.
- `string(65)` is `"A"`, not `"65"`. `go vet` flags it, because it's almost always a mistake. Use `strconv.Itoa` for digits.

Constants are checked at compile time, so `uint8(300)` written with a literal doesn't compile at all. The silent wrap only happens with variables.

## Type inference and arithmetic

With `:=` or `var x = ...`, the compiler picks the type from the value: `42` is an `int`, `3.14` a `float64`, `'a'` a `rune`, `"a"` a `string`. Integer division stays integer:

```go
7 / 2   // 3
7 / 2.0 // 3.5
-7 / 2  // -3: rounds toward zero
-7 % 3  // -1: the remainder takes the sign of the left operand
```

## Defined types and aliases

```go
type UserID int64 // a defined type: new and distinct
type OrderID int64

func cancel(id OrderID) { /* ... */ }

var u UserID = 7
cancel(u)          // compile error: cannot use u (variable of int64 type UserID) as OrderID value in argument to cancel
cancel(OrderID(u)) // allowed, and now visibly deliberate
```

`type Name Underlying` creates a new type with the same memory layout as its underlying type. The compiler then refuses to mix it up with other types, and you can attach methods to it. `time.Duration` is a defined `int64`, which is why it has `.Seconds()` and prints as `1.5s`.

`type A = B` is different: an alias, just a second name for the same type. `byte` and `rune` are aliases. Aliases exist mainly for moving types between packages without breaking callers; since Go 1.24 they can also have type parameters.

## Questions interviewers ask

- **What does `len` return for a string?** The number of bytes, not characters.
- **What's a rune?** An alias for `int32` holding one Unicode code point. `range` over a string yields runes.
- **How do you count the characters in a string?** `utf8.RuneCountInString(s)`, or `len([]rune(s))`.
- **Why shouldn't you store money in a `float64`?** Binary floats can't represent most decimals exactly, so sums drift. Use integer cents or a decimal type.
- **What happens when you convert 300 to `uint8`?** You get 44: the high bits are lost without an error.
- **What's the difference between `type A B` and `type A = B`?** The first defines a new distinct type; the second is an alias for the same type.
- **Why would you define `type UserID int64`?** So the compiler stops you passing a user ID where an order ID is expected, and so you can attach methods.
