---
title: Two Sum
summary: >-
  Find the two numbers in a list that add up to a target and return where they
  are, three ways, from trying every pair to remembering what you have seen.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list of whole numbers called `nums` and one more number called `target`. Exactly two numbers in the list add up to `target`. Return their positions in the list, in either order.

Take `nums = [3, 8, 2, 11, 5]` and `target = 8`. The 3 at position 0 and the 5 at position 4 add up to 8, so the answer is `[0, 4]`. No other pair works: 8 would need a 0, 2 would need a 6 and 11 would need a -3, and none of those are in the list.

You can't use the same number twice. In `[3, 2, 4]` with `target = 6`, the 3 at position 0 plus itself would make 6, but that uses one item twice, so it doesn't count. The answer there is `[1, 2]`, the 2 and the 4. Two different positions that hold the same value are fine, though: in `[3, 3]` with `target = 6`, the answer is `[0, 1]`.

### What the limits tell us

The list holds between 2 and 10,000 numbers, so there are always at least two to pair up.

Each number and the target are between -1,000,000,000 and 1,000,000,000, so numbers and the target can be negative or zero. None of the approaches below cares about the sign. The largest possible sum is 2,000,000,000, which still fits in the 32-bit `int` that Java use, whose largest value is 2,147,483,647. Go's `int` is 64 bits on today's computers, so it has even more room. So the sums in the code below can't overflow, meaning they never grow past what the variable can hold and wrap around to a wrong value.

The problem promises exactly one answer. We never have to choose between two valid pairs, and we never have to handle "no answer", although the code returns an empty list in that case anyway so that every path through it returns something.

Trying every pair of 10,000 numbers is about 50 million sums. That finishes in well under a second in Java, but takes several seconds in Python, so it is worth finding something better.

## Approach 1: Try every pair

### Intuition

Imagine you have a handful of coins and need two of them that make exactly 8 cents. The simplest way is to pick up the first coin and try it with every other coin, one at a time. If none of them makes 8, put the first coin down and try the second coin with every coin after it. Keep going until two coins add up to 8.

You never need to try the second coin with the first one again, because that pair was tried when the first coin had its turn. And you never try a coin with itself, because you only have one of it.

### Algorithm

1. For each position `i` in the list, from left to right:
2. For each position `j` to the right of `i`, check whether the numbers at `i` and `j` add up to `target`.
3. If they do, return `[i, j]`.
4. If no pair works, return an empty list.


```go
package main

import "fmt"

func twoSum(nums []int, target int) []int {
	for i := 0; i < len(nums); i++ {
		for j := i + 1; j < len(nums); j++ {
			if nums[i]+nums[j] == target {
				return []int{i, j}
			}
		}
	}
	return nil
}

// --- tests ---
func main() {
	in := [][]int{{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}}
	targets := []int{8, 6, 6, 9, 0, 10}
	want := [][2]int{{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}}
	for k := range in {
		got := twoSum(in[k], targets[k])
		if len(got) != 2 || min(got[0], got[1]) != want[k][0] || max(got[0], got[1]) != want[k][1] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function twoSum(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) {
        return [i, j];
      }
    }
  }
  return [];
}

// --- tests ---
const cases = [
  [[3, 8, 2, 11, 5], 8, [0, 4]],
  [[3, 2, 4], 6, [1, 2]],
  [[3, 3], 6, [0, 1]],
  [[2, 7, 11, 15], 9, [0, 1]],
  [[-3, 4, 3, 90], 0, [0, 2]],
  [[1, 5, 1, 5], 10, [1, 3]],
];
for (const [nums, target, want] of cases) {
  const got = twoSum(nums, target).sort((a, b) => a - b);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(nums)}, ${target}: got ${got}`);
}
console.log('ok');
```

```python
def two_sum(nums, target):
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] + nums[j] == target:
                return [i, j]
    return []

# --- tests ---
CASES = [
    ([3, 8, 2, 11, 5], 8, [0, 4]),
    ([3, 2, 4], 6, [1, 2]),
    ([3, 3], 6, [0, 1]),
    ([2, 7, 11, 15], 9, [0, 1]),
    ([-3, 4, 3, 90], 0, [0, 2]),
    ([1, 5, 1, 5], 10, [1, 3]),
]
for nums, target, want in CASES:
    assert sorted(two_sum(nums, target)) == want, (nums, target, want)
print("ok")
```

```java
class Solution {
    int[] twoSum(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                if (nums[i] + nums[j] == target) {
                    return new int[] {i, j};
                }
            }
        }
        return new int[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}};
        int[] targets = {8, 6, 6, 9, 0, 10};
        int[][] want = {{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}};
        for (int k = 0; k < in.length; k++) {
            int[] got = new Solution().twoSum(in[k], targets[k]);
            java.util.Arrays.sort(got);
            if (!java.util.Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `nums = [3, 8, 2, 11, 5]` and `target = 8`.

With `i` at position 0, the number is 3. We add it to 8 and get 11, which is not 8. We add it to 2 and get 5, then to 11 and get 14. Neither is 8. Then we add it to 5 and get 8. That's the target, so we return `[0, 4]`.

| `i` | `j` | `nums[i]` + `nums[j]` | Equals 8? |
|---|---|---|---|
| 0 | 1 | 3 + 8 = 11 | no |
| 0 | 2 | 3 + 2 = 5 | no |
| 0 | 3 | 3 + 11 = 14 | no |
| 0 | 4 | 3 + 5 = 8 | yes, return `[0, 4]` |

We were lucky here: the answer used the first number, so it took only 4 sums. If the answer had been the last two numbers, we would have tried all 10 pairs of this 5-number list.

### How the code works

Line numbers are from the Python tab.

Line 2 moves `i` along the list. Line 3 moves `j` over the positions to the right of `i`. Starting `j` at `i + 1` does two jobs. It stops a number being added to itself, which the problem forbids, and it stops any pair being tried twice.

Line 4 adds the two numbers and compares the sum with `target`. Line 5 returns both positions as soon as one pair works. Since the problem promises a single answer, the first pair we find is the one.

Line 6 is reached only if no pair works, which the problem says never happens. It is there so the function always returns a list.

The other languages follow the same steps. The Go version returns `nil` when nothing is found, which is Go's empty slice.

### Why it's correct

Every pair of different positions `(a, b)` with `a` left of `b` is tried exactly once: when `i` is `a`, the inner loop reaches `j = b`. The answer is one of these pairs, so the loops reach it, and the code returns it the moment it does.

### Edge cases

With exactly two numbers, there is one pair, and it must be the answer. `[3, 3]` with `target = 6` returns `[0, 1]`: the two 3s are at different positions, so using both is allowed.

With negative numbers, as in `[-3, 4, 3, 90]` and `target = 0`, the code needs nothing special. -3 plus 3 is 0, so it returns `[0, 2]`.

### Complexity

Let `n` be the length of the list. In the worst case the code tries every pair, which is n · (n - 1) / 2 sums. That grows like n², so the time is O(n²). For 10,000 numbers it is 49,995,000 sums.

The extra space is O(1), meaning it doesn't grow with the list: the code keeps only `i` and `j`.

Each sum tells us about just one pair. The next approach sorts the numbers so that a single sum can rule out a whole number at once.

## Approach 2: Sort, then walk in from both ends

### Intuition

Line the coins up from the smallest value to the largest. Put your left hand on the smallest coin and your right hand on the largest. Add the two.

If the sum is too big, the coin under your right hand can't be in the answer. Even paired with the smallest coin still on the table, it makes too much, and every other coin is bigger. So set it aside and move your right hand one coin to the left. If the sum is too small, the coin under your left hand can't be in the answer, because even the largest coin left isn't enough to bring it up to the target. So move your left hand one coin to the right. Each sum rules out one coin for good, and your hands keep moving towards each other until they land on the answer.

There is a catch. Sorting moves the numbers around, but the problem asks for their positions in the original list. So before sorting, we pair each number with its original position and sort the pairs. Each pair carries its position along with it.

The two hands are called pointers: positions in the list that the code moves as it works. This way of moving two pointers towards each other is the main idea of the next chapter, Two Pointers.

### Algorithm

1. Make a list of pairs `[number, original position]` and sort it by number.
2. Put `lo` on the first pair and `hi` on the last.
3. While `lo` is left of `hi`, add the numbers in the pairs at `lo` and `hi`.
4. If the sum equals `target`, return the two original positions.
5. If the sum is smaller than `target`, move `lo` one place right. If it is bigger, move `hi` one place left.


```go
package main

import (
	"fmt"
	"sort"
)

func twoSum(nums []int, target int) []int {
	pairs := make([][2]int, len(nums))
	for i, x := range nums {
		pairs[i] = [2]int{x, i}
	}
	sort.Slice(pairs, func(a, b int) bool { return pairs[a][0] < pairs[b][0] })
	lo, hi := 0, len(pairs)-1
	for lo < hi {
		total := pairs[lo][0] + pairs[hi][0]
		if total == target {
			return []int{pairs[lo][1], pairs[hi][1]}
		}
		if total < target {
			lo++
		} else {
			hi--
		}
	}
	return nil
}

// --- tests ---
func main() {
	in := [][]int{{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}}
	targets := []int{8, 6, 6, 9, 0, 10}
	want := [][2]int{{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}}
	for k := range in {
		got := twoSum(in[k], targets[k])
		if len(got) != 2 || min(got[0], got[1]) != want[k][0] || max(got[0], got[1]) != want[k][1] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function twoSum(nums, target) {
  const pairs = nums.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]);
  let lo = 0;
  let hi = pairs.length - 1;
  while (lo < hi) {
    const total = pairs[lo][0] + pairs[hi][0];
    if (total === target) {
      return [pairs[lo][1], pairs[hi][1]];
    }
    if (total < target) {
      lo++;
    } else {
      hi--;
    }
  }
  return [];
}

// --- tests ---
const cases = [
  [[3, 8, 2, 11, 5], 8, [0, 4]],
  [[3, 2, 4], 6, [1, 2]],
  [[3, 3], 6, [0, 1]],
  [[2, 7, 11, 15], 9, [0, 1]],
  [[-3, 4, 3, 90], 0, [0, 2]],
  [[1, 5, 1, 5], 10, [1, 3]],
];
for (const [nums, target, want] of cases) {
  const got = twoSum(nums, target).sort((a, b) => a - b);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(nums)}, ${target}: got ${got}`);
}
console.log('ok');
```

```python
def two_sum(nums, target):
    pairs = sorted(zip(nums, range(len(nums))))
    lo, hi = 0, len(pairs) - 1
    while lo < hi:
        total = pairs[lo][0] + pairs[hi][0]
        if total == target:
            return [pairs[lo][1], pairs[hi][1]]
        if total < target:
            lo += 1
        else:
            hi -= 1
    return []

# --- tests ---
CASES = [
    ([3, 8, 2, 11, 5], 8, [0, 4]),
    ([3, 2, 4], 6, [1, 2]),
    ([3, 3], 6, [0, 1]),
    ([2, 7, 11, 15], 9, [0, 1]),
    ([-3, 4, 3, 90], 0, [0, 2]),
    ([1, 5, 1, 5], 10, [1, 3]),
]
for nums, target, want in CASES:
    assert sorted(two_sum(nums, target)) == want, (nums, target, want)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int[] twoSum(int[] nums, int target) {
        int[][] pairs = new int[nums.length][];
        for (int i = 0; i < nums.length; i++) {
            pairs[i] = new int[] {nums[i], i};
        }
        Arrays.sort(pairs, (p, q) -> Integer.compare(p[0], q[0]));
        int lo = 0, hi = pairs.length - 1;
        while (lo < hi) {
            int total = pairs[lo][0] + pairs[hi][0];
            if (total == target) {
                return new int[] {pairs[lo][1], pairs[hi][1]};
            }
            if (total < target) {
                lo++;
            } else {
                hi--;
            }
        }
        return new int[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}};
        int[] targets = {8, 6, 6, 9, 0, 10};
        int[][] want = {{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}};
        for (int k = 0; k < in.length; k++) {
            int[] got = new Solution().twoSum(in[k], targets[k]);
            java.util.Arrays.sort(got);
            if (!java.util.Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `nums = [3, 8, 2, 11, 5]` and `target = 8`. Pairing each number with its position gives `[3, 0]`, `[8, 1]`, `[2, 2]`, `[11, 3]` and `[5, 4]`. Sorting by number gives `[[2, 2], [3, 0], [5, 4], [8, 1], [11, 3]]`.

`lo` starts on 2 and `hi` on 11. Their sum is 13, too big, so 11 can't be in the answer and `hi` moves left to 8. Now the sum is 2 + 8 = 10, still too big, so `hi` moves left to 5. The sum is 2 + 5 = 7, too small this time, so 2 can't be in the answer and `lo` moves right to 3. The sum is 3 + 5 = 8, the target. The pair for 3 says it was at position 0, and the pair for 5 says position 4, so we return `[0, 4]`.

| `lo` | `hi` | Sum | Next |
|---|---|---|---|
| 0 (2) | 4 (11) | 13, too big | `hi` left |
| 0 (2) | 3 (8) | 10, too big | `hi` left |
| 0 (2) | 2 (5) | 7, too small | `lo` right |
| 1 (3) | 2 (5) | 8, found | return `[0, 4]` |

The table shows each pointer's position in the sorted list, with the number there in brackets. We tried 4 sums, and each one that missed ruled out one number.

### How the code works

Line numbers are from the Python tab.

Line 2 builds and sorts the pairs. `range(len(nums))` counts the positions 0, 1, 2 and so on, and `zip` walks along `nums` and those positions together, giving `(3, 0)`, `(8, 1)` and so on. `sorted` then orders the pairs by their first item, the number. When two numbers are equal, Python compares the second items, so ties are ordered by position. That doesn't matter for the answer. The other languages build the same pairs with a loop or `map` and sort them by the number. JavaScript's `sort` needs the comparison `(p, q) => p[0] - q[0]`, because without one it would compare the pairs as text.

Line 3 puts `lo` on the first pair and `hi` on the last. Line 4 keeps going while `lo` is left of `hi`. If they met, they would point at the same pair, and a number can't be paired with itself.

Line 5 adds the two numbers. `pairs[lo][0]` is the number in the pair at `lo`, and `pairs[lo][1]` is the position it came from.

Lines 6 and 7 return the two original positions when the sum is right. Lines 8 to 11 decide which pointer to move. A sum that is too small moves `lo` right, towards bigger numbers, and a sum that is too big moves `hi` left, towards smaller ones.

Line 12 is reached only if the pointers meet without a match, which the problem says never happens.

### Why it's correct

Say the answer is the two pairs at sorted positions `p` and `q`, with `p` left of `q`. We show that a pointer never moves past either of them.

Suppose `lo` is on `p` and the sum is too small. Then the number at `p` plus the number at `hi` is less than `target`. Since `hi` hasn't moved past `q`, the number at `hi` is at least the number at `q`. So the number at `p` plus the number at `q` would be less than `target` too, which is false, because they add up to exactly `target`. So when `lo` is on `p`, the sum is never too small, and `lo` never moves past `p`. The same argument with "too big" shows `hi` never moves past `q`.

Every sum that misses moves one pointer one place, so the gap between them keeps shrinking. Since neither pointer can skip past the answer, they must eventually sit on `p` and `q` together, and the code returns.

### Edge cases

For `[3, 3]` with `target = 6`, the sorted pairs are `[[3, 0], [3, 1]]`. `lo` and `hi` start on different pairs, so the sum 6 is found at once and the answer is `[0, 1]`. The two 3s count as different numbers because they sit at different positions.

For `[3, 2, 4]` with `target = 6`, the sorted pairs are `[[2, 1], [3, 0], [4, 2]]`. The first sum is 2 + 4 = 6, and the code returns `[1, 2]`. The 3 is never paired with itself, because `lo` and `hi` are never on the same pair.

### Complexity

Let `n` be the length of the list. Sorting the pairs takes O(n log n) time. The walk then makes at most `n - 1` moves, because each move brings the pointers one place closer. So the time is O(n log n). For 10,000 numbers, log₂ 10,000 is about 13, so the sort makes roughly 130,000 comparisons, against about 50 million sums for trying every pair.

The extra space is O(n) for the list of pairs, which every version builds.

This is far faster than trying every pair, but it still sorts the whole list just to find one pair. The next approach skips the sort and reads the list only once.

## Approach 3: Remember what you have seen

### Intuition

Go back to the coins, but this time they arrive one at a time on a conveyor belt, and you want two that make 8 cents. When a 3-cent coin arrives, you know exactly what its partner would be: 8 - 3 = 5, a 5-cent coin. So you ask yourself, "have I already seen a 5-cent coin go past?" If yes, you are done. If not, you make a note, "3-cent coin, it came in position 0", and wait for the next coin.

Every coin asks the same question about its own partner. When the 5-cent coin at position 4 arrives, its partner is 8 - 5 = 3, and your notes say a 3-cent coin came at position 0. That's the pair.

The notes are a hash map, a structure that stores pairs of a key and a value and finds the value for a key quickly, without searching. Here the key is a number and the value is the position where we saw it. [Hash maps and sets](/learn/dsa/hash-maps-and-sets) explains how a hash map finds a key without searching. What matters here is that "have I seen this number?" takes about the same time however many numbers the map holds.

### Algorithm

1. Start with an empty map called `seen`, from number to position.
2. Read the numbers from left to right. For the number at position `i`, work out `need = target - nums[i]`, the partner it would need.
3. If `need` is in `seen`, return the position stored for `need`, and `i`.
4. Otherwise, store `nums[i]` in `seen` with its position `i`, and move on.


```go
package main

import "fmt"

func twoSum(nums []int, target int) []int {
	seen := map[int]int{}
	for i, x := range nums {
		need := target - x
		if j, ok := seen[need]; ok {
			return []int{j, i}
		}
		seen[x] = i
	}
	return nil
}

// --- tests ---
func main() {
	in := [][]int{{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}}
	targets := []int{8, 6, 6, 9, 0, 10}
	want := [][2]int{{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}}
	for k := range in {
		got := twoSum(in[k], targets[k])
		if len(got) != 2 || min(got[0], got[1]) != want[k][0] || max(got[0], got[1]) != want[k][1] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) {
      return [seen.get(need), i];
    }
    seen.set(nums[i], i);
  }
  return [];
}

// --- tests ---
const cases = [
  [[3, 8, 2, 11, 5], 8, [0, 4]],
  [[3, 2, 4], 6, [1, 2]],
  [[3, 3], 6, [0, 1]],
  [[2, 7, 11, 15], 9, [0, 1]],
  [[-3, 4, 3, 90], 0, [0, 2]],
  [[1, 5, 1, 5], 10, [1, 3]],
];
for (const [nums, target, want] of cases) {
  const got = twoSum(nums, target).sort((a, b) => a - b);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(nums)}, ${target}: got ${got}`);
}
console.log('ok');
```

```python
def two_sum(nums, target):
    seen = {}
    for i in range(len(nums)):
        need = target - nums[i]
        if need in seen:
            return [seen[need], i]
        seen[nums[i]] = i
    return []

# --- tests ---
CASES = [
    ([3, 8, 2, 11, 5], 8, [0, 4]),
    ([3, 2, 4], 6, [1, 2]),
    ([3, 3], 6, [0, 1]),
    ([2, 7, 11, 15], 9, [0, 1]),
    ([-3, 4, 3, 90], 0, [0, 2]),
    ([1, 5, 1, 5], 10, [1, 3]),
]
for nums, target, want in CASES:
    assert sorted(two_sum(nums, target)) == want, (nums, target, want)
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

class Solution {
    int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];
            if (seen.containsKey(need)) {
                return new int[] {seen.get(need), i};
            }
            seen.put(nums[i], i);
        }
        return new int[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}};
        int[] targets = {8, 6, 6, 9, 0, 10};
        int[][] want = {{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}};
        for (int k = 0; k < in.length; k++) {
            int[] got = new Solution().twoSum(in[k], targets[k]);
            java.util.Arrays.sort(got);
            if (!java.util.Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for 3, 8, 2, 11, 5 and target 8, each number first checks whether the number it needs is in seen, then stores itself with its position; 5 needs 3, which is in seen at position 0, so the answer is 0 and 4](/diagrams/dsa/two-sum.svg)

### Walkthrough on the example

We start with `nums = [3, 8, 2, 11, 5]`, `target = 8` and an empty `seen`.

At position 0 the number is 3, and it needs 8 - 3 = 5. `seen` is empty, so we store 3 with position 0. At position 1 the number is 8, and it needs 0. There is no 0 in `seen`, so we store 8 with position 1. At position 2 the number is 2, and it needs 6. No 6 yet, so we store 2 with position 2. At position 3 the number is 11, and it needs -3. No -3, so we store 11 with position 3.

At position 4 the number is 5, and it needs 8 - 5 = 3. This time 3 is in `seen`, stored with position 0. So we return `[0, 4]`.

| `i` | `nums[i]` | `need` | In `seen`? | `seen` after |
|---|---|---|---|---|
| 0 | 3 | 5 | no | 3 → 0 |
| 1 | 8 | 0 | no | 3 → 0, 8 → 1 |
| 2 | 2 | 6 | no | 3 → 0, 8 → 1, 2 → 2 |
| 3 | 11 | -3 | no | 3 → 0, 8 → 1, 2 → 2, 11 → 3 |
| 4 | 5 | 3 | yes, at 0 | return `[0, 4]` |

### How the code works

Line numbers are from the Python tab.

Line 2 creates the empty map. Java uses a `HashMap`, JavaScript a `Map` and Go a `map[int]int`.

Line 3 walks along the positions. Line 4 works out the partner the current number needs.

Line 5 asks whether that partner has already been seen. Line 6 returns the partner's stored position, then `i`. The partner was seen earlier, so its position always comes first.

Line 7 stores the current number with its position, and the order of lines 5 and 7 matters. Checking before storing means the map only ever holds numbers from earlier positions, so a number can never find itself. In `[3, 2, 4]` with `target = 6`, the 3 at position 0 needs 3. If we stored it first, it would find itself and return `[0, 0]`, which uses one item twice.

If a number appears twice, line 7 overwrites its position with the newer one. That's harmless: any one copy is enough to pair with, and the problem has only one answer.

Line 8 is reached only if no number found its partner, which the problem says never happens.

The other languages follow the same steps. Java uses `containsKey` and `get`. Go reads `j, ok := seen[need]`, where `ok` says whether the key was there, because a plain `seen[need]` returns 0 for a missing key, and 0 is also a real position.

### Why it's correct

When the code is at position `i`, `seen` holds every number from positions 0 to `i - 1`. Say the answer is the positions `a` and `b`, with `a` left of `b`. The code can't return before reaching `b`, since the answer is the only pair that adds up to `target`. When it reaches `b`, the number at `a` is already in `seen`, and it is exactly the `need` of the number at `b`. So the check on line 5 succeeds there, and line 6 returns a position holding that number together with `b`. If the number at `a` appears more than once before `b`, the stored position may be a later copy, but that copy adds up to `target` with the number at `b` just the same.

### Edge cases

For `[3, 3]` with `target = 6`, the first 3 needs 3, finds an empty map and is stored with position 0. The second 3 needs 3 and finds it, so the code returns `[0, 1]`.

For `[3, 2, 4]` with `target = 6`, the 3 is stored before anything can find it, so it never pairs with itself. The 4 at position 2 needs 2, which is stored with position 1, and the answer is `[1, 2]`.

Negative numbers and zero work like any others, so `need` can be negative, as it was for 11 in the example.

### Complexity

Let `n` be the length of the list. The code reads each number once and does one map check and at most one map store for it, each taking O(1) time on average. So the time is O(n) on average. For 10,000 numbers that is at most 10,000 checks and 10,000 stores.

The extra space is O(n), because in the worst case the answer's second number is the last one, and the map holds every number before it.

This is as fast as the problem allows. Any method has to be able to look at every number, because the answer could include whichever one it skipped. The price, as so often in this chapter, is memory: up to 10,000 entries in the map, where trying every pair needed none.

## Which one to use

Use the hash map. It reads the list once, and it is the answer interviewers expect. The two-pointer walk is worth knowing because it needs no hashing and is the right tool when the list is already sorted: then you can skip building pairs and the sort, and it runs in O(n) time with O(1) extra space.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Try every pair | O(n²) | O(1) | the first idea, slow for big lists |
| Sort, then walk in from both ends | O(n log n) | O(n) | lists that are already sorted |
| Remember what you have seen | O(n) on average | O(n) | the answer to give |

## Questions interviewers ask

- **What's the optimal solution?** One pass with a map from value to index: O(n) time, O(n) space.
- **Why check the map before inserting the current number?** So a number can't pair with itself.
- **What if the array is sorted?** Two pointers from both ends: O(n) time, O(1) space.
- **How does this extend to 3Sum?** Sort, fix one number, and run two pointers on the rest: O(n²).
- **What if there are many valid pairs?** Return all of them, skipping duplicates, or count them with the map.
