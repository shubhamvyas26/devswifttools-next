---
title: Modern C++
summary: >-
  Writing C++ that is safe by default: RAII, smart pointers and clear
  ownership, value semantics and moves, what C++20, C++23 and C++26 add,
  and the habits that keep undefined behaviour out.
status: published
updated: '2026-12-11'
level: advanced
---

# Modern C++

A C++ service leaks memory slowly: 50 MB a day, a restart every week. The culprit is a function that does `auto* buf = new char[size];` and has an early `return` on an error path, three screens below, that skips the matching `delete[]`. Another function throws an exception between `mutex.lock()` and `mutex.unlock()`, and the service deadlocks once a month.

Modern C++ has a rule that removes both bugs: **every resource is owned by an object whose destructor releases it**. No naked `new`, no manual `unlock`. Code written that way is short, fast and much safer, and it's how C++ has been meant to be written since C++11.

## RAII

![Flowchart: auto f = std::ifstream(path) has its constructor open the file; the code uses it and may return early or throw; at the end of the scope the destructor closes it on every path; the same idea is used everywhere, in unique_ptr, lock_guard and vector](/diagrams/lang-cpp/raii.svg)

**RAII** (resource acquisition is initialisation) ties a resource's lifetime to a scope. The constructor acquires it, and the destructor releases it, whether the scope ends normally, by an early `return`, or by an exception:

```cpp
void save(const std::string& path, std::span<const std::byte> data) {
    std::lock_guard lock(mu_);              // unlocks on every exit
    auto buf = std::make_unique<char[]>(n); // freed on every exit
    std::ofstream out(path);                // closed on every exit
    // ...
}
```

Files, sockets, locks, memory, database transactions: wrap each in a type with a destructor and the cleanup can't be forgotten.

## Say who owns it in the type

![Flowchart: who owns this object? The scope owns it: a value or a container, std::vector<T> or T, the default; one owner on the heap: std::unique_ptr<T>, moved not copied; several owners: std::shared_ptr<T>, reference counted, used sparingly; nobody here, just looking: T& or T*, borrowing only, never deleting](/diagrams/lang-cpp/owners.svg)

- Prefer **values and containers**. `std::vector`, `std::string` and plain members manage their own memory.
- Use **`std::unique_ptr`** for a single owner on the heap, made with `std::make_unique`. It can be moved, not copied, and costs nothing extra over a raw pointer.
- Use **`std::shared_ptr`** only when ownership is truly shared. It adds atomic reference counting, and cycles leak unless broken with `weak_ptr`.
- A raw pointer or reference means "I'm looking, not owning". It never `delete`s.

**Move semantics** (since C++11) make returning and passing big values cheap: a `std::vector` that's moved hands over its buffer instead of copying it. Return by value freely. The compiler elides or moves.

## What the recent standards add

- **C++20**: concepts (readable constraints on templates), ranges (`std::views::filter`, composable pipelines), coroutines, `std::span`, `std::format`, modules, and the spaceship operator `<=>`.
- **C++23**: `std::expected<T, E>` for error handling without exceptions, `std::print`, `std::mdspan`, `std::flat_map`, and `import std;`.
- **C++26** (feature-complete in 2025, being finalised): **static reflection**, **contracts** (`pre` and `post` conditions), `std::execution` for structured async, and hardened standard library modes that bounds-check by default in safe builds.

Compiler support lags the standard, so check that what you use is supported in your GCC, Clang or MSVC version.

## Keeping undefined behaviour out

C++ still lets you write **undefined behaviour**: out-of-bounds access, use after free, signed overflow, data races. The compiler may assume it never happens, so the results can be anything. Defend in layers:

- Turn on warnings (`-Wall -Wextra -Werror`) and use `clang-tidy` with the C++ Core Guidelines checks.
- Run tests under **sanitizers**: AddressSanitizer for memory errors, UndefinedBehaviorSanitizer, ThreadSanitizer for races. They catch most of these bugs in CI.
- Enable the hardened standard library mode (`_GLIBCXX_ASSERTIONS`, or libc++ hardening) to bounds-check containers.
- Fuzz anything that parses untrusted input.

Memory-safety pressure on C++ is real: US agencies recommend memory-safe languages for new code, and many teams now write new components in Rust while keeping and hardening existing C++.

## Questions interviewers ask

- **What is RAII?** Tying a resource's lifetime to an object, so its destructor releases the resource on every exit path.
- **`unique_ptr` versus `shared_ptr`?** Single, movable ownership at no extra cost, versus shared, reference-counted ownership.
- **What are move semantics?** Transferring a value's resources instead of copying them, for example handing over a vector's buffer.
- **What is undefined behaviour?** Operations the standard gives no meaning to, like out-of-bounds access. The compiler may assume they never happen.
- **How do you find memory bugs in C++?** Sanitizers in CI, static analysis, hardened library modes and fuzzing.
- **What does `std::expected` give you?** A return type holding either a value or an error, for error handling without exceptions.
