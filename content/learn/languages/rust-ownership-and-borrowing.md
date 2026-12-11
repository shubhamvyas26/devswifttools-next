---
title: 'Rust: ownership, borrowing and errors'
summary: >-
  The ideas that make Rust different: ownership and moves, borrowing rules,
  lifetimes in plain terms, Result and the ? operator, and the patterns that
  keep you out of fights with the borrow checker.
status: published
updated: '2026-12-11'
level: intermediate
---

# Rust: ownership, borrowing and errors

In C++, a function stores a pointer to a string, and the caller frees the string afterwards. Weeks later, under load, the program crashes in an unrelated place. The bug is a **use after free**, and it took two engineers three days to find.

In Rust, that code doesn't compile. The compiler tracks who owns each value and how long each reference lives, and it rejects the program before it ever runs. That's the trade Rust offers: you spend more time convincing the compiler, and much less time debugging memory corruption and data races in production. Microsoft and Google have both reported that around 70% of their serious security bugs were memory-safety bugs, which is why Rust now appears in Windows, Android, the Linux kernel and Cloudflare's network.

## Ownership

![Flowchart: let s = String::from("hi") makes s the owner of the heap buffer; let t = s moves ownership so s can no longer be used; &s can be taken any number of times as shared borrows; &mut s can be taken exactly once with no readers at the same time; when the owner goes out of scope, drop frees the memory without a garbage collector](/diagrams/lang-rust/owner.svg)

Three rules cover most of it:

1. Every value has exactly one **owner**.
2. Assigning or passing a value **moves** it, and the old name can't be used any more. (Small `Copy` types like integers are copied instead.)
3. When the owner goes out of scope, the value is **dropped** and its memory freed. No garbage collector, no manual `free`.

```rust
let s = String::from("hi");
let t = s;           // moved
println!("{s}");     // error: borrow of moved value `s`
```

## Borrowing

Most of the time you don't want to move a value, just let a function look at it. That's a **borrow**:

- Any number of **shared** references `&T` at once, all read-only.
- Or exactly one **mutable** reference `&mut T`, with no other references at the same time.

That single rule, many readers or one writer, rules out data races at compile time, and it's why Rust's concurrency is called "fearless".

**Lifetimes** are how the compiler checks that a reference never outlives the value it points to. Usually it works them out itself. When it asks you, as in `fn longest<'a>(a: &'a str, b: &'a str) -> &'a str`, it just wants to know which input the returned reference comes from.

## Errors as values

![Flowchart: a function load() returns Result<Config, Error>; let cfg = load()? returns the error to the caller early; match load() handles Ok and Err explicitly; load().unwrap() panics on error and is for tests and prototypes only](/diagrams/lang-rust/errors.svg)

Rust has no exceptions for ordinary errors. A function that can fail returns `Result<T, E>`, and one that may have no value returns `Option<T>`, so the compiler makes you deal with both cases. The `?` operator returns early with the error, which keeps the happy path readable:

```rust
fn load(path: &str) -> Result<Config, anyhow::Error> {
    let text = std::fs::read_to_string(path)?;
    let cfg = toml::from_str(&text)?;
    Ok(cfg)
}
```

The common convention: libraries define error types with `thiserror`, applications use `anyhow` for easy context, and `unwrap()` is kept for tests and cases that truly can't fail.

## Getting along with the borrow checker

- **Clone when it's cheap and simple.** A `.clone()` of a small string is fine while you learn.
- **Own data in structs, borrow in functions.** Structs that hold references need lifetimes everywhere. Structs that own `String` and `Vec` are much easier.
- **Use indexes or IDs instead of pointers** for graphs and trees, with the nodes in a `Vec`.
- **Shared ownership** is explicit: `Rc<T>` in one thread, `Arc<T>` across threads, with `Mutex` or `RwLock` for shared mutation.
- **Async** Rust mostly means **Tokio**. Async closures became stable in Rust 1.85, the same release as the **2024 edition**.

## Questions interviewers ask

- **What is ownership?** Each value has one owner, and is freed when the owner goes out of scope.
- **What are the borrowing rules?** Many shared references or one mutable reference at a time, and no reference may outlive its value.
- **How does Rust prevent data races?** Mutable access is exclusive, and `Send` and `Sync` control what crosses threads.
- **`Result` versus exceptions?** Errors are ordinary return values the compiler makes you handle. `?` propagates them.
- **What is a lifetime?** The span during which a reference is valid. The compiler checks that references never outlive their data.
- **`Rc` versus `Arc`?** Both are reference-counted shared ownership. `Arc` uses atomic counts so it can cross threads.
