---
title: Methods and interfaces
summary: >-
  A Go type satisfies an interface just by having the right methods, with no
  "implements" anywhere. How that changes the way you design code, how
  interface values work inside, and the nil trap that catches everyone once.
status: published
updated: '2026-12-06'
level: intermediate
---

# Methods and interfaces

You want to unit test a function that sends email. In Java you'd find the `EmailSender` interface the library declared, mock it, and move on. In Go the library gave you a concrete `*smtp.Client` and no interface at all. That isn't an oversight. In Go, you write the interface yourself, in your own package, with only the one method you call, and the library's type satisfies it without ever knowing your interface exists.

That one rule, implicit satisfaction, is most of what's different about Go interfaces. The rest of this lesson is what follows from it.

## Methods first

A method is a function with a receiver, written before its name. It attaches behaviour to a type:

```go
type Rect struct{ W, H float64 }

func (r Rect) Area() float64    { return r.W * r.H } // value receiver: works on a copy
func (r *Rect) Scale(f float64) { r.W *= f; r.H *= f } // pointer receiver: changes the original

r := Rect{2, 3}
r.Scale(2)        // Go takes &r for you
fmt.Println(r.Area()) // 24
```

You can declare methods on any type defined in the same package, not only structs: `type Celsius float64` can have a `String()` method. You can't add methods to a type from another package, such as `int` or `time.Time`; define your own type around it instead.

A value receiver gets a copy, so it suits small types that the method only reads. A pointer receiver can change the value and avoids copying a big struct. If any method needs a pointer receiver, give all the type's methods pointer receivers, so nobody calls a method on a copy by accident. The receiver choice also decides which interfaces the type satisfies, covered at the end of this lesson.

A method can be used as a value, too. `r.Area` is a function bound to `r`, ready to pass wherever a `func() float64` is expected.

## Satisfied by method set, not by declaration

An interface lists methods. Any type that has those methods satisfies it. There's no `implements` keyword:

```go
type Notifier interface {
	Notify(to, msg string) error
}

type EmailNotifier struct{ from string }

func (e EmailNotifier) Notify(to, msg string) error {
	// send the email
	return nil
}

var n Notifier = EmailNotifier{from: "bot@example.com"} // compiles: the method matches
```

![On the left, Java or C# style: EmailNotifier declares that it implements Notifier before it can be used as one. On the right, Go style: EmailNotifier simply has a Notify method, so it satisfies Notifier automatically.](/diagrams/go-blogs/interfaces/diagram-01.svg)

Because nothing points from the type to the interface, the interface can live anywhere, including in code written years after the type. `*os.File`, `*bytes.Buffer`, `*gzip.Reader` and `net.Conn` were written independently, yet all of them are `io.Reader`s, because they all have `Read(p []byte) (n int, err error)`.

To have the compiler confirm that a type satisfies an interface, without using it anywhere yet, add this line next to the type:

```go
var _ Notifier = EmailNotifier{}
```

It costs nothing at run time and fails the build the day someone changes the method's signature.

## Define interfaces where they're used

Since satisfaction is implicit, the consumer is the one who should declare the interface. Back to the email example:

```go
// package signup — the code that needs to send mail
type mailer interface {
	Send(to, subject, body string) error
}

func Register(m mailer, email string) error {
	// ...
	return m.Send(email, "Welcome", "Thanks for signing up")
}
```

`signup` says exactly what it needs, which is one method. The real mail client satisfies `mailer` automatically, and in a test you pass a ten-line fake. Nobody had to plan for this in the mail library.

This gives you the usual Go advice, in the order it matters:

- **Keep interfaces small.** One or two methods is normal. `io.Reader`, `io.Writer`, `fmt.Stringer` and `error` each have one. A small interface is easy to satisfy, so lots of types can use it.
- **Accept interfaces, return concrete types.** Take the smallest interface your function needs; return the real struct so callers get all of its methods and fields.
- **Don't export an interface just to mirror your own struct.** A `UserService` interface with one implementation, defined next to that implementation, only adds a layer to click through. Let the code that consumes it define what it needs.

## Composing interfaces

Interfaces can embed other interfaces:

```go
type ReadWriter interface {
	io.Reader
	io.Writer
}
```

That's how the standard library builds `io.ReadWriter`, `io.ReadCloser` and `io.ReadWriteCloser` out of one-method pieces. Start from the small ones and combine them only where a function really needs both.

## What an interface value holds

An interface value is a pair: the concrete type of what's stored, and the value itself (in practice, a pointer to it).

```go
var r io.Reader          // (type: nil, value: nil)
r = os.Stdin             // (type: *os.File, value: pointer to stdin)
r = strings.NewReader("") // (type: *strings.Reader, value: ...)
```

Calling `r.Read` looks up `Read` for whatever type is stored at that moment. That lookup is the small cost of dynamic dispatch. It's usually nothing, but in a tight loop over millions of items, a concrete type can be noticeably faster because the compiler can inline the call.

## The nil interface that isn't nil

That pair explains Go's most famous interface bug:

```go
func validate(u User) error {
	var verr *ValidationError // nil pointer
	if u.Email == "" {
		verr = &ValidationError{Field: "email"}
	}
	return verr // returns a non-nil error, even when verr is nil!
}

if err := validate(goodUser); err != nil {
	fmt.Println("failed:", err) // runs
}
```

![A truly nil interface has type nil and value nil, so it equals nil. An interface holding a nil *ValidationError has type *ValidationError and value nil, so it does not equal nil.](/diagrams/go-blogs/interfaces/diagram-04.svg)

An interface is `nil` only when both halves are empty. Returning `verr` stores the type `*ValidationError` in the error, so the pair is (`*ValidationError`, nil), and that isn't equal to `nil`.

The fix is a habit: when a function returns an interface type such as `error`, return a literal `nil` for success. Never return a typed variable that happens to be nil.

```go
if u.Email == "" {
	return &ValidationError{Field: "email"}
}
return nil
```

## Getting the concrete type back

Sometimes you have an interface value and need what's inside. A type assertion asks for one specific type:

```go
if s, ok := v.(fmt.Stringer); ok {
	fmt.Println(s.String())
}
```

Always use the two-result form unless a mismatch really is a bug; the one-result form `v.(T)` panics when it's wrong.

A type switch handles several types at once:

```go
switch x := v.(type) {
case nil:
	return "null"
case string:
	return strconv.Quote(x)
case int, int64:
	return fmt.Sprint(x)
case fmt.Stringer:
	return x.String()
default:
	return fmt.Sprintf("%v", x)
}
```

Asserting to another interface, as with `fmt.Stringer` above, is how the standard library offers optional fast paths. `io.Copy`, for example, checks whether the source is an `io.WriterTo` and lets it do the copy itself.

For errors, use `errors.AsType` rather than a type assertion, so wrapped errors are found too. The [error handling lesson](/learn/go/error-handling) covers it.

## any, and when to avoid it

`any` is an alias for `interface{}`, the interface with no methods. Every type satisfies it. It turns up where the type truly varies at run time: `fmt.Println`, `json.Unmarshal` into unknown data, a context value.

It's also the easiest way to throw away the type checker. A `func Contains(items []any, x any) bool` compiles, but it accepts nonsense and makes every caller convert. Since Go 1.18, that's what generics are for:

```go
func Contains[T comparable](items []T, x T) bool
```

Interfaces describe behaviour ("this can `Read`"). Type parameters describe "the same type throughout". The [generics lesson](/learn/go/generics) covers where each fits. One boundary to know now: since Go 1.27, a method can have type parameters of its own, but a method inside an interface still can't.

## Pointer receivers and interfaces

The method set decides what satisfies an interface, and the receiver decides the method set:

```go
type Counter struct{ n int }

func (c *Counter) Notify(to, msg string) error { c.n++; return nil }

var _ Notifier = &Counter{} // ok
var _ Notifier = Counter{}  // compile error: Notify has a pointer receiver
```

A `Counter` value doesn't have `Notify`; only `*Counter` does. The error message says so ("method Notify has pointer receiver"), and the fix is to store a pointer. The [pointers lesson](/learn/go/pointers) explains why.

## Questions interviewers ask

- **How does a type implement an interface in Go?** By having all the interface's methods with matching signatures. There's no declaration.
- **Where should an interface be defined?** In the package that uses it, listing only the methods that code calls.
- **What does "accept interfaces, return structs" mean?** Parameters ask for the smallest behaviour needed; return values give callers the full concrete type.
- **Why can an `error` holding a nil pointer compare non-nil?** An interface is nil only if both its type and value are nil. A typed nil pointer fills in the type.
- **What's the difference between `v.(T)` and `v.(T)` with `ok`?** The single-result form panics on mismatch; the two-result form returns `false`.
- **When would you use `any` versus generics?** `any` when the type truly isn't known until run time; generics when the code works for many types but stays one type throughout.
- **Why doesn't `Counter{}` satisfy an interface when the method has a pointer receiver?** The value's method set doesn't include pointer-receiver methods; only `*Counter`'s does.
