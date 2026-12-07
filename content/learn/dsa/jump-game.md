---
title: Jump Game
summary: >-
  Decide whether you can hop from the start of a list to its end, where
  each number is your longest jump from there: a table of which positions
  can reach the end, then the greedy one-pass version that only tracks
  the farthest position reachable so far.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You start at index 0 of a list `nums`. Each value `nums[i]` is the **longest** jump you can make from index `i`; you can also jump any shorter distance. Return `True` if you can reach the last index.

- `[2, 3, 1, 1, 4]`: jump 1 step to index 1, then 3 steps to the end. `True`.
- `[3, 2, 1, 0, 4]`: every route lands on index 3, whose value is 0, and you're stuck. `False`.
- `[0]`: you start on the last index. `True`.

### What the limits tell us

Up to 10,000 values, each between 0 and 100,000. An O(n²) method is about 100 million steps: borderline. The values themselves can be huge, so anything that loops over every possible jump length, rather than over positions, is far too slow.

## Approach 1: Which positions can reach the end?

### Intuition

Work backwards. The last index can reach the end: it's already there. Any other index `i` can reach the end if some position it can jump to, `i + 1` up to `i + nums[i]`, can. Fill a table `good[i]` from the right, then return `good[0]`.

This is dynamic programming: each answer comes from answers already computed for positions further right.


```go
package main

import "fmt"

func canJump(nums []int) bool {
	n := len(nums)
	good := make([]bool, n)
	good[n-1] = true
	for i := n - 2; i >= 0; i-- {
		for j := i + 1; j <= min(n-1, i+nums[i]); j++ {
			if good[j] {
				good[i] = true
				break
			}
		}
	}
	return good[0]
}

// --- tests ---
func main() {
	cases := []struct {
		in   []int
		want bool
	}{
		{[]int{2, 3, 1, 1, 4}, true}, {[]int{3, 2, 1, 0, 4}, false}, {[]int{0}, true},
		{[]int{0, 1}, false}, {[]int{1, 0, 1}, false}, {[]int{2, 0, 0}, true},
		{[]int{1, 1, 1, 1}, true}, {[]int{100000, 0, 0}, true},
	}
	for _, c := range cases {
		if got := canJump(c.in); got != c.want {
			panic(fmt.Sprint(c.in, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function canJump(nums) {
  const n = nums.length;
  const good = new Array(n).fill(false);
  good[n - 1] = true;
  for (let i = n - 2; i >= 0; i--) {
    for (let j = i + 1; j <= Math.min(n - 1, i + nums[i]); j++) {
      if (good[j]) {
        good[i] = true;
        break;
      }
    }
  }
  return good[0];
}

// --- tests ---
const cases = [
  [[2, 3, 1, 1, 4], true], [[3, 2, 1, 0, 4], false], [[0], true], [[0, 1], false],
  [[1, 0, 1], false], [[2, 0, 0], true], [[1, 1, 1, 1], true], [[100000, 0, 0], true],
];
for (const [nums, want] of cases) {
  const got = canJump(nums);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
def can_jump(nums):
    n = len(nums)
    good = [False] * n
    good[-1] = True
    for i in range(n - 2, -1, -1):
        for j in range(i + 1, min(n - 1, i + nums[i]) + 1):
            if good[j]:
                good[i] = True
                break
    return good[0]

# --- tests ---
CASES = [
    ([2, 3, 1, 1, 4], True), ([3, 2, 1, 0, 4], False), ([0], True), ([0, 1], False),
    ([1, 0, 1], False), ([2, 0, 0], True), ([1, 1, 1, 1], True), ([100000, 0, 0], True),
]
for nums, want in CASES:
    assert can_jump(nums) == want, nums
print("ok")
```

```java
class Solution {
    boolean canJump(int[] nums) {
        int n = nums.length;
        boolean[] good = new boolean[n];
        good[n - 1] = true;
        for (int i = n - 2; i >= 0; i--) {
            for (int j = i + 1; j <= Math.min(n - 1, i + nums[i]); j++) {
                if (good[j]) {
                    good[i] = true;
                    break;
                }
            }
        }
        return good[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[] {2, 3, 1, 1, 4}, true}, {new int[] {3, 2, 1, 0, 4}, false}, {new int[] {0}, true},
            {new int[] {0, 1}, false}, {new int[] {1, 0, 1}, false}, {new int[] {2, 0, 0}, true},
            {new int[] {1, 1, 1, 1}, true}, {new int[] {100000, 0, 0}, true},
        };
        for (Object[] c : cases) {
            boolean got = new Solution().canJump((int[]) c[0]);
            if (got != (boolean) c[1]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each position checks up to n positions to its right (the `min` caps huge jump values at the end of the list): O(n²) time in the worst case. O(n) space.

## Approach 2: Greedy, tracking the farthest reach

### Intuition

Scan left to right, keeping `reach`: the farthest index you can get to using the positions seen so far. The positions you can stand on always form an unbroken run from 0 to `reach`: if you can get to index 7, you can get to every index before it, because jumps can be any length up to the maximum.

At each index `i`:

- if `i > reach`, you can't stand here, or anywhere after it: return `False`;
- otherwise update `reach = max(reach, i + nums[i])`, and if it covers the last index, return `True`.

No table, no inner loop: one number carries everything that matters.

### Algorithm

1. `reach = 0`.
2. For each index `i`: if `i > reach`, return `False`. Set `reach = max(reach, i + nums[i])`. If `reach >= n − 1`, return `True`.
3. (The loop always returns.)


```go
package main

import "fmt"

func canJump(nums []int) bool {
	reach := 0
	for i, jump := range nums {
		if i > reach {
			return false
		}
		reach = max(reach, i+jump)
		if reach >= len(nums)-1 {
			return true
		}
	}
	return true
}

// --- tests ---
func main() {
	cases := []struct {
		in   []int
		want bool
	}{
		{[]int{2, 3, 1, 1, 4}, true}, {[]int{3, 2, 1, 0, 4}, false}, {[]int{0}, true},
		{[]int{0, 1}, false}, {[]int{1, 0, 1}, false}, {[]int{2, 0, 0}, true},
		{[]int{1, 1, 1, 1}, true}, {[]int{100000, 0, 0}, true},
	}
	for _, c := range cases {
		if got := canJump(c.in); got != c.want {
			panic(fmt.Sprint(c.in, " got ", got))
		}
	}
	long := make([]int, 10000)
	for i := range long {
		long[i] = 1
	}
	long[9998] = 0
	if canJump(long) {
		panic("long")
	}
	fmt.Println("ok")
}
```

```javascript
function canJump(nums) {
  let reach = 0;
  for (let i = 0; i < nums.length; i++) {
    if (i > reach) return false;
    reach = Math.max(reach, i + nums[i]);
    if (reach >= nums.length - 1) return true;
  }
  return true;
}

// --- tests ---
const cases = [
  [[2, 3, 1, 1, 4], true], [[3, 2, 1, 0, 4], false], [[0], true], [[0, 1], false],
  [[1, 0, 1], false], [[2, 0, 0], true], [[1, 1, 1, 1], true], [[100000, 0, 0], true],
];
for (const [nums, want] of cases) {
  const got = canJump(nums);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
const long = new Array(10000).fill(1);
long[9998] = 0;
if (canJump(long)) throw new Error('long');
console.log('ok');
```

```python
def can_jump(nums):
    reach = 0
    for i, jump in enumerate(nums):
        if i > reach:
            return False
        reach = max(reach, i + jump)
        if reach >= len(nums) - 1:
            return True
    return True

# --- tests ---
CASES = [
    ([2, 3, 1, 1, 4], True), ([3, 2, 1, 0, 4], False), ([0], True), ([0, 1], False),
    ([1, 0, 1], False), ([2, 0, 0], True), ([1, 1, 1, 1], True), ([100000, 0, 0], True),
]
for nums, want in CASES:
    assert can_jump(nums) == want, nums
long = [1] * 10000
long[9998] = 0
assert not can_jump(long)
print("ok")
```

```java
class Solution {
    boolean canJump(int[] nums) {
        int reach = 0;
        for (int i = 0; i < nums.length; i++) {
            if (i > reach) return false;
            reach = Math.max(reach, i + nums[i]);
            if (reach >= nums.length - 1) return true;
        }
        return true;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[] {2, 3, 1, 1, 4}, true}, {new int[] {3, 2, 1, 0, 4}, false}, {new int[] {0}, true},
            {new int[] {0, 1}, false}, {new int[] {1, 0, 1}, false}, {new int[] {2, 0, 0}, true},
            {new int[] {1, 1, 1, 1}, true}, {new int[] {100000, 0, 0}, true},
        };
        for (Object[] c : cases) {
            boolean got = new Solution().canJump((int[]) c[0]);
            if (got != (boolean) c[1]) throw new RuntimeException("got " + got);
        }
        int[] longer = new int[10000];
        java.util.Arrays.fill(longer, 1);
        longer[9998] = 0;
        if (new Solution().canJump(longer)) throw new RuntimeException("long");
        System.out.println("ok");
    }
}
```

![Flowchart: in 3, 2, 1, 0, 4, every index before 3 can reach at most index 3, and index 3 holds 0, so the farthest reach stays 3 and the last index, 4, is never reached](/diagrams/dsa/jump-game.svg)

### Walkthrough on the example

`nums = [3, 2, 1, 0, 4]`, last index 4:

| `i` | `nums[i]` | `i > reach`? | `reach` after |
|---|---|---|---|
| 0 | 3 | no | 3 |
| 1 | 2 | no | max(3, 3) = 3 |
| 2 | 1 | no | max(3, 3) = 3 |
| 3 | 0 | no | 3 |
| 4 | 4 | **4 > 3**: return `False` | |

Every position before index 3 reaches exactly index 3, and index 3 can't move.

### How the code works

Line numbers are from the Python tab.

Line 2 starts with only index 0 reachable. Lines 4 and 5 stop as soon as the scan passes the reachable run: there's a gap no jump crosses. Line 6 extends the run with this position's jump. Lines 7 and 8 stop early once the last index is covered, which also means huge jump values never cost anything extra. Line 9 is never reached for a non-empty list, since the loop always returns, but each language needs a return after the loop.

### Why it's correct

By induction on `i`: when the loop reaches index `i` without returning, `reach` is the farthest index reachable using positions `0..i−1`, and every index up to `reach` is reachable. If `i > reach`, no earlier position can jump to `i` or beyond, so the end is unreachable. Otherwise `i` is reachable, and its jump extends the run.

### Complexity

One pass: O(n) time. One variable: O(1) space.

## Which one to use

The greedy scan. Mention the table as the dynamic-programming idea it simplifies: since reachable positions always form one unbroken run, the whole table collapses to its right edge.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Table of positions that reach the end | O(n²) | O(n) | seeing the structure |
| Greedy farthest reach | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **Why is the greedy approach correct?** Reachable indexes form an unbroken run from 0, so the farthest one is all you need.
- **When can you stop early?** As soon as `reach` covers the last index, or the scan passes `reach`.
- **How do you find the fewest jumps (Jump Game II)?** Breadth-first by ranges: each jump extends the current range to the farthest reach within it.
- **What breaks with a value of 0?** Nothing special, unless every route lands on it; then the scan passes `reach` and returns `False`.
- **Why does the O(n²) table cap the inner loop at the end?** Jump values can be 100,000; looping over every jump length would be far too slow.
