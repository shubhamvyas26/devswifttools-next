---
title: Container With Most Water
summary: >-
  Pick two vertical lines that hold the most water between them: trying
  every pair, then two pointers that always move the shorter line, and
  the argument for why that never throws away the best container.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list `height` of non-negative whole numbers. Picture each one as a vertical line standing at its position: the line at position `i` is `height[i]` tall. Choose two lines. Together with the ground they make a container, and the water it holds is limited by the **shorter** line. Return the most water any two lines can hold.

The water between lines `i` and `j` is:

```text
area = (j - i) × min(height[i], height[j])
```

For `[1, 8, 6, 2, 5, 4, 8, 3, 7]`, the best pair is the 8 at position 1 and the 7 at position 8: width 7, height 7, area **49**.

### What the limits tell us

There are between 2 and 100,000 lines, each between 0 and 10,000 tall. Every pair of 100,000 lines is about 5 billion pairs, too many, so we want O(n). The largest possible area is 99,999 × 10,000, just under a billion, which fits in a 32-bit integer.

## Approach 1: Try every pair

### Intuition

Work out the area for every pair of lines and keep the biggest.


```go
package main

import "fmt"

func maxArea(height []int) int {
	best := 0
	for i := 0; i < len(height); i++ {
		for j := i + 1; j < len(height); j++ {
			best = max(best, (j-i)*min(height[i], height[j]))
		}
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{1, 8, 6, 2, 5, 4, 8, 3, 7}, {1, 1}, {4, 3, 2, 1, 4}, {1, 2, 1}, {0, 0, 5}, {2, 3, 10, 5, 7, 8, 9}}
	want := []int{49, 1, 16, 2, 0, 36}
	for k := range in {
		if got := maxArea(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function maxArea(height) {
  let best = 0;
  for (let i = 0; i < height.length; i++) {
    for (let j = i + 1; j < height.length; j++) {
      best = Math.max(best, (j - i) * Math.min(height[i], height[j]));
    }
  }
  return best;
}

// --- tests ---
const cases = [
  [[1, 8, 6, 2, 5, 4, 8, 3, 7], 49],
  [[1, 1], 1],
  [[4, 3, 2, 1, 4], 16],
  [[1, 2, 1], 2],
  [[0, 0, 5], 0],
  [[2, 3, 10, 5, 7, 8, 9], 36],
];
for (const [h, want] of cases) {
  const got = maxArea(h);
  if (got !== want) throw new Error(`${JSON.stringify(h)}: got ${got}`);
}
console.log('ok');
```

```python
def max_area(height):
    best = 0
    for i in range(len(height)):
        for j in range(i + 1, len(height)):
            best = max(best, (j - i) * min(height[i], height[j]))
    return best

# --- tests ---
CASES = [
    ([1, 8, 6, 2, 5, 4, 8, 3, 7], 49),
    ([1, 1], 1),
    ([4, 3, 2, 1, 4], 16),
    ([1, 2, 1], 2),
    ([0, 0, 5], 0),
    ([2, 3, 10, 5, 7, 8, 9], 36),
]
for height, want in CASES:
    assert max_area(height) == want, (height, want)
print("ok")
```

```java
class Solution {
    int maxArea(int[] height) {
        int best = 0;
        for (int i = 0; i < height.length; i++) {
            for (int j = i + 1; j < height.length; j++) {
                best = Math.max(best, (j - i) * Math.min(height[i], height[j]));
            }
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{1, 8, 6, 2, 5, 4, 8, 3, 7}, {1, 1}, {4, 3, 2, 1, 4}, {1, 2, 1}, {0, 0, 5}, {2, 3, 10, 5, 7, 8, 9}};
        int[] want = {49, 1, 16, 2, 0, 36};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().maxArea(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

n · (n − 1) / 2 pairs, so O(n²) time and O(1) space: around 5 billion areas for 100,000 lines. Too slow.

## Approach 2: Two pointers, move the shorter line

### Intuition

Start with the **widest** container: the first line and the last. Any other container is narrower, so to beat this one it must be taller.

Now ask which line to give up. Suppose the left line is the shorter one. Every container that keeps this left line and uses some line further in is **narrower**, and its height can't exceed the left line, because the water is limited by the shorter side and this left line is already capped. So none of them can beat the container we just measured. The left line has nothing more to offer: drop it, and move the left pointer inwards. The same goes for the right line when it's the shorter one.

Each step discards one line for good, after recording the best container it could possibly be part of. After n − 1 steps the pointers meet.

### Algorithm

1. Set `left` to 0, `right` to the last position, and `best` to 0.
2. While `left < right`:
   1. Update `best` with `(right - left) × min(height[left], height[right])`.
   2. If `height[left] < height[right]`, move `left` right; otherwise move `right` left.
3. Return `best`.


```go
package main

import "fmt"

func maxArea(height []int) int {
	left, right, best := 0, len(height)-1, 0
	for left < right {
		best = max(best, (right-left)*min(height[left], height[right]))
		if height[left] < height[right] {
			left++
		} else {
			right--
		}
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{1, 8, 6, 2, 5, 4, 8, 3, 7}, {1, 1}, {4, 3, 2, 1, 4}, {1, 2, 1}, {0, 0, 5}, {2, 3, 10, 5, 7, 8, 9}}
	want := []int{49, 1, 16, 2, 0, 36}
	for k := range in {
		if got := maxArea(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function maxArea(height) {
  let left = 0;
  let right = height.length - 1;
  let best = 0;
  while (left < right) {
    best = Math.max(best, (right - left) * Math.min(height[left], height[right]));
    if (height[left] < height[right]) left++;
    else right--;
  }
  return best;
}

// --- tests ---
const cases = [
  [[1, 8, 6, 2, 5, 4, 8, 3, 7], 49],
  [[1, 1], 1],
  [[4, 3, 2, 1, 4], 16],
  [[1, 2, 1], 2],
  [[0, 0, 5], 0],
  [[2, 3, 10, 5, 7, 8, 9], 36],
];
for (const [h, want] of cases) {
  const got = maxArea(h);
  if (got !== want) throw new Error(`${JSON.stringify(h)}: got ${got}`);
}
console.log('ok');
```

```python
def max_area(height):
    left, right = 0, len(height) - 1
    best = 0
    while left < right:
        best = max(best, (right - left) * min(height[left], height[right]))
        if height[left] < height[right]:
            left += 1
        else:
            right -= 1
    return best

# --- tests ---
CASES = [
    ([1, 8, 6, 2, 5, 4, 8, 3, 7], 49),
    ([1, 1], 1),
    ([4, 3, 2, 1, 4], 16),
    ([1, 2, 1], 2),
    ([0, 0, 5], 0),
    ([2, 3, 10, 5, 7, 8, 9], 36),
]
for height, want in CASES:
    assert max_area(height) == want, (height, want)
print("ok")
```

```java
class Solution {
    int maxArea(int[] height) {
        int left = 0, right = height.length - 1, best = 0;
        while (left < right) {
            best = Math.max(best, (right - left) * Math.min(height[left], height[right]));
            if (height[left] < height[right]) left++;
            else right--;
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{1, 8, 6, 2, 5, 4, 8, 3, 7}, {1, 1}, {4, 3, 2, 1, 4}, {1, 2, 1}, {0, 0, 5}, {2, 3, 10, 5, 7, 8, 9}};
        int[] want = {49, 1, 16, 2, 0, 36};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().maxArea(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: the pointers start at both ends with heights 1 and 7, area 8; the shorter left line moves in, giving heights 8 and 7 and area 49, the best; from then on the right pointer moves, until the pointers meet](/diagrams/dsa/container-with-most-water.svg)

### Walkthrough on the example

`height = [1, 8, 6, 2, 5, 4, 8, 3, 7]`:

| `left` | `right` | Heights | Area | `best` | Move |
|---|---|---|---|---|---|
| 0 | 8 | 1, 7 | 8 × 1 = 8 | 8 | left is shorter |
| 1 | 8 | 8, 7 | 7 × 7 = 49 | 49 | right is shorter |
| 1 | 7 | 8, 3 | 6 × 3 = 18 | 49 | right is shorter |
| 1 | 6 | 8, 8 | 5 × 8 = 40 | 49 | equal: move right |
| 1 | 5 | 8, 4 | 4 × 4 = 16 | 49 | right is shorter |
| 1 | 4 | 8, 5 | 3 × 5 = 15 | 49 | right is shorter |
| 1 | 3 | 8, 2 | 2 × 2 = 4 | 49 | right is shorter |
| 1 | 2 | 8, 6 | 1 × 6 = 6 | 49 | right is shorter; pointers meet |

Eight areas instead of 36, and the best, 49, was found on the second step.

### How the code works

Line numbers are from the Python tab.

Line 2 starts with the widest container. Line 5 measures the current container: width times the shorter height. Lines 6 to 9 drop the shorter line. When both lines are equal, it doesn't matter which moves: any container keeping either of them with a narrower partner is no taller and narrower, so neither line can do better, and the loop will drop the other one on a later step anyway.

### Why it's correct

Each time the code drops a line, say the shorter left line at position `l` with the right pointer at `r`, every container pairing `l` with a line between them is narrower than `r - l` and no taller than `height[l]`, so its area is at most the area just recorded. And containers pairing `l` with lines to the right of `r` were already ruled out when those lines were dropped. So no container that the loop skips can be larger than `best`.

### Complexity

Each step moves one pointer inwards, so there are n − 1 steps: O(n) time, O(1) extra space. Every line has to be looked at, since any one of them could be very tall, so O(n) is the best possible.

## Which one to use

Two pointers, moving the shorter line. The proof is the part interviewers care about: be ready to explain why dropping the shorter line can't lose the best container.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Try every pair | O(n²) | O(1) | a starting point |
| Two pointers, move the shorter line | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **Why move the shorter line, not the taller one?** Every container keeping the shorter line is narrower and no taller, so it can't do better.
- **What if both lines are equal?** Move either; neither can be part of a larger container with a narrower partner.
- **What's the complexity?** O(n) time, O(1) space.
- **How is this different from Trapping Rain Water?** That counts water held above every bar between walls; this picks only two lines and ignores the ones in between.
- **What's the general pattern?** Two pointers where each step proves one end can't be in a better answer and discards it.
