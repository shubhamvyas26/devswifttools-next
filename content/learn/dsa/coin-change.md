---
title: Coin Change
summary: >-
  Find the fewest coins that add up to an amount, with unlimited coins of
  each kind: why always grabbing the biggest coin fails, top-down
  recursion with a memo, then a bottom-up table of the best answer for
  every amount up to the target.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given coin values `coins` and a target `amount`. You have unlimited coins of each value. Return the **fewest** coins that add up to exactly `amount`, or −1 if it can't be done. An amount of 0 needs 0 coins.

For `coins = [1, 2, 5]` and `amount = 11`, the answer is 3: 5 + 5 + 1. For `coins = [2]` and `amount = 3`, it's −1: only even amounts are possible.

### Why the greedy idea fails

The natural idea is to take the biggest coin that fits, again and again. That works for most real currencies, which are designed for it, but not in general. With `coins = [1, 3, 4]` and `amount = 6`, greedy takes 4, then 1, then 1: three coins. The best is 3 + 3: **two** coins. Taking the 4 first was the mistake, and greedy never reconsiders.

### What the limits tell us

Up to 12 coin values, each up to 2³¹ − 1, and an amount up to 10,000. Trying every combination of coins is exponential. But there are only 10,001 different amounts from 0 to 10,000, and the best answer for one amount is built from best answers for smaller amounts. That's dynamic programming.

### The key observation

The last coin used is one of the coin values `c`. Whatever it was, the rest of the coins make `amount − c` as cheaply as possible. So:

```text
fewest(0) = 0
fewest(a) = 1 + min(fewest(a − c) for each coin c ≤ a)
```

and `fewest(a)` is "impossible" if no coin leads to a possible smaller amount.

## Approach 1: Top-down with a memo

### Intuition

Write the rule as a recursive function: to pay `a`, try each coin as the last one and ask for the fewest coins for what's left. Store each amount's answer the first time it's worked out, so every amount is solved once.


```go
package main

import (
	"fmt"
	"math"
)

func coinChange(coins []int, amount int) int {
	const impossible = math.MaxInt
	memo := map[int]int{0: 0}
	var fewest func(a int) int
	fewest = func(a int) int {
		if v, ok := memo[a]; ok {
			return v
		}
		best := impossible
		for _, c := range coins {
			if c <= a {
				if sub := fewest(a - c); sub != impossible {
					best = min(best, sub+1)
				}
			}
		}
		memo[a] = best
		return best
	}
	if r := fewest(amount); r != impossible {
		return r
	}
	return -1
}

// --- tests ---
func main() {
	cases := []struct {
		coins          []int
		amount, wanted int
	}{
		{[]int{1, 2, 5}, 11, 3}, {[]int{2}, 3, -1}, {[]int{1}, 0, 0},
		{[]int{1, 3, 4}, 6, 2}, {[]int{186, 419, 83, 408}, 6249, 20}, {[]int{2, 5, 10, 1}, 27, 4},
	}
	for _, c := range cases {
		if got := coinChange(c.coins, c.amount); got != c.wanted {
			panic(fmt.Sprint(c.coins, c.amount, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function coinChange(coins, amount) {
  const memo = new Map([[0, 0]]);
  const fewest = (a) => {
    if (memo.has(a)) return memo.get(a);
    let best = Infinity;
    for (const c of coins) if (c <= a) best = Math.min(best, fewest(a - c) + 1);
    memo.set(a, best);
    return best;
  };
  const r = fewest(amount);
  return r === Infinity ? -1 : r;
}

// --- tests ---
const cases = [
  [[1, 2, 5], 11, 3], [[2], 3, -1], [[1], 0, 0], [[1, 3, 4], 6, 2],
  [[186, 419, 83, 408], 6249, 20], [[2, 5, 10, 1], 27, 4],
];
for (const [coins, amount, want] of cases) {
  const got = coinChange(coins, amount);
  if (got !== want) throw new Error(`${coins}, ${amount}: got ${got}`);
}
console.log('ok');
```

```python
import math
from functools import cache


def coin_change(coins, amount):
    @cache
    def fewest(a):
        if a == 0:
            return 0
        return 1 + min((fewest(a - c) for c in coins if c <= a), default=math.inf)

    r = fewest(amount)
    return -1 if r == math.inf else r

# --- tests ---
CASES = [
    ([1, 2, 5], 11, 3), ([2], 3, -1), ([1], 0, 0), ([1, 3, 4], 6, 2),
    ([186, 419, 83, 408], 6249, 20), ([2, 5, 10, 1], 27, 4),
]
for coins, amount, want in CASES:
    assert coin_change(coins, amount) == want, (coins, amount)
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

class Solution {
    private static final int IMPOSSIBLE = Integer.MAX_VALUE;
    private int[] coins;
    private final Map<Integer, Integer> memo = new HashMap<>();

    int coinChange(int[] coins, int amount) {
        this.coins = coins;
        memo.clear();
        memo.put(0, 0);
        int r = fewest(amount);
        return r == IMPOSSIBLE ? -1 : r;
    }

    private int fewest(int a) {
        Integer known = memo.get(a);
        if (known != null) return known;
        int best = IMPOSSIBLE;
        for (int c : coins) {
            if (c <= a) {
                int sub = fewest(a - c);
                if (sub != IMPOSSIBLE) best = Math.min(best, sub + 1);
            }
        }
        memo.put(a, best);
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[] {1, 2, 5}, 11, 3}, {new int[] {2}, 3, -1}, {new int[] {1}, 0, 0},
            {new int[] {1, 3, 4}, 6, 2}, {new int[] {186, 419, 83, 408}, 6249, 20}, {new int[] {2, 5, 10, 1}, 27, 4},
        };
        for (Object[] c : cases) {
            int got = new Solution().coinChange((int[]) c[0], (int) c[1]);
            if (got != (int) c[2]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each of the `amount + 1` amounts is solved once, trying every coin: O(amount · k) time for `k` coin values. The memo is O(amount). The recursion can be `amount` calls deep: with a coin of 1 and an amount of 10,000, that's 10,000 nested calls, past Python's default limit of 1,000. The tests here stay within it; the bottom-up version has no such problem.

## Approach 2: Bottom-up table

### Intuition

Fill a table `dp` where `dp[a]` is the fewest coins for amount `a`, from `a = 0` upwards. When computing `dp[a]`, every smaller amount is already done, so `dp[a] = 1 + min(dp[a − c])` reads finished answers. Start every entry at a value meaning "impossible": `amount + 1` works, because no real answer can use more than `amount` coins (that would need coins worth less than 1).

### Algorithm

1. `dp = [amount + 1] * (amount + 1)`; `dp[0] = 0`.
2. For `a` from 1 to `amount`, for each coin `c ≤ a`: `dp[a] = min(dp[a], dp[a − c] + 1)`.
3. Return `dp[amount]` if it's at most `amount`, else −1.


```go
package main

import "fmt"

func coinChange(coins []int, amount int) int {
	dp := make([]int, amount+1)
	for a := 1; a <= amount; a++ {
		dp[a] = amount + 1
		for _, c := range coins {
			if c <= a {
				dp[a] = min(dp[a], dp[a-c]+1)
			}
		}
	}
	if dp[amount] > amount {
		return -1
	}
	return dp[amount]
}

// --- tests ---
func main() {
	cases := []struct {
		coins          []int
		amount, wanted int
	}{
		{[]int{1, 2, 5}, 11, 3}, {[]int{2}, 3, -1}, {[]int{1}, 0, 0},
		{[]int{1, 3, 4}, 6, 2}, {[]int{186, 419, 83, 408}, 6249, 20}, {[]int{2, 5, 10, 1}, 27, 4},
		{[]int{1}, 10000, 10000}, {[]int{2147483647}, 2, -1},
	}
	for _, c := range cases {
		if got := coinChange(c.coins, c.amount); got != c.wanted {
			panic(fmt.Sprint(c.coins, c.amount, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(amount + 1);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
  }
  return dp[amount] > amount ? -1 : dp[amount];
}

// --- tests ---
const cases = [
  [[1, 2, 5], 11, 3], [[2], 3, -1], [[1], 0, 0], [[1, 3, 4], 6, 2],
  [[186, 419, 83, 408], 6249, 20], [[2, 5, 10, 1], 27, 4], [[1], 10000, 10000], [[2147483647], 2, -1],
];
for (const [coins, amount, want] of cases) {
  const got = coinChange(coins, amount);
  if (got !== want) throw new Error(`${coins}, ${amount}: got ${got}`);
}
console.log('ok');
```

```python
def coin_change(coins, amount):
    dp = [0] + [amount + 1] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return -1 if dp[amount] > amount else dp[amount]

# --- tests ---
CASES = [
    ([1, 2, 5], 11, 3), ([2], 3, -1), ([1], 0, 0), ([1, 3, 4], 6, 2),
    ([186, 419, 83, 408], 6249, 20), ([2, 5, 10, 1], 27, 4), ([1], 10000, 10000), ([2147483647], 2, -1),
]
for coins, amount, want in CASES:
    assert coin_change(coins, amount) == want, (coins, amount)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int coinChange(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);
        dp[0] = 0;
        for (int a = 1; a <= amount; a++) {
            for (int c : coins) {
                if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
            }
        }
        return dp[amount] > amount ? -1 : dp[amount];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[] {1, 2, 5}, 11, 3}, {new int[] {2}, 3, -1}, {new int[] {1}, 0, 0},
            {new int[] {1, 3, 4}, 6, 2}, {new int[] {186, 419, 83, 408}, 6249, 20}, {new int[] {2, 5, 10, 1}, 27, 4},
            {new int[] {1}, 10000, 10000}, {new int[] {2147483647}, 2, -1},
        };
        for (Object[] c : cases) {
            int got = new Solution().coinChange((int[]) c[0], (int) c[1]);
            if (got != (int) c[2]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: with coins 1, 3 and 4 and amount 6, greedy takes 4, then 1, then 1, three coins; the table finds 3 then 3, two coins](/diagrams/dsa/coin-change.svg)

### Walkthrough on the example

`coins = [1, 3, 4]`, `amount = 6`. Each entry tries the last coin as 1, 3 or 4:

| `a` | from `a − 1` | from `a − 3` | from `a − 4` | `dp[a]` |
|---|---|---|---|---|
| 0 | | | | 0 |
| 1 | dp[0] + 1 = 1 | | | 1 |
| 2 | dp[1] + 1 = 2 | | | 2 |
| 3 | dp[2] + 1 = 3 | dp[0] + 1 = 1 | | 1 |
| 4 | dp[3] + 1 = 2 | dp[1] + 1 = 2 | dp[0] + 1 = 1 | 1 |
| 5 | dp[4] + 1 = 2 | dp[2] + 1 = 3 | dp[1] + 1 = 2 | 2 |
| 6 | dp[5] + 1 = 3 | dp[3] + 1 = **2** | dp[2] + 1 = 3 | 2 |

`dp[6] = 2`: 3 + 3, the answer greedy missed.

### How the code works

Line numbers are from the Python tab.

Line 2 builds the table: 0 coins for amount 0, and `amount + 1`, meaning "impossible so far", everywhere else. Lines 3 to 6 fill amounts in increasing order, trying each coin as the last one. Line 6 never reads an unfinished entry, since `a − c < a`. Line 7 turns a still-impossible entry into −1.

The `c <= a` check also keeps huge coins, like 2,147,483,647, from producing a negative index. Using `amount + 1` rather than the largest integer as "impossible" means `dp[a − c] + 1` can never overflow.

### Complexity

`amount` entries, each trying `k` coins: O(amount · k) time, at most 120,000 steps. The table is O(amount) space.

## Which one to use

The bottom-up table. Same speed as the memo, no recursion limit, and the code is shorter. Explain why greedy fails with a counterexample before writing it.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Greedy, biggest coin first | O(amount) | O(1) | only special coin systems; wrong in general |
| Top-down with a memo | O(amount · k) | O(amount) plus stack | finding the rule |
| Bottom-up table | O(amount · k) | O(amount) | the answer to give |

## Questions interviewers ask

- **Why doesn't greedy work?** A big coin can force several small ones: `[1, 3, 4]` for 6 gives 4 + 1 + 1 instead of 3 + 3.
- **What does `dp[a]` mean?** The fewest coins that make exactly `a`.
- **Why start entries at `amount + 1`?** It's bigger than any real answer and can't overflow when 1 is added.
- **How do you count the number of ways instead (Coin Change II)?** `dp[a] += dp[a − c]`, with coins in the **outer** loop so each combination counts once.
- **How do you return the coins themselves?** Record which coin gave each `dp[a]`, then walk back from `amount`.
