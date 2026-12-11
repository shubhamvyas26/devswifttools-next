---
title: Counting and combinatorics
summary: >-
  Permutations, combinations and the pigeonhole principle, applied to the
  questions engineers actually ask: how many tests, how big an ID space, how
  likely a collision, and how many combinations is too many.
status: published
updated: '2026-12-11'
level: beginner
---

# Counting and combinatorics

A service generates 8-character random IDs from lowercase letters and digits for short links. "That's 36⁸, about 2.8 trillion, we'll never collide," the design review agrees. After 3 million links, the first duplicate-key error appears in production, and it happens again every few days.

The review counted the wrong thing. The question isn't "how many IDs exist" but "how likely is it that *any two* of the IDs we've made are equal", and that grows with the number of *pairs*, which grows with the square of the count. That's the **birthday problem**, and it's one of several counting results every engineer should be able to do on a whiteboard.

## Order and repetition

![Flowchart: choosing k items from n; if order matters and there are no repeats, use permutations, n! / (n − k)!; if order is ignored and there are no repeats, use combinations, n! / (k! (n − k)!); if order matters and repeats are allowed, n^k, as for PINs and passwords](/diagrams/m-count/choose.svg)

Almost every counting question comes down to two questions: does order matter, and can items repeat?

- **Sequences with repetition**: nᵏ. A 4-digit PIN has 10⁴ = 10,000 options. A 12-character password from 94 printable characters has about 4.8 × 10²³, around 78 bits.
- **Permutations** (order matters, no repeats): n! / (n − k)!. The number of ways to order 10 tasks is 10! ≈ 3.6 million, so "try every order" stops working past about a dozen items.
- **Combinations** (order doesn't matter, no repeats): "n choose k" = n! / (k! (n − k)!). Pairwise testing of 20 feature flags needs to cover C(20, 2) = 190 pairs, far fewer than the 2²⁰ ≈ 1 million full combinations.

Two shortcuts help with sizes. 2¹⁰ ≈ 1,000, so 2²⁰ ≈ a million, 2³⁰ ≈ a billion and 2⁴⁰ ≈ a trillion. And bits of randomness are log₂ of the count: 36⁸ ≈ 2⁴¹, about 41 bits.

## The pigeonhole principle

If you put n + 1 items into n boxes, some box holds at least two. It sounds trivial, but it settles questions quickly:

- A 32-bit hash of 5 billion distinct strings must have collisions.
- Compression can't shrink every file: there are fewer short files than long ones.
- Among any 13 people, two share a birth month.

## Collisions come sooner than you think

![Flowchart: with 23 people and 365 birthdays there is a 50% chance two share one; the rule of thumb is a 50% collision chance after about the square root of the space; 32-bit IDs are likely to collide after about 77,000; 122-bit UUIDv4 is safe for trillions](/diagrams/m-count/birthday.svg)

With k random values from a space of size N, there are about k²/2 pairs, and each pair matches with probability 1/N. So collisions become likely once k²/2 approaches N, at around k ≈ √N, and more precisely the chance of at least one collision is about 1 − e^(−k²/2N).

For the short links, N = 2.8 × 10¹², and √N ≈ 1.7 million. By 3 million links, a collision was more likely than not. The fixes are all standard:

- **Use more bits.** UUIDv4 has 122 random bits, so you'd need around 2.7 × 10¹⁸ IDs for a 50% chance. **UUIDv7** keeps about 74 random bits and puts a timestamp first, which keeps database indexes sorted and is the usual choice for new database keys.
- **Check and retry** on insert, with a unique constraint. You need it anyway.
- **Don't use randomness for short IDs**: encode a counter or a database sequence instead, such as Base62 of an auto-increment.

The same arithmetic tells you that a 64-bit hash is fine for deduplicating millions of items, but risky for billions, and that a 32-bit hash is only good for thousands.

## Questions interviewers ask

- **Permutations versus combinations?** Permutations count ordered arrangements. Combinations count unordered selections.
- **What is the birthday problem?** In a group of 23, there's a 50% chance two share a birthday, because collisions grow with the number of pairs.
- **When do random IDs start colliding?** Around the square root of the ID space.
- **What is the pigeonhole principle?** n + 1 items in n boxes means some box has two. It proves hash collisions must exist.
- **How many bits of entropy does a random 8-character alphanumeric string have?** log₂(36⁸) ≈ 41 bits.
