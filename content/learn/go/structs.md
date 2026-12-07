---
title: Structs
summary: >-
  Go's way to group data: declaring and initialising structs, embedding
  instead of inheritance, struct tags, comparison, and the shallow copy
  that shares slices between two "separate" values.
status: published
updated: '2026-12-06'
level: beginner
---

# Structs

Your API returns `{}` for every user. The struct is filled in; you can print it and see the values. `json.Marshal` just ignores it:

```go
type user struct {
	id    int
	name  string
	email string
}

data, _ := json.Marshal(user{1, "Asha", "asha@example.com"})
fmt.Println(string(data)) // {}
```

Every field starts with a lowercase letter, so every field is unexported, and `encoding/json` lives in another package that can't see them. Capitalise them (`ID`, `Name`, `Email`) and the JSON appears. Structs are Go's main way to model data, and rules like this one decide how they behave.

## Declaring and creating structs

A struct groups named fields into one value. It's Go's replacement for a class: data only, with behaviour added through methods.

```go
type Employee struct {
	ID     int
	Name   string
	Salary float64
	Skills []string
}

e := Employee{ID: 1, Name: "Asha"} // named fields: the rest are zero
var z Employee                     // fully zeroed, ready to use
p := &Employee{ID: 2}              // pointer to a new struct
p.Name = "Ravi"                    // Go follows the pointer for you
```

Always use field names in literals. The positional form, `Employee{1, "Asha", 0, nil}`, breaks the moment someone adds or reorders a field, and `go vet` warns about it for structs from other packages.

A struct used once doesn't need a name. Anonymous structs are common in test tables and one-off JSON shapes:

```go
point := struct{ X, Y int }{X: 3, Y: 4}
```

## Embedding instead of inheritance

A field with a type but no name is *embedded*. Its fields and methods are promoted, so you can use them as if they belonged to the outer struct:

```go
type Address struct {
	City, Country string
}

type Employee struct {
	Name string
	Address // embedded
}

e := Employee{Name: "Asha", Address: Address{City: "Pune"}}
e.City         // promoted: same as e.Address.City
e.Address.City // the full path still works
```

Since Go 1.27, a struct literal can use promoted fields directly, so `Employee{Name: "Asha", City: "Pune"}` compiles too.

Embedding is composition, not inheritance. An `Employee` isn't an `Address`; you can't pass one where the other is expected. The outer struct simply gets a shortcut to the inner one's fields and methods, which is also how a struct can satisfy an interface by embedding a type that already does. If both levels have a field with the same name, the outer one wins, and the inner one is reached through its full path.

## Struct tags

A string after a field is a tag. The compiler ignores it; libraries read it with reflection to decide how to encode, validate or store the field:

```go
type Employee struct {
	ID     int       `json:"id"`
	Name   string    `json:"name"`
	Skills []string  `json:"skills,omitempty"`
	Hired  time.Time `json:"hired,omitzero"`
	salary int       // unexported: never encoded
}
```

`omitempty` leaves out empty strings, zero numbers and empty slices. It never worked for structs like `time.Time`, which is why Go 1.24 added `omitzero`: it omits the zero value of any type, and calls an `IsZero() bool` method if the type has one. The format is strict (`key:"value"` pairs separated by spaces), and a typo silently disables the tag; `go vet` catches malformed tags.

## Comparing structs

Two structs can be compared with `==` if all their fields are comparable, and they're equal when every field is equal. A struct that holds a slice, map or function can't be compared, and the compiler tells you. Comparable structs also work as map keys, which is handy for compound keys:

```go
type key struct{ user, day string }
visits := map[key]int{}
visits[key{"asha", "mon"}]++
```

## Copies are shallow

Assigning a struct, or passing it to a function, copies every field. But a field that's a slice, map or pointer copies only the reference, so the "copy" still shares that data:

```go
a := Employee{Name: "Asha", Skills: []string{"go", "sql"}}
b := a
b.Name = "Ravi"       // a.Name is still "Asha"
b.Skills[0] = "rust"  // a.Skills[0] is now "rust" too
```

![Diagram: b := a copies the struct, so a and b have separate Name fields, Asha and Ravi, but their Skills fields hold the same slice header pointing at one shared backing array, so writing b.Skills[0] changes a.Skills too](/diagrams/go/structs.svg)

When a copy must be truly independent, copy the reference fields yourself: `b.Skills = slices.Clone(a.Skills)`.

Some structs must never be copied at all, because they hold internal state that a copy would split in two. `sync.Mutex` and `sync.WaitGroup` are the usual ones. `go vet`'s `copylocks` check reports a struct containing a mutex being passed or assigned by value; pass a pointer instead.

## Pointer or value?

Pass and return structs by value when they're small and you don't need to change the caller's copy. Use a pointer when the function must change the struct, when it's large and copied often, or when it contains something that mustn't be copied, such as a mutex. The [pointers lesson](/learn/go/pointers) goes through the trade-off.

## Questions interviewers ask

- **Why does `json.Marshal` return `{}` for my struct?** Its fields are unexported (lowercase), so the `json` package can't see them.
- **Does Go have inheritance?** No. Embedding promotes the inner type's fields and methods, but the outer type isn't a subtype of it.
- **What are struct tags for?** Metadata that libraries read with reflection, such as JSON names, validation rules and database columns.
- **What's the difference between `omitempty` and `omitzero`?** `omitempty` skips empty values of basic kinds; `omitzero` (Go 1.24) skips the zero value of any type, including structs like `time.Time`.
- **When can you compare two structs with `==`?** When all their fields are comparable. Slices, maps and functions make a struct incomparable.
- **Is a struct assignment a deep copy?** No. It copies the fields, but slices, maps and pointers inside still share their data.
- **Why shouldn't you copy a struct containing a `sync.Mutex`?** The copy gets its own lock state, so the two copies no longer protect the same thing. `go vet` reports it.
