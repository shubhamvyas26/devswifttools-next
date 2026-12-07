---
title: Daily Temperatures
summary: >-
  For each day, how many days until a warmer one? Looking ahead from
  every day, then a monotonic stack of days still waiting for a warmer
  temperature, the pattern behind every "next greater element" problem.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given a list `temperatures`, one reading per day. For each day, return how many days you have to wait until a **warmer** day. If no warmer day comes, the answer for that day is 0.

For `[73, 74, 75, 71, 69, 72, 76, 73]` the answer is `[1, 1, 4, 2, 1, 1, 0, 0]`. Day 2 is 75; the next warmer day is day 6, at 76, four days later. Day 6 is the warmest of all, so it waits forever: 0. "Warmer" means strictly warmer, so an equal temperature doesn't count.

### What the limits tell us

There are between 1 and 100,000 days, each between 30 and 100 degrees. Looking ahead from every day is O(n²) in the worst case, such as a list that only falls: each day scans all the way to the end. We want O(n).

## Approach 1: Look ahead from every day

### Intuition

For each day, walk forward until you find a warmer day, and count the steps.


```go
package main

import (
	"fmt"
	"reflect"
)

func dailyTemperatures(t []int) []int {
	ans := make([]int, len(t))
	for i := range t {
		for j := i + 1; j < len(t); j++ {
			if t[j] > t[i] {
				ans[i] = j - i
				break
			}
		}
	}
	return ans
}

// --- tests ---
func main() {
	in := [][]int{{73, 74, 75, 71, 69, 72, 76, 73}, {30, 40, 50, 60}, {30, 60, 90}, {90, 80, 70}, {50, 50, 51}, {70}}
	want := [][]int{{1, 1, 4, 2, 1, 1, 0, 0}, {1, 1, 1, 0}, {1, 1, 0}, {0, 0, 0}, {2, 1, 0}, {0}}
	for k := range in {
		if got := dailyTemperatures(in[k]); !reflect.DeepEqual(got, want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function dailyTemperatures(t) {
  const ans = new Array(t.length).fill(0);
  for (let i = 0; i < t.length; i++) {
    for (let j = i + 1; j < t.length; j++) {
      if (t[j] > t[i]) {
        ans[i] = j - i;
        break;
      }
    }
  }
  return ans;
}

// --- tests ---
const cases = [
  [[73, 74, 75, 71, 69, 72, 76, 73], [1, 1, 4, 2, 1, 1, 0, 0]],
  [[30, 40, 50, 60], [1, 1, 1, 0]],
  [[30, 60, 90], [1, 1, 0]],
  [[90, 80, 70], [0, 0, 0]],
  [[50, 50, 51], [2, 1, 0]],
  [[70], [0]],
];
for (const [t, want] of cases) {
  const got = dailyTemperatures(t);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${t}: got ${got}`);
}
console.log('ok');
```

```python
def daily_temperatures(t):
    ans = [0] * len(t)
    for i in range(len(t)):
        for j in range(i + 1, len(t)):
            if t[j] > t[i]:
                ans[i] = j - i
                break
    return ans

# --- tests ---
CASES = [
    ([73, 74, 75, 71, 69, 72, 76, 73], [1, 1, 4, 2, 1, 1, 0, 0]),
    ([30, 40, 50, 60], [1, 1, 1, 0]),
    ([30, 60, 90], [1, 1, 0]),
    ([90, 80, 70], [0, 0, 0]),
    ([50, 50, 51], [2, 1, 0]),
    ([70], [0]),
]
for t, want in CASES:
    assert daily_temperatures(t) == want, (t, want)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int[] dailyTemperatures(int[] t) {
        int[] ans = new int[t.length];
        for (int i = 0; i < t.length; i++) {
            for (int j = i + 1; j < t.length; j++) {
                if (t[j] > t[i]) {
                    ans[i] = j - i;
                    break;
                }
            }
        }
        return ans;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{73, 74, 75, 71, 69, 72, 76, 73}, {30, 40, 50, 60}, {30, 60, 90}, {90, 80, 70}, {50, 50, 51}, {70}};
        int[][] want = {{1, 1, 4, 2, 1, 1, 0, 0}, {1, 1, 1, 0}, {1, 1, 0}, {0, 0, 0}, {2, 1, 0}, {0}};
        for (int k = 0; k < in.length; k++) {
            int[] got = new Solution().dailyTemperatures(in[k]);
            if (!Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n²) time in the worst case, a falling list: 5 billion comparisons for 100,000 days. O(1) extra space besides the answer.

## Approach 2: A stack of days still waiting

### Intuition

Turn the question around. Instead of each day looking ahead, let each new day **answer the earlier days** it's warmer than.

Read the days in order and keep a stack of days that haven't found a warmer day yet. When a new day arrives:

- While the day on top of the stack is colder than today, today is its answer: pop it and record the distance.
- Then push today; it's now waiting too.

The waiting days on the stack are always in **non-increasing** order of temperature from bottom to top. If a colder day sat below a warmer one, the warmer one would already have answered it when it arrived. That's why it's called a **monotonic stack**, and why we only ever need to look at the top: once the top is at least as warm as today, everything below it is too.

### Algorithm

1. Fill `ans` with 0 and make an empty stack of day indexes.
2. For each day `i`:
   1. While the stack isn't empty and `temperatures[top] < temperatures[i]`: pop `top` and set `ans[top] = i − top`.
   2. Push `i`.
3. Return `ans`. Days left on the stack keep their 0.


```go
package main

import (
	"fmt"
	"reflect"
)

func dailyTemperatures(t []int) []int {
	ans := make([]int, len(t))
	stack := []int{}
	for i, temp := range t {
		for len(stack) > 0 && t[stack[len(stack)-1]] < temp {
			top := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			ans[top] = i - top
		}
		stack = append(stack, i)
	}
	return ans
}

// --- tests ---
func main() {
	in := [][]int{{73, 74, 75, 71, 69, 72, 76, 73}, {30, 40, 50, 60}, {30, 60, 90}, {90, 80, 70}, {50, 50, 51}, {70}}
	want := [][]int{{1, 1, 4, 2, 1, 1, 0, 0}, {1, 1, 1, 0}, {1, 1, 0}, {0, 0, 0}, {2, 1, 0}, {0}}
	for k := range in {
		if got := dailyTemperatures(in[k]); !reflect.DeepEqual(got, want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function dailyTemperatures(t) {
  const ans = new Array(t.length).fill(0);
  const stack = [];
  for (let i = 0; i < t.length; i++) {
    while (stack.length && t[stack[stack.length - 1]] < t[i]) {
      const top = stack.pop();
      ans[top] = i - top;
    }
    stack.push(i);
  }
  return ans;
}

// --- tests ---
const cases = [
  [[73, 74, 75, 71, 69, 72, 76, 73], [1, 1, 4, 2, 1, 1, 0, 0]],
  [[30, 40, 50, 60], [1, 1, 1, 0]],
  [[30, 60, 90], [1, 1, 0]],
  [[90, 80, 70], [0, 0, 0]],
  [[50, 50, 51], [2, 1, 0]],
  [[70], [0]],
];
for (const [t, want] of cases) {
  const got = dailyTemperatures(t);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${t}: got ${got}`);
}
console.log('ok');
```

```python
def daily_temperatures(t):
    ans = [0] * len(t)
    stack = []
    for i, temp in enumerate(t):
        while stack and t[stack[-1]] < temp:
            top = stack.pop()
            ans[top] = i - top
        stack.append(i)
    return ans

# --- tests ---
CASES = [
    ([73, 74, 75, 71, 69, 72, 76, 73], [1, 1, 4, 2, 1, 1, 0, 0]),
    ([30, 40, 50, 60], [1, 1, 1, 0]),
    ([30, 60, 90], [1, 1, 0]),
    ([90, 80, 70], [0, 0, 0]),
    ([50, 50, 51], [2, 1, 0]),
    ([70], [0]),
]
for t, want in CASES:
    assert daily_temperatures(t) == want, (t, want)
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;

class Solution {
    int[] dailyTemperatures(int[] t) {
        int[] ans = new int[t.length];
        Deque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < t.length; i++) {
            while (!stack.isEmpty() && t[stack.peek()] < t[i]) {
                int top = stack.pop();
                ans[top] = i - top;
            }
            stack.push(i);
        }
        return ans;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{73, 74, 75, 71, 69, 72, 76, 73}, {30, 40, 50, 60}, {30, 60, 90}, {90, 80, 70}, {50, 50, 51}, {70}};
        int[][] want = {{1, 1, 4, 2, 1, 1, 0, 0}, {1, 1, 1, 0}, {1, 1, 0}, {0, 0, 0}, {2, 1, 0}, {0}};
        for (int k = 0; k < in.length; k++) {
            int[] got = new Solution().dailyTemperatures(in[k]);
            if (!Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

![Flowchart: on day 5 the temperature 72 arrives while days 4 (69), 3 (71) and 2 (75) wait on the stack; 69 and 71 are cooler, so they are popped with answers 1 and 2; 75 is warmer, so popping stops and day 5 is pushed](/diagrams/dsa/daily-temperatures.svg)

### Walkthrough on the example

`temperatures = [73, 74, 75, 71, 69, 72, 76, 73]`. The stack shows days as `index:temp`.

| Day | Temp | Popped (answer) | Stack after |
|---|---|---|---|
| 0 | 73 | — | 0:73 |
| 1 | 74 | day 0 (1) | 1:74 |
| 2 | 75 | day 1 (1) | 2:75 |
| 3 | 71 | — | 2:75, 3:71 |
| 4 | 69 | — | 2:75, 3:71, 4:69 |
| 5 | 72 | day 4 (1), day 3 (2) | 2:75, 5:72 |
| 6 | 76 | day 5 (1), day 2 (4) | 6:76 |
| 7 | 73 | — | 6:76, 7:73 |

Days 6 and 7 are left on the stack and keep their 0.

### How the code works

Line numbers are from the Python tab.

Line 3 is the stack of **indexes**, not temperatures, because the answer is a distance and needs the position; the temperature is one lookup away. Line 5 pops while the waiting day on top is colder than today. Line 7 records how long it waited. Line 8 pushes today. Using `<` rather than `<=` keeps equal temperatures waiting, since equal isn't warmer: in `[50, 50, 51]` both 50s wait for the 51.

### Why it's correct

When day `j` is popped by day `i`, every day between them was pushed after `j` while `j` was still on the stack, so none of them was warmer than `j`; otherwise it would have popped `j` first. So `i` is the first warmer day after `j`, and `i − j` is correct. A day never popped has no warmer day after it and keeps 0.

### Complexity

Each day is pushed once and popped at most once, so all the `while` loops together run at most n times: O(n) time. The stack can hold all n days in a falling list: O(n) extra space.

## Which one to use

The monotonic stack. Recognise the shape: "for each element, find the next element that is greater (or smaller)". The same loop solves Next Greater Element, Stock Span, Largest Rectangle in Histogram and Trapping Rain Water.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Look ahead from every day | O(n²) | O(1) | a first idea |
| Monotonic stack | O(n) | O(n) | the answer to give |

## Questions interviewers ask

- **Why is the monotonic stack O(n) despite the nested loop?** Each index is pushed once and popped at most once.
- **Why store indexes rather than temperatures?** The answer is a distance, which needs positions.
- **Is the stack increasing or decreasing?** Non-increasing temperatures from bottom to top; a warmer day pops colder ones.
- **How do you handle a circular array (Next Greater Element II)?** Loop over the array twice, using `i % n`.
- **Which other problems use this pattern?** Next greater element, stock span, largest rectangle in a histogram, trapping rain water.
