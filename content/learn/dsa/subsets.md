---
title: Subsets
summary: >-
  List every subset of a set of distinct numbers: counting through
  bitmasks where each bit says "in" or "out", then backtracking, the
  choose, explore, un-choose pattern behind every search problem in this
  module.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Given a list `nums` of **distinct** numbers, return all its possible subsets (the **power set**). The answer must not contain the same subset twice, and the subsets can come in any order.

For `[1, 2, 3]`, the answer is the 8 subsets `[]`, `[1]`, `[2]`, `[3]`, `[1, 2]`, `[1, 3]`, `[2, 3]` and `[1, 2, 3]`. For `[0]`, it's `[]` and `[0]`.

### What the limits tell us

Up to 10 numbers. Each number is either in a subset or not, so there are 2ⁿ subsets: 1,024 for 10 numbers. The answer itself has that many entries, each up to n long, so no method can beat O(n · 2ⁿ). The small limit is a hint that the problem is about **generating** everything correctly, not about speed.

The tests in every tab sort each subset and then the whole list before comparing, since any order is allowed.

## Approach 1: Count through bitmasks

### Intuition

Write each subset as a row of n yes/no choices: is `nums[0]` in it? is `nums[1]`? A row of n yes/no choices is just an n-bit number. So the subsets correspond exactly to the numbers from 0 to 2ⁿ − 1: for each one, take `nums[i]` when bit `i` is set.

For `[1, 2, 3]`, mask 5 is binary `101`: bits 0 and 2 are set, so it's the subset `[1, 3]`.


```go
package main

import (
	"fmt"
	"slices"
)

func subsets(nums []int) [][]int {
	n := len(nums)
	out := [][]int{}
	for mask := 0; mask < 1<<n; mask++ {
		s := []int{}
		for i := 0; i < n; i++ {
			if mask&(1<<i) != 0 {
				s = append(s, nums[i])
			}
		}
		out = append(out, s)
	}
	return out
}

// --- tests ---
func norm(sets [][]int) []string {
	out := []string{}
	for _, s := range sets {
		c := slices.Clone(s)
		slices.Sort(c)
		out = append(out, fmt.Sprint(c))
	}
	slices.Sort(out)
	return out
}

func main() {
	cases := []struct {
		nums []int
		want [][]int
	}{
		{[]int{1, 2, 3}, [][]int{{}, {1}, {2}, {3}, {1, 2}, {1, 3}, {2, 3}, {1, 2, 3}}},
		{[]int{0}, [][]int{{}, {0}}},
		{[]int{}, [][]int{{}}},
		{[]int{5, -1}, [][]int{{}, {5}, {-1}, {-1, 5}}},
	}
	for _, c := range cases {
		if got := norm(subsets(c.nums)); !slices.Equal(got, norm(c.want)) {
			panic(fmt.Sprint(c.nums, " got ", got))
		}
	}
	if len(subsets([]int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10})) != 1024 {
		panic("size")
	}
	fmt.Println("ok")
}
```

```javascript
function subsets(nums) {
  const n = nums.length;
  const out = [];
  for (let mask = 0; mask < 1 << n; mask++) {
    out.push(nums.filter((_, i) => mask & (1 << i)));
  }
  return out;
}

// --- tests ---
const norm = (sets) => sets.map((s) => JSON.stringify(s.toSorted((a, b) => a - b))).sort();
const cases = [
  [[1, 2, 3], [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]]],
  [[0], [[], [0]]],
  [[], [[]]],
  [[5, -1], [[], [5], [-1], [-1, 5]]],
];
for (const [nums, want] of cases) {
  const got = norm(subsets(nums));
  if (JSON.stringify(got) !== JSON.stringify(norm(want))) throw new Error(`${nums}: got ${got}`);
}
if (subsets([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).length !== 1024) throw new Error('size');
console.log('ok');
```

```python
def subsets(nums):
    n = len(nums)
    out = []
    for mask in range(1 << n):
        out.append([nums[i] for i in range(n) if mask & (1 << i)])
    return out

# --- tests ---
def norm(sets):
    return sorted(sorted(s) for s in sets)

CASES = [
    ([1, 2, 3], [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]]),
    ([0], [[], [0]]),
    ([], [[]]),
    ([5, -1], [[], [5], [-1], [-1, 5]]),
]
for nums, want in CASES:
    assert norm(subsets(nums)) == norm(want), nums
assert len(subsets(list(range(1, 11)))) == 1024
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

class Solution {
    List<List<Integer>> subsets(int[] nums) {
        int n = nums.length;
        List<List<Integer>> out = new ArrayList<>();
        for (int mask = 0; mask < 1 << n; mask++) {
            List<Integer> s = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                if ((mask & (1 << i)) != 0) s.add(nums[i]);
            }
            out.add(s);
        }
        return out;
    }
}

// --- tests ---
class Main {
    static List<String> norm(List<List<Integer>> sets) {
        List<String> out = new ArrayList<>();
        for (List<Integer> s : sets) {
            List<Integer> c = new ArrayList<>(s);
            c.sort(null);
            out.add(c.toString());
        }
        out.sort(null);
        return out;
    }

    public static void main(String[] args) {
        Object[][] cases = {
            {new int[] {1, 2, 3}, List.of(List.of(), List.of(1), List.of(2), List.of(3), List.of(1, 2), List.of(1, 3), List.of(2, 3), List.of(1, 2, 3))},
            {new int[] {0}, List.of(List.of(), List.of(0))},
            {new int[] {}, List.of(List.of())},
            {new int[] {5, -1}, List.of(List.of(), List.of(5), List.of(-1), List.of(-1, 5))},
        };
        for (Object[] c : cases) {
            @SuppressWarnings("unchecked")
            List<List<Integer>> want = (List<List<Integer>>) c[1];
            List<String> got = norm(new Solution().subsets((int[]) c[0]));
            if (!got.equals(norm(want))) throw new RuntimeException("got " + got);
        }
        if (new Solution().subsets(new int[] {1, 2, 3, 4, 5, 6, 7, 8, 9, 10}).size() != 1024) throw new RuntimeException("size");
        System.out.println("ok");
    }
}
```

### Complexity

2ⁿ masks, each checked against n bits: O(n · 2ⁿ) time, the best possible. The output itself is O(n · 2ⁿ) space. It only works while 2ⁿ fits in an integer, which is fine for n ≤ 10 but doesn't extend to problems where most choices get cut off early.

## Approach 2: Backtracking

### Intuition

Build subsets one choice at a time, as a search. Keep a current subset, `path`. At each step, decide which number to add next, **only from positions after the last one added**, so each subset is built in exactly one order and never repeated.

Every node of this search is a valid subset, so record `path` each time you arrive. Then, for each later position `i`: add `nums[i]` (**choose**), search further from `i + 1` (**explore**), and remove it again (**un-choose**) so `path` is back to how it was for the next choice.

That choose–explore–un-choose shape is **backtracking**. Combination Sum, Word Search, Permutations and N-Queens all use it, adding rules that cut off branches early.

### Algorithm

1. `path` is empty; `out` is empty.
2. `search(start)`:
   1. Add a **copy** of `path` to `out`.
   2. For `i` from `start` to `n − 1`: append `nums[i]` to `path`, call `search(i + 1)`, remove the last element of `path`.
3. Call `search(0)` and return `out`.


```go
package main

import (
	"fmt"
	"slices"
)

func subsets(nums []int) [][]int {
	out := [][]int{}
	path := []int{}
	var search func(start int)
	search = func(start int) {
		out = append(out, slices.Clone(path))
		for i := start; i < len(nums); i++ {
			path = append(path, nums[i])
			search(i + 1)
			path = path[:len(path)-1]
		}
	}
	search(0)
	return out
}

// --- tests ---
func norm(sets [][]int) []string {
	out := []string{}
	for _, s := range sets {
		c := slices.Clone(s)
		slices.Sort(c)
		out = append(out, fmt.Sprint(c))
	}
	slices.Sort(out)
	return out
}

func main() {
	cases := []struct {
		nums []int
		want [][]int
	}{
		{[]int{1, 2, 3}, [][]int{{}, {1}, {2}, {3}, {1, 2}, {1, 3}, {2, 3}, {1, 2, 3}}},
		{[]int{0}, [][]int{{}, {0}}},
		{[]int{}, [][]int{{}}},
		{[]int{5, -1}, [][]int{{}, {5}, {-1}, {-1, 5}}},
	}
	for _, c := range cases {
		if got := norm(subsets(c.nums)); !slices.Equal(got, norm(c.want)) {
			panic(fmt.Sprint(c.nums, " got ", got))
		}
	}
	if len(subsets([]int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10})) != 1024 {
		panic("size")
	}
	fmt.Println("ok")
}
```

```javascript
function subsets(nums) {
  const out = [];
  const path = [];
  const search = (start) => {
    out.push([...path]);
    for (let i = start; i < nums.length; i++) {
      path.push(nums[i]);
      search(i + 1);
      path.pop();
    }
  };
  search(0);
  return out;
}

// --- tests ---
const norm = (sets) => sets.map((s) => JSON.stringify(s.toSorted((a, b) => a - b))).sort();
const cases = [
  [[1, 2, 3], [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]]],
  [[0], [[], [0]]],
  [[], [[]]],
  [[5, -1], [[], [5], [-1], [-1, 5]]],
];
for (const [nums, want] of cases) {
  const got = norm(subsets(nums));
  if (JSON.stringify(got) !== JSON.stringify(norm(want))) throw new Error(`${nums}: got ${got}`);
}
if (subsets([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).length !== 1024) throw new Error('size');
console.log('ok');
```

```python
def subsets(nums):
    out, path = [], []

    def search(start):
        out.append(path[:])
        for i in range(start, len(nums)):
            path.append(nums[i])
            search(i + 1)
            path.pop()

    search(0)
    return out

# --- tests ---
def norm(sets):
    return sorted(sorted(s) for s in sets)

CASES = [
    ([1, 2, 3], [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]]),
    ([0], [[], [0]]),
    ([], [[]]),
    ([5, -1], [[], [5], [-1], [-1, 5]]),
]
for nums, want in CASES:
    assert norm(subsets(nums)) == norm(want), nums
assert len(subsets(list(range(1, 11)))) == 1024
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

class Solution {
    List<List<Integer>> subsets(int[] nums) {
        List<List<Integer>> out = new ArrayList<>();
        search(nums, 0, new ArrayList<>(), out);
        return out;
    }

    private void search(int[] nums, int start, List<Integer> path, List<List<Integer>> out) {
        out.add(new ArrayList<>(path));
        for (int i = start; i < nums.length; i++) {
            path.add(nums[i]);
            search(nums, i + 1, path, out);
            path.removeLast();
        }
    }
}

// --- tests ---
class Main {
    static List<String> norm(List<List<Integer>> sets) {
        List<String> out = new ArrayList<>();
        for (List<Integer> s : sets) {
            List<Integer> c = new ArrayList<>(s);
            c.sort(null);
            out.add(c.toString());
        }
        out.sort(null);
        return out;
    }

    public static void main(String[] args) {
        Object[][] cases = {
            {new int[] {1, 2, 3}, List.of(List.of(), List.of(1), List.of(2), List.of(3), List.of(1, 2), List.of(1, 3), List.of(2, 3), List.of(1, 2, 3))},
            {new int[] {0}, List.of(List.of(), List.of(0))},
            {new int[] {}, List.of(List.of())},
            {new int[] {5, -1}, List.of(List.of(), List.of(5), List.of(-1), List.of(-1, 5))},
        };
        for (Object[] c : cases) {
            @SuppressWarnings("unchecked")
            List<List<Integer>> want = (List<List<Integer>>) c[1];
            List<String> got = norm(new Solution().subsets((int[]) c[0]));
            if (!got.equals(norm(want))) throw new RuntimeException("got " + got);
        }
        if (new Solution().subsets(new int[] {1, 2, 3, 4, 5, 6, 7, 8, 9, 10}).size() != 1024) throw new RuntimeException("size");
        System.out.println("ok");
    }
}
```

![Tree: backtracking over 1, 2 and 3 records a subset at every call: the empty set, then 1, 1 2, 1 2 3, 1 3, then 2, 2 3, then 3, eight subsets in all, each produced once](/diagrams/dsa/subsets.svg)

### Walkthrough on the example

`nums = [1, 2, 3]`. Each line is one call to `search`, indented by depth; the recorded subset is `path` on arrival:

```text
search(0)  path []        record []
  add 1 → search(1)  path [1]       record [1]
    add 2 → search(2)  path [1,2]     record [1,2]
      add 3 → search(3)  path [1,2,3]   record [1,2,3]
    add 3 → search(3)  path [1,3]     record [1,3]
  add 2 → search(2)  path [2]       record [2]
    add 3 → search(3)  path [2,3]     record [2,3]
  add 3 → search(3)  path [3]       record [3]
```

Eight calls, eight subsets, each produced once.

### How the code works

Line numbers are from the Python tab.

Line 2 holds the results and the subset being built. Line 5 records a **copy** of `path`: `path[:]`. Appending `path` itself would add the same list object eight times, and since the search empties it at the end, the answer would be eight empty lists. This is the most common backtracking bug. Line 6 tries each later position; starting at `start` stops `[2, 1]` from being built after `[1, 2]`. Lines 7 to 9 are choose, explore, un-choose.

### Complexity

There are 2ⁿ calls, one per subset, and each copies a path of up to n: O(n · 2ⁿ) time, the same as the bitmask. Besides the output, the recursion depth and `path` are O(n).

## Which one to use

Backtracking. Both are optimal here, but backtracking is the pattern the rest of this module extends: Combination Sum adds a running total and stops early when it's too big; Subsets II skips duplicates; Word Search walks a grid. Bitmasks are handy when n is small and you need to enumerate states, such as in bitmask dynamic programming.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Bitmask counting | O(n · 2ⁿ) | O(n) besides output | short loops; bitmask DP |
| Backtracking | O(n · 2ⁿ) | O(n) besides output | the answer to give |

## Questions interviewers ask

- **How many subsets are there, and why?** 2ⁿ: each element is independently in or out.
- **Why copy `path` before recording it?** The same list keeps changing; storing it directly stores one shared, finally empty list.
- **What changes if `nums` has duplicates (Subsets II)?** Sort first, and at each level skip a number equal to the previous one at that level.
- **How do you generate permutations instead?** Choose from all unused numbers at each step, not only later ones.
- **How do you list only subsets of size k (Combinations)?** Record only when `len(path) == k`, and stop going deeper then.
