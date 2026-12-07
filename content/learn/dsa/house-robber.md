---
title: House Robber
summary: >-
  Choose houses to rob for the biggest total without taking two
  neighbours: top-down recursion with a memo that asks "take this house
  or skip it", then the bottom-up version that keeps only two running
  totals.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Houses stand in a row; `nums[i]` is the money in house `i`. You can't take money from two **adjacent** houses (their alarms are linked). Return the most money you can take.

For `[1, 2, 3, 1]`, take houses 0 and 2: 1 + 3 = 4. For `[2, 7, 9, 3, 1]`, take houses 0, 2 and 4: 2 + 9 + 1 = 12. Taking the single biggest values greedily doesn't work in general: in `[2, 1, 1, 2]`, the best is the two 2s at the ends, 4.

### What the limits tell us

Up to 100 houses, each with 0 to 400. There are about 2¹⁰⁰ valid choices of houses, far too many to try. But the choice for each house only interacts with its neighbours, which is the kind of structure dynamic programming handles.

### The key observation

Look at the last house, `i`. Either you **skip** it, and the best total is whatever is best for houses `0..i−1`, or you **take** it, which rules out house `i − 1`, so the total is `nums[i]` plus the best for houses `0..i−2`:

```text
best(i) = max(best(i − 1), nums[i] + best(i − 2))
best(−1) = best(−2) = 0      (no houses, no money)
```

## Approach 1: Top-down with a memo

### Intuition

Write the rule as a recursive function and store each answer the first time it's computed, so each `best(i)` is worked out once. This is the most direct translation of the rule into code: you never have to think about the order in which answers are filled in.


```go
package main

import "fmt"

func rob(nums []int) int {
	memo := map[int]int{}
	var best func(i int) int
	best = func(i int) int {
		if i < 0 {
			return 0
		}
		if v, ok := memo[i]; ok {
			return v
		}
		v := max(best(i-1), nums[i]+best(i-2))
		memo[i] = v
		return v
	}
	return best(len(nums) - 1)
}

// --- tests ---
func main() {
	in := [][]int{{1, 2, 3, 1}, {2, 7, 9, 3, 1}, {5}, {2, 1}, {2, 1, 1, 2}, {0, 0}}
	want := []int{4, 12, 5, 2, 4, 0}
	for k := range in {
		if got := rob(in[k]); got != want[k] {
			panic(fmt.Sprintf("%v: got %v", in[k], got))
		}
	}
	big := make([]int, 100)
	for i := range big {
		big[i] = 400
	}
	if rob(big) != 20000 {
		panic("big")
	}
	fmt.Println("ok")
}
```

```javascript
function rob(nums) {
  const memo = new Map();
  const best = (i) => {
    if (i < 0) return 0;
    if (memo.has(i)) return memo.get(i);
    const v = Math.max(best(i - 1), nums[i] + best(i - 2));
    memo.set(i, v);
    return v;
  };
  return best(nums.length - 1);
}

// --- tests ---
const cases = [[[1, 2, 3, 1], 4], [[2, 7, 9, 3, 1], 12], [[5], 5], [[2, 1], 2], [[2, 1, 1, 2], 4], [[0, 0], 0]];
for (const [nums, want] of cases) {
  const got = rob(nums);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
if (rob(new Array(100).fill(400)) !== 20000) throw new Error('big');
console.log('ok');
```

```python
from functools import cache


def rob(nums):
    @cache
    def best(i):
        if i < 0:
            return 0
        return max(best(i - 1), nums[i] + best(i - 2))

    return best(len(nums) - 1)

# --- tests ---
CASES = [([1, 2, 3, 1], 4), ([2, 7, 9, 3, 1], 12), ([5], 5), ([2, 1], 2), ([2, 1, 1, 2], 4), ([0, 0], 0)]
for nums, want in CASES:
    assert rob(nums) == want, nums
assert rob([400] * 100) == 20000
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    private int[] nums, memo;

    int rob(int[] nums) {
        this.nums = nums;
        memo = new int[nums.length];
        Arrays.fill(memo, -1);
        return best(nums.length - 1);
    }

    private int best(int i) {
        if (i < 0) return 0;
        if (memo[i] >= 0) return memo[i];
        return memo[i] = Math.max(best(i - 1), nums[i] + best(i - 2));
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{1, 2, 3, 1}, {2, 7, 9, 3, 1}, {5}, {2, 1}, {2, 1, 1, 2}, {0, 0}};
        int[] want = {4, 12, 5, 2, 4, 0};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().rob(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        int[] big = new int[100];
        Arrays.fill(big, 400);
        if (new Solution().rob(big) != 20000) throw new RuntimeException("big");
        System.out.println("ok");
    }
}
```

`@functools.cache` (Python 3.9+) wraps a function so that repeated calls with the same arguments return the stored result. Java's memo uses −1 for "not computed yet", which is safe because every real answer is at least 0.

### Complexity

Each `best(i)` is computed once from two stored values: O(n) time. The memo and the recursion depth are O(n) space.

## Approach 2: Bottom-up with two running totals

### Intuition

`best(i)` only needs `best(i − 1)` and `best(i − 2)`. So go through the houses from left to right and keep just those two numbers: `prev2`, the best total up to two houses back, and `prev1`, the best up to the previous house. For each house, the new best is `max(prev1, prev2 + money)`, then slide both along.

### Algorithm

1. `prev2 = prev1 = 0`.
2. For each house with `money`: `prev2, prev1 = prev1, max(prev1, prev2 + money)`.
3. Return `prev1`.


```go
package main

import "fmt"

func rob(nums []int) int {
	prev2, prev1 := 0, 0
	for _, money := range nums {
		prev2, prev1 = prev1, max(prev1, prev2+money)
	}
	return prev1
}

// --- tests ---
func main() {
	in := [][]int{{1, 2, 3, 1}, {2, 7, 9, 3, 1}, {5}, {2, 1}, {2, 1, 1, 2}, {0, 0}}
	want := []int{4, 12, 5, 2, 4, 0}
	for k := range in {
		if got := rob(in[k]); got != want[k] {
			panic(fmt.Sprintf("%v: got %v", in[k], got))
		}
	}
	big := make([]int, 100)
	for i := range big {
		big[i] = 400
	}
	if rob(big) != 20000 {
		panic("big")
	}
	fmt.Println("ok")
}
```

```javascript
function rob(nums) {
  let prev2 = 0;
  let prev1 = 0;
  for (const money of nums) [prev2, prev1] = [prev1, Math.max(prev1, prev2 + money)];
  return prev1;
}

// --- tests ---
const cases = [[[1, 2, 3, 1], 4], [[2, 7, 9, 3, 1], 12], [[5], 5], [[2, 1], 2], [[2, 1, 1, 2], 4], [[0, 0], 0]];
for (const [nums, want] of cases) {
  const got = rob(nums);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
if (rob(new Array(100).fill(400)) !== 20000) throw new Error('big');
console.log('ok');
```

```python
def rob(nums):
    prev2 = prev1 = 0
    for money in nums:
        prev2, prev1 = prev1, max(prev1, prev2 + money)
    return prev1

# --- tests ---
CASES = [([1, 2, 3, 1], 4), ([2, 7, 9, 3, 1], 12), ([5], 5), ([2, 1], 2), ([2, 1, 1, 2], 4), ([0, 0], 0)]
for nums, want in CASES:
    assert rob(nums) == want, nums
assert rob([400] * 100) == 20000
print("ok")
```

```java
class Solution {
    int rob(int[] nums) {
        int prev2 = 0, prev1 = 0;
        for (int money : nums) {
            int cur = Math.max(prev1, prev2 + money);
            prev2 = prev1;
            prev1 = cur;
        }
        return prev1;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{1, 2, 3, 1}, {2, 7, 9, 3, 1}, {5}, {2, 1}, {2, 1, 1, 2}, {0, 0}};
        int[] want = {4, 12, 5, 2, 4, 0};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().rob(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        int[] big = new int[100];
        java.util.Arrays.fill(big, 400);
        if (new Solution().rob(big) != 20000) throw new RuntimeException("big");
        System.out.println("ok");
    }
}
```

![Flowchart: for houses holding 2, 7, 9, 3 and 1, the best total so far is 2, 7, 11, 11 and 12; each house either skips, keeping the previous best, or takes its money plus the best from two houses back; the winning plan takes houses 0, 2 and 4](/diagrams/dsa/house-robber.svg)

### Walkthrough on the example

`nums = [2, 7, 9, 3, 1]`:

| House | Money | Skip it (`prev1`) | Take it (`prev2 + money`) | New `prev1` |
|---|---|---|---|---|
| 0 | 2 | 0 | 0 + 2 | 2 |
| 1 | 7 | 2 | 0 + 7 | 7 |
| 2 | 9 | 7 | 2 + 9 | 11 |
| 3 | 3 | 11 | 7 + 3 | 11 |
| 4 | 1 | 11 | 11 + 1 | 12 |

### How the code works

Line numbers are from the Python tab.

Line 2 starts both totals at 0, the best with no houses. Line 4 is the whole rule: skipping keeps `prev1`; taking adds this house to `prev2`, the best that ends at least two houses back. The tuple assignment reads the old `prev1` and `prev2` before changing either. Line 5 returns the best over all houses.

### Why it's correct

After processing house `i`, `prev1` is the best total using houses `0..i` and `prev2` the best using `0..i−1`. Every valid choice either skips house `i` (covered by the old `prev1`) or takes it and skips `i − 1` (covered by the old `prev2` plus `nums[i]`), so the maximum of the two is the best for `0..i`.

### Complexity

One pass: O(n) time. Two variables: O(1) space.

## Which one to use

Bottom-up with two totals. Start from the top-down version if it helps you find the rule, then show how the memo shrinks to two numbers.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Try every set of houses | O(2ⁿ) | O(n) | nothing |
| Top-down with a memo | O(n) | O(n) | finding the rule |
| Bottom-up, two totals | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **What's the recurrence?** `best(i) = max(best(i − 1), nums[i] + best(i − 2))`: skip the house or take it.
- **Why doesn't greedy work?** Taking the biggest value can block two neighbours worth more together.
- **What if the houses form a circle (House Robber II)?** The first and last are adjacent: solve without the first, then without the last, and take the better.
- **How do you return which houses to rob?** Keep the full table and walk back, checking which choice gave each value.
- **What about houses in a tree (House Robber III)?** For each node, return the best with and without it, computed from its children.
