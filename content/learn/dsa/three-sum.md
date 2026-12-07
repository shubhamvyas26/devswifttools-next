---
title: 3Sum
summary: >-
  Find every set of three numbers that adds up to zero, without
  repeating a triple: checking every triple, then sorting and running the
  two-pointer search from Two Sum II once per number, with duplicates
  skipped as you go.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list of whole numbers `nums`. Return every **triple** of numbers, taken from three different positions, that adds up to 0. Each triple of *values* may appear only once in the answer, in any order.

For `[-1, 0, 1, 2, -1, -4]`, the triples are `[-1, -1, 2]` and `[-1, 0, 1]`. There are two `-1`s in the list, so `[-1, 0, 1]` can be made from either of them, but it's listed once.

### What the limits tell us

The list holds between 3 and 3,000 numbers, each between -100,000 and 100,000. Checking every triple of 3,000 numbers is about 4.5 billion triples, far too many. Checking every *pair* is about 4.5 million, which is fine. So we want something like O(n²).

The hard part isn't finding triples, it's **not repeating them**. `[0, 0, 0, 0]` has four zeros and four ways to pick three of them, but the answer is a single `[0, 0, 0]`.

## Approach 1: Check every triple

### Intuition

Try every combination of three positions. Whenever the three numbers add up to 0, sort the triple so `[2, -1, -1]` and `[-1, -1, 2]` look the same, and store it in a set, which keeps each one once.

### Algorithm

1. For every `i < j < k`, if `nums[i] + nums[j] + nums[k]` is 0, add the sorted triple to a set.
2. Return the set's triples as a list.


```go
package main

import (
	"fmt"
	"reflect"
	"sort"
)

func threeSum(nums []int) [][]int {
	seen := map[[3]int]bool{}
	res := [][]int{}
	for i := 0; i < len(nums); i++ {
		for j := i + 1; j < len(nums); j++ {
			for k := j + 1; k < len(nums); k++ {
				if nums[i]+nums[j]+nums[k] == 0 {
					t := []int{nums[i], nums[j], nums[k]}
					sort.Ints(t)
					key := [3]int{t[0], t[1], t[2]}
					if !seen[key] {
						seen[key] = true
						res = append(res, t)
					}
				}
			}
		}
	}
	return res
}

// --- tests ---
func canon(ts [][]int) [][]int {
	sort.Slice(ts, func(a, b int) bool {
		for x := 0; x < 3; x++ {
			if ts[a][x] != ts[b][x] {
				return ts[a][x] < ts[b][x]
			}
		}
		return false
	})
	return ts
}

func main() {
	in := [][]int{{-1, 0, 1, 2, -1, -4}, {0, 1, 1}, {0, 0, 0, 0}, {-2, 0, 1, 1, 2}, {3, -2, 1, 0}}
	want := [][][]int{{{-1, -1, 2}, {-1, 0, 1}}, {}, {{0, 0, 0}}, {{-2, 0, 2}, {-2, 1, 1}}, {}}
	for c := range in {
		if got := canon(threeSum(in[c])); !reflect.DeepEqual(got, want[c]) {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function threeSum(nums) {
  const seen = new Set();
  const res = [];
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      for (let k = j + 1; k < nums.length; k++) {
        if (nums[i] + nums[j] + nums[k] === 0) {
          const t = [nums[i], nums[j], nums[k]].sort((a, b) => a - b);
          const key = t.join(',');
          if (!seen.has(key)) {
            seen.add(key);
            res.push(t);
          }
        }
      }
    }
  }
  return res;
}

// --- tests ---
const canon = (ts) => JSON.stringify([...ts].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]));
const cases = [
  [[-1, 0, 1, 2, -1, -4], [[-1, -1, 2], [-1, 0, 1]]],
  [[0, 1, 1], []],
  [[0, 0, 0, 0], [[0, 0, 0]]],
  [[-2, 0, 1, 1, 2], [[-2, 0, 2], [-2, 1, 1]]],
  [[3, -2, 1, 0], []],
];
for (const [nums, want] of cases) {
  const got = threeSum(nums);
  if (canon(got) !== canon(want)) throw new Error(`${JSON.stringify(nums)}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
def three_sum(nums):
    found = set()
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            for k in range(j + 1, n):
                if nums[i] + nums[j] + nums[k] == 0:
                    found.add(tuple(sorted((nums[i], nums[j], nums[k]))))
    return [list(t) for t in found]

# --- tests ---
CASES = [
    ([-1, 0, 1, 2, -1, -4], [[-1, -1, 2], [-1, 0, 1]]),
    ([0, 1, 1], []),
    ([0, 0, 0, 0], [[0, 0, 0]]),
    ([-2, 0, 1, 1, 2], [[-2, 0, 2], [-2, 1, 1]]),
    ([3, -2, 1, 0], []),
]
for nums, want in CASES:
    assert sorted(three_sum(nums)) == sorted(want), (nums, want)
print("ok")
```

```java
import java.util.*;

class Solution {
    List<List<Integer>> threeSum(int[] nums) {
        Set<List<Integer>> found = new HashSet<>();
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                for (int k = j + 1; k < nums.length; k++) {
                    if (nums[i] + nums[j] + nums[k] == 0) {
                        List<Integer> t = Arrays.asList(nums[i], nums[j], nums[k]);
                        Collections.sort(t);
                        found.add(t);
                    }
                }
            }
        }
        return new ArrayList<>(found);
    }
}

// --- tests ---
class Main {
    static List<List<Integer>> canon(List<List<Integer>> ts) {
        List<List<Integer>> c = new ArrayList<>(ts);
        c.sort((a, b) -> { for (int x = 0; x < 3; x++) if (!a.get(x).equals(b.get(x))) return a.get(x) - b.get(x); return 0; });
        return c;
    }

    public static void main(String[] args) {
        int[][] in = {{-1, 0, 1, 2, -1, -4}, {0, 1, 1}, {0, 0, 0, 0}, {-2, 0, 1, 1, 2}, {3, -2, 1, 0}};
        List<List<List<Integer>>> want = List.of(
            List.of(List.of(-1, -1, 2), List.of(-1, 0, 1)), List.of(), List.of(List.of(0, 0, 0)),
            List.of(List.of(-2, 0, 2), List.of(-2, 1, 1)), List.of());
        for (int c = 0; c < in.length; c++) {
            List<List<Integer>> got = canon(new Solution().threeSum(in[c]));
            if (!got.equals(canon(want.get(c)))) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### How the code works

Line numbers are from the Python tab.

Lines 4 to 6 visit every triple of positions with `i < j < k`, so each group of three positions is tried exactly once. Line 7 checks the sum. Line 8 sorts the three values and stores them as a tuple in a set; tuples can be set members and lists can't, which is why line 9 turns them back into lists at the end. Sorting is what makes `(2, -1, -1)` and `(-1, -1, 2)` the same entry.

### Complexity

There are n · (n − 1) · (n − 2) / 6 triples, so the time is O(n³): about 4.5 billion for 3,000 numbers. The set holds at most the number of distinct answers. Too slow; we need to cut a whole loop.

## Approach 2: Sort, then two pointers for each number

### Intuition

Sort the list first. Then fix the first number of the triple, `nums[i]`. The other two must add up to `-nums[i]` and come from the positions after `i`, which are sorted. That's exactly [Two Sum II](/learn/dsa/two-sum-ii): two fingers walking in from both ends, in O(n). Doing it once for each `i` gives O(n²).

Sorting also solves duplicates neatly. Equal values sit next to each other, so:

- If `nums[i]` equals the previous value, every triple starting with it was already found; skip it.
- After finding a triple, move `left` past every copy of its value and `right` past every copy of its value, so the same pair isn't counted twice.

And a shortcut: once `nums[i]` is greater than 0, every number after it is too, so no three of them can add to 0. Stop.

### Algorithm

1. Sort `nums`.
2. For each position `i`:
   1. If `nums[i] > 0`, stop.
   2. If `i > 0` and `nums[i]` equals `nums[i - 1]`, skip to the next `i`.
   3. Set `left = i + 1` and `right` to the last position. While `left < right`:
      - If `nums[i] + nums[left] + nums[right]` is less than 0, move `left` right; if more than 0, move `right` left.
      - If it's 0, record the triple, move both pointers inwards, then keep moving `left` while it's on the same value as before.
3. Return the recorded triples.


```go
package main

import (
	"fmt"
	"reflect"
	"sort"
)

func threeSum(nums []int) [][]int {
	a := append([]int(nil), nums...)
	sort.Ints(a)
	res := [][]int{}
	for i := 0; i < len(a); i++ {
		if a[i] > 0 {
			break
		}
		if i > 0 && a[i] == a[i-1] {
			continue
		}
		left, right := i+1, len(a)-1
		for left < right {
			sum := a[i] + a[left] + a[right]
			if sum < 0 {
				left++
			} else if sum > 0 {
				right--
			} else {
				res = append(res, []int{a[i], a[left], a[right]})
				left++
				right--
				for left < right && a[left] == a[left-1] {
					left++
				}
			}
		}
	}
	return res
}

// --- tests ---
func canon(ts [][]int) [][]int {
	sort.Slice(ts, func(a, b int) bool {
		for x := 0; x < 3; x++ {
			if ts[a][x] != ts[b][x] {
				return ts[a][x] < ts[b][x]
			}
		}
		return false
	})
	return ts
}

func main() {
	in := [][]int{{-1, 0, 1, 2, -1, -4}, {0, 1, 1}, {0, 0, 0, 0}, {-2, 0, 1, 1, 2}, {3, -2, 1, 0}}
	want := [][][]int{{{-1, -1, 2}, {-1, 0, 1}}, {}, {{0, 0, 0}}, {{-2, 0, 2}, {-2, 1, 1}}, {}}
	for c := range in {
		if got := canon(threeSum(in[c])); !reflect.DeepEqual(got, want[c]) {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function threeSum(nums) {
  const a = [...nums].sort((x, y) => x - y);
  const res = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] > 0) break;
    if (i > 0 && a[i] === a[i - 1]) continue;
    let left = i + 1;
    let right = a.length - 1;
    while (left < right) {
      const sum = a[i] + a[left] + a[right];
      if (sum < 0) left++;
      else if (sum > 0) right--;
      else {
        res.push([a[i], a[left], a[right]]);
        left++;
        right--;
        while (left < right && a[left] === a[left - 1]) left++;
      }
    }
  }
  return res;
}

// --- tests ---
const canon = (ts) => JSON.stringify([...ts].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]));
const cases = [
  [[-1, 0, 1, 2, -1, -4], [[-1, -1, 2], [-1, 0, 1]]],
  [[0, 1, 1], []],
  [[0, 0, 0, 0], [[0, 0, 0]]],
  [[-2, 0, 1, 1, 2], [[-2, 0, 2], [-2, 1, 1]]],
  [[3, -2, 1, 0], []],
];
for (const [nums, want] of cases) {
  const got = threeSum(nums);
  if (canon(got) !== canon(want)) throw new Error(`${JSON.stringify(nums)}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
def three_sum(nums):
    a = sorted(nums)
    res = []
    for i in range(len(a)):
        if a[i] > 0:
            break
        if i > 0 and a[i] == a[i - 1]:
            continue
        left, right = i + 1, len(a) - 1
        while left < right:
            total = a[i] + a[left] + a[right]
            if total < 0:
                left += 1
            elif total > 0:
                right -= 1
            else:
                res.append([a[i], a[left], a[right]])
                left += 1
                right -= 1
                while left < right and a[left] == a[left - 1]:
                    left += 1
    return res

# --- tests ---
CASES = [
    ([-1, 0, 1, 2, -1, -4], [[-1, -1, 2], [-1, 0, 1]]),
    ([0, 1, 1], []),
    ([0, 0, 0, 0], [[0, 0, 0]]),
    ([-2, 0, 1, 1, 2], [[-2, 0, 2], [-2, 1, 1]]),
    ([3, -2, 1, 0], []),
]
for nums, want in CASES:
    assert sorted(three_sum(nums)) == sorted(want), (nums, want)
print("ok")
```

```java
import java.util.*;

class Solution {
    List<List<Integer>> threeSum(int[] nums) {
        int[] a = nums.clone();
        Arrays.sort(a);
        List<List<Integer>> res = new ArrayList<>();
        for (int i = 0; i < a.length; i++) {
            if (a[i] > 0) break;
            if (i > 0 && a[i] == a[i - 1]) continue;
            int left = i + 1, right = a.length - 1;
            while (left < right) {
                int sum = a[i] + a[left] + a[right];
                if (sum < 0) left++;
                else if (sum > 0) right--;
                else {
                    res.add(List.of(a[i], a[left], a[right]));
                    left++;
                    right--;
                    while (left < right && a[left] == a[left - 1]) left++;
                }
            }
        }
        return res;
    }
}

// --- tests ---
class Main {
    static List<List<Integer>> canon(List<List<Integer>> ts) {
        List<List<Integer>> c = new ArrayList<>(ts);
        c.sort((a, b) -> { for (int x = 0; x < 3; x++) if (!a.get(x).equals(b.get(x))) return a.get(x) - b.get(x); return 0; });
        return c;
    }

    public static void main(String[] args) {
        int[][] in = {{-1, 0, 1, 2, -1, -4}, {0, 1, 1}, {0, 0, 0, 0}, {-2, 0, 1, 1, 2}, {3, -2, 1, 0}};
        List<List<List<Integer>>> want = List.of(
            List.of(List.of(-1, -1, 2), List.of(-1, 0, 1)), List.of(), List.of(List.of(0, 0, 0)),
            List.of(List.of(-2, 0, 2), List.of(-2, 1, 1)), List.of());
        for (int c = 0; c < in.length; c++) {
            List<List<Integer>> got = canon(new Solution().threeSum(in[c]));
            if (!got.equals(canon(want.get(c)))) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: in the sorted list -4, -1, -1, 0, 1, 2, fixing -1 needs a pair summing to 1; left on -1 and right on 2 records -1, -1, 2, then left on 0 and right on 1 records -1, 0, 1; the second -1 is skipped because it would find the same triples again](/diagrams/dsa/three-sum.svg)

### Walkthrough on the example

Sorted, `[-1, 0, 1, 2, -1, -4]` becomes `[-4, -1, -1, 0, 1, 2]`.

| `i` | `a[i]` | What happens |
|---|---|---|
| 0 | -4 | Needs a pair summing to 4 from `[-1, -1, 0, 1, 2]`; the largest pair is 1 + 2 = 3, so `left` walks right to the end. Nothing found. |
| 1 | -1 | Needs 1. `left` on -1, `right` on 2: sum 1, record `[-1, -1, 2]`. Move in: `left` on 0, `right` on 1: sum 1, record `[-1, 0, 1]`. Pointers meet. |
| 2 | -1 | Same value as `a[1]`: skip. Without this, `[-1, 0, 1]` would be found again. |
| 3 | 0 | Needs 0 from `[1, 2]`: 3 is too big; `right` moves in; pointers meet. |
| 4 | 1 | Greater than 0: stop. |

### How the code works

Line numbers are from the Python tab.

Line 2 sorts a copy, leaving the caller's list alone. Line 5 stops once the fixed number is positive. Line 7 skips a fixed number equal to the previous one. Lines 9 to 21 are the Two Sum II search for `-a[i]` in the rest of the list. After recording a triple, lines 17 and 18 move both pointers, and lines 19 and 20 keep moving `left` past copies of the value just used. `right` doesn't need its own skipping loop: if `left` is on a new value, the sum with the old `right` value can't be 0 again, so the normal comparisons move `right` along.

### Why it's correct

Every answer triple, sorted as `a ≤ b ≤ c`, has a first value `a`. The outer loop reaches the first position holding `a` (later copies are skipped, but they'd only find the same triples), and the two-pointer search over the rest finds every pair summing to `-a`, by the argument in [Two Sum II](/learn/dsa/two-sum-ii). Skipping equal `left` values after a match means each pair of values is recorded once. So every triple appears, and none twice.

### Complexity

Sorting takes O(n log n). The outer loop runs up to n times and each two-pointer search is O(n), so the total is O(n²): about 4.5 million steps for 3,000 numbers. Apart from the output, the extra space is the sorted copy, O(n), plus whatever the sort needs; sort in place to avoid the copy if you're allowed to reorder the input.

## Which one to use

Sort plus two pointers: O(n²) time, and sorting handles duplicates without any set. It's also the template for 3Sum Closest, 4Sum and similar problems.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Check every triple | O(n³) | O(answers) | only tiny inputs |
| Fix one, hash set for the other two | O(n²) | O(n) | works, but deduplication is fiddly |
| Sort, then two pointers | O(n²) | O(n) or O(1) in place | the answer to give |

## Questions interviewers ask

- **What's the time complexity, and can you beat O(n²)?** O(n²); no known algorithm does fundamentally better in general.
- **How do you avoid duplicate triples without a set?** Sort, skip equal fixed values, and skip equal values after each match.
- **Why can you stop when the fixed number is positive?** Every later number is at least as large, so the sum can't reach zero.
- **How would you solve 3Sum Closest?** The same loops, tracking the sum with the smallest distance to the target.
- **How does it extend to 4Sum or kSum?** Add an outer loop per extra number, ending in two pointers: O(n^(k−1)).
