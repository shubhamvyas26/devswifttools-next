---
title: Logic and proofs for programmers
summary: >-
  The logic you already use in every if statement, De Morgan's laws for
  untangling conditions, and the two proof tools that matter most in code:
  loop invariants and induction.
status: published
updated: '2026-12-11'
level: beginner
---

# Logic and proofs for programmers

A permission check reads `if !(user.isAdmin || user.isOwner) && !doc.isPublic`. A teammate "simplifies" it to `if !user.isAdmin || !user.isOwner && !doc.isPublic`, the tests pass, and for a week any admin who isn't the owner is denied access to private documents.

Rewriting a condition is a small proof, and the teammate got it wrong. A little formal logic makes this kind of change mechanical rather than a guess, and the same habit of thinking, stating what must always be true and checking it, is what makes loops, recursion and concurrent code correct.

## The logic in every condition

Programming conditions are **propositional logic**: statements that are true or false, combined with AND (`&&`), OR (`||`) and NOT (`!`). The rules worth knowing by heart:

- **De Morgan's laws**: `!(a || b)` is `!a && !b`, and `!(a && b)` is `!a || !b`. The teammate's bug was getting the first one wrong.
- **Implication**: "if a then b" is false only when a is true and b is false, so it equals `!a || b`. That's useful for invariants like "if the order is shipped, it has a tracking number": `!shipped || tracking != ""`.
- **Short-circuiting**: `a && b` doesn't evaluate `b` when `a` is false, which is why `user != nil && user.Active` is safe.

When a condition gets complicated, write a truth table: list every combination of inputs and the expected result, and turn it into a table-driven test. Four booleans means 16 rows, which is still a small test.

**Quantifiers** are the other half of logic: "for all" (∀) and "there exists" (∃). In code they're `every` and `some` (`all()` and `any()` in Python). Negating one flips it: "not every order is paid" means "some order is unpaid".

## Loop invariants

![Flowchart: before the loop, lo = 0 and hi = n establish the invariant that the target, if present, is in [lo, hi); each step preserves the invariant and shrinks hi minus lo; eventually the loop ends with lo == hi, the range is empty, so the target is absent](/diagrams/m-logic/invariant.svg)

A **loop invariant** is a statement that's true before the loop starts and stays true after every iteration. To show a loop is correct you check three things:

1. **Initialisation**: the invariant holds before the first iteration.
2. **Maintenance**: if it holds before an iteration, it holds after.
3. **Termination**: the loop ends, and the invariant plus the exit condition give the result you want.

Binary search is the classic case, and famously easy to get wrong:

```go
lo, hi := 0, len(xs)           // invariant: if target is in xs, it is in xs[lo:hi]
for lo < hi {
	mid := lo + (hi-lo)/2       // not (lo+hi)/2, which can overflow
	switch {
	case xs[mid] == target: return mid
	case xs[mid] < target:  lo = mid + 1 // target can't be at or before mid
	default:                hi = mid     // target can't be at or after mid
	}
}
return -1                       // lo == hi: empty range, so not present
```

Write the invariant as a comment. Most off-by-one bugs are places where the code and the invariant disagree about whether a bound is inclusive.

## Induction

![Flowchart: the base case is true for n = 0; the inductive step shows that if it is true for n it is true for n + 1; therefore it is true for every n, 0, 1, 2, 3 and so on. Recursion is induction in code: the base case stops it, and each call trusts the smaller one](/diagrams/m-logic/induction.svg)

**Induction** proves a statement for every natural number: prove it for the base case, then prove that if it holds for n it holds for n + 1. It's the logic behind recursion. When you write a recursive function you're doing an induction proof:

- the **base case** returns directly (an empty list, a leaf node)
- the **recursive case** assumes the call on the smaller input is correct and builds on it

If a recursive function is wrong, either a base case is missing, or the input doesn't actually get smaller on every call, which is the same thing as an induction proof with no ground under it.

## Questions interviewers ask

- **What are De Morgan's laws?** `!(a || b) == !a && !b` and `!(a && b) == !a || !b`.
- **What is a loop invariant?** A property that holds before and after every iteration and, together with the exit condition, proves the loop's result.
- **How do you prove a recursive function correct?** By induction: show the base cases are right, and that each recursive case is right assuming the smaller calls are.
- **Why `lo + (hi - lo) / 2` in binary search?** `lo + hi` can overflow for large indexes.
- **How would you test a complex boolean condition?** A truth table turned into a table-driven test covering every combination.
