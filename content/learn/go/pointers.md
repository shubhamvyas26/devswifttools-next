---
title: Pointers in Go
summary: >-
  Go copies everything you pass around. Pointers are how you opt out of the
  copy: when you need it, when you don't, and the mistakes that cost you a
  panic in production.
status: published
updated: '2026-12-06'
level: beginner
---

# Pointers in Go

You write a function that renames a user. You call it, print the user, and the old name is still there. The function ran, the assignment ran, and nothing changed.

The function changed a copy. Go passes every argument by value: the function gets its own copy of whatever you hand it, and the caller's variable is never touched. A pointer is how you hand over the original instead.

That is most of what pointers are for in Go. There is no pointer arithmetic, no manual freeing, and the garbage collector cleans up after you. What's left is one decision you make over and over: does this code need the original, or is a copy fine?

## What a pointer holds

A pointer holds the address of a value instead of the value. Two operators do all the work:

- `&x` gives you the address of `x`.
- `*p` follows the address in `p` and gives you the value there.

```go
name := "Alice"
p := &name       // p is a *string: the address of name

fmt.Println(*p)  // Alice
*p = "Bob"       // write through the pointer
fmt.Println(name) // Bob
```

`p` has type `*string`, read as "pointer to string". Writing `*p = "Bob"` doesn't change `p`; it changes the string `p` points at, which is `name`.

The zero value of any pointer type is `nil`: a pointer that points at nothing. Hold on to that, it comes back later.

You can also get a pointer without naming a variable first. `new(T)` allocates a zero `T` and returns its address. Since Go 1.26, `new` also takes an expression and starts the value there:

```go
count := new(int)      // *int pointing at 0
name := new("Alice")   // *string pointing at "Alice" (Go 1.26+)
age := new(yearsSince(born))
```

Before 1.26, `&"Alice"` didn't compile, so codebases grew little helpers like `func ptr[T any](v T) *T { return &v }` just to fill a `*string` field. On Go 1.26 or later, `new(v)` does the same job, and `go fix` can rewrite many of those helpers for you.

## Go copies by default

Here is the rename bug from the start:

```go
type User struct {
	Name  string
	Email string
}

func rename(u User, name string) {
	u.Name = name // changes the function's copy
}

func main() {
	u := User{Name: "Alice"}
	rename(u, "Bob")
	fmt.Println(u.Name) // Alice
}
```

`rename` receives a fresh `User` with the same field values. It updates that copy, returns, and the copy is thrown away. Change the parameter to a pointer and the function works on the caller's struct:

```go
func rename(u *User, name string) {
	u.Name = name // same as (*u).Name = name
}

rename(&u, "Bob")
fmt.Println(u.Name) // Bob
```

![On the left, a User passed by value: the function gets a copy, sets Name to Bob, and the original keeps Alice. On the right, a User passed by pointer: the function follows the address and the original's Name becomes Bob.](/diagrams/go-blogs/pointers/diagram-02.svg)

Notice that `u.Name` works on a pointer without writing `(*u).Name`. Go follows the pointer for you when you access a field or call a method. It's only a convenience: the parameter is still an address, and a `nil` address still has nothing behind it.

The pointer itself is copied too. `rename` gets its own copy of the address. Both copies point at the same struct, which is the whole trick.

## Slices, maps and channels already share

Some types carry a pointer inside them, so passing them by value still shares the data underneath:

| Type | What gets copied | Is the data shared? |
|---|---|---|
| Slice | A small header: pointer to the array, length, capacity | Yes, the elements |
| Map | A pointer to the map's internal table | Yes |
| Channel | A pointer to the channel | Yes |
| String | A pointer and a length | Strings can't be changed, so it never matters |
| Struct, array, number, bool | All of it | No |

So a function that sets `items[0] = 9` changes the caller's slice, with no pointer in sight. The one catch is `append`. If `append` has to grow the slice, it allocates a new array, and only the function's copy of the header learns about it. That's why `append` returns the new slice and you write `items = append(items, x)`. To grow a caller's slice inside a function, return the new slice. Don't reach for a `*[]int`.

## When to use a pointer

![A flowchart: if the function needs to change the original, use a pointer. If not, and the struct is large, use a pointer. If not, and nil needs to mean "not set", use a pointer. Otherwise use a value.](/diagrams/go-blogs/pointers/diagram-03.svg)

Three reasons cover nearly every pointer in real Go code.

**The code needs to change the original.** That's the rename case, and it's the most common reason by far.

**The value is big enough that copying it shows up.** Copying a struct with three fields costs next to nothing. Copying a struct that holds a 4 KB array, on every call in a hot loop, does cost something. There's no magic byte count where pointers start winning. Pass values by default, and switch when a profile shows the copies costing time.

**`nil` needs to mean something.** A `string` can't tell you the difference between "set to empty" and "never set": both are `""`. A `*string` can, because it can be `nil`:

```go
type Patch struct {
	Name  *string `json:"name,omitempty"`
	Email *string `json:"email,omitempty"`
}
```

Filling one in is now a one-liner: `Patch{Name: new("Bob")}`.

When a client sends `{"name": ""}` in a PATCH request, `Name` points at an empty string, so you clear the name. When the client leaves `name` out, `Name` is `nil`, so you leave it alone. The same idea shows up with nullable database columns, which is why `database/sql` has `sql.NullString`.

Outside those three, use a value. Values can't be `nil`, so there's no nil check to forget, and nothing else can change them while you're reading them.

## Method receivers

Methods have the same choice. A pointer receiver can change the struct; a value receiver gets a copy:

```go
type Counter struct{ n int }

func (c *Counter) Inc()     { c.n++ }
func (c Counter) Value() int { return c.n }
```

`Inc` has to take a pointer, or it would increment a copy. `Value` only reads, so a value receiver works.

In practice, once any method on a type needs a pointer receiver, give all of its methods pointer receivers. Mixing the two makes it easy to call a method on a copy without noticing. It also affects interfaces: a `Counter` value doesn't satisfy an interface that needs `Inc`, because Go can't take the address of a copy. Only `*Counter` does.

Types that act like small values, such as `time.Time` or a `Point{X, Y}`, use value receivers throughout. The standard library is a good guide here.

## Stack, heap and escape analysis

A pointer can safely outlive the function that created its target:

```go
func newUser(name string) *User {
	u := User{Name: name}
	return &u // fine in Go
}
```

In C this would hand back the address of a dead stack variable. In Go the compiler sees that `u` is still reachable after `newUser` returns and puts it on the heap instead. That decision is called escape analysis. You can watch it make the call:

```bash
go build -gcflags=-m ./...
# ./user.go:8:2: moved to heap: u
```

Heap memory is more expensive than stack memory: it has to be allocated, and the garbage collector has to find and free it later. That's the real cost of a pointer, and it's the reverse of what many people expect. Returning a small struct by value is often cheaper than returning a pointer to it, because the value can stay on the stack. The runtime keeps chipping away at that cost: Go 1.27 made allocations under 80 bytes up to 30% cheaper. Still, an allocation you avoid is cheaper than any allocation.

This only matters on hot paths, and the [runtime module](/learn/go/memory-management) covers it properly. For everyday code, choose based on meaning (does this need to change, can it be nil) and let a profile tell you if allocations hurt.

## Mistakes that bite

### Following a nil pointer

Reading or writing through a `nil` pointer panics:

```go
var u *User
fmt.Println(u.Name) // panic: runtime error: invalid memory address or nil pointer dereference
```

This is the most common Go crash in production, and it usually comes from a nested optional field such as `order.Customer.Address.City`, where one link in the chain was never set. Check the pointers you don't control before you use them: values from JSON, from a database, or from another package's constructor that can return `nil`.

A method can also be called on a `nil` pointer, and it runs. Some types use that on purpose:

```go
func (u *User) DisplayName() string {
	if u == nil {
		return "guest"
	}
	return u.Name
}
```

Use this sparingly. It's convenient, but it hides the place where the `nil` came from.

### Pointers to interfaces

An interface value already holds a pointer to its contents, so you almost never want `*io.Reader`. Take `io.Reader` and pass `*os.File`, `*bytes.Buffer` or anything else that implements it. If you see `*SomeInterface` in a function signature, it's nearly always a mistake.

### Taking the address of a loop variable (before Go 1.22)

Older code is full of this guard:

```go
for _, u := range users {
	u := u // needed before Go 1.22
	ptrs = append(ptrs, &u)
}
```

Before Go 1.22, `u` was one variable reused on every pass of the loop, so every `&u` pointed at the same place, and after the loop all of them held the last user. Since Go 1.22, each pass gets its own `u`, so the bug is gone. If your `go.mod` says `go 1.22` or later, delete the `u := u` lines. If you maintain code for an older version, keep them, and expect interviewers to ask about the old behaviour.

### Sharing by accident

A pointer means two parts of the program see the same value. That's the point, until one of them changes it while the other is still reading. With goroutines involved, it becomes a data race, which you'll meet in the [concurrency module](/learn/go/go-concurrency). Before storing a pointer you were given, ask yourself whether the caller expects to keep changing the thing it points at.

## Questions interviewers ask

- **Is Go pass by value or pass by reference?** Always by value. A pointer argument is also passed by value: the address is copied, and both copies point at the same thing.
- **Why can a function change my slice's elements but not its length?** The slice header is copied. The copy points at the same array, so element writes are shared, but the length lives in the copy.
- **When is `*string` better than `string`?** When "not set" and "empty" mean different things, as in PATCH requests, optional config and nullable columns.
- **Is a pointer always faster than a value?** No. A pointer can push its target onto the heap, which costs an allocation and garbage collector work. Small values are usually cheaper to copy.
- **How does Go decide stack or heap?** Escape analysis at compile time. You can see its decisions with `go build -gcflags=-m`.
- **How do you get a `*string` for a literal?** Since Go 1.26, `new("text")`. Before that, a variable plus `&`, or a small generic helper.
- **What changed about loop variables in Go 1.22?** Each pass of the loop now gets a new variable, so taking its address or capturing it in a closure no longer shares one variable across passes.
