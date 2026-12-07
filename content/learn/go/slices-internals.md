---
title: Slices in depth
summary: >-
  The slice header, how append grows and reallocates, three-index slices,
  memory a tiny slice can keep alive, in-place filtering, and the slices
  package that replaced most hand-written loops.
status: published
updated: '2026-12-06'
level: intermediate
---

# Slices in depth

A service caches the first 16 bytes of each request body as an ID. Memory climbs to several gigabytes, yet the cache holds only a few thousand 16-byte IDs:

```go
id := body[:16] // body is the whole 1 MB request
cache[string(id)] = struct{}{} // fine: string() copies
recent = append(recent, id)    // not fine: keeps all 1 MB alive
```

`body[:16]` is a new slice header pointing into the *same* 1 MB array. As long as `id` exists, the garbage collector can't free the array behind it. A slice is three words, but those three words can pin far more memory than they show. This lesson is about what's really inside a slice and how to keep that under control.

## The header

At run time a slice is this small struct:

```go
type slice struct {
	array unsafe.Pointer // first element
	len   int
	cap   int
}
```

![Diagram: two slice headers, s with len 5 and cap 5 and t = s[1:3] with len 2 and cap 4, each three words: a pointer, a length and a capacity; both pointers lead into the same backing array of five ints](/diagrams/go/slices-internals.svg)

Passing a slice to a function copies these three words, not the elements. Several headers can point into the same backing array, and the array stays alive as long as any of them does. That sharing makes slicing cheap, and it's behind every slice surprise.

| Operation | New header? | New array? |
|---|---|---|
| `s[i:j]` | Yes: `len = j-i`, `cap = cap(s)-i` | No |
| `s[i:j:k]` | Yes: `cap = k-i` | No |
| `append` with room | Yes, longer | No: writes into the shared array |
| `append` without room | Yes | Yes: copies, and old headers keep the old array |
| `slices.Clone(s)` | Yes | Yes |

## How append grows

When `append` needs more room than `cap`, the runtime allocates a bigger array, copies the elements across, and returns a header pointing at it. Roughly, capacity doubles while the slice is small (under 256 elements), then grows by about 25% at a time, and the result is rounded up to one of the allocator's size classes. The exact formula is an implementation detail that has changed between versions, so never depend on it.

What you can depend on: every reallocation copies the whole slice. Appending a million elements one at a time to a nil slice reallocates around 30 times. If you know the final size, or even a good guess, allocate once:

```go
out := make([]Result, 0, len(items))
for _, it := range items {
	out = append(out, process(it)) // never reallocates
}
```

Since Go 1.25 the compiler can also keep the backing array of many small `make`d and appended slices on the stack when it can prove they don't escape, which removes those heap allocations with no code change.

## Clipping capacity

A sub-slice handed to other code is a hazard if that code appends: with spare capacity, the append writes over elements you still consider yours.

```go
a := []int{1, 2, 3, 4}
b := a[:2]
b = append(b, 99)
fmt.Println(a) // [1 2 99 4]
```

A three-index slice sets the capacity, so the next `append` has no room and must copy:

```go
c := a[:2:2] // cap 2
c = append(c, 77) // new array; a is untouched
```

`slices.Clip(s)` is shorthand for `s[:len(s):len(s)]`. Clip before you return a sub-slice of your own internal buffer.

## Memory retention

Back to the opening bug. A small slice of a big array keeps the big array alive. Copy the part you keep:

```go
id := slices.Clone(body[:16]) // 16 bytes of its own; body can be freed
```

The same applies to strings: `s[:16]` of a huge string shares its memory, and `strings.Clone` makes an independent copy.

There's a second kind of retention. After you remove elements that are pointers from the end of a slice, the old slots in the backing array still point at those objects, so they can't be collected. Since Go 1.22, `slices.Delete`, `slices.Compact` and friends zero the slots they vacate for you:

```go
s := []int{1, 2, 3}
t := slices.Delete(s, 0, 1)
fmt.Println(t, s) // [2 3] [2 3 0]: the old tail slot is cleared
```

When you shrink a slice of pointers by hand, use `clear(s[newLen:])` before `s = s[:newLen]`.

## In-place filtering

To keep only some elements without allocating, reuse the same array:

```go
func keepEven(s []int) []int {
	out := s[:0] // length 0, same backing array
	for _, v := range s {
		if v%2 == 0 {
			out = append(out, v) // writes over the front of s
		}
	}
	return out
}
```

It's safe because the write position never gets ahead of the read position. The caller must use the returned slice; the original now holds a mix of old and new values. `slices.DeleteFunc(s, isOdd)` does the same thing and clears the tail too.

To reuse a buffer across loop iterations, reset its length and keep its capacity: `buf = buf[:0]`.

## Deleting, inserting and sorting

| Task | Use |
|---|---|
| Remove `s[i:j]`, keeping order | `slices.Delete(s, i, j)`: shifts the tail left, O(n) |
| Remove one element, order doesn't matter | Swap it with the last element and shrink: O(1) |
| Insert at `i` | `slices.Insert(s, i, v...)` |
| Sort | `slices.Sort(s)`, or `slices.SortFunc(s, cmp)` |
| Sort keeping equal elements in order | `slices.SortStableFunc` |
| Search a sorted slice | `slices.BinarySearch(s, v)` |
| Remove adjacent duplicates | `slices.Compact` after sorting |
| Split into chunks | `slices.Chunk(s, n)`, an iterator (Go 1.23) |

The default sort is unstable (pattern-defeating quicksort) and a little faster. Use the stable one when you sort by a second key after a first and need the first order kept among ties. The generic `slices` functions are also faster than the older `sort.Slice`, which works through reflection and an interface.

## Questions interviewers ask

- **What's inside a slice value?** A pointer to the backing array, a length and a capacity: three words.
- **What happens when `append` exceeds capacity?** A larger array is allocated, the elements are copied, and a header to the new array is returned. Old headers still point at the old array.
- **How does capacity grow?** About doubling for small slices, then around 25% at a time, rounded to allocator size classes. Don't rely on the exact numbers.
- **What does `s[i:j:k]` do?** Limits the new slice's capacity to `k-i`, so an `append` must reallocate instead of overwriting shared elements.
- **How can a small slice cause a memory leak?** It keeps its whole backing array alive. Clone the part you need.
- **How do you filter a slice without allocating?** Append the kept elements to `s[:0]` and use the result, or call `slices.DeleteFunc`.
- **When do you need a stable sort?** When equal elements must stay in their existing order, for example when sorting by a second key.
