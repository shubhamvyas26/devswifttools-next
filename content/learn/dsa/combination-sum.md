---
title: Combination Sum
summary: >-
  Find every way to reach a target sum when each number may be used any
  number of times: a two-way "use it again or move on" search, then
  sorted backtracking that stops a branch as soon as it overshoots.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given a list of **distinct** positive numbers, `candidates`, and a `target`. Return every combination of candidates that adds up to `target`. Each candidate may be used **any number of times**. Two combinations are the same if they use the same numbers the same number of times, in any order, so `[2, 2, 3]` and `[3, 2, 2]` count once.

For `candidates = [2, 3, 6, 7]` and `target = 7`, the answer is `[[2, 2, 3], [7]]`. For `[2, 3, 5]` and 8, it's `[[2, 2, 2, 2], [2, 3, 3], [3, 5]]`. For `[2]` and 1 there's no way: `[]`.

### What the limits tell us

Up to 30 candidates, each between 2 and 40, and a target up to 40. The problem promises fewer than 150 combinations. The search space is small, but it explodes without care: the main risks are listing the same combination in several orders and searching branches that have already gone past the target.

The tests sort each combination and the list of combinations before comparing, since any order is allowed.

## Approach 1: Use it again, or move on

### Intuition

Look at candidates in order, one index at a time. For the candidate at index `i`, there are exactly two choices:

- **use it** (once more), staying at index `i` so it can be used again, with the remaining target reduced;
- **move on** to index `i + 1`, never using this candidate again.

Since candidates are only ever used in index order, each combination is built in exactly one way, so there are no duplicates. A branch succeeds when the remaining target reaches 0 and dies when it goes negative or runs out of candidates.


```go
package main

import (
	"fmt"
	"slices"
)

func combinationSum(candidates []int, target int) [][]int {
	out := [][]int{}
	path := []int{}
	var search func(i, remain int)
	search = func(i, remain int) {
		if remain == 0 {
			out = append(out, slices.Clone(path))
			return
		}
		if remain < 0 || i == len(candidates) {
			return
		}
		path = append(path, candidates[i])
		search(i, remain-candidates[i])
		path = path[:len(path)-1]
		search(i+1, remain)
	}
	search(0, target)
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
		c      []int
		target int
		want   [][]int
	}{
		{[]int{2, 3, 6, 7}, 7, [][]int{{2, 2, 3}, {7}}},
		{[]int{2, 3, 5}, 8, [][]int{{2, 2, 2, 2}, {2, 3, 3}, {3, 5}}},
		{[]int{2}, 1, [][]int{}},
		{[]int{7, 3, 2}, 7, [][]int{{2, 2, 3}, {7}}},
		{[]int{3, 4}, 12, [][]int{{3, 3, 3, 3}, {4, 4, 4}}},
	}
	for _, c := range cases {
		if got := norm(combinationSum(c.c, c.target)); !slices.Equal(got, norm(c.want)) {
			panic(fmt.Sprint(c.c, c.target, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function combinationSum(candidates, target) {
  const out = [];
  const path = [];
  const search = (i, remain) => {
    if (remain === 0) {
      out.push([...path]);
      return;
    }
    if (remain < 0 || i === candidates.length) return;
    path.push(candidates[i]);
    search(i, remain - candidates[i]);
    path.pop();
    search(i + 1, remain);
  };
  search(0, target);
  return out;
}

// --- tests ---
const norm = (sets) => sets.map((s) => JSON.stringify(s.toSorted((a, b) => a - b))).sort();
const cases = [
  [[2, 3, 6, 7], 7, [[2, 2, 3], [7]]],
  [[2, 3, 5], 8, [[2, 2, 2, 2], [2, 3, 3], [3, 5]]],
  [[2], 1, []],
  [[7, 3, 2], 7, [[2, 2, 3], [7]]],
  [[3, 4], 12, [[3, 3, 3, 3], [4, 4, 4]]],
];
for (const [c, target, want] of cases) {
  const got = norm(combinationSum(c, target));
  if (JSON.stringify(got) !== JSON.stringify(norm(want))) throw new Error(`${c}, ${target}: got ${got}`);
}
console.log('ok');
```

```python
def combination_sum(candidates, target):
    out, path = [], []

    def search(i, remain):
        if remain == 0:
            out.append(path[:])
            return
        if remain < 0 or i == len(candidates):
            return
        path.append(candidates[i])
        search(i, remain - candidates[i])
        path.pop()
        search(i + 1, remain)

    search(0, target)
    return out

# --- tests ---
def norm(sets):
    return sorted(sorted(s) for s in sets)

CASES = [
    ([2, 3, 6, 7], 7, [[2, 2, 3], [7]]),
    ([2, 3, 5], 8, [[2, 2, 2, 2], [2, 3, 3], [3, 5]]),
    ([2], 1, []),
    ([7, 3, 2], 7, [[2, 2, 3], [7]]),
    ([3, 4], 12, [[3, 3, 3, 3], [4, 4, 4]]),
]
for c, target, want in CASES:
    assert norm(combination_sum(c, target)) == norm(want), (c, target)
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

class Solution {
    List<List<Integer>> combinationSum(int[] candidates, int target) {
        List<List<Integer>> out = new ArrayList<>();
        search(candidates, 0, target, new ArrayList<>(), out);
        return out;
    }

    private void search(int[] c, int i, int remain, List<Integer> path, List<List<Integer>> out) {
        if (remain == 0) {
            out.add(new ArrayList<>(path));
            return;
        }
        if (remain < 0 || i == c.length) return;
        path.add(c[i]);
        search(c, i, remain - c[i], path, out);
        path.removeLast();
        search(c, i + 1, remain, path, out);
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
            {new int[] {2, 3, 6, 7}, 7, List.of(List.of(2, 2, 3), List.of(7))},
            {new int[] {2, 3, 5}, 8, List.of(List.of(2, 2, 2, 2), List.of(2, 3, 3), List.of(3, 5))},
            {new int[] {2}, 1, List.of()},
            {new int[] {7, 3, 2}, 7, List.of(List.of(2, 2, 3), List.of(7))},
            {new int[] {3, 4}, 12, List.of(List.of(3, 3, 3, 3), List.of(4, 4, 4))},
        };
        for (Object[] c : cases) {
            @SuppressWarnings("unchecked")
            List<List<Integer>> want = (List<List<Integer>>) c[2];
            List<String> got = norm(new Solution().combinationSum((int[]) c[0], (int) c[1]));
            if (!got.equals(norm(want))) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each call makes two more, and a path can be as long as `target / min(candidates)` uses plus the moves along the list, so the worst case is exponential: roughly O(2^(t/m + n)) for target `t` and smallest candidate `m`. Branches only die after they go negative, so many wasted calls are made.

## Approach 2: Sorted backtracking with early stopping

### Intuition

Use the backtracking shape from [Subsets](/learn/dsa/subsets): at each step, choose the next number from position `start` onwards. To allow reuse, the recursive call starts from the **same** position `i` instead of `i + 1`. Never going back to an earlier position is what stops `[3, 2, 2]` from appearing after `[2, 2, 3]`.

Now **sort the candidates first**. If adding `candidates[i]` overshoots the remaining target, every later candidate is at least as big and will overshoot too, so the loop can **stop** (`break`), not just skip. This pruning cuts whole groups of branches before they're entered.

### Algorithm

1. Sort `candidates`.
2. `search(start, remain)`:
   1. If `remain` is 0, record a copy of `path`.
   2. For `i` from `start`: if `candidates[i] > remain`, stop the loop. Otherwise append it, call `search(i, remain − candidates[i])`, then remove it.
3. Call `search(0, target)`.


```go
package main

import (
	"fmt"
	"slices"
)

func combinationSum(candidates []int, target int) [][]int {
	c := slices.Clone(candidates)
	slices.Sort(c)
	out := [][]int{}
	path := []int{}
	var search func(start, remain int)
	search = func(start, remain int) {
		if remain == 0 {
			out = append(out, slices.Clone(path))
			return
		}
		for i := start; i < len(c) && c[i] <= remain; i++ {
			path = append(path, c[i])
			search(i, remain-c[i])
			path = path[:len(path)-1]
		}
	}
	search(0, target)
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
		c      []int
		target int
		want   [][]int
	}{
		{[]int{2, 3, 6, 7}, 7, [][]int{{2, 2, 3}, {7}}},
		{[]int{2, 3, 5}, 8, [][]int{{2, 2, 2, 2}, {2, 3, 3}, {3, 5}}},
		{[]int{2}, 1, [][]int{}},
		{[]int{7, 3, 2}, 7, [][]int{{2, 2, 3}, {7}}},
		{[]int{3, 4}, 12, [][]int{{3, 3, 3, 3}, {4, 4, 4}}},
	}
	for _, c := range cases {
		if got := norm(combinationSum(c.c, c.target)); !slices.Equal(got, norm(c.want)) {
			panic(fmt.Sprint(c.c, c.target, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function combinationSum(candidates, target) {
  const c = candidates.toSorted((a, b) => a - b);
  const out = [];
  const path = [];
  const search = (start, remain) => {
    if (remain === 0) {
      out.push([...path]);
      return;
    }
    for (let i = start; i < c.length && c[i] <= remain; i++) {
      path.push(c[i]);
      search(i, remain - c[i]);
      path.pop();
    }
  };
  search(0, target);
  return out;
}

// --- tests ---
const norm = (sets) => sets.map((s) => JSON.stringify(s.toSorted((a, b) => a - b))).sort();
const cases = [
  [[2, 3, 6, 7], 7, [[2, 2, 3], [7]]],
  [[2, 3, 5], 8, [[2, 2, 2, 2], [2, 3, 3], [3, 5]]],
  [[2], 1, []],
  [[7, 3, 2], 7, [[2, 2, 3], [7]]],
  [[3, 4], 12, [[3, 3, 3, 3], [4, 4, 4]]],
];
for (const [c, target, want] of cases) {
  const got = norm(combinationSum(c, target));
  if (JSON.stringify(got) !== JSON.stringify(norm(want))) throw new Error(`${c}, ${target}: got ${got}`);
}
console.log('ok');
```

```python
def combination_sum(candidates, target):
    c = sorted(candidates)
    out, path = [], []

    def search(start, remain):
        if remain == 0:
            out.append(path[:])
            return
        for i in range(start, len(c)):
            if c[i] > remain:
                break
            path.append(c[i])
            search(i, remain - c[i])
            path.pop()

    search(0, target)
    return out

# --- tests ---
def norm(sets):
    return sorted(sorted(s) for s in sets)

CASES = [
    ([2, 3, 6, 7], 7, [[2, 2, 3], [7]]),
    ([2, 3, 5], 8, [[2, 2, 2, 2], [2, 3, 3], [3, 5]]),
    ([2], 1, []),
    ([7, 3, 2], 7, [[2, 2, 3], [7]]),
    ([3, 4], 12, [[3, 3, 3, 3], [4, 4, 4]]),
]
for c, target, want in CASES:
    assert norm(combination_sum(c, target)) == norm(want), (c, target)
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

class Solution {
    List<List<Integer>> combinationSum(int[] candidates, int target) {
        int[] c = candidates.clone();
        Arrays.sort(c);
        List<List<Integer>> out = new ArrayList<>();
        search(c, 0, target, new ArrayList<>(), out);
        return out;
    }

    private void search(int[] c, int start, int remain, List<Integer> path, List<List<Integer>> out) {
        if (remain == 0) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = start; i < c.length && c[i] <= remain; i++) {
            path.add(c[i]);
            search(c, i, remain - c[i], path, out);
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
            {new int[] {2, 3, 6, 7}, 7, List.of(List.of(2, 2, 3), List.of(7))},
            {new int[] {2, 3, 5}, 8, List.of(List.of(2, 2, 2, 2), List.of(2, 3, 3), List.of(3, 5))},
            {new int[] {2}, 1, List.of()},
            {new int[] {7, 3, 2}, 7, List.of(List.of(2, 2, 3), List.of(7))},
            {new int[] {3, 4}, 12, List.of(List.of(3, 3, 3, 3), List.of(4, 4, 4))},
        };
        for (Object[] c : cases) {
            @SuppressWarnings("unchecked")
            List<List<Integer>> want = (List<List<Integer>>) c[2];
            List<String> got = norm(new Solution().combinationSum((int[]) c[0], (int) c[1]));
            if (!got.equals(norm(want))) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Tree: choosing from 2, 3, 6 and 7 with target 7; taking 2, 2, 3 reaches 0 and records [2, 2, 3]; taking 7 records [7]; every other branch stops as soon as the next candidate is bigger than what is left](/diagrams/dsa/combination-sum.svg)

### Walkthrough on the example

`candidates = [2, 3, 6, 7]`, `target = 7`. Each line is a choice, with the remaining target after it:

```text
2 → 5
  2 → 3
    2 → 1      next 2 > 1: stop
    3 → 0      record [2, 2, 3]
  3 → 2        next 3 > 2: stop
3 → 4
  3 → 1        next 3 > 1: stop
  6 > 4: stop
6 → 1          next 6 > 1: stop
7 → 0          record [7]
```

Every "stop" ends a whole loop, not just one branch, because the candidates are sorted.

### How the code works

Line numbers are from the Python tab.

Line 2 sorts a copy, so the caller's list isn't reordered. Lines 6 to 8 record a finished combination. Line 9 tries each candidate from `start`. Lines 10 and 11 are the pruning: the first candidate that's too big ends the loop. Line 13 recurses with the **same** `i`, which is what allows a number to be used again; Subsets used `i + 1`. Lines 12 and 14 are choose and un-choose.

### Complexity

Still exponential in the worst case: the number of combinations can itself be exponential. Pruning cuts away every branch that would overshoot, so far fewer calls are made than in Approach 1. Besides the output, the recursion depth and path are at most `target / min(candidates)`.

## Which one to use

Sorted backtracking with early stopping. It's the standard template, and the `break` shows you know why sorting helps. If the question only asks **how many** combinations there are, use dynamic programming instead: count ways for every total from 0 to `target` (the Coin Change II problem).

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Use it again, or move on | exponential, no pruning | O(t / m) | explaining the choices |
| Sorted backtracking with stopping | exponential, pruned | O(t / m) | the answer to give |
| DP over totals | O(n · t) | O(t) | counting combinations only |

## Questions interviewers ask

- **How do you avoid duplicate combinations like `[2, 3]` and `[3, 2]`?** Only choose candidates at or after the current position.
- **How do you allow reusing a number?** Recurse with the same index `i`, not `i + 1`.
- **Why sort first?** Once one candidate overshoots, every later one does too, so the loop can stop.
- **What changes in Combination Sum II (each number once, duplicates in input)?** Recurse with `i + 1`, and skip equal neighbours at the same level.
- **What if you only need the count?** Dynamic programming over totals, like Coin Change II.
