---
title: Longest Consecutive Sequence
summary: >-
  Find the longest run of whole numbers that follow one another, like 4, 5, 6,
  7, using the numbers in an unsorted list, first by sorting and then in O(n)
  time with a hash set.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list of whole numbers, `nums`, in no particular order. Find the longest run of consecutive numbers you can make from them, and return how many numbers are in it. Consecutive numbers follow one another with no gaps, each one exactly 1 more than the one before, like the house numbers 4, 5, 6, 7. The numbers of a run don't have to sit next to each other in the list, and they don't have to be in order. They only have to be there.

Take `nums = [0, -1, 5, 1, 6, 1, 2, 8]`. The numbers −1, 0, 1 and 2 are all in the list, so they make a run of 4. 5 and 6 make a run of 2, and 8 is a run on its own. The 1 appears twice, but a run uses each number once, so the copy adds nothing. The answer is 4.

### What the limits tell us

The list has between 0 and 100,000 numbers. An empty list has no run at all, so the answer for it is 0. Any list with at least one number has an answer of at least 1, because a single number is a run of length 1.

Each number is between −1,000,000,000 and 1,000,000,000. That is far too wide a range to make a list with one slot for every possible value: it would need 2 billion slots, about 8 GB as 32-bit integers. So we can't use the values as positions in a list. The two approaches below use sorting and a hash set instead. The limits are also small enough for plain 32-bit integers in Java: the biggest number the code ever builds is 1,000,000,001, one past the largest allowed number, when it checks whether a run goes on, and the smallest is −1,000,000,001, when it checks the number before the smallest one. Both are well inside the 32-bit range of about ±2.1 billion.

The problem asks for an O(n) solution, one whose work grows in step with the length of the list. [Big O in plain words](/learn/dsa/big-o-in-plain-words) explains this notation. The first approach sorts, which takes O(n log n). The second meets O(n).

## Approach 1: Sort, then count the runs

### Intuition

Imagine the numbers are on tiles, tipped out of a bag into a messy pile. Lay the tiles on a table in a row, smallest on the left. Now every run sits together in one stretch of the row, and you can find them all by sliding your finger from left to right.

At each tile, look at the tile just before it. If the new tile is exactly 1 more, the run carries on and gets one longer. If it shows the same number, it is a copy: it neither makes the run longer nor breaks it, so you just slide past it. If it is bigger by more than 1, there is a gap, so the run is over and a new one starts at this tile. All the while, you remember the longest run you have seen.

### Algorithm

1. If the list is empty, return 0.
2. Sort a copy of the list into increasing order.
3. Set `best` and `length` to 1, for the run made of the first number alone.
4. For each position `i` from 1 to the end, compare `s[i]` with the number before it. If they are equal, skip it. If `s[i]` is exactly 1 more, add one to `length`. Otherwise, start a new run with `length` at 1.
5. After each step, keep the larger of `best` and `length` in `best`.
6. Return `best`.


```go
package main

import (
	"fmt"
	"sort"
)

func longestConsecutive(nums []int) int {
	if len(nums) == 0 {
		return 0
	}
	s := append([]int{}, nums...)
	sort.Ints(s)
	best := 1
	length := 1
	for i := 1; i < len(s); i++ {
		if s[i] == s[i-1] {
			continue
		}
		if s[i] == s[i-1]+1 {
			length++
		} else {
			length = 1
		}
		best = max(best, length)
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{0, -1, 5, 1, 6, 1, 2, 8}, {}, {7}, {3, 3, 3}, {10, 30, 20}, {9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6}, {1, 2, 0, 1}, {-3, -2, -1, 5}}
	want := []int{4, 0, 1, 1, 1, 7, 3, 3}
	for t := range in {
		before := fmt.Sprint(in[t])
		got := longestConsecutive(in[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		if got != want[t] {
			panic(fmt.Sprintf("case %d: got %d", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function longestConsecutive(nums) {
  if (nums.length === 0) {
    return 0;
  }
  const s = [...nums].sort((a, b) => a - b);
  let best = 1;
  let length = 1;
  for (let i = 1; i < s.length; i++) {
    if (s[i] === s[i - 1]) {
      continue;
    }
    if (s[i] === s[i - 1] + 1) {
      length++;
    } else {
      length = 1;
    }
    best = Math.max(best, length);
  }
  return best;
}

// --- tests ---
const cases = [
  [[0, -1, 5, 1, 6, 1, 2, 8], 4],
  [[], 0],
  [[7], 1],
  [[3, 3, 3], 1],
  [[10, 30, 20], 1],
  [[9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6], 7],
  [[1, 2, 0, 1], 3],
  [[-3, -2, -1, 5], 3],
];
for (const [nums, want] of cases) {
  const before = [...nums];
  const got = longestConsecutive(nums);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
def longest_consecutive(nums):
    if len(nums) == 0:
        return 0
    s = sorted(nums)
    best = 1
    length = 1
    for i in range(1, len(s)):
        if s[i] == s[i - 1]:
            continue
        if s[i] == s[i - 1] + 1:
            length += 1
        else:
            length = 1
        best = max(best, length)
    return best

# --- tests ---
CASES = [
    ([0, -1, 5, 1, 6, 1, 2, 8], 4),
    ([], 0),
    ([7], 1),
    ([3, 3, 3], 1),
    ([10, 30, 20], 1),
    ([9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6], 7),
    ([1, 2, 0, 1], 3),
    ([-3, -2, -1, 5], 3),
]
for nums, want in CASES:
    before = list(nums)
    got = longest_consecutive(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int longestConsecutive(int[] nums) {
        if (nums.length == 0) {
            return 0;
        }
        int[] s = nums.clone();
        Arrays.sort(s);
        int best = 1;
        int length = 1;
        for (int i = 1; i < s.length; i++) {
            if (s[i] == s[i - 1]) {
                continue;
            }
            if (s[i] == s[i - 1] + 1) {
                length++;
            } else {
                length = 1;
            }
            best = Math.max(best, length);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{0, -1, 5, 1, 6, 1, 2, 8}, {}, {7}, {3, 3, 3}, {10, 30, 20}, {9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6}, {1, 2, 0, 1}, {-3, -2, -1, 5}};
        int[] want = {4, 0, 1, 1, 1, 7, 3, 3};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int got = new Solution().longestConsecutive(in[t]);
            if (!Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            if (got != want[t]) throw new RuntimeException("case " + t + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

Sorting `[0, -1, 5, 1, 6, 1, 2, 8]` gives `[-1, 0, 1, 1, 2, 5, 6, 8]`. `best` and `length` start at 1, for the −1 alone.

At position 1, 0 is one more than −1, so the run grows to 2. At position 2, 1 is one more than 0, so it grows to 3. At position 3 we meet the second 1. It equals the number before it, so we skip it, and the run stays at 3. At position 4, 2 is one more than the 1 before it, so the run grows to 4, and `best` becomes 4.

At position 5, 5 is not one more than 2, so the run −1, 0, 1, 2 is over and a new one starts at 5, with length 1. At position 6, 6 is one more than 5, so that run grows to 2. At position 7, 8 is not one more than 6, so another run starts, with length 1. None of these beats 4, so we return 4.

| i | s[i] | Number before it | What happens | length | best |
|---|---|---|---|---|---|
| 1 | 0 | −1 | one more, run grows | 2 | 2 |
| 2 | 1 | 0 | one more, run grows | 3 | 3 |
| 3 | 1 | 1 | a copy, skipped | 3 | 3 |
| 4 | 2 | 1 | one more, run grows | 4 | 4 |
| 5 | 5 | 2 | a gap, new run | 1 | 4 |
| 6 | 6 | 5 | one more, run grows | 2 | 4 |
| 7 | 8 | 6 | a gap, new run | 1 | 4 |

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 handle the empty list. They are needed because line 5 starts `best` at 1, which is only true when there is at least one number.

Line 4 makes `s`, a sorted copy. Python's `sorted` returns a new list and leaves `nums` as it was, so the caller's list is not changed.

Lines 5 and 6 start both `best` and `length` at 1, for the first number on its own. Line 7 starts `i` at 1, so there is always a number before it to compare with.

Line 8 checks for a copy. If `s[i]` equals the number before it, line 9's `continue` jumps straight to the next turn of the loop, so neither `length` nor `best` changes. Without this check, the second 1 in the example would look like a gap, because 1 is not one more than 1, and the run −1, 0, 1, 2 would be split in two.

Line 10 checks whether `s[i]` is exactly one more than the number before it. If so, line 11 adds one to `length`. If not, line 13 starts a new run, because there is a gap.

Line 14 keeps the longer of the best run so far and the current one, and line 15 returns it.

The other languages follow the same steps, and each sorts a copy so the caller's list stays as it was. Java copies with `nums.clone()` and sorts with `Arrays.sort`. Go copies with `append([]int{}, nums...)` and calls `sort.Ints`. JavaScript copies with `[...nums]` and must pass `(a, b) => a - b` to `sort`. Without it, JavaScript sorts numbers as if they were text, so `[10, 9, 1]` would come out as `[1, 10, 9]`.

### Why it's correct

After sorting, the numbers of every run sit in one unbroken stretch of the list, in increasing order, with only copies between them. Walking left to right, `length` is always the size of the run that ends at `s[i]`: it grows by one when the next different number is one more, stays the same for a copy, and goes back to 1 at a gap. `best` is the largest `length` seen at any point, which is the size of the longest run.

### Edge cases

An empty list returns 0 at line 3. A list with one number, like `[7]`, never enters the loop and returns 1.

A list of copies, like `[3, 3, 3]`, skips every number after the first and returns 1. A list where no two numbers follow each other, like `[10, 30, 20]`, starts a new run at every step and returns 1.

Negative numbers need nothing special. Sorting puts −3 before −2 before −1, and −2 is exactly one more than −3, so `[-3, -2, -1, 5]` returns 3.

### Complexity

Let `n` be the length of `nums`. Sorting takes O(n log n) time, where log n is roughly how many times you can halve `n` before reaching 1. The walk afterwards takes O(n). So the time is O(n log n). For 100,000 numbers, log₂ 100,000 is about 17, so the sort makes roughly 1.7 million comparisons.

The sorted copy takes O(n) space in all four languages. The sort itself needs some working memory on top of that. Python's `sorted` and JavaScript's `sort` both use a method called TimSort, which can need up to O(n) more. Java's `Arrays.sort` on an `int[]` and Go's `sort.Ints` usually need only O(log n). Sorting `nums` itself instead of a copy would save the O(n) copy, but it would change the caller's list.

Sorting puts every number in order, but we never need the whole order. For each number we only need to know whether its neighbour, the number one more or one less, is in the list. That is a question a hash set answers in one step, which is what the next approach uses.

## Approach 2: A hash set, counting only from the start of each run

### Intuition

Put all the tiles back in the bag, but make it a magic bag: you can ask it "is tile 7 in here?" and it answers at once, without you searching through it. That is a hash set. [Hash maps and sets](/learn/dsa/hash-maps-and-sets) explains how it answers so quickly. Putting the numbers in a set also makes copies collapse into one, since a set holds each number at most once.

With the bag, you can find the run that starts at any number `x` by asking: is `x + 1` in here? `x + 2`? `x + 3`? Keep asking until the answer is no, and you know how long the run is.

The catch is doing this for every number. In the run −1, 0, 1, 2 you would count up from −1, then again from 0, then from 1, then from 2, walking the same run four times. So only count from a number that starts a run. Think of a queue of people: if someone is standing right in front of you, you are not at the front, so you don't start counting the queue from yourself. A number `x` is at the front of its run exactly when `x − 1` is not in the bag.

### Algorithm

1. Put every number into a set called `seen`. Set `best` to 0.
2. For each number `x` in `seen`, check whether `x − 1` is in `seen`. If it is, `x` is not the start of a run, so skip it.
3. Otherwise, `x` starts a run. Set `length` to 1, and while `x + length` is in `seen`, add one to `length`.
4. Keep the larger of `best` and `length` in `best`.
5. Return `best`.


```go
package main

import "fmt"

func longestConsecutive(nums []int) int {
	seen := map[int]bool{}
	for i := 0; i < len(nums); i++ {
		seen[nums[i]] = true
	}
	best := 0
	for x := range seen {
		if seen[x-1] {
			continue
		}
		length := 1
		for seen[x+length] {
			length++
		}
		best = max(best, length)
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{0, -1, 5, 1, 6, 1, 2, 8}, {}, {7}, {3, 3, 3}, {10, 30, 20}, {9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6}, {1, 2, 0, 1}, {-3, -2, -1, 5}}
	want := []int{4, 0, 1, 1, 1, 7, 3, 3}
	for t := range in {
		before := fmt.Sprint(in[t])
		got := longestConsecutive(in[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		if got != want[t] {
			panic(fmt.Sprintf("case %d: got %d", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function longestConsecutive(nums) {
  const seen = new Set(nums);
  let best = 0;
  for (const x of seen) {
    if (seen.has(x - 1)) {
      continue;
    }
    let length = 1;
    while (seen.has(x + length)) {
      length++;
    }
    best = Math.max(best, length);
  }
  return best;
}

// --- tests ---
const cases = [
  [[0, -1, 5, 1, 6, 1, 2, 8], 4],
  [[], 0],
  [[7], 1],
  [[3, 3, 3], 1],
  [[10, 30, 20], 1],
  [[9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6], 7],
  [[1, 2, 0, 1], 3],
  [[-3, -2, -1, 5], 3],
];
for (const [nums, want] of cases) {
  const before = [...nums];
  const got = longestConsecutive(nums);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
def longest_consecutive(nums):
    seen = set(nums)
    best = 0
    for x in seen:
        if x - 1 in seen:
            continue
        length = 1
        while x + length in seen:
            length += 1
        best = max(best, length)
    return best

# --- tests ---
CASES = [
    ([0, -1, 5, 1, 6, 1, 2, 8], 4),
    ([], 0),
    ([7], 1),
    ([3, 3, 3], 1),
    ([10, 30, 20], 1),
    ([9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6], 7),
    ([1, 2, 0, 1], 3),
    ([-3, -2, -1, 5], 3),
]
for nums, want in CASES:
    before = list(nums)
    got = longest_consecutive(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
```

```java
import java.util.*;

class Solution {
    int longestConsecutive(int[] nums) {
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < nums.length; i++) {
            seen.add(nums[i]);
        }
        int best = 0;
        for (int x : seen) {
            if (seen.contains(x - 1)) {
                continue;
            }
            int length = 1;
            while (seen.contains(x + length)) {
                length++;
            }
            best = Math.max(best, length);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{0, -1, 5, 1, 6, 1, 2, 8}, {}, {7}, {3, 3, 3}, {10, 30, 20}, {9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6}, {1, 2, 0, 1}, {-3, -2, -1, 5}};
        int[] want = {4, 0, 1, 1, 1, 7, 3, 3};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int got = new Solution().longestConsecutive(in[t]);
            if (!Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            if (got != want[t]) throw new RuntimeException("case " + t + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: the set holds -1, 0, 1, 2, 5, 6 and 8; only numbers whose predecessor is missing start a count: -1 walks through 0, 1 and 2 for a run of 4, 5 walks to 6 for a run of 2, and 8 is a run of 1](/diagrams/dsa/longest-consecutive-sequence.svg)

### Walkthrough on the example

`seen` holds −1, 0, 1, 2, 5, 6 and 8. The two 1s became one. Python's set hands its numbers out in the order 0, 1, 2, 5, 6, 8, −1, for a reason explained under "How the code works". The order doesn't matter to the answer.

0 comes first. −1 is in the set, so 0 is not the start of a run, and we skip it. 1 and 2 are skipped the same way, because 0 and 1 are in the set.

5 is next. 4 is not in the set, so 5 starts a run. 6 is in the set, so the run has 2 numbers. 7 is not, so the run ends. `best` becomes 2.

6 is skipped, because 5 is in the set. 8 starts a run, because 7 is not in the set, but 9 is not in the set either, so that run has just 1 number. `best` stays 2.

−1 comes last. −2 is not in the set, so −1 starts a run. 0, 1 and 2 are in the set and 3 is not, so the run has 4 numbers. `best` becomes 4, and we return 4.

| x | Is x − 1 in seen? | Numbers walked | length | best after |
|---|---|---|---|---|
| 0 | yes, skip | none | | 0 |
| 1 | yes, skip | none | | 0 |
| 2 | yes, skip | none | | 0 |
| 5 | no, start | 6 | 2 | 2 |
| 6 | yes, skip | none | | 2 |
| 8 | no, start | none | 1 | 2 |
| −1 | no, start | 0, 1, 2 | 4 | 4 |

Notice that 0, 1 and 2 were each looked at twice: once in their own turn, when they were skipped, and once while walking the run from −1. No number was walked as part of a run more than once.

### How the code works

Line numbers are from the Python tab.

Line 2 builds the set from the whole list in one go. Line 3 starts `best` at 0, which is the right answer for an empty list, so this approach needs no special case for it.

Line 4 goes through the set, not through `nums`. With copies in the list, looping over `nums` would still give the right answer, but it could be very slow. Picture 50,000 copies of 1 followed by the numbers 2 to 50,001. Every copy of 1 passes the start check, and every one would walk the same run of 50,001 numbers, about 2.5 billion steps. The set holds 1 only once, so the run is walked once.

Python hands out a set's numbers in the order they sit inside the set's table. For small whole numbers that order often looks sorted, but it is not a promise. Here −1 comes last, only because of where Python happens to put it in the table. The other languages make no promise either: Java's `HashSet` gives an order that depends on how they store the numbers, the same order every time for the same numbers, and Go deliberately changes the order of a map on every run. JavaScript's `Set` is the exception: it promises the order the numbers were added. The approach works in any order, because every run is counted from its start, whenever the start's turn comes.

Lines 5 and 6 are the start check. If `x - 1` is in the set, `continue` jumps straight to the next number.

Lines 7 to 9 walk the run. `length` starts at 1 for `x` itself, and `x + length` is always the next number the run would need: `x + 1`, then `x + 2`, and so on. The loop stops at the first number that is missing.

Line 10 keeps the longest run, and line 11 returns it.

The other languages follow the same steps. Java builds a `HashSet` by adding the numbers one at a time and asks `seen.contains(...)`. JavaScript uses `new Set(nums)` and `seen.has(...)`. Go has no set type, so it uses a map from each number to `true`. Asking a Go map for a missing key gives `false`, so `seen[x-1]` reads like a yes-or-no question.

### Why it's correct

Every run has exactly one first number, its smallest, and that is the only number of the run whose `x − 1` is missing from the set. The loop visits every different number, so it reaches every run's first number once. From there, the while loop counts up through the run and stops at the first missing number, so `length` is exactly the size of that run. `best` keeps the biggest of those sizes, which is the answer.

### Why the nested loop is still O(n)

A loop inside a loop usually means O(n²), so this needs a careful look. The while loop only runs for a number that starts a run, and it walks only that run's numbers. Two different runs never share a number: if they did, they would join into one run. So, added up over the whole outer loop, the while loop steps over each different number at most once.

Count every question asked of the set in the example. Each of the 7 different numbers gets one `x − 1` question, which makes 7. The while loop asks 2 questions for the run from 5 (6 yes, 7 no), 1 for the run from 8 (9 no), and 4 for the run from −1 (0, 1 and 2 yes, 3 no), which makes 7 more. That is 14 questions for 7 numbers. In general, each different number causes at most one `x − 1` question and at most one "yes" inside a while loop, and each run adds one final "no". With `u` different numbers, that is at most 3u questions, and `u` is at most `n`.

### Edge cases

An empty list makes an empty set. The loop never runs, and the function returns 0.

`[3, 3, 3]` makes the set {3}. 2 is not in it, so 3 starts a run, 4 is not in it, so the run has 1 number.

Negative numbers need nothing special. For −1, the start check asks about −2.

### Complexity

Let `n` be the length of `nums`. Building the set takes O(n) time on average. As shown above, the loop then asks at most 3u questions of the set, where `u`, the number of different values, is at most `n`. Each question takes a fixed number of steps on average, so the time is O(n). For 100,000 numbers that is at most about 300,000 questions. The "on average" comes from the hash set: if many numbers landed in the same spot inside it, a question could take longer, and [Hash maps and sets](/learn/dsa/hash-maps-and-sets) explains when that happens.

The extra space is O(n), for the set.

O(n) is as fast as the problem allows, because any one number you didn't look at could be the one that joins two runs into a longer one. In practice, one question to a hash set costs more than one comparison in a sort, so for 100,000 numbers the two approaches can be closer in speed than 300,000 against 1.7 million suggests. The gap grows as the list gets longer.

## Which one to use

The hash set approach is the answer to give: it is O(n), which is what the problem asks for, and it handles copies without any extra code. The sorting approach is a good first answer to say out loud, because it is easy to get right as long as you remember to skip copies, and it needs no hashing at all.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Sort, then count runs | O(n log n) | O(n) for the copy | a quick, safe first answer |
| Hash set, count from each run's start | O(n) on average | O(n) | the answer to give |

## Questions interviewers ask

- **How is it O(n) without sorting?** Use a set and only start counting at numbers whose predecessor is missing.
- **Why isn't the inner while loop O(n²)?** Each number is visited by at most one run, so total work is O(n).
- **What does sorting give instead?** O(n log n) time with a simple neighbour scan.
- **How do you handle duplicates?** The set removes them; with sorting, skip equal neighbours.
- **What other structure solves it?** Union-find over adjacent values.
