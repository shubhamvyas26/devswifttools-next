---
title: Search in Rotated Sorted Array
summary: >-
  Binary search a sorted list that has been rotated at an unknown point:
  a linear scan, then one binary search that checks which half is still
  sorted and whether the target fits inside it.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

A sorted list of distinct numbers was **rotated** at an unknown position: some prefix was cut off and moved to the end. `[0, 1, 2, 4, 5, 6, 7]` rotated at 4 becomes `[4, 5, 6, 7, 0, 1, 2]`. Given the rotated list `nums` and a `target`, return the target's position, or −1. The solution must be O(log n).

For `nums = [4, 5, 6, 7, 0, 1, 2]`, `target = 0` gives 4 and `target = 3` gives −1.

### What the limits tell us

Up to 5,000 numbers, all distinct. The list may not be rotated at all. "Distinct" matters: with duplicates, as in `[1, 1, 1, 0, 1]`, you sometimes can't tell which half is sorted, and the worst case becomes O(n).

## Approach 1: Scan every number

### Intuition

Check each position. It ignores the order entirely, but it's correct, and it's the baseline the binary search must beat.


```go
package main

import "fmt"

func search(nums []int, target int) int {
	for i, v := range nums {
		if v == target {
			return i
		}
	}
	return -1
}

// --- tests ---
func main() {
	nums := [][]int{{4, 5, 6, 7, 0, 1, 2}, {4, 5, 6, 7, 0, 1, 2}, {1}, {1, 3}, {3, 1}, {5, 1, 3}, {1, 2, 3, 4, 5}, {6, 7, 1, 2, 3, 4, 5}}
	targets := []int{0, 3, 0, 3, 1, 5, 4, 7}
	want := []int{4, -1, -1, 1, 1, 0, 3, 1}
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
  return nums.indexOf(target);
}

// --- tests ---
const cases = [
  [[4, 5, 6, 7, 0, 1, 2], 0, 4], [[4, 5, 6, 7, 0, 1, 2], 3, -1], [[1], 0, -1], [[1, 3], 3, 1],
  [[3, 1], 1, 1], [[5, 1, 3], 5, 0], [[1, 2, 3, 4, 5], 4, 3], [[6, 7, 1, 2, 3, 4, 5], 7, 1],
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
    return -1

# --- tests ---
CASES = [
    ([4, 5, 6, 7, 0, 1, 2], 0, 4), ([4, 5, 6, 7, 0, 1, 2], 3, -1), ([1], 0, -1), ([1, 3], 3, 1),
    ([3, 1], 1, 1), ([5, 1, 3], 5, 0), ([1, 2, 3, 4, 5], 4, 3), ([6, 7, 1, 2, 3, 4, 5], 7, 1),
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
        }
        return -1;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{4, 5, 6, 7, 0, 1, 2}, {4, 5, 6, 7, 0, 1, 2}, {1}, {1, 3}, {3, 1}, {5, 1, 3}, {1, 2, 3, 4, 5}, {6, 7, 1, 2, 3, 4, 5}};
        int[] targets = {0, 3, 0, 3, 1, 5, 4, 7};
        int[] want = {4, -1, -1, 1, 1, 0, 3, 1};
        for (int k = 0; k < nums.length; k++) {
            int got = new Solution().search(nums[k], targets[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n) time, O(1) space. It fails the O(log n) requirement.

## Approach 2: Binary search on the sorted half

### Intuition

Cut a rotated list anywhere and **at least one of the two halves is sorted**. The rotation point (where a big number is followed by a small one) can only be on one side of `mid`, so the other side has no break in it.

You can tell which side is sorted with one comparison. If `nums[lo] <= nums[mid]`, the left half `nums[lo..mid]` runs upwards without a break. Otherwise the break is on the left, so the right half `nums[mid..hi]` is sorted.

A sorted half is useful because you can check whether the target is inside it just by comparing with its two ends. If it is, search there. If it isn't, it must be in the other half. Either way, half the range is gone, as in ordinary binary search.

### Algorithm

1. Set `lo = 0`, `hi = len(nums) − 1`.
2. While `lo <= hi`:
   1. `mid = lo + (hi − lo) / 2`. If `nums[mid] == target`, return `mid`.
   2. If `nums[lo] <= nums[mid]` (the left half is sorted): if `nums[lo] <= target < nums[mid]`, set `hi = mid − 1`; otherwise `lo = mid + 1`.
   3. Otherwise (the right half is sorted): if `nums[mid] < target <= nums[hi]`, set `lo = mid + 1`; otherwise `hi = mid − 1`.
3. Return −1.


```go
package main

import "fmt"

func search(nums []int, target int) int {
	lo, hi := 0, len(nums)-1
	for lo <= hi {
		mid := lo + (hi-lo)/2
		if nums[mid] == target {
			return mid
		}
		if nums[lo] <= nums[mid] {
			if nums[lo] <= target && target < nums[mid] {
				hi = mid - 1
			} else {
				lo = mid + 1
			}
		} else {
			if nums[mid] < target && target <= nums[hi] {
				lo = mid + 1
			} else {
				hi = mid - 1
			}
		}
	}
	return -1
}

// --- tests ---
func main() {
	nums := [][]int{{4, 5, 6, 7, 0, 1, 2}, {4, 5, 6, 7, 0, 1, 2}, {1}, {1, 3}, {3, 1}, {5, 1, 3}, {1, 2, 3, 4, 5}, {6, 7, 1, 2, 3, 4, 5}}
	targets := []int{0, 3, 0, 3, 1, 5, 4, 7}
	want := []int{4, -1, -1, 1, 1, 0, 3, 1}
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
    if (nums[lo] <= nums[mid]) {
      if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
      else lo = mid + 1;
    } else {
      if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return -1;
}

// --- tests ---
const cases = [
  [[4, 5, 6, 7, 0, 1, 2], 0, 4], [[4, 5, 6, 7, 0, 1, 2], 3, -1], [[1], 0, -1], [[1, 3], 3, 1],
  [[3, 1], 1, 1], [[5, 1, 3], 5, 0], [[1, 2, 3, 4, 5], 4, 3], [[6, 7, 1, 2, 3, 4, 5], 7, 1],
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
        if nums[lo] <= nums[mid]:
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1

# --- tests ---
CASES = [
    ([4, 5, 6, 7, 0, 1, 2], 0, 4), ([4, 5, 6, 7, 0, 1, 2], 3, -1), ([1], 0, -1), ([1, 3], 3, 1),
    ([3, 1], 1, 1), ([5, 1, 3], 5, 0), ([1, 2, 3, 4, 5], 4, 3), ([6, 7, 1, 2, 3, 4, 5], 7, 1),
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
            if (nums[lo] <= nums[mid]) {
                if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
                else lo = mid + 1;
            } else {
                if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
                else hi = mid - 1;
            }
        }
        return -1;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{4, 5, 6, 7, 0, 1, 2}, {4, 5, 6, 7, 0, 1, 2}, {1}, {1, 3}, {3, 1}, {5, 1, 3}, {1, 2, 3, 4, 5}, {6, 7, 1, 2, 3, 4, 5}};
        int[] targets = {0, 3, 0, 3, 1, 5, 4, 7};
        int[] want = {4, -1, -1, 1, 1, 0, 3, 1};
        for (int k = 0; k < nums.length; k++) {
            int got = new Solution().search(nums[k], targets[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: searching for 0 in 4, 5, 6, 7, 0, 1, 2: the middle holds 7 and the left half 4 to 7 is sorted but doesn't contain 0, so the search moves right; next the middle holds 1 and the left half 0 to 1 is sorted and contains 0, so the search moves left and finds 0 at position 4](/diagrams/dsa/search-in-rotated-sorted-array.svg)

### Walkthrough on the example

`nums = [4, 5, 6, 7, 0, 1, 2]`, `target = 0`:

| `lo` | `hi` | `mid` | `nums[mid]` | Sorted half | Target inside it? | Next |
|---|---|---|---|---|---|---|
| 0 | 6 | 3 | 7 | left, 4..7 | no | `lo = 4` |
| 4 | 6 | 5 | 1 | left, 0..1 | yes, 0 ≤ 0 < 1 | `hi = 4` |
| 4 | 4 | 4 | 0 | | | found: 4 |

### How the code works

Line numbers are from the Python tab.

Lines 2 to 6 are ordinary binary search. Line 7 decides which half is sorted. The `<=` matters: when `lo == mid`, as in a two-element range, the "left half" is the single element `nums[lo]`, which counts as sorted. With `<`, `[3, 1]` searching for 1 goes the wrong way. Line 8 checks whether the target lies inside the sorted left half, using `<` on the `mid` side because `mid` was already ruled out. Line 13 does the same for the right half.

### Why it's correct

The promise is the same as in plain binary search: if the target is present, it's in `nums[lo..hi]`. Each step finds a half whose values form a known range. Whether the target is in that range decides which half it could be in, so the half thrown away can't hold it.

### Complexity

One comparison picks the sorted half and the range halves each step: O(log n) time, O(1) space.

## Which one to use

The single binary search on the sorted half. An alternative is two binary searches: first find the rotation point (the smallest element), then search the correct sorted piece. It's the same O(log n), with more code.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Scan every number | O(n) | O(1) | a baseline |
| Find the rotation point, then binary search | O(log n) | O(1) | when you also need the minimum |
| Binary search on the sorted half | O(log n) | O(1) | the answer to give |

## Questions interviewers ask

- **Why is one half always sorted?** The single break point can only be on one side of `mid`.
- **Why `nums[lo] <= nums[mid]` and not `<`?** When `lo == mid`, the one-element left half is sorted; `<` mishandles two-element ranges.
- **What changes with duplicates?** When `nums[lo] == nums[mid] == nums[hi]`, you can't tell; shrink by one, making the worst case O(n).
- **How do you find the minimum of a rotated list?** Binary search comparing `nums[mid]` with `nums[hi]`.
- **How do you find how many times the list was rotated?** It's the index of the minimum.
