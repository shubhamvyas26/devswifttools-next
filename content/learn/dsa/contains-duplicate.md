---
title: Contains Duplicate
summary: >-
  Find out whether any number appears twice in a list, three ways, from
  comparing every pair to remembering what you have already seen.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list of whole numbers called `nums`. Return `True` if some number appears in it at least twice, and `False` if every number is different. A number that appears more than once is called a duplicate.

Take `[5, 3, 8, 3, 1]`. The number 3 is at position 1 and again at position 3, so the answer is `True`. For `[1, 2, 3, 4]` no number repeats, so the answer is `False`. We don't need to say which number repeats or where, only whether one does.

### What the limits tell us

The list holds between 1 and 100,000 numbers. A list with one number can't have a duplicate, and the code has to handle that without trying to compare the number with a second one that isn't there.

Each number is between -1,000,000,000 and 1,000,000,000. If the numbers were small and never negative, say 0 to 100, we could keep a list of 101 true-or-false boxes and tick box `v` when we meet the number `v`, so a box already ticked would mean a repeat. Here that list would need two billion boxes, and negative numbers have no box at all, so that trick is out.

The size limit matters most. Comparing every number with every other number in a list of 100,000 numbers takes about 5 billion comparisons, which takes several seconds even in a fast language. So we want a method whose work grows in step with the length of the list, not with its square.

## Approach 1: Compare every pair

### Intuition

Think of a class photo where you want to know whether two children are wearing the same shirt. The plain way is to take the first child and hold their shirt up against every other child's shirt. Then take the second child and do the same with everyone after them, and so on down the row. If any two shirts match, you have your answer. If you reach the end of the row without a match, every shirt is different.

You never need to hold the second child against the first again, because that pair was already checked when the first child had their turn. So each child is compared only with the children to their right.

### Algorithm

1. For each position `i` in the list, from left to right:
2. For each position `j` to the right of `i`, compare the number at `i` with the number at `j`.
3. If they are equal, return `True`.
4. If every pair has been compared without a match, return `False`.


```go
package main

import "fmt"

func containsDuplicate(nums []int) bool {
	for i := 0; i < len(nums); i++ {
		for j := i + 1; j < len(nums); j++ {
			if nums[i] == nums[j] {
				return true
			}
		}
	}
	return false
}

// --- tests ---
func main() {
	in := [][]int{{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}}
	want := []bool{true, false, false, true, true, false}
	for k := range in {
		if got := containsDuplicate(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function containsDuplicate(nums) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] === nums[j]) {
        return true;
      }
    }
  }
  return false;
}

// --- tests ---
const cases = [
  [[5, 3, 8, 3, 1], true],
  [[1, 2, 3, 4], false],
  [[7], false],
  [[1, 1, 1, 3, 3, 4, 3, 2, 4, 2], true],
  [[-4, 0, 9, -4], true],
  [[10, 9, 1, 100], false],
];
for (const [nums, want] of cases) {
  const got = containsDuplicate(nums);
  if (got !== want) throw new Error(`${JSON.stringify(nums)}: got ${got}`);
}
console.log('ok');
```

```python
def contains_duplicate(nums):
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j]:
                return True
    return False

# --- tests ---
CASES = [
    ([5, 3, 8, 3, 1], True),
    ([1, 2, 3, 4], False),
    ([7], False),
    ([1, 1, 1, 3, 3, 4, 3, 2, 4, 2], True),
    ([-4, 0, 9, -4], True),
    ([10, 9, 1, 100], False),
]
for nums, want in CASES:
    assert contains_duplicate(nums) == want, (nums, want)
print("ok")
```

```java
class Solution {
    boolean containsDuplicate(int[] nums) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                if (nums[i] == nums[j]) {
                    return true;
                }
            }
        }
        return false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}};
        boolean[] want = {true, false, false, true, true, false};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().containsDuplicate(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `nums = [5, 3, 8, 3, 1]`.

With `i` at position 0, the number is 5. We compare it with 3, then 8, then 3, then 1. None of them is 5, so no number to the right of position 0 equals it.

With `i` at position 1, the number is 3. We compare it with 8 at position 2, which differs. Then we compare it with 3 at position 3, which is equal. We return `True` at once. The last number, 1, is never used as `i`.

| `i` | `nums[i]` | `j` | `nums[j]` | Equal? |
|---|---|---|---|---|
| 0 | 5 | 1 | 3 | no |
| 0 | 5 | 2 | 8 | no |
| 0 | 5 | 3 | 3 | no |
| 0 | 5 | 4 | 1 | no |
| 1 | 3 | 2 | 8 | no |
| 1 | 3 | 3 | 3 | yes, return `True` |

That was 6 comparisons. If the list had no duplicate, we would have compared all 10 pairs of a 5-number list.

### How the code works

Line numbers are from the Python tab.

Line 2 moves `i` along the list. `range(len(nums))` gives the positions 0, 1, 2 and so on up to the last one.

Line 3 moves `j` over the positions to the right of `i`. It starts at `i + 1` for two reasons. Starting at `i` would compare a number with itself, which is always equal, so the function would return `True` for every list. Starting anywhere left of `i` would compare pairs that were already compared when the left number had its turn as `i`.

Line 4 compares the two numbers. Line 5 returns `True` as soon as one pair matches, because one duplicate is enough to answer the question and there is no reason to look further.

Line 6 is reached only after both loops have finished without returning, which means every pair was compared and none matched.

The other languages follow the same steps with their own loop syntax.

### Why it's correct

If the list has a duplicate, there are two positions `a` and `b`, with `a` to the left of `b`, that hold the same number. When `i` reaches `a`, the inner loop visits every position to the right of `a`, including `b`, so the code finds the pair and returns `True`, unless it found another pair even earlier. If the list has no duplicate, no comparison is ever equal, so the loops run to the end and the code returns `False`.

### Edge cases

With one number, the inner loop has no positions to the right of `i`, so it runs zero times and the code returns `False`. That is right: one number can't repeat.

A number that appears three or more times, as in `[1, 1, 1, 3]`, is found by the very first comparison. Negative numbers need nothing special, since `==` compares them like any other numbers.

### Complexity

Let `n` be the length of the list. The first number is compared with `n - 1` others, the second with `n - 2`, and so on, which adds up to n · (n - 1) / 2 comparisons when there is no duplicate. That is the handshake count from [Big-O in plain words](/learn/dsa/big-o-in-plain-words), and it grows like n², so the time is O(n²). For 100,000 numbers that is 4,999,950,000 comparisons.

The extra space is O(1), meaning it stays the same whatever the size of the list: the code keeps only the two positions `i` and `j`.

This is too slow for the largest lists. Every comparison tells us about one pair and nothing else, so we learn very little per step. The next two approaches each find a way to rule out many pairs at once.

## Approach 2: Sort, then check neighbours

### Intuition

Picture a deck of playing cards spread on a table in a jumble. Finding two cards of the same value is hard, because they could be anywhere. Now sort the deck by value. All the sevens end up together, all the kings end up together. To find a repeated value, you only need to look at each card and the one right before it.

Sorting does the same for numbers. After the list is put in increasing order, two equal numbers can't have a different number between them, because anything between them would have to be both at least as big and at most as big as that number. So equal numbers always sit side by side, and one walk along the sorted list finds them.

### Algorithm

1. Make a sorted copy of the list, in increasing order.
2. For each position `i` from 1 to the end, compare the number at `i` with the number at `i - 1`, the one just before it.
3. If they are equal, return `True`.
4. If no neighbours match, return `False`.


```go
package main

import (
	"fmt"
	"sort"
)

func containsDuplicate(nums []int) bool {
	sorted := append([]int(nil), nums...)
	sort.Ints(sorted)
	for i := 1; i < len(sorted); i++ {
		if sorted[i] == sorted[i-1] {
			return true
		}
	}
	return false
}

// --- tests ---
func main() {
	in := [][]int{{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}}
	want := []bool{true, false, false, true, true, false}
	for k := range in {
		before := fmt.Sprint(in[k])
		if got := containsDuplicate(in[k]); got != want[k] || fmt.Sprint(in[k]) != before {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function containsDuplicate(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1]) {
      return true;
    }
  }
  return false;
}

// --- tests ---
const cases = [
  [[5, 3, 8, 3, 1], true],
  [[1, 2, 3, 4], false],
  [[7], false],
  [[1, 1, 1, 3, 3, 4, 3, 2, 4, 2], true],
  [[-4, 0, 9, -4], true],
  [[10, 9, 1, 100], false],
];
for (const [nums, want] of cases) {
  const before = JSON.stringify(nums);
  const got = containsDuplicate(nums);
  if (JSON.stringify(nums) !== before) throw new Error(`${before}: input changed`);
  if (got !== want) throw new Error(`${JSON.stringify(nums)}: got ${got}`);
}
console.log('ok');
```

```python
def contains_duplicate(nums):
    nums = sorted(nums)
    for i in range(1, len(nums)):
        if nums[i] == nums[i - 1]:
            return True
    return False

# --- tests ---
CASES = [
    ([5, 3, 8, 3, 1], True),
    ([1, 2, 3, 4], False),
    ([7], False),
    ([1, 1, 1, 3, 3, 4, 3, 2, 4, 2], True),
    ([-4, 0, 9, -4], True),
    ([10, 9, 1, 100], False),
]
for nums, want in CASES:
    original = list(nums)
    assert contains_duplicate(nums) == want, (nums, want)
    assert nums == original, "the input list must not change"
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    boolean containsDuplicate(int[] nums) {
        int[] sorted = nums.clone();
        Arrays.sort(sorted);
        for (int i = 1; i < sorted.length; i++) {
            if (sorted[i] == sorted[i - 1]) {
                return true;
            }
        }
        return false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}};
        boolean[] want = {true, false, false, true, true, false};
        for (int k = 0; k < in.length; k++) {
            int[] before = in[k].clone();
            boolean got = new Solution().containsDuplicate(in[k]);
            if (!java.util.Arrays.equals(before, in[k])) throw new RuntimeException("case " + k + ": input changed");
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `[5, 3, 8, 3, 1]`. Sorting it gives `[1, 3, 3, 5, 8]`, and the two 3s now sit next to each other.

At position 1 the number is 3 and the one before it is 1. They differ. At position 2 the number is 3 and the one before it is also 3. They are equal, so we return `True`.

| `i` | `nums[i - 1]` | `nums[i]` | Equal? |
|---|---|---|---|
| 1 | 1 | 3 | no |
| 2 | 3 | 3 | yes, return `True` |

The scan made 2 comparisons. The sort did more work than that before the scan began, which the complexity section counts.

### How the code works

Line numbers are from the Python tab.

Line 2 sorts. `sorted(nums)` builds a new sorted list and leaves the caller's list as it was. The name `nums` now points to the new list, but the list the caller passed in is untouched. Changing a list you were handed can surprise whoever called the function, so the other languages make a copy too: Java uses `clone()`, JavaScript copies with `[...nums]` and Go with `append([]int(nil), nums...)`.

Line 3 starts `i` at 1, not 0. The number at position 0 has no number before it, so there is nothing to compare it with.

Line 4 compares each number with its left neighbour. Line 5 returns `True` at the first equal pair.

Line 6 runs only if the loop finishes, meaning no two neighbours matched. Since equal numbers always end up side by side, no match among neighbours means no match anywhere.

JavaScript needs one more detail. Its `sort` compares items as text unless you give it a comparison function, so `[10, 9, 1].sort()` gives `[1, 10, 9]`. The code passes `(a, b) => a - b` so the numbers are sorted by value.

### Why it's correct

Suppose the number `v` appears twice. In the sorted list, every number between the two copies of `v` must be at least `v` and at most `v`, so it is `v` as well. That means some copy of `v` sits directly after another copy of `v`, and the loop compares exactly those two positions. If no number repeats, no two neighbours can be equal, and the loop finishes and returns `False`.

### Edge cases

With one number, `range(1, 1)` is empty, so the loop runs zero times and the code returns `False`.

Negative numbers sort before positive ones as you'd expect, so `[-4, 0, 9, -4]` becomes `[-4, -4, 0, 9]`, and the two copies of -4 are found at positions 0 and 1.

### Complexity

Let `n` be the length of the list. Sorting takes O(n log n) time, where log n is about the number of times you can halve `n` before you reach 1. The walk along the sorted list adds at most `n - 1` comparisons, which is small next to the sort. So the time is O(n log n). For 100,000 numbers, log₂ 100,000 is about 17, so the sort makes roughly 1.7 million comparisons, against 5 billion for comparing every pair.

The extra space is O(n), because every version shown here makes a sorted copy of the list. If you are allowed to reorder the caller's list, you can sort it in place and skip the copy. Then only the sort's own working memory is left, which depends on the language: Java's sort for `int` arrays usually needs only O(log n), while Python's sort can need up to n/2 extra slots.

This is much faster than comparing every pair, but it still does more than the question needs. Sorting puts every number in its exact place, when all we wanted to know was whether two of them are equal. The next approach answers only that question, and that makes it faster.

## Approach 3: Remember what you have seen

### Intuition

Think of a guard at the door of a party with a guest list where each guest is allowed in once. The guard doesn't compare each new arrival with every earlier one. He keeps a notebook. When someone arrives, he checks the notebook for their name. If it's there, this person has already come in, and that's a repeat. If it isn't, he writes the name down and lets them in.

The code keeps the same kind of notebook for numbers. The notebook is a set, a collection that stores each value at most once and can tell you very quickly whether a value is in it. A set finds a value by turning it into a slot number instead of searching, which [Hash maps and sets](/learn/dsa/hash-maps-and-sets) explains from the start. What matters here is that adding a number and checking for a number each take about the same time however many numbers the set holds.

### Algorithm

1. Start with an empty set called `seen`.
2. Read the numbers one at a time, from left to right.
3. If the number is already in `seen`, return `True`.
4. Otherwise, add it to `seen` and move on.
5. If the whole list is read without a repeat, return `False`.


```go
package main

import "fmt"

func containsDuplicate(nums []int) bool {
	seen := map[int]bool{}
	for i := 0; i < len(nums); i++ {
		x := nums[i]
		if seen[x] {
			return true
		}
		seen[x] = true
	}
	return false
}

// --- tests ---
func main() {
	in := [][]int{{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}}
	want := []bool{true, false, false, true, true, false}
	for k := range in {
		if got := containsDuplicate(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function containsDuplicate(nums) {
  const seen = new Set();
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i];
    if (seen.has(x)) {
      return true;
    }
    seen.add(x);
  }
  return false;
}

// --- tests ---
const cases = [
  [[5, 3, 8, 3, 1], true],
  [[1, 2, 3, 4], false],
  [[7], false],
  [[1, 1, 1, 3, 3, 4, 3, 2, 4, 2], true],
  [[-4, 0, 9, -4], true],
  [[10, 9, 1, 100], false],
];
for (const [nums, want] of cases) {
  const got = containsDuplicate(nums);
  if (got !== want) throw new Error(`${JSON.stringify(nums)}: got ${got}`);
}
console.log('ok');
```

```python
def contains_duplicate(nums):
    seen = set()
    for i in range(len(nums)):
        x = nums[i]
        if x in seen:
            return True
        seen.add(x)
    return False

# --- tests ---
CASES = [
    ([5, 3, 8, 3, 1], True),
    ([1, 2, 3, 4], False),
    ([7], False),
    ([1, 1, 1, 3, 3, 4, 3, 2, 4, 2], True),
    ([-4, 0, 9, -4], True),
    ([10, 9, 1, 100], False),
]
for nums, want in CASES:
    assert contains_duplicate(nums) == want, (nums, want)
print("ok")
```

```java
import java.util.HashSet;
import java.util.Set;

class Solution {
    boolean containsDuplicate(int[] nums) {
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            if (seen.contains(x)) {
                return true;
            }
            seen.add(x);
        }
        return false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}};
        boolean[] want = {true, false, false, true, true, false};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().containsDuplicate(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: reading 5, 3 and 8 adds each to the set seen; the second 3 is already in the set, so the answer is True and the last number, 1, is never read](/diagrams/dsa/contains-duplicate.svg)

### Walkthrough on the example

We start with `nums = [5, 3, 8, 3, 1]` and an empty `seen`.

The first number is 5. It isn't in `seen`, so we add it. The set is now {5}. The second number is 3. It isn't in `seen`, so we add it, and the set is {3, 5}. The third number is 8, also new, and the set becomes {3, 5, 8}.

The fourth number is 3. This time it is in `seen`, because we added it two steps ago. So 3 has appeared before, and we return `True`. The last number, 1, is never read.

| `i` | Number | In `seen`? | `seen` after |
|---|---|---|---|
| 0 | 5 | no | {5} |
| 1 | 3 | no | {3, 5} |
| 2 | 8 | no | {3, 5, 8} |
| 3 | 3 | yes, return `True` | {3, 5, 8} |

The set is shown in increasing order to make it easy to read. A real set keeps no particular order.

### How the code works

Line numbers are from the Python tab.

Line 2 creates the empty set. Java uses a `HashSet` and JavaScript a `Set`. Go has no set type of its own, so the Go version uses a map from each number to `true`. Reading a key that isn't in a Go map gives back `false`, so `seen[x]` answers "have we seen `x`?" directly.

Line 3 moves `i` along the positions of the list, and line 4 reads the number at position `i` into `x`.

Line 5 checks whether `x` is already in the set. On a set this check is a lookup, not a search through every number, which is the whole point of using one.

Line 6 returns `True` as soon as a number is found in the set.

Line 7 adds `x` to the set. The order of lines 5 and 7 matters. If we added `x` first and then checked, every number would find itself in the set and the function would return `True` for every list.

Line 8 runs only if the loop reads every number without finding one in the set, so every number was different.

### Why it's correct

When the code reads a number, `seen` holds exactly the numbers that came before it in the list. So the check on line 5 asks "did this number appear earlier?" If the list has a duplicate, the second copy of it finds the first copy in the set, and the code returns `True`, unless an even earlier duplicate stopped it first. If every number is different, no check ever succeeds, and the code reads to the end and returns `False`.

### Edge cases

With one number, the loop runs once: the set is empty, so the number is added and the code returns `False`.

When there is no duplicate, as in `[1, 2, 3, 4]`, the set grows to hold every number, which is when this approach uses the most memory. Negative numbers are stored like any others.

### Complexity

Let `n` be the length of the list. Each number is checked and added at most once, and each check or add takes O(1) time on average, meaning it doesn't grow with the size of the set. So the time is O(n) on average. For 100,000 numbers that is at most 100,000 checks and 100,000 adds.

The extra space is O(n), because when every number is different the set ends up holding all of them.

This is as fast as the problem allows. When the list has no duplicate, any method must look at every number at least once to be sure, because the one number it skipped could have been a repeat. So O(n) time can't be beaten. The price is memory: the set may hold 100,000 numbers, where the sorting approach can work in the list itself if it is allowed to reorder it. Trading memory for speed like this comes up again and again in this chapter.

## Which one to use

Use the set. It reads each number once and stops at the first repeat. If an interviewer says memory is very tight and the list may be reordered, sorting in place is the answer to give instead, and saying why shows you understand the trade.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Compare every pair | O(n²) | O(1) | the first idea, too slow for 100,000 numbers |
| Sort, then check neighbours | O(n log n) | O(n) for the copy | when memory is tight and the list may be reordered |
| Remember what you have seen | O(n) on average | O(n) | the answer to give |

## Questions interviewers ask

- **What's the optimal time and space?** O(n) time and O(n) space with a hash set.
- **How would you do it in O(1) extra space?** Sort in place and compare neighbours: O(n log n) time.
- **What if values are in a small range like 0..100?** Use a boolean array indexed by value instead of a set.
- **Contains Duplicate II: a repeat within k positions?** Keep a set of the last k values as a sliding window.
- **What if the data doesn't fit in memory?** Sort externally or hash-partition into files, then check each part.
