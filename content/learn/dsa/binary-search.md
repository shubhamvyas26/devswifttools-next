---
title: Binary Search
summary: >-
  Find a number in a sorted list by halving the search range each step:
  a linear scan for comparison, then binary search written so the
  boundaries are right, with the overflow and off-by-one traps that make
  it famous.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

You are given a list `nums` of whole numbers, **sorted in increasing order** with no repeats, and a number `target`. Return the position of `target` in `nums`, or −1 if it isn't there. The solution must run in O(log n) time.

For `nums = [-1, 0, 3, 5, 9, 12]` and `target = 9`, the answer is 4. For `target = 2`, it's −1.

### What the limits tell us

There are up to 10,000 numbers. O(log n) means about 14 steps for 10,000 numbers, and only about 30 for a billion. That's only possible by not looking at most of the list, which the sorted order allows.

## Approach 1: Check every number

### Intuition

Walk from the start and stop when you find the target. Because the list is sorted, you can also stop early once you pass a number bigger than the target. It's still O(n): the target might be at the end.


```go
package main

import "fmt"

func search(nums []int, target int) int {
	for i, v := range nums {
		if v == target {
			return i
		}
		if v > target {
			break
		}
	}
	return -1
}

// --- tests ---
func main() {
	nums := [][]int{{-1, 0, 3, 5, 9, 12}, {-1, 0, 3, 5, 9, 12}, {5}, {5}, {1, 3}, {2, 4, 6, 8}}
	targets := []int{9, 2, 5, -5, 3, 2}
	want := []int{4, -1, 0, -1, 1, 0}
	for k := range nums {
		if got := search(nums[k], targets[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function search(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] === target) return i;
    if (nums[i] > target) break;
  }
  return -1;
}

// --- tests ---
const cases = [
  [[-1, 0, 3, 5, 9, 12], 9, 4], [[-1, 0, 3, 5, 9, 12], 2, -1], [[5], 5, 0],
  [[5], -5, -1], [[1, 3], 3, 1], [[2, 4, 6, 8], 2, 0],
];
for (const [nums, target, want] of cases) {
  const got = search(nums, target);
  if (got !== want) throw new Error(`${nums}, ${target}: got ${got}`);
}
console.log('ok');
```

```python
def search(nums, target):
    for i, v in enumerate(nums):
        if v == target:
            return i
        if v > target:
            break
    return -1

# --- tests ---
CASES = [
    ([-1, 0, 3, 5, 9, 12], 9, 4), ([-1, 0, 3, 5, 9, 12], 2, -1), ([5], 5, 0),
    ([5], -5, -1), ([1, 3], 3, 1), ([2, 4, 6, 8], 2, 0),
]
for nums, target, want in CASES:
    assert search(nums, target) == want, (nums, target, want)
print("ok")
```

```java
class Solution {
    int search(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            if (nums[i] == target) return i;
            if (nums[i] > target) break;
        }
        return -1;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{-1, 0, 3, 5, 9, 12}, {-1, 0, 3, 5, 9, 12}, {5}, {5}, {1, 3}, {2, 4, 6, 8}};
        int[] targets = {9, 2, 5, -5, 3, 2};
        int[] want = {4, -1, 0, -1, 1, 0};
        for (int k = 0; k < nums.length; k++) {
            int got = new Solution().search(nums[k], targets[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n) time, O(1) space. It ignores most of what the sorted order tells us.

## Approach 2: Halve the range each step

### Intuition

Think of finding a word in a printed dictionary. You don't start at page one. You open it in the middle; if your word comes earlier, the whole second half is irrelevant, and the other way round. Each look throws away half of what's left.

Keep a range `[lo, hi]` of positions where the target could still be. Look at the middle position `mid`:

- If `nums[mid]` is the target, done.
- If it's smaller, the target can only be to the right: `lo = mid + 1`.
- If it's bigger, the target can only be to the left: `hi = mid − 1`.

When the range becomes empty (`lo > hi`), the target isn't there.

The whole trick is keeping the meaning of `lo` and `hi` consistent. Here both are **inclusive**: the target, if present, is somewhere in `nums[lo..hi]`, including both ends. That's why the loop runs while `lo <= hi` (a range of one element is still worth checking) and why both updates step past `mid` (we've already ruled `mid` out).

### Algorithm

1. Set `lo = 0` and `hi = len(nums) − 1`.
2. While `lo <= hi`:
   1. `mid = lo + (hi − lo) / 2`, rounded down.
   2. If `nums[mid] == target`, return `mid`.
   3. If `nums[mid] < target`, set `lo = mid + 1`; otherwise set `hi = mid − 1`.
3. Return −1.


```go
package main

import "fmt"

func search(nums []int, target int) int {
	lo, hi := 0, len(nums)-1
	for lo <= hi {
		mid := lo + (hi-lo)/2
		switch {
		case nums[mid] == target:
			return mid
		case nums[mid] < target:
			lo = mid + 1
		default:
			hi = mid - 1
		}
	}
	return -1
}

// --- tests ---
func main() {
	nums := [][]int{{-1, 0, 3, 5, 9, 12}, {-1, 0, 3, 5, 9, 12}, {5}, {5}, {1, 3}, {2, 4, 6, 8}}
	targets := []int{9, 2, 5, -5, 3, 2}
	want := []int{4, -1, 0, -1, 1, 0}
	for k := range nums {
		if got := search(nums[k], targets[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function search(nums, target) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

// --- tests ---
const cases = [
  [[-1, 0, 3, 5, 9, 12], 9, 4], [[-1, 0, 3, 5, 9, 12], 2, -1], [[5], 5, 0],
  [[5], -5, -1], [[1, 3], 3, 1], [[2, 4, 6, 8], 2, 0],
];
for (const [nums, target, want] of cases) {
  const got = search(nums, target);
  if (got !== want) throw new Error(`${nums}, ${target}: got ${got}`);
}
console.log('ok');
```

```python
def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

# --- tests ---
CASES = [
    ([-1, 0, 3, 5, 9, 12], 9, 4), ([-1, 0, 3, 5, 9, 12], 2, -1), ([5], 5, 0),
    ([5], -5, -1), ([1, 3], 3, 1), ([2, 4, 6, 8], 2, 0),
]
for nums, target, want in CASES:
    assert search(nums, target) == want, (nums, target, want)
print("ok")
```

```java
class Solution {
    int search(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{-1, 0, 3, 5, 9, 12}, {-1, 0, 3, 5, 9, 12}, {5}, {5}, {1, 3}, {2, 4, 6, 8}};
        int[] targets = {9, 2, 5, -5, 3, 2};
        int[] want = {4, -1, 0, -1, 1, 0};
        for (int k = 0; k < nums.length; k++) {
            int got = new Solution().search(nums[k], targets[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: searching for 9 in -1, 0, 3, 5, 9, 12, the first look is at position 2, which holds 3, so the left half is dropped; the second look is at position 4, which holds 9, so the answer is 4](/diagrams/dsa/binary-search.svg)

### Walkthrough on the example

`nums = [-1, 0, 3, 5, 9, 12]`, `target = 9`:

| `lo` | `hi` | `mid` | `nums[mid]` | Decision |
|---|---|---|---|---|
| 0 | 5 | 2 | 3 | 3 < 9: `lo = 3` |
| 3 | 5 | 4 | 9 | found: return 4 |

With `target = 2`: mid 2 holds 3, too big, so `hi = 1`; mid 0 holds −1, too small, so `lo = 1`; mid 1 holds 0, too small, so `lo = 2`. Now `lo > hi` and we return −1. Three looks instead of six.

### How the code works

Line numbers are from the Python tab.

Line 2 makes the range the whole list. Line 3's `<=` lets a one-element range be checked; with `<`, the search would miss a target at the last remaining position. Line 4 takes the middle, rounding down. Lines 5 to 10 compare and move one boundary **past** `mid`. Forgetting the `+ 1` or `− 1` is the classic bug: with `lo = mid`, a range of two elements can keep choosing the same `mid` forever.

Java and Go write the middle as `lo + (hi − lo) / 2`. With 32-bit integers, `(lo + hi) / 2` can overflow when both are above about a billion, giving a negative index; this exact bug sat in Java's standard library for nine years before it was found in 2006. Python's integers can't overflow, so `(lo + hi) // 2` is fine there. JavaScript's `>> 1` halves and rounds down in one step.

### Why it's correct

The loop keeps one promise: if `target` is in `nums`, it's in `nums[lo..hi]`. It's true at the start, and each update only removes positions that can't hold the target, because the list is sorted. The range shrinks every step, so the loop ends: either by finding the target, or with an empty range, which by the promise means the target isn't there.

### Complexity

Each step halves the range, so there are at most about log₂ n + 1 steps: O(log n) time, 14 steps for 10,000 numbers. O(1) extra space.

## Which one to use

Binary search, written with one consistent rule for the boundaries. Pick inclusive `[lo, hi]` with `lo <= hi` as here, or half-open `[lo, hi)` with `lo < hi` and `hi = mid`, and don't mix them.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Check every number | O(n) | O(1) | unsorted data |
| Binary search | O(log n) | O(1) | the answer to give |

## Questions interviewers ask

- **Why `lo + (hi − lo) / 2` instead of `(lo + hi) / 2`?** To avoid integer overflow when indexes are large.
- **Why `lo <= hi` and not `lo < hi`?** With an inclusive range, a single remaining element still needs checking.
- **How do you find the first position of a value with duplicates?** On a match, record it and keep searching left (`hi = mid − 1`).
- **How do you find where to insert a value?** Run the search; when it ends, `lo` is the insertion point.
- **What else can binary search search?** Any monotonic yes/no question over a range of answers, like the smallest speed that's fast enough.
