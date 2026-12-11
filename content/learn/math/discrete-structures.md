---
title: Sets, relations and modular arithmetic
summary: >-
  The discrete maths that shows up in everyday code: sets and their
  operations, relations and orders, functions, and modular arithmetic in
  hashing, sharding and wrap-around counters.
status: published
updated: '2026-12-11'
level: beginner
---

# Sets, relations and modular arithmetic

A team shards user data across 8 Redis nodes with `hash(userID) % 8`. Traffic grows, they add a ninth node, and the cache hit rate drops from 95% to almost nothing. The database falls over under the sudden load.

Going from `% 8` to `% 9` changes the shard of almost every key: about 8 in 9 of them. That's a fact about modular arithmetic, and it's the reason consistent hashing exists. A handful of discrete maths ideas like this one explain a surprising amount of everyday systems behaviour.

## Sets

A **set** is a collection of distinct items with no order. The operations map directly onto code and SQL:

- **Union** (A ∪ B): in either. SQL `UNION`, merging two lists of tags.
- **Intersection** (A ∩ B): in both. SQL `INNER JOIN` on a key, users who did both X and Y.
- **Difference** (A − B): in A but not B. SQL `EXCEPT`, users who signed up but never paid.
- **Subset** (A ⊆ B): every item of A is in B. "Does this token's scopes cover what the endpoint needs?"

Use real set types for these (`set` in Python, `Set` in JavaScript, `map[K]struct{}` in Go): membership checks are O(1) instead of scanning a list. The **power set**, all subsets of a set, has 2ⁿ members, which is why "try every combination of n feature flags" explodes quickly.

## Relations and orders

![Flowchart: a relation between items can be an equivalence, which is reflexive, symmetric and transitive, like "in the same timezone"; or a partial order, where some pairs are unordered, like task dependencies or versions; a partial order where every pair is comparable is a total order, which is what sort() needs](/diagrams/m-discrete/relations.svg)

A **relation** says which pairs of items are related. Three kinds come up constantly:

- An **equivalence relation** (reflexive, symmetric, transitive) splits items into groups, like "same timezone" or "same email after lower-casing". Grouping, deduplication and union-find are built on it.
- A **partial order** ranks some pairs but not all: task A must run before B, but C is unrelated to both. Build systems, package managers and migrations are partial orders, and a **topological sort** gives one valid order for them.
- A **total order** compares every pair. A sort function needs one: your comparator must be consistent and transitive, or sorting can produce garbage, and in some languages even crash or loop.

Vector clocks and version vectors in distributed systems are partial orders too: two updates can be genuinely concurrent, with neither before the other.

## Functions

A **function** maps each input to exactly one output. Three properties matter in practice:

- **Injective** (one-to-one): different inputs give different outputs. A good ID scheme must be.
- **Surjective** (onto): every possible output is hit.
- **Bijective**: both, so it can be reversed. Encodings like Base64 are bijections. Hashes can't be, because they map infinitely many inputs to a fixed number of outputs, so collisions must exist. That's the **pigeonhole principle**, covered in the counting lesson.

## Modular arithmetic

![Flowchart: the key user:42 is hashed to 2,934,117,503; 2,934,117,503 mod 8 = 7, so the key goes to shard 7 of 8. Add a ninth shard and almost every key's mod changes, which is why consistent hashing exists](/diagrams/m-discrete/mod.svg)

`a mod n` is the remainder after dividing by n, and arithmetic "mod n" wraps around like a clock. You meet it in:

- **Hashing and sharding**: `hash(key) % n` picks a bucket. Changing n remaps nearly everything, as at the top. **Consistent hashing** and **rendezvous hashing** move only about 1/n of keys when a node is added.
- **Ring buffers**: `next = (i + 1) % size` wraps an index around a fixed array.
- **Integer overflow**: fixed-size integers are arithmetic mod 2³² or 2⁶⁴, which is why a counter can wrap to a negative number.
- **Cryptography**: RSA and Diffie-Hellman are built on arithmetic mod large primes.

One trap: in Go, C, Java and JavaScript, `-7 % 3` is `-1`, not `2`. The result takes the sign of the dividend. Python returns `2`. When an index can be negative, use `((a % n) + n) % n`.

## Questions interviewers ask

- **Why does adding a node with modulo sharding move most keys?** `hash % n` and `hash % (n+1)` disagree for almost every hash. Consistent hashing moves only about 1/n of them.
- **What is a topological sort?** An ordering of a partial order, such as task dependencies, in which every item comes after everything it depends on.
- **What must a sort comparator satisfy?** A consistent, transitive total order.
- **Why must hash functions have collisions?** By the pigeonhole principle: infinitely many inputs, finitely many outputs.
- **What is `-7 % 3` in Go and in Python?** `-1` in Go, `2` in Python.
