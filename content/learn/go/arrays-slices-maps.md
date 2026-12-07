---
title: Arrays, slices and maps
summary: >-
  Arrays are values, slices are windows onto arrays, and maps are hash
  tables. How length and capacity work, why two appends can overwrite each
  other, and the nil-map and random-order rules every Go developer hits.
status: published
updated: '2026-12-06'
level: beginner
---

# Arrays, slices and maps

Two requests share a base list of default headers and each append one of their own. Request A ends up sending request B's header:

```go
base := make([]string, 3, 10) // three defaults, room for ten
a := append(base, "X-User: alice")
b := append(base, "X-User: bob")
fmt.Println(a[3]) // X-User: bob
```

Both `append` calls had spare capacity, so neither allocated. Both wrote into the same slot of the same array, and the second write won. Slices are small windows onto shared arrays. Once you can picture that, this bug and most other slice surprises stop being surprising.

## Arrays

An array has a fixed length, and the length is part of its type: `[3]int` and `[4]int` are different types.

```go
var a [3]int              // [0 0 0]
b := [...]int{1, 2, 3, 4} // the compiler counts: [4]int
var grid [2][3]int        // 2 rows of 3

d := a           // copies every element
fmt.Println(a == d) // true: arrays are comparable
```

Arrays are values: assigning or passing one copies all of it. You'll rarely use them directly. They're the storage underneath slices, and they're handy as fixed-size map keys, such as `[32]byte` for a hash.

## Slices

A slice is a three-word header: a pointer into an array, a length, and a capacity.

| Field | Meaning |
|---|---|
| Pointer | Where the slice's first element sits in the backing array |
| `len(s)` | How many elements you can index |
| `cap(s)` | How many elements fit before the end of the backing array |

```go
arr := [6]int{10, 20, 30, 40, 50, 60}
s := arr[1:4] // [20 30 40], len 3, cap 5 (it can grow up to arr's end)
```

![Diagram: the array arr holds 10, 20, 30, 40, 50 and 60; the slice s = arr[1:4] is a header whose pointer points at 20, with length 3 covering 20, 30 and 40, and capacity 5 reaching to the end of the array](/diagrams/go/arrays-slices-maps.svg)

Ways to make one:

```go
var s []int              // nil: len 0, cap 0, no array yet
t := []string{"a", "b"}  // literal
u := make([]int, 3, 10)  // len 3 (zeros), cap 10
e := []int{}             // empty but not nil
```

A nil slice and an empty slice behave the same for `len`, `range` and `append`. They differ only in `s == nil` and in JSON, where nil encodes as `null` and empty as `[]`.

### append

`append` adds elements and returns the result. If there's room in the backing array, it writes there and returns a header with a bigger length. If not, it allocates a larger array, copies everything over, and returns a header pointing at the new array. Always assign the result back:

```go
s = append(s, 1, 2, 3)
s = append(s, other...)
```

Growth roughly doubles for small slices and grows more gently for large ones; the exact capacities depend on the Go version and the allocator, so don't rely on them. When you know the final size, allocate once: `make([]T, 0, n)`.

### Slicing shares memory

`s[low:high]` makes a new header over the *same* array. Writing through one changes what the other sees:

```go
part := s[1:3]
part[0] = 200 // s[1] is now 200 too
```

And as the opening bug showed, an `append` into spare capacity can overwrite elements that another slice considers its own. Three ways to stay safe:

- **Copy when you need independence:** `slices.Clone(s)`, or `copy(dst, src)`, which copies `min(len(dst), len(src))` elements.
- **Cap the capacity with a full slice expression:** `s[low:high:max]` sets the capacity to `max-low`. With `base[:3:3]`, the next `append` has no room and must allocate a fresh array, so the two requests no longer collide.
- **Don't keep a small slice of a huge array.** A 10-byte slice of a 100 MB file keeps all 100 MB alive. Clone the part you keep.

## Maps

A map stores key–value pairs and finds a value by key in roughly constant time.

```go
ages := map[string]int{"asha": 31, "ravi": 28}
ages["meera"] = 40         // insert or update
a := ages["nobody"]        // missing key: zero value, no error
v, ok := ages["ravi"]      // ok reports whether the key exists
delete(ages, "asha")       // fine even if absent
clear(ages)                // remove everything (Go 1.21)
```

Use the `v, ok` form whenever the zero value could also be a real value. Is `ages["x"] == 0` a newborn or a missing person? Only `ok` can tell you.

Rules worth knowing:

| Rule | Why it matters |
|---|---|
| A nil map can be read but not written. | `var m map[string]int; m["x"] = 1` panics. Create maps with `make` or a literal. |
| Iteration order is random on purpose. | It changes between runs so nobody depends on it. Sort the keys: `slices.Sorted(maps.Keys(m))`. |
| Keys must be comparable. | Numbers, strings, pointers, arrays, structs of those. Not slices, maps or functions. |
| You can't assign to a field of a struct stored in a map. | `m[k].Count++` doesn't compile. Read, modify, write back, or store pointers. |
| Maps aren't safe for concurrent writes. | Two goroutines writing at once crash the program with `concurrent map writes`. Use a mutex or `sync.Map`. |

A missing key reading as zero makes counting a one-liner, and `append` to a nil slice works too, so grouping is just as short:

```go
counts := make(map[string]int)
for _, w := range strings.Fields(text) {
	counts[w]++
}

byCity := make(map[string][]string)
byCity["Pune"] = append(byCity["Pune"], "asha")
```

If you know roughly how many entries there will be, `make(map[K]V, n)` sizes the map once instead of growing it step by step. Since Go 1.24, maps are built on Swiss tables, which made them faster; the [maps internals lesson](/learn/go/maps-internals) covers how they work.

## Questions interviewers ask

- **What's the difference between an array and a slice?** An array is a fixed-size value that's copied on assignment. A slice is a header pointing into an array, with a length and a capacity.
- **What do `len` and `cap` mean for a slice?** `len` is how many elements you can index; `cap` is how far the slice can grow before `append` has to reallocate.
- **Why must you write `s = append(s, x)`?** `append` may return a header pointing at a new array, and the old header doesn't know about it.
- **How can two slices overwrite each other?** They share a backing array, and an `append` with spare capacity writes into it. Copy, or use a full slice expression to cap the capacity.
- **What's the difference between a nil and an empty slice?** Only `== nil` and JSON encoding (`null` against `[]`).
- **What happens when you write to a nil map?** A panic. Reads return the zero value.
- **Why is map iteration order random?** So no code can depend on an order the implementation doesn't promise.
- **How do you tell a missing key from a zero value?** `v, ok := m[k]`.
