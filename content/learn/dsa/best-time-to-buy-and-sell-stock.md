---
title: Best Time to Buy and Sell Stock
summary: >-
  Find the biggest profit from one buy followed by one later sell:
  trying every pair of days, then a single pass that remembers the
  cheapest price so far, the simplest sliding window there is.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

You are given a list `prices`, where `prices[i]` is a stock's price on day `i`. You may buy once and then sell once on a **later** day. Return the largest profit you can make. If no trade makes money, return 0, meaning you don't trade.

For `[7, 1, 5, 3, 6, 4]`, buy on day 1 at 1 and sell on day 4 at 6: profit **5**. Selling on day 0 at 7 isn't allowed, because it's before the buy. For `[7, 6, 4, 3, 1]`, prices only fall, so the answer is 0.

### What the limits tell us

There are between 1 and 100,000 prices, each between 0 and 10,000. Every pair of days is about 5 billion pairs, so we want a single pass. With one price there's no later day to sell on, so the answer is 0.

## Approach 1: Try every pair of days

### Intuition

For every buy day, try every later sell day, and keep the best difference.


```go
package main

import "fmt"

func maxProfit(prices []int) int {
	best := 0
	for i := 0; i < len(prices); i++ {
		for j := i + 1; j < len(prices); j++ {
			best = max(best, prices[j]-prices[i])
		}
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{7, 1, 5, 3, 6, 4}, {7, 6, 4, 3, 1}, {5}, {2, 4, 1}, {3, 3, 3}, {2, 1, 2, 1, 0, 1, 2}}
	want := []int{5, 0, 0, 2, 0, 2}
	for k := range in {
		if got := maxProfit(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function maxProfit(prices) {
  let best = 0;
  for (let i = 0; i < prices.length; i++) {
    for (let j = i + 1; j < prices.length; j++) {
      best = Math.max(best, prices[j] - prices[i]);
    }
  }
  return best;
}

// --- tests ---
const cases = [
  [[7, 1, 5, 3, 6, 4], 5],
  [[7, 6, 4, 3, 1], 0],
  [[5], 0],
  [[2, 4, 1], 2],
  [[3, 3, 3], 0],
  [[2, 1, 2, 1, 0, 1, 2], 2],
];
for (const [p, want] of cases) {
  const got = maxProfit(p);
  if (got !== want) throw new Error(`${JSON.stringify(p)}: got ${got}`);
}
console.log('ok');
```

```python
def max_profit(prices):
    best = 0
    for i in range(len(prices)):
        for j in range(i + 1, len(prices)):
            best = max(best, prices[j] - prices[i])
    return best

# --- tests ---
CASES = [
    ([7, 1, 5, 3, 6, 4], 5),
    ([7, 6, 4, 3, 1], 0),
    ([5], 0),
    ([2, 4, 1], 2),
    ([3, 3, 3], 0),
    ([2, 1, 2, 1, 0, 1, 2], 2),
]
for prices, want in CASES:
    assert max_profit(prices) == want, (prices, want)
print("ok")
```

```java
class Solution {
    int maxProfit(int[] prices) {
        int best = 0;
        for (int i = 0; i < prices.length; i++) {
            for (int j = i + 1; j < prices.length; j++) {
                best = Math.max(best, prices[j] - prices[i]);
            }
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{7, 1, 5, 3, 6, 4}, {7, 6, 4, 3, 1}, {5}, {2, 4, 1}, {3, 3, 3}, {2, 1, 2, 1, 0, 1, 2}};
        int[] want = {5, 0, 0, 2, 0, 2};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().maxProfit(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n²) time and O(1) space. Starting `best` at 0 handles the "don't trade" case: a negative difference never beats it.

## Approach 2: One pass, remembering the cheapest day so far

### Intuition

Imagine reading the prices one day at a time, as they happen. On each day, ask one question: *if I sell today, what's the best I could have done?* The answer is today's price minus the **cheapest price on any earlier day**. You don't need the other earlier prices at all, only the minimum.

So keep two numbers as you go: the lowest price seen so far, and the best profit seen so far. That's a sliding window in its simplest form: the window is "from the cheapest day so far up to today", and its left edge jumps whenever a new low appears.

### Algorithm

1. Set `lowest` to the first price and `best` to 0.
2. For each later price `p`:
   1. Update `best` with `p - lowest`.
   2. Update `lowest` with `p` if `p` is lower.
3. Return `best`.


```go
package main

import "fmt"

func maxProfit(prices []int) int {
	lowest, best := prices[0], 0
	for _, p := range prices[1:] {
		best = max(best, p-lowest)
		lowest = min(lowest, p)
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{7, 1, 5, 3, 6, 4}, {7, 6, 4, 3, 1}, {5}, {2, 4, 1}, {3, 3, 3}, {2, 1, 2, 1, 0, 1, 2}}
	want := []int{5, 0, 0, 2, 0, 2}
	for k := range in {
		if got := maxProfit(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function maxProfit(prices) {
  let lowest = prices[0];
  let best = 0;
  for (let i = 1; i < prices.length; i++) {
    best = Math.max(best, prices[i] - lowest);
    lowest = Math.min(lowest, prices[i]);
  }
  return best;
}

// --- tests ---
const cases = [
  [[7, 1, 5, 3, 6, 4], 5],
  [[7, 6, 4, 3, 1], 0],
  [[5], 0],
  [[2, 4, 1], 2],
  [[3, 3, 3], 0],
  [[2, 1, 2, 1, 0, 1, 2], 2],
];
for (const [p, want] of cases) {
  const got = maxProfit(p);
  if (got !== want) throw new Error(`${JSON.stringify(p)}: got ${got}`);
}
console.log('ok');
```

```python
def max_profit(prices):
    lowest = prices[0]
    best = 0
    for p in prices[1:]:
        best = max(best, p - lowest)
        lowest = min(lowest, p)
    return best

# --- tests ---
CASES = [
    ([7, 1, 5, 3, 6, 4], 5),
    ([7, 6, 4, 3, 1], 0),
    ([5], 0),
    ([2, 4, 1], 2),
    ([3, 3, 3], 0),
    ([2, 1, 2, 1, 0, 1, 2], 2),
]
for prices, want in CASES:
    assert max_profit(prices) == want, (prices, want)
print("ok")
```

```java
class Solution {
    int maxProfit(int[] prices) {
        int lowest = prices[0], best = 0;
        for (int i = 1; i < prices.length; i++) {
            best = Math.max(best, prices[i] - lowest);
            lowest = Math.min(lowest, prices[i]);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{7, 1, 5, 3, 6, 4}, {7, 6, 4, 3, 1}, {5}, {2, 4, 1}, {3, 3, 3}, {2, 1, 2, 1, 0, 1, 2}};
        int[] want = {5, 0, 0, 2, 0, 2};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().maxProfit(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: prices over six days are 7, 1, 5, 3, 6 and 4; the lowest price so far drops to 1 on day 1 and stays there, and selling on day 4 at 6 gives the best profit, 5](/diagrams/dsa/best-time-to-buy-and-sell-stock.svg)

### Walkthrough on the example

`prices = [7, 1, 5, 3, 6, 4]`:

| Day | Price | Profit if sold today | `best` | `lowest` after |
|---|---|---|---|---|
| 0 | 7 | (starting point) | 0 | 7 |
| 1 | 1 | 1 − 7 = −6 | 0 | 1 |
| 2 | 5 | 5 − 1 = 4 | 4 | 1 |
| 3 | 3 | 3 − 1 = 2 | 4 | 1 |
| 4 | 6 | 6 − 1 = 5 | 5 | 1 |
| 5 | 4 | 4 − 1 = 3 | 5 | 1 |

### How the code works

Line numbers are from the Python tab.

Line 2 starts with day 0's price as the cheapest. Line 4 walks the later days. Line 5 works out selling today against the cheapest **earlier** day; line 6 only then lets today become the new low. Swapping lines 5 and 6 would allow buying and selling on the same day, which gives 0 profit and does no harm here, but in variants with fees it would be a bug, so keep the order that matches the rule.

### Why it's correct

The best trade sells on some day `j` and buys on the cheapest day before `j`. When the loop reaches day `j`, `lowest` is exactly that cheapest earlier price, so the code computes that trade's profit and `best` keeps it.

### Complexity

One pass, O(n) time, and two numbers of extra space, O(1).

## Which one to use

The single pass. It's the shortest code and the fastest possible, since every price must be read.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Try every pair of days | O(n²) | O(1) | a first idea |
| Track the cheapest price so far | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **What's the complexity of the optimal solution?** O(n) time, O(1) space.
- **What if you may make unlimited trades (Stock II)?** Add up every rise from one day to the next.
- **At most two trades (Stock III)?** Track best profit for "one trade done" and "two trades done" in a single pass, or split into best-before and best-after arrays.
- **With a cooldown or a fee?** Dynamic programming over states: holding, not holding, cooling down.
- **How is this a sliding window?** The window runs from the cheapest day so far to today; its left edge jumps to each new low.
