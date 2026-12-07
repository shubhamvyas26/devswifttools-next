---
title: Climbing Stairs
summary: >-
  Count the ways to climb n stairs taking one or two steps at a time:
  plain recursion that repeats the same work exponentially, then
  dynamic programming that solves each step once and keeps only the last
  two answers. The first lesson of the dynamic programming module.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

A staircase has `n` steps. Each move climbs **1 or 2** steps. In how many different ways can you reach the top?

For `n = 3` there are 3 ways: 1 + 1 + 1, 1 + 2, and 2 + 1. Order matters, so 1 + 2 and 2 + 1 are different. For `n = 2` there are 2 ways, and for `n = 1` just 1.

### What the limits tell us

`n` is between 1 and 45. The answer for 45 is 1,836,311,903, which still fits in a 32-bit signed integer (the limit is just over 2.1 billion). That's why the limit stops at 45.

### The key observation

Think about the **last move**. To stand on step `n`, you either came from step `n − 1` with a 1-step, or from step `n − 2` with a 2-step. Those two groups of ways don't overlap and together cover everything. So:

```text
ways(n) = ways(n − 1) + ways(n − 2)
ways(1) = 1, ways(2) = 2
```

This is the Fibonacci sequence, shifted by one. Spotting a rule that builds the answer for `n` from answers to smaller versions of the same question is the heart of **dynamic programming**.

## Approach 1: Recursion straight from the rule

### Intuition

Write the rule as a function that calls itself. It's correct, and short, but each call makes two more, and most of them repeat work already done: `ways(5)` computes `ways(3)` twice and `ways(2)` three times. The number of calls grows like the answer itself, about 1.6ⁿ.


```go
package main

import "fmt"

func climbStairs(n int) int {
	if n <= 2 {
		return n
	}
	return climbStairs(n-1) + climbStairs(n-2)
}

// --- tests ---
func main() {
	in := []int{1, 2, 3, 4, 5, 10, 20}
	want := []int{1, 2, 3, 5, 8, 89, 10946}
	for k := range in {
		if got := climbStairs(in[k]); got != want[k] {
			panic(fmt.Sprintf("n=%d: got %v", in[k], got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function climbStairs(n) {
  if (n <= 2) return n;
  return climbStairs(n - 1) + climbStairs(n - 2);
}

// --- tests ---
const cases = [[1, 1], [2, 2], [3, 3], [4, 5], [5, 8], [10, 89], [20, 10946]];
for (const [n, want] of cases) {
  const got = climbStairs(n);
  if (got !== want) throw new Error(`n=${n}: got ${got}`);
}
console.log('ok');
```

```python
def climb_stairs(n):
    if n <= 2:
        return n
    return climb_stairs(n - 1) + climb_stairs(n - 2)

# --- tests ---
for n, want in [(1, 1), (2, 2), (3, 3), (4, 5), (5, 8), (10, 89), (20, 10946)]:
    assert climb_stairs(n) == want, n
print("ok")
```

```java
class Solution {
    int climbStairs(int n) {
        if (n <= 2) return n;
        return climbStairs(n - 1) + climbStairs(n - 2);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[] in = {1, 2, 3, 4, 5, 10, 20};
        int[] want = {1, 2, 3, 5, 8, 89, 10946};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().climbStairs(in[k]);
            if (got != want[k]) throw new RuntimeException("n=" + in[k] + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

The tests stop at `n = 20`. At `n = 45` this version makes about 3.7 billion calls and takes many seconds even in a fast language.

### Complexity

O(φⁿ) time, where φ ≈ 1.618: exponential. O(n) stack depth.

## Approach 2: Solve each step once

### Intuition

There are only `n` different questions, `ways(1)` to `ways(n)`; the recursion just asks them over and over. Two ways to fix that:

- **Memoization** (top-down): keep the recursion, but store each answer the first time it's computed and return the stored value after that. In Python, `@functools.cache` on the function does exactly this.
- **Tabulation** (bottom-up): compute `ways(1)`, `ways(2)`, `ways(3)`, … in order, each from the two before it, which are already known.

Bottom-up needs only the **last two** values at any moment, so instead of a table of `n` numbers, keep two variables and slide them along.

### Algorithm

1. If `n <= 2`, return `n`.
2. Set `prev = 1` (ways to reach step 1) and `cur = 2` (step 2).
3. Repeat for steps 3 to `n`: `prev, cur = cur, prev + cur`.
4. Return `cur`.


```go
package main

import "fmt"

func climbStairs(n int) int {
	if n <= 2 {
		return n
	}
	prev, cur := 1, 2
	for i := 3; i <= n; i++ {
		prev, cur = cur, prev+cur
	}
	return cur
}

// --- tests ---
func main() {
	in := []int{1, 2, 3, 4, 5, 10, 20, 45}
	want := []int{1, 2, 3, 5, 8, 89, 10946, 1836311903}
	for k := range in {
		if got := climbStairs(in[k]); got != want[k] {
			panic(fmt.Sprintf("n=%d: got %v", in[k], got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function climbStairs(n) {
  if (n <= 2) return n;
  let prev = 1;
  let cur = 2;
  for (let i = 3; i <= n; i++) [prev, cur] = [cur, prev + cur];
  return cur;
}

// --- tests ---
const cases = [[1, 1], [2, 2], [3, 3], [4, 5], [5, 8], [10, 89], [20, 10946], [45, 1836311903]];
for (const [n, want] of cases) {
  const got = climbStairs(n);
  if (got !== want) throw new Error(`n=${n}: got ${got}`);
}
console.log('ok');
```

```python
def climb_stairs(n):
    if n <= 2:
        return n
    prev, cur = 1, 2
    for _ in range(3, n + 1):
        prev, cur = cur, prev + cur
    return cur

# --- tests ---
CASES = [(1, 1), (2, 2), (3, 3), (4, 5), (5, 8), (10, 89), (20, 10946), (45, 1836311903)]
for n, want in CASES:
    assert climb_stairs(n) == want, n
print("ok")
```

```java
class Solution {
    int climbStairs(int n) {
        if (n <= 2) return n;
        int prev = 1, cur = 2;
        for (int i = 3; i <= n; i++) {
            int next = prev + cur;
            prev = cur;
            cur = next;
        }
        return cur;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[] in = {1, 2, 3, 4, 5, 10, 20, 45};
        int[] want = {1, 2, 3, 5, 8, 89, 10946, 1836311903};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().climbStairs(in[k]);
            if (got != want[k]) throw new RuntimeException("n=" + in[k] + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: the ways to reach each step are the sum of the ways to reach the two steps below it, one step and two steps back: 1, 2, 3, 5 and 8 ways for steps 1 to 5](/diagrams/dsa/climbing-stairs.svg)

### Walkthrough on the example

`n = 5`:

| Step | `prev` (ways to step − 1) | `cur` (ways to this step) |
|---|---|---|
| 2 | 1 | 2 |
| 3 | 2 | 3 |
| 4 | 3 | 5 |
| 5 | 5 | 8 |

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 answer the two smallest cases directly. Line 4 holds the answers for steps 1 and 2. Line 6 moves one step up: the new `cur` is the sum of the previous two, and the old `cur` becomes `prev`. The tuple assignment computes the right-hand side first, so no temporary variable is needed; Java has no tuple assignment and uses `next`.

### Complexity

One loop of `n − 2` steps: O(n) time. Two variables: O(1) space.

## Which one to use

Bottom-up with two variables. In an interview, say the steps out loud, because they're the recipe for every problem in this module: define what `ways(i)` means, find the rule that builds it from smaller answers, set the base cases, pick an order that computes each answer after the ones it needs, then see how much of the table you really keep.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Plain recursion | O(1.6ⁿ) | O(n) stack | showing the rule |
| Memoized recursion | O(n) | O(n) | when the order of answers is awkward |
| Bottom-up, two variables | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **What's the recurrence, and why?** `ways(n) = ways(n − 1) + ways(n − 2)`: the last move was a 1-step or a 2-step.
- **Why is plain recursion exponential?** It recomputes the same smaller answers again and again.
- **Memoization or tabulation?** Same complexity; tabulation avoids recursion and often allows less memory.
- **What if you can take 1, 2 or 3 steps?** Add `ways(n − 3)`, and keep three variables.
- **Can you go faster than O(n)?** Yes: Fibonacci by matrix powers in O(log n), rarely needed.
