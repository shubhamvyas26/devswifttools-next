---
title: Koko Eating Bananas
summary: >-
  Find the slowest eating speed that still finishes every pile in time:
  trying every speed, then binary search on the answer itself, the
  pattern for any "smallest value that works" problem.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

There are `n` piles of bananas; pile `i` has `piles[i]` bananas. Koko has `h` hours. Each hour she picks one pile and eats `k` bananas from it. If the pile has fewer than `k`, she eats them all and does nothing else that hour. Return the **smallest whole number `k`** that lets her finish every pile within `h` hours.

A pile of `p` bananas takes `ceil(p / k)` hours at speed `k`. For `piles = [3, 6, 7, 11]` and `h = 8`, the answer is 4: the piles take 1 + 2 + 2 + 3 = 8 hours. At speed 3 they'd take 1 + 2 + 3 + 4 = 10 hours, which is too many.

### What the limits tell us

Up to 10,000 piles, each with up to a billion bananas, and `h` is at least `n` (so speed `max(piles)` always works: one pile per hour). Trying every speed from 1 to a billion, each check costing O(n), is up to 10 trillion steps.

The key observation: **if speed `k` is fast enough, so is every faster speed.** Total hours only go down as `k` goes up. The speeds split into "too slow" followed by "fast enough", and we want the first "fast enough". That's a binary search, not over a list, but over the range of possible answers.

## Approach 1: Try every speed

### Intuition

Start at speed 1 and go up until the hours fit. The first speed that works is the answer.


```go
package main

import "fmt"

func hoursAt(piles []int, k int) int {
	total := 0
	for _, p := range piles {
		total += (p + k - 1) / k
	}
	return total
}

func minEatingSpeed(piles []int, h int) int {
	k := 1
	for hoursAt(piles, k) > h {
		k++
	}
	return k
}

// --- tests ---
func main() {
	piles := [][]int{{3, 6, 7, 11}, {30, 11, 23, 4, 20}, {30, 11, 23, 4, 20}, {1}, {1000}}
	hs := []int{8, 5, 6, 1, 1000}
	want := []int{4, 30, 23, 1, 1}
	for c := range piles {
		if got := minEatingSpeed(piles[c], hs[c]); got != want[c] {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function hoursAt(piles, k) {
  let total = 0;
  for (const p of piles) total += Math.ceil(p / k);
  return total;
}

function minEatingSpeed(piles, h) {
  let k = 1;
  while (hoursAt(piles, k) > h) k++;
  return k;
}

// --- tests ---
const cases = [
  [[3, 6, 7, 11], 8, 4], [[30, 11, 23, 4, 20], 5, 30], [[30, 11, 23, 4, 20], 6, 23],
  [[1], 1, 1], [[1000], 1000, 1],
];
for (const [piles, h, want] of cases) {
  const got = minEatingSpeed(piles, h);
  if (got !== want) throw new Error(`${piles}, ${h}: got ${got}`);
}
console.log('ok');
```

```python
def hours_at(piles, k):
    return sum((p + k - 1) // k for p in piles)


def min_eating_speed(piles, h):
    k = 1
    while hours_at(piles, k) > h:
        k += 1
    return k

# --- tests ---
CASES = [
    ([3, 6, 7, 11], 8, 4), ([30, 11, 23, 4, 20], 5, 30), ([30, 11, 23, 4, 20], 6, 23),
    ([1], 1, 1), ([1000], 1000, 1),
]
for piles, h, want in CASES:
    assert min_eating_speed(piles, h) == want, (piles, h, want)
print("ok")
```

```java
class Solution {
    long hoursAt(int[] piles, int k) {
        long total = 0;
        for (int p : piles) total += (p + (long) k - 1) / k;
        return total;
    }

    int minEatingSpeed(int[] piles, int h) {
        int k = 1;
        while (hoursAt(piles, k) > h) k++;
        return k;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] piles = {{3, 6, 7, 11}, {30, 11, 23, 4, 20}, {30, 11, 23, 4, 20}, {1}, {1000}};
        int[] hs = {8, 5, 6, 1, 1000};
        int[] want = {4, 30, 23, 1, 1};
        for (int c = 0; c < piles.length; c++) {
            int got = new Solution().minEatingSpeed(piles[c], hs[c]);
            if (got != want[c]) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n · m) time, where `m` is the largest pile: up to 10,000 × 1,000,000,000. O(1) extra space.

## Approach 2: Binary search on the speed

### Intuition

The speeds from 1 to `max(piles)` form a sorted yes/no sequence: no, no, …, no, yes, yes, …, yes. Binary search finds where the "yes" starts. Check the middle speed: if it's fast enough, the answer is that speed or slower, so keep the left part **including** `mid`. If it's too slow, the answer is faster: drop `mid` and everything left of it.

Because `mid` might itself be the answer, this search uses `lo < hi` and `hi = mid`. The range `[lo, hi]` always contains the answer and shrinks until `lo == hi`, which is it. `hi` starts at `max(piles)`, which always works, so there's always an answer in range.

### Algorithm

1. Set `lo = 1`, `hi = max(piles)`.
2. While `lo < hi`:
   1. `mid = lo + (hi − lo) / 2`.
   2. If `hours(mid) <= h`, set `hi = mid`. Otherwise set `lo = mid + 1`.
3. Return `lo`.


```go
package main

import "fmt"

func hoursAt(piles []int, k int) int {
	total := 0
	for _, p := range piles {
		total += (p + k - 1) / k
	}
	return total
}

func minEatingSpeed(piles []int, h int) int {
	lo, hi := 1, 0
	for _, p := range piles {
		hi = max(hi, p)
	}
	for lo < hi {
		mid := lo + (hi-lo)/2
		if hoursAt(piles, mid) <= h {
			hi = mid
		} else {
			lo = mid + 1
		}
	}
	return lo
}

// --- tests ---
func main() {
	piles := [][]int{{3, 6, 7, 11}, {30, 11, 23, 4, 20}, {30, 11, 23, 4, 20}, {1}, {1000}, {312884470}, {1000000000, 1000000000}}
	hs := []int{8, 5, 6, 1, 1000, 312884469, 3}
	want := []int{4, 30, 23, 1, 1, 2, 1000000000}
	for c := range piles {
		if got := minEatingSpeed(piles[c], hs[c]); got != want[c] {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function hoursAt(piles, k) {
  let total = 0;
  for (const p of piles) total += Math.ceil(p / k);
  return total;
}

function minEatingSpeed(piles, h) {
  let lo = 1;
  let hi = Math.max(...piles);
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (hoursAt(piles, mid) <= h) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

// --- tests ---
const cases = [
  [[3, 6, 7, 11], 8, 4], [[30, 11, 23, 4, 20], 5, 30], [[30, 11, 23, 4, 20], 6, 23],
  [[1], 1, 1], [[1000], 1000, 1], [[312884470], 312884469, 2], [[1e9, 1e9], 3, 1e9],
];
for (const [piles, h, want] of cases) {
  const got = minEatingSpeed(piles, h);
  if (got !== want) throw new Error(`${piles}, ${h}: got ${got}`);
}
console.log('ok');
```

```python
def hours_at(piles, k):
    return sum((p + k - 1) // k for p in piles)


def min_eating_speed(piles, h):
    lo, hi = 1, max(piles)
    while lo < hi:
        mid = (lo + hi) // 2
        if hours_at(piles, mid) <= h:
            hi = mid
        else:
            lo = mid + 1
    return lo

# --- tests ---
CASES = [
    ([3, 6, 7, 11], 8, 4), ([30, 11, 23, 4, 20], 5, 30), ([30, 11, 23, 4, 20], 6, 23),
    ([1], 1, 1), ([1000], 1000, 1), ([312884470], 312884469, 2), ([10**9, 10**9], 3, 10**9),
]
for piles, h, want in CASES:
    assert min_eating_speed(piles, h) == want, (piles, h, want)
print("ok")
```

```java
class Solution {
    long hoursAt(int[] piles, int k) {
        long total = 0;
        for (int p : piles) total += (p + (long) k - 1) / k;
        return total;
    }

    int minEatingSpeed(int[] piles, int h) {
        int lo = 1, hi = 0;
        for (int p : piles) hi = Math.max(hi, p);
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (hoursAt(piles, mid) <= h) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] piles = {{3, 6, 7, 11}, {30, 11, 23, 4, 20}, {30, 11, 23, 4, 20}, {1}, {1000}, {312884470}, {1000000000, 1000000000}};
        int[] hs = {8, 5, 6, 1, 1000, 312884469, 3};
        int[] want = {4, 30, 23, 1, 1, 2, 1000000000};
        for (int c = 0; c < piles.length; c++) {
            int got = new Solution().minEatingSpeed(piles[c], hs[c]);
            if (got != want[c]) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: binary search on Koko's speed for piles 3, 6, 7 and 11 in 8 hours: speed 6 takes 6 hours, fast enough; speed 3 takes 10, too slow; speed 5 takes 8, fast enough; speed 4 takes 8, fast enough, so 4 is the answer](/diagrams/dsa/koko-eating-bananas.svg)

### Walkthrough on the example

`piles = [3, 6, 7, 11]`, `h = 8`:

| `lo` | `hi` | `mid` | Hours at `mid` | Fast enough? | Next |
|---|---|---|---|---|---|
| 1 | 11 | 6 | 1+1+2+2 = 6 | yes | `hi = 6` |
| 1 | 6 | 3 | 1+2+3+4 = 10 | no | `lo = 4` |
| 4 | 6 | 5 | 1+2+2+3 = 8 | yes | `hi = 5` |
| 4 | 5 | 4 | 1+2+2+3 = 8 | yes | `hi = 4` |

`lo == hi == 4`: the answer is 4.

### How the code works

Line numbers are from the Python tab.

Lines 1 and 2 total the hours at speed `k`. `(p + k − 1) // k` is ceiling division using only whole numbers; floating-point `ceil(p / k)` also works at these sizes, but whole-number arithmetic can't round wrongly. Line 6 sets the range of possible speeds. Lines 8 to 12 halve it, keeping `mid` when it's fast enough.

The Java version adds up hours in a `long`. With 10,000 piles of a billion bananas at speed 1, the total is 10 trillion, which overflows an `int`. Go's `int` is 64 bits on 64-bit platforms, so it holds that total.

### Why it's correct

The range `[lo, hi]` always contains the smallest fast-enough speed: `hi` only moves to a speed that's fast enough, and `lo` only moves past speeds that are too slow, all of which are below the answer because the yes/no sequence is sorted. The range shrinks each step and ends at one speed, which must be the answer.

### Complexity

About log₂ m steps over speeds up to the largest pile `m`, about 30 for a billion, each costing O(n) to total the hours: O(n log m) time. O(1) extra space.

## Which one to use

Binary search on the answer. Recognise the shape: "find the smallest (or largest) value such that a check passes", where passing at one value means passing at all larger ones. The same template solves Capacity to Ship Packages, Split Array Largest Sum and Minimum Days to Make Bouquets.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Try every speed | O(n · m) | O(1) | small piles |
| Binary search on the speed | O(n log m) | O(1) | the answer to give |

## Questions interviewers ask

- **What makes binary search possible here?** Fast enough at speed `k` means fast enough at every faster speed.
- **Why `hi = mid` instead of `mid − 1`?** `mid` passed the check and might be the answer.
- **What are the bounds?** 1 (slowest possible) and `max(piles)` (one pile per hour, always enough since `h ≥ n`).
- **How do you compute ceiling division with integers?** `(p + k − 1) // k`.
- **Where else does this pattern appear?** Ship capacity, splitting arrays, minimum days, any "smallest value that works".
