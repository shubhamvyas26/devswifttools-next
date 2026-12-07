---
title: Two Sum II (sorted input)
summary: >-
  Find two numbers in a sorted list that add up to a target, using O(1)
  extra space: why a hash map is no longer needed, binary search for the
  partner, and two pointers that walk in from both ends.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list of whole numbers `numbers`, already **sorted in increasing order**, and a number `target`. Exactly one pair of different positions holds two numbers that add up to `target`. Return those two positions, counting from **1**, smaller first.

For `numbers = [2, 7, 11, 15]` and `target = 9`, the pair is 2 and 7 at positions 1 and 2, so the answer is `[1, 2]`. For `[-1, 0]` and target `-1`, the answer is `[1, 2]` too.

### What the limits tell us

The list holds between 2 and 30,000 numbers, each between -1,000 and 1,000, and the solution must use only **constant extra space**. That last rule rules out the hash map from [Two Sum](/learn/dsa/two-sum), which remembers up to n numbers. The sorted order is the clue that we don't need to remember anything.

Positions start at 1 here, unlike in most code, so every answer adds 1 to the index.

## Approach 1: Binary search for each partner

### Intuition

For each number `x`, its partner must be `target - x`. In a sorted list you don't need to scan for it: open the list in the middle, see whether you're too high or too low, and throw away half each time, like finding a word in a dictionary. That's **binary search**, and it takes about log₂ n steps instead of n.

To keep the pair to two different positions, only search to the right of `x`.

### Algorithm

1. For each position `i`:
   1. Binary search for `target - numbers[i]` in positions `i + 1` to the end.
   2. If it's found at position `j`, return `[i + 1, j + 1]`.


```go
package main

import (
	"fmt"
	"reflect"
)

func twoSum(numbers []int, target int) []int {
	for i := range numbers {
		need := target - numbers[i]
		lo, hi := i+1, len(numbers)-1
		for lo <= hi {
			mid := lo + (hi-lo)/2
			if numbers[mid] == need {
				return []int{i + 1, mid + 1}
			} else if numbers[mid] < need {
				lo = mid + 1
			} else {
				hi = mid - 1
			}
		}
	}
	return nil
}

// --- tests ---
func main() {
	nums := [][]int{{2, 7, 11, 15}, {2, 3, 4}, {-1, 0}, {1, 2, 3, 4, 4, 9, 56, 90}, {5, 25, 75}}
	targets := []int{9, 6, -1, 8, 100}
	want := [][]int{{1, 2}, {1, 3}, {1, 2}, {4, 5}, {2, 3}}
	for k := range nums {
		if got := twoSum(nums[k], targets[k]); !reflect.DeepEqual(got, want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function twoSum(numbers, target) {
  for (let i = 0; i < numbers.length; i++) {
    const need = target - numbers[i];
    let lo = i + 1;
    let hi = numbers.length - 1;
    while (lo <= hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (numbers[mid] === need) return [i + 1, mid + 1];
      if (numbers[mid] < need) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return [];
}

// --- tests ---
const cases = [
  [[2, 7, 11, 15], 9, [1, 2]],
  [[2, 3, 4], 6, [1, 3]],
  [[-1, 0], -1, [1, 2]],
  [[1, 2, 3, 4, 4, 9, 56, 90], 8, [4, 5]],
  [[5, 25, 75], 100, [2, 3]],
];
for (const [nums, target, want] of cases) {
  const got = twoSum(nums, target);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(nums)}: got ${got}`);
}
console.log('ok');
```

```python
def two_sum(numbers, target):
    for i in range(len(numbers)):
        need = target - numbers[i]
        lo, hi = i + 1, len(numbers) - 1
        while lo <= hi:
            mid = (lo + hi) // 2
            if numbers[mid] == need:
                return [i + 1, mid + 1]
            if numbers[mid] < need:
                lo = mid + 1
            else:
                hi = mid - 1
    return []

# --- tests ---
CASES = [
    ([2, 7, 11, 15], 9, [1, 2]),
    ([2, 3, 4], 6, [1, 3]),
    ([-1, 0], -1, [1, 2]),
    ([1, 2, 3, 4, 4, 9, 56, 90], 8, [4, 5]),
    ([5, 25, 75], 100, [2, 3]),
]
for numbers, target, want in CASES:
    assert two_sum(numbers, target) == want, (numbers, target)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int[] twoSum(int[] numbers, int target) {
        for (int i = 0; i < numbers.length; i++) {
            int need = target - numbers[i];
            int lo = i + 1, hi = numbers.length - 1;
            while (lo <= hi) {
                int mid = lo + (hi - lo) / 2;
                if (numbers[mid] == need) return new int[] {i + 1, mid + 1};
                if (numbers[mid] < need) lo = mid + 1;
                else hi = mid - 1;
            }
        }
        return new int[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{2, 7, 11, 15}, {2, 3, 4}, {-1, 0}, {1, 2, 3, 4, 4, 9, 56, 90}, {5, 25, 75}};
        int[] targets = {9, 6, -1, 8, 100};
        int[][] want = {{1, 2}, {1, 3}, {1, 2}, {4, 5}, {2, 3}};
        for (int k = 0; k < nums.length; k++) {
            int[] got = new Solution().twoSum(nums[k], targets[k]);
            if (!Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

For `[2, 7, 11, 15]` and target 9: at `i = 0` the number is 2, so we need 7 in positions 1 to 3. The middle is position 2, holding 11, too big, so `hi` becomes 1. Now the middle is position 1, holding 7: found. We return `[1, 2]`.

### How the code works

Line numbers are from the Python tab.

Line 3 works out the partner we need. Line 4 limits the search to positions after `i`, so a number is never paired with itself; in `[1, 2, 3, 4, 4, …]` with target 8, the first 4 finds the second 4 at the next position.

Lines 5 to 12 are binary search. Line 6 takes the middle of the range. If it's the partner, line 8 returns both positions plus 1. If the middle is too small, everything left of it is smaller still, so line 10 moves `lo` past it; if too big, line 12 moves `hi` below it.

The Java, JavaScript and Go versions write the middle as `lo + (hi - lo) / 2`. With these limits `(lo + hi) / 2` is fine, but in languages with fixed-size integers the sum can overflow on huge arrays, and this form never does.

### Complexity

There are n starting numbers and each binary search takes O(log n) steps, so the time is O(n log n). The extra space is O(1). That meets the space rule, but we're still doing a separate search for every number. The sorted order can give us more.

## Approach 2: Two pointers

### Intuition

Put one finger on the smallest number and one on the largest, and add them.

- If the sum is too small, the left number is too small to work with *any* remaining partner, since the right finger is already on the largest available. So move the left finger right.
- If the sum is too big, the right number is too big to work with any remaining partner, since the left finger is on the smallest. So move the right finger left.
- If the sum is right, you're done.

Every step rules out one number for good, so the fingers meet after at most n steps.

### Algorithm

1. Set `left` to 0 and `right` to the last position.
2. While `left < right`:
   1. Let `sum` be `numbers[left] + numbers[right]`.
   2. If `sum` equals `target`, return `[left + 1, right + 1]`.
   3. If `sum` is less than `target`, move `left` one step right; otherwise move `right` one step left.


```go
package main

import (
	"fmt"
	"reflect"
)

func twoSum(numbers []int, target int) []int {
	left, right := 0, len(numbers)-1
	for left < right {
		sum := numbers[left] + numbers[right]
		if sum == target {
			return []int{left + 1, right + 1}
		} else if sum < target {
			left++
		} else {
			right--
		}
	}
	return nil
}

// --- tests ---
func main() {
	nums := [][]int{{2, 7, 11, 15}, {2, 3, 4}, {-1, 0}, {1, 2, 3, 4, 4, 9, 56, 90}, {5, 25, 75}}
	targets := []int{9, 6, -1, 8, 100}
	want := [][]int{{1, 2}, {1, 3}, {1, 2}, {4, 5}, {2, 3}}
	for k := range nums {
		if got := twoSum(nums[k], targets[k]); !reflect.DeepEqual(got, want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function twoSum(numbers, target) {
  let left = 0;
  let right = numbers.length - 1;
  while (left < right) {
    const sum = numbers[left] + numbers[right];
    if (sum === target) return [left + 1, right + 1];
    if (sum < target) left++;
    else right--;
  }
  return [];
}

// --- tests ---
const cases = [
  [[2, 7, 11, 15], 9, [1, 2]],
  [[2, 3, 4], 6, [1, 3]],
  [[-1, 0], -1, [1, 2]],
  [[1, 2, 3, 4, 4, 9, 56, 90], 8, [4, 5]],
  [[5, 25, 75], 100, [2, 3]],
];
for (const [nums, target, want] of cases) {
  const got = twoSum(nums, target);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(nums)}: got ${got}`);
}
console.log('ok');
```

```python
def two_sum(numbers, target):
    left, right = 0, len(numbers) - 1
    while left < right:
        total = numbers[left] + numbers[right]
        if total == target:
            return [left + 1, right + 1]
        if total < target:
            left += 1
        else:
            right -= 1
    return []

# --- tests ---
CASES = [
    ([2, 7, 11, 15], 9, [1, 2]),
    ([2, 3, 4], 6, [1, 3]),
    ([-1, 0], -1, [1, 2]),
    ([1, 2, 3, 4, 4, 9, 56, 90], 8, [4, 5]),
    ([5, 25, 75], 100, [2, 3]),
]
for numbers, target, want in CASES:
    assert two_sum(numbers, target) == want, (numbers, target)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int[] twoSum(int[] numbers, int target) {
        int left = 0, right = numbers.length - 1;
        while (left < right) {
            int sum = numbers[left] + numbers[right];
            if (sum == target) return new int[] {left + 1, right + 1};
            if (sum < target) left++;
            else right--;
        }
        return new int[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{2, 7, 11, 15}, {2, 3, 4}, {-1, 0}, {1, 2, 3, 4, 4, 9, 56, 90}, {5, 25, 75}};
        int[] targets = {9, 6, -1, 8, 100};
        int[][] want = {{1, 2}, {1, 3}, {1, 2}, {4, 5}, {2, 3}};
        for (int k = 0; k < nums.length; k++) {
            int[] got = new Solution().twoSum(nums[k], targets[k]);
            if (!Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for 1, 2, 3, 4, 4, 9, 56, 90 and target 8, the sum of the ends is 91, too big, so right moves left three times to 1 + 4 = 5, too small; left then moves right three times to 4 + 4 = 8, found at positions 4 and 5](/diagrams/dsa/two-sum-ii.svg)

### Walkthrough on the example

`numbers = [1, 2, 3, 4, 4, 9, 56, 90]`, `target = 8`:

| `left` | `right` | Numbers | Sum | Move |
|---|---|---|---|---|
| 0 | 7 | 1 + 90 | 91 | too big: `right` left |
| 0 | 6 | 1 + 56 | 57 | too big: `right` left |
| 0 | 5 | 1 + 9 | 10 | too big: `right` left |
| 0 | 4 | 1 + 4 | 5 | too small: `left` right |
| 1 | 4 | 2 + 4 | 6 | too small: `left` right |
| 2 | 4 | 3 + 4 | 7 | too small: `left` right |
| 3 | 4 | 4 + 4 | 8 | found: return `[4, 5]` |

Seven sums, against up to 28 pairs for checking every pair.

### How the code works

Line numbers are from the Python tab.

Line 2 puts the fingers on the smallest and largest numbers. Line 3's `left < right` keeps them on two different positions. Line 4 adds the two numbers; the Python version names it `total` because `sum` is a built-in function there. Lines 5 and 6 return the positions plus 1 when the sum is right. Lines 7 to 10 move whichever finger is on the number that can't be part of any answer.

### Why it's correct

Suppose the answer is positions `a < b`. While the fingers haven't reached them, `left ≤ a` and `right ≥ b`. Could the code ever step past one of them? It only moves `left` off `a` if `numbers[a] + numbers[right]` is too small; but `right ≥ b` means `numbers[right] ≥ numbers[b]`, so that sum is at least the target, never too small. Likewise it only moves `right` off `b` if the sum is too big, which can't happen while `left ≤ a`. So the fingers close in until they land on `a` and `b`.

### Complexity

Each step moves one finger inwards and they never cross, so there are at most n − 1 steps: O(n) time. The extra space is O(1), two positions. This is as good as it gets: in the worst case every number has to be looked at.

## Which one to use

Two pointers: O(n) time, O(1) space, a few lines. Binary search per number is a reasonable stepping stone and is worth mentioning, because "the input is sorted, so binary search" is a good instinct; here the two-pointer argument does better by using the order from both ends at once.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Hash map (from Two Sum) | O(n) | O(n) | unsorted input; breaks the space rule here |
| Binary search for each partner | O(n log n) | O(1) | a solid first answer |
| Two pointers | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **Why does moving the left pointer on a small sum never skip the answer?** The right pointer is on the largest remaining number, so the left number can't reach the target with anything left.
- **Why not use a hash map here?** It costs O(n) space; sorted input lets two pointers do it in O(1).
- **What if the input weren't sorted?** Use the hash map from Two Sum, or sort first for O(n log n) and two pointers.
- **How would you count all pairs that sum to the target?** Keep moving after a match, taking care to count runs of equal values.
- **How does this become 3Sum?** Fix one number and run this two-pointer search on the rest.
