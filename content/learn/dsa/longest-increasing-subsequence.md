---
title: Longest Increasing Subsequence
summary: >-
  Find the length of the longest strictly rising sequence you can pick
  out of a list, keeping order but skipping freely: the O(n²) table of
  "longest ending here", then the O(n log n) method that keeps the
  smallest possible tail for every length and binary-searches it.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Given a list `nums`, return the length of its longest **strictly increasing subsequence**. A subsequence keeps the original order but may skip elements: `[3, 7]` is a subsequence of `[3, 5, 7]`, and `[7, 3]` is not.

For `[10, 9, 2, 5, 3, 7, 101, 18]`, the answer is 4, for example `2, 3, 7, 101` (or `2, 5, 7, 18`). For `[7, 7, 7, 7]` it's 1: equal values don't count as increasing.

### What the limits tell us

Up to 2,500 numbers. There are 2ⁿ subsequences, so listing them is out. An O(n²) method does about 6 million steps, which passes. The follow-up asks for O(n log n).

## Approach 1: Longest run ending at each position

### Intuition

Let `dp[i]` be the length of the longest increasing subsequence that **ends at** `nums[i]`. Such a subsequence is either just `nums[i]` alone (length 1), or some increasing subsequence ending at an earlier `nums[j] < nums[i]`, with `nums[i]` added on. So:

```text
dp[i] = 1 + max(dp[j] for j < i if nums[j] < nums[i]), or 1 if there is no such j
```

The answer is the largest `dp[i]` anywhere, since the best subsequence can end at any position.


```go
package main

import "fmt"

func lengthOfLIS(nums []int) int {
	dp := make([]int, len(nums))
	best := 0
	for i := range nums {
		dp[i] = 1
		for j := 0; j < i; j++ {
			if nums[j] < nums[i] {
				dp[i] = max(dp[i], dp[j]+1)
			}
		}
		best = max(best, dp[i])
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{10, 9, 2, 5, 3, 7, 101, 18}, {0, 1, 0, 3, 2, 3}, {7, 7, 7, 7}, {1}, {4, 10, 4, 3, 8, 9}, {1, 3, 6, 7, 9, 4, 10, 5, 6}, {5, 4, 3, 2, 1}}
	want := []int{4, 4, 1, 1, 3, 6, 1}
	for k := range in {
		if got := lengthOfLIS(in[k]); got != want[k] {
			panic(fmt.Sprintf("%v: got %v", in[k], got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function lengthOfLIS(nums) {
  const dp = new Array(nums.length).fill(1);
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < i; j++) {
      if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
    }
  }
  return Math.max(...dp);
}

// --- tests ---
const cases = [
  [[10, 9, 2, 5, 3, 7, 101, 18], 4], [[0, 1, 0, 3, 2, 3], 4], [[7, 7, 7, 7], 1], [[1], 1],
  [[4, 10, 4, 3, 8, 9], 3], [[1, 3, 6, 7, 9, 4, 10, 5, 6], 6], [[5, 4, 3, 2, 1], 1],
];
for (const [nums, want] of cases) {
  const got = lengthOfLIS(nums);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
def length_of_lis(nums):
    dp = [1] * len(nums)
    for i in range(len(nums)):
        for j in range(i):
            if nums[j] < nums[i]:
                dp[i] = max(dp[i], dp[j] + 1)
    return max(dp)

# --- tests ---
CASES = [
    ([10, 9, 2, 5, 3, 7, 101, 18], 4), ([0, 1, 0, 3, 2, 3], 4), ([7, 7, 7, 7], 1), ([1], 1),
    ([4, 10, 4, 3, 8, 9], 3), ([1, 3, 6, 7, 9, 4, 10, 5, 6], 6), ([5, 4, 3, 2, 1], 1),
]
for nums, want in CASES:
    assert length_of_lis(nums) == want, nums
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int lengthOfLIS(int[] nums) {
        int[] dp = new int[nums.length];
        Arrays.fill(dp, 1);
        int best = 0;
        for (int i = 0; i < nums.length; i++) {
            for (int j = 0; j < i; j++) {
                if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
            }
            best = Math.max(best, dp[i]);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{10, 9, 2, 5, 3, 7, 101, 18}, {0, 1, 0, 3, 2, 3}, {7, 7, 7, 7}, {1}, {4, 10, 4, 3, 8, 9}, {1, 3, 6, 7, 9, 4, 10, 5, 6}, {5, 4, 3, 2, 1}};
        int[] want = {4, 4, 1, 1, 3, 6, 1};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().lengthOfLIS(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

`nums = [10, 9, 2, 5, 3, 7, 101, 18]`:

| `i` | `nums[i]` | Earlier smaller values (their `dp`) | `dp[i]` |
|---|---|---|---|
| 0 | 10 | — | 1 |
| 1 | 9 | — | 1 |
| 2 | 2 | — | 1 |
| 3 | 5 | 2 (1) | 2 |
| 4 | 3 | 2 (1) | 2 |
| 5 | 7 | 2 (1), 5 (2), 3 (2) | 3 |
| 6 | 101 | all seven: best is 7 (3) | 4 |
| 7 | 18 | 10, 9, 2, 5, 3, 7 (not 101): best is 7 (3) | 4 |

The largest entry is 4.

### Complexity

Two nested loops: O(n²) time, about 3 million comparisons for 2,500 numbers. The table is O(n) space.

## Approach 2: Smallest tails with binary search

### Intuition

Keep a list `tails`, where `tails[L]` is the **smallest possible last value** of any increasing subsequence of length `L + 1` seen so far. Smaller tails are better: they leave more room for later numbers to extend the sequence.

`tails` is always sorted in increasing order. (If a length-3 sequence ended at 7, its first two elements form a length-2 sequence ending below 7, so `tails[1] < 7`.) For each new number `x`:

- If `x` is bigger than every tail, it extends the longest sequence: append it.
- Otherwise, find the first tail that is **≥ x** and replace it with `x`. Some sequence of that length can now end at `x`, a smaller tail than before.

The length of `tails` at the end is the answer. Finding "the first tail ≥ x" in a sorted list is a binary search, so each number costs O(log n).

`tails` is **not** itself an increasing subsequence of the input: its entries can come from different sequences. Only its length is meaningful.

### Algorithm

1. `tails = []`.
2. For each `x`: find `i`, the first index with `tails[i] >= x`. If `i == len(tails)`, append `x`; otherwise set `tails[i] = x`.
3. Return `len(tails)`.


```go
package main

import (
	"fmt"
	"sort"
)

func lengthOfLIS(nums []int) int {
	tails := []int{}
	for _, x := range nums {
		i := sort.SearchInts(tails, x)
		if i == len(tails) {
			tails = append(tails, x)
		} else {
			tails[i] = x
		}
	}
	return len(tails)
}

// --- tests ---
func main() {
	in := [][]int{{10, 9, 2, 5, 3, 7, 101, 18}, {0, 1, 0, 3, 2, 3}, {7, 7, 7, 7}, {1}, {4, 10, 4, 3, 8, 9}, {1, 3, 6, 7, 9, 4, 10, 5, 6}, {5, 4, 3, 2, 1}}
	want := []int{4, 4, 1, 1, 3, 6, 1}
	for k := range in {
		if got := lengthOfLIS(in[k]); got != want[k] {
			panic(fmt.Sprintf("%v: got %v", in[k], got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function lengthOfLIS(nums) {
  const tails = [];
  for (const x of nums) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = x;
  }
  return tails.length;
}

// --- tests ---
const cases = [
  [[10, 9, 2, 5, 3, 7, 101, 18], 4], [[0, 1, 0, 3, 2, 3], 4], [[7, 7, 7, 7], 1], [[1], 1],
  [[4, 10, 4, 3, 8, 9], 3], [[1, 3, 6, 7, 9, 4, 10, 5, 6], 6], [[5, 4, 3, 2, 1], 1],
];
for (const [nums, want] of cases) {
  const got = lengthOfLIS(nums);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
from bisect import bisect_left


def length_of_lis(nums):
    tails = []
    for x in nums:
        i = bisect_left(tails, x)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return len(tails)

# --- tests ---
CASES = [
    ([10, 9, 2, 5, 3, 7, 101, 18], 4), ([0, 1, 0, 3, 2, 3], 4), ([7, 7, 7, 7], 1), ([1], 1),
    ([4, 10, 4, 3, 8, 9], 3), ([1, 3, 6, 7, 9, 4, 10, 5, 6], 6), ([5, 4, 3, 2, 1], 1),
]
for nums, want in CASES:
    assert length_of_lis(nums) == want, nums
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int lengthOfLIS(int[] nums) {
        int[] tails = new int[nums.length];
        int size = 0;
        for (int x : nums) {
            int i = Arrays.binarySearch(tails, 0, size, x);
            if (i < 0) i = -(i + 1); // not found: binarySearch returns -(insertion point) - 1
            tails[i] = x;
            if (i == size) size++;
        }
        return size;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{10, 9, 2, 5, 3, 7, 101, 18}, {0, 1, 0, 3, 2, 3}, {7, 7, 7, 7}, {1}, {4, 10, 4, 3, 8, 9}, {1, 3, 6, 7, 9, 4, 10, 5, 6}, {5, 4, 3, 2, 1}};
        int[] want = {4, 4, 1, 1, 3, 6, 1};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().lengthOfLIS(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: the tails list for 10, 9, 2, 5, 3, 7, 101 and 18 goes 10, then 9, then 2, then 2 and 5, then 2 and 3, then 2, 3 and 7, then 2, 3, 7 and 101, and finally 2, 3, 7 and 18; its length, 4, is the answer](/diagrams/dsa/longest-increasing-subsequence.svg)

### Walkthrough on the example

`nums = [10, 9, 2, 5, 3, 7, 101, 18]`:

| `x` | First tail ≥ `x` | Action | `tails` |
|---|---|---|---|
| 10 | none | append | 10 |
| 9 | 10 | replace | 9 |
| 2 | 9 | replace | 2 |
| 5 | none | append | 2, 5 |
| 3 | 5 | replace | 2, 3 |
| 7 | none | append | 2, 3, 7 |
| 101 | none | append | 2, 3, 7, 101 |
| 18 | 101 | replace | 2, 3, 7, 18 |

Length 4. Here `2, 3, 7, 18` happens to be a real subsequence, but in general `tails` mixes sequences.

### How the code works

Line numbers are from the Python tab.

Line 7 finds the first position whose tail is at least `x`: `bisect_left` returns the leftmost insertion point, so an equal tail is **replaced**, not extended. That's what makes the sequence strictly increasing: in `[7, 7, 7, 7]`, every 7 replaces the first tail and the length stays 1. Lines 8 to 11 append or replace. Go's `sort.SearchInts` and the JavaScript loop find the same leftmost position. Java's `Arrays.binarySearch` returns `-(insertion point) − 1` when the value isn't present, which the code converts back; when the value is present, values in `tails` are distinct, so the index it returns is the leftmost.

### Complexity

One binary search per number: O(n log n) time. `tails` is O(n) space.

## Which one to use

Give the O(n²) table first; it's easy to justify and often enough. Then the tails method for O(n log n). If the interviewer asks for the subsequence itself, the table version is easier to walk back through; the tails version needs an extra array of predecessors.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Longest ending at each position | O(n²) | O(n) | explaining; rebuilding the sequence |
| Smallest tails + binary search | O(n log n) | O(n) | the answer to give for speed |

## Questions interviewers ask

- **What does `dp[i]` mean in the O(n²) version?** The longest increasing subsequence that ends exactly at `nums[i]`.
- **Why is the answer the maximum of `dp`, not `dp[n − 1]`?** The best sequence can end anywhere.
- **Is `tails` the actual subsequence?** No; only its length is meaningful.
- **How do you allow equal values (non-decreasing)?** Search for the first tail strictly greater than `x` (`bisect_right`).
- **Where else does this appear?** Russian Doll Envelopes, Box Stacking, and patience sorting.
