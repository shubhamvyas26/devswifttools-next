---
title: Merge Intervals
summary: >-
  Combine every group of overlapping intervals into one: repeatedly
  merging any overlapping pair until none is left, then sorting by start
  and sweeping once, extending the last merged interval or starting a new
  one.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given a list of intervals, each `[start, end]` with `start <= end`. Merge every set of overlapping intervals and return the result, which may be in any order.

`[[1, 3], [2, 6], [8, 10], [15, 18]]` becomes `[[1, 6], [8, 10], [15, 18]]`: `[1, 3]` and `[2, 6]` overlap, so they merge into `[1, 6]`.

Intervals that only **touch** count as overlapping: `[[1, 4], [4, 5]]` becomes `[[1, 5]]`. And an interval can sit entirely inside another: `[[1, 4], [2, 3]]` becomes `[[1, 4]]`.

Calendars do this to show busy time, and so do memory allocators and genome tools when they combine ranges.

### What the limits tell us

Up to 10,000 intervals, with values up to 10,000. An O(n²) method makes about 100 million comparisons, which is slow. Sorting, at O(n log n), is the intended route.

Two intervals `[a, b]` and `[c, d]` overlap exactly when each starts before the other ends: `a <= d` and `c <= b`.

## Approach 1: Merge any overlapping pair until none is left

### Intuition

Find any two intervals that overlap, replace them with their merge (`[min of starts, max of ends]`), and repeat until no pair overlaps. It's correct, and it doesn't need the intervals in any order, but each round scans all pairs, and each merge only removes one interval.


```go
package main

import (
	"fmt"
	"slices"
)

func merge(intervals [][]int) [][]int {
	out := [][]int{}
	for _, iv := range intervals {
		out = append(out, []int{iv[0], iv[1]})
	}
	for merged := true; merged; {
		merged = false
		for i := 0; i < len(out) && !merged; i++ {
			for j := i + 1; j < len(out); j++ {
				a, b := out[i], out[j]
				if a[0] <= b[1] && b[0] <= a[1] {
					out[i] = []int{min(a[0], b[0]), max(a[1], b[1])}
					out = slices.Delete(out, j, j+1)
					merged = true
					break
				}
			}
		}
	}
	return out
}

// --- tests ---
func norm(ivs [][]int) string {
	c := slices.Clone(ivs)
	slices.SortFunc(c, func(a, b []int) int { return a[0] - b[0] })
	return fmt.Sprint(c)
}

func main() {
	cases := []struct{ in, want [][]int }{
		{[][]int{{1, 3}, {2, 6}, {8, 10}, {15, 18}}, [][]int{{1, 6}, {8, 10}, {15, 18}}},
		{[][]int{{1, 4}, {4, 5}}, [][]int{{1, 5}}},
		{[][]int{{1, 4}, {0, 4}}, [][]int{{0, 4}}},
		{[][]int{{1, 4}, {2, 3}}, [][]int{{1, 4}}},
		{[][]int{{1, 1}}, [][]int{{1, 1}}},
		{[][]int{{2, 3}, {4, 5}, {6, 7}, {8, 9}, {1, 10}}, [][]int{{1, 10}}},
	}
	for _, c := range cases {
		if got := merge(c.in); norm(got) != norm(c.want) {
			panic(fmt.Sprint(c.in, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function merge(intervals) {
  const out = intervals.map(([s, e]) => [s, e]);
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const [a, b] = [out[i], out[j]];
        if (a[0] <= b[1] && b[0] <= a[1]) {
          out[i] = [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
          out.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  return out;
}

// --- tests ---
const norm = (ivs) => JSON.stringify(ivs.toSorted((a, b) => a[0] - b[0]));
const cases = [
  [[[1, 3], [2, 6], [8, 10], [15, 18]], [[1, 6], [8, 10], [15, 18]]],
  [[[1, 4], [4, 5]], [[1, 5]]], [[[1, 4], [0, 4]], [[0, 4]]], [[[1, 4], [2, 3]], [[1, 4]]],
  [[[1, 1]], [[1, 1]]], [[[2, 3], [4, 5], [6, 7], [8, 9], [1, 10]], [[1, 10]]],
];
for (const [ivs, want] of cases) {
  const got = merge(ivs);
  if (norm(got) !== norm(want)) throw new Error(`${JSON.stringify(ivs)}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
def merge(intervals):
    out = [list(iv) for iv in intervals]
    merged = True
    while merged:
        merged = False
        for i in range(len(out)):
            for j in range(i + 1, len(out)):
                a, b = out[i], out[j]
                if a[0] <= b[1] and b[0] <= a[1]:
                    out[i] = [min(a[0], b[0]), max(a[1], b[1])]
                    del out[j]
                    merged = True
                    break
            if merged:
                break
    return out

# --- tests ---
CASES = [
    ([[1, 3], [2, 6], [8, 10], [15, 18]], [[1, 6], [8, 10], [15, 18]]),
    ([[1, 4], [4, 5]], [[1, 5]]), ([[1, 4], [0, 4]], [[0, 4]]), ([[1, 4], [2, 3]], [[1, 4]]),
    ([[1, 1]], [[1, 1]]), ([[2, 3], [4, 5], [6, 7], [8, 9], [1, 10]], [[1, 10]]),
]
for ivs, want in CASES:
    assert sorted(merge(ivs)) == sorted(want), ivs
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

class Solution {
    int[][] merge(int[][] intervals) {
        List<int[]> out = new ArrayList<>();
        for (int[] iv : intervals) out.add(iv.clone());
        boolean merged = true;
        while (merged) {
            merged = false;
            outer:
            for (int i = 0; i < out.size(); i++) {
                for (int j = i + 1; j < out.size(); j++) {
                    int[] a = out.get(i), b = out.get(j);
                    if (a[0] <= b[1] && b[0] <= a[1]) {
                        out.set(i, new int[] {Math.min(a[0], b[0]), Math.max(a[1], b[1])});
                        out.remove(j);
                        merged = true;
                        break outer;
                    }
                }
            }
        }
        return out.toArray(new int[0][]);
    }
}

// --- tests ---
class Main {
    static String norm(int[][] ivs) {
        int[][] c = ivs.clone();
        Arrays.sort(c, Comparator.comparingInt(a -> a[0]));
        return Arrays.deepToString(c);
    }

    public static void main(String[] args) {
        int[][][][] cases = {
            {{{1, 3}, {2, 6}, {8, 10}, {15, 18}}, {{1, 6}, {8, 10}, {15, 18}}},
            {{{1, 4}, {4, 5}}, {{1, 5}}}, {{{1, 4}, {0, 4}}, {{0, 4}}}, {{{1, 4}, {2, 3}}, {{1, 4}}},
            {{{1, 1}}, {{1, 1}}}, {{{2, 3}, {4, 5}, {6, 7}, {8, 9}, {1, 10}}, {{1, 10}}},
        };
        for (int[][][] c : cases) {
            int[][] got = new Solution().merge(c[0]);
            if (!norm(got).equals(norm(c[1]))) throw new RuntimeException("got " + Arrays.deepToString(got));
        }
        System.out.println("ok");
    }
}
```

### Complexity

Up to n − 1 merges, each found by a scan of up to n² pairs: O(n³) time in the worst case. O(n) space for the copy.

## Approach 2: Sort by start, then sweep

### Intuition

**Sort the intervals by start.** Now any interval that overlaps the current merged group must come right after it: it can't start before the group's start, and if it starts after the group's end, every later interval starts even later, so the group is finished.

Sweep through the sorted list, keeping the last merged interval in the output. For each interval:

- if it starts **at or before** the last merged interval's end, they overlap: extend that end to the larger of the two ends;
- otherwise, it starts a new group: add it to the output.

Take the **larger** end, not the new interval's end: in `[[1, 4], [2, 3]]`, the second interval ends earlier and mustn't shrink the merge.

### Algorithm

1. Sort the intervals by start.
2. For each interval `[s, e]`: if the output is non-empty and `s <= out[-1].end`, set `out[-1].end = max(out[-1].end, e)`; otherwise append `[s, e]`.
3. Return the output.


```go
package main

import (
	"fmt"
	"slices"
)

func merge(intervals [][]int) [][]int {
	sorted := slices.Clone(intervals)
	slices.SortFunc(sorted, func(a, b []int) int { return a[0] - b[0] })
	out := [][]int{}
	for _, iv := range sorted {
		if n := len(out); n > 0 && iv[0] <= out[n-1][1] {
			out[n-1][1] = max(out[n-1][1], iv[1])
		} else {
			out = append(out, []int{iv[0], iv[1]})
		}
	}
	return out
}

// --- tests ---
func norm(ivs [][]int) string {
	c := slices.Clone(ivs)
	slices.SortFunc(c, func(a, b []int) int { return a[0] - b[0] })
	return fmt.Sprint(c)
}

func main() {
	cases := []struct{ in, want [][]int }{
		{[][]int{{1, 3}, {2, 6}, {8, 10}, {15, 18}}, [][]int{{1, 6}, {8, 10}, {15, 18}}},
		{[][]int{{1, 4}, {4, 5}}, [][]int{{1, 5}}},
		{[][]int{{1, 4}, {0, 4}}, [][]int{{0, 4}}},
		{[][]int{{1, 4}, {2, 3}}, [][]int{{1, 4}}},
		{[][]int{{1, 1}}, [][]int{{1, 1}}},
		{[][]int{{2, 3}, {4, 5}, {6, 7}, {8, 9}, {1, 10}}, [][]int{{1, 10}}},
	}
	for _, c := range cases {
		if got := merge(c.in); norm(got) != norm(c.want) {
			panic(fmt.Sprint(c.in, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function merge(intervals) {
  const out = [];
  for (const [s, e] of intervals.toSorted((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

// --- tests ---
const norm = (ivs) => JSON.stringify(ivs.toSorted((a, b) => a[0] - b[0]));
const cases = [
  [[[1, 3], [2, 6], [8, 10], [15, 18]], [[1, 6], [8, 10], [15, 18]]],
  [[[1, 4], [4, 5]], [[1, 5]]], [[[1, 4], [0, 4]], [[0, 4]]], [[[1, 4], [2, 3]], [[1, 4]]],
  [[[1, 1]], [[1, 1]]], [[[2, 3], [4, 5], [6, 7], [8, 9], [1, 10]], [[1, 10]]],
];
for (const [ivs, want] of cases) {
  const got = merge(ivs);
  if (norm(got) !== norm(want)) throw new Error(`${JSON.stringify(ivs)}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
def merge(intervals):
    out = []
    for s, e in sorted(intervals, key=lambda iv: iv[0]):
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])
    return out

# --- tests ---
CASES = [
    ([[1, 3], [2, 6], [8, 10], [15, 18]], [[1, 6], [8, 10], [15, 18]]),
    ([[1, 4], [4, 5]], [[1, 5]]), ([[1, 4], [0, 4]], [[0, 4]]), ([[1, 4], [2, 3]], [[1, 4]]),
    ([[1, 1]], [[1, 1]]), ([[2, 3], [4, 5], [6, 7], [8, 9], [1, 10]], [[1, 10]]),
]
for ivs, want in CASES:
    assert sorted(merge(ivs)) == sorted(want), ivs
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

class Solution {
    int[][] merge(int[][] intervals) {
        int[][] sorted = intervals.clone();
        Arrays.sort(sorted, Comparator.comparingInt(a -> a[0]));
        List<int[]> out = new ArrayList<>();
        for (int[] iv : sorted) {
            if (!out.isEmpty() && iv[0] <= out.getLast()[1]) {
                out.getLast()[1] = Math.max(out.getLast()[1], iv[1]);
            } else {
                out.add(new int[] {iv[0], iv[1]});
            }
        }
        return out.toArray(new int[0][]);
    }
}

// --- tests ---
class Main {
    static String norm(int[][] ivs) {
        int[][] c = ivs.clone();
        Arrays.sort(c, Comparator.comparingInt(a -> a[0]));
        return Arrays.deepToString(c);
    }

    public static void main(String[] args) {
        int[][][][] cases = {
            {{{1, 3}, {2, 6}, {8, 10}, {15, 18}}, {{1, 6}, {8, 10}, {15, 18}}},
            {{{1, 4}, {4, 5}}, {{1, 5}}}, {{{1, 4}, {0, 4}}, {{0, 4}}}, {{{1, 4}, {2, 3}}, {{1, 4}}},
            {{{1, 1}}, {{1, 1}}}, {{{2, 3}, {4, 5}, {6, 7}, {8, 9}, {1, 10}}, {{1, 10}}},
        };
        for (int[][][] c : cases) {
            int[][] got = new Solution().merge(c[0]);
            if (!norm(got).equals(norm(c[1]))) throw new RuntimeException("got " + Arrays.deepToString(got));
        }
        System.out.println("ok");
    }
}
```

![Flowchart: sorted by start, the intervals 1 to 10, 2 to 3, 4 to 5, 6 to 7 and 8 to 9 all start before 10, so each one is absorbed into 1 to 10](/diagrams/dsa/merge-intervals.svg)

### Walkthrough on the example

`[[2, 3], [4, 5], [6, 7], [8, 9], [1, 10]]`, sorted by start: `[1, 10], [2, 3], [4, 5], [6, 7], [8, 9]`.

| Interval | Starts by the last end? | Output |
|---|---|---|
| [1, 10] | (output empty) | [1, 10] |
| [2, 3] | 2 ≤ 10: extend to max(10, 3) | [1, 10] |
| [4, 5] | 4 ≤ 10 | [1, 10] |
| [6, 7] | 6 ≤ 10 | [1, 10] |
| [8, 9] | 8 ≤ 10 | [1, 10] |

Without sorting, `[1, 10]` would arrive last, and a single sweep would already have output four separate intervals.

### How the code works

Line numbers are from the Python tab.

Line 3 sorts by start; `sorted` returns a new list and leaves the caller's alone. Line 4 checks overlap with the last merged interval only, which sorting makes sufficient; `<=` makes touching intervals merge. Line 5 extends with the larger end. Line 7 starts a new group with a fresh list, so later extensions don't change the caller's intervals.

### Why it's correct

After sorting, the merged groups are contiguous runs: an interval that starts after the current group's end can't overlap anything in that group, and since every later interval starts at least as late, nothing later can rejoin it. Within a run, the group's end is the maximum end seen so far, which is exactly what the sweep keeps.

### Complexity

Sorting is O(n log n); the sweep is O(n). The output and the sorted copy are O(n) space.

## Which one to use

Sort and sweep. Sorting by start is the first move for almost every interval problem: inserting an interval, counting rooms, removing overlaps.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Merge overlapping pairs until none | O(n³) | O(n) | nothing at scale |
| Sort by start, sweep | O(n log n) | O(n) | the answer to give |

## Questions interviewers ask

- **Why sort by start?** Then an overlapping interval always comes right after its group, so one pass suffices.
- **Why `max` when extending?** A contained interval like `[2, 3]` inside `[1, 4]` mustn't shrink the end.
- **Do touching intervals like `[1, 4]` and `[4, 5]` merge?** Here yes, using `<=`; some problems say otherwise, so ask.
- **How do you insert one new interval into a sorted, merged list?** Copy those ending before it, merge those overlapping it, copy the rest: O(n).
- **How do you find the minimum number of intervals to remove so none overlap?** Sort by end and greedily keep each interval that starts after the last kept end.
