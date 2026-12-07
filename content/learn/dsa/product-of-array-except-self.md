---
title: Product of Array Except Self
summary: >-
  For every position in a list, multiply all the other numbers together without
  dividing, first the slow way, then with products from the left and the right,
  then with one list and one running number.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list of whole numbers, `nums`. Build a new list, `answer`, of the same length, where `answer[i]` is what you get when you multiply together every number in `nums` except the one at position `i`.

Take `nums = [2, 3, 4, 5]`. For position 0 we leave out the 2 and multiply the rest: 3 × 4 × 5 = 60. For position 1 we leave out the 3: 2 × 4 × 5 = 40. For position 2 we leave out the 4: 2 × 3 × 5 = 30. For position 3 we leave out the 5: 2 × 3 × 4 = 24. So the answer is `[60, 40, 30, 24]`.

The problem adds two rules. You may not use division, and the solution should run in O(n) time, which means the work grows in step with the length of the list. [Big O in plain words](/learn/dsa/big-o-in-plain-words) explains this notation if it is new to you.

### What the limits tell us

The list has between 2 and 100,000 numbers. Because there are always at least two, every position has at least one other number to multiply, so no answer is ever empty.

Each number is between −30 and 30. Zero is allowed, and so are negative numbers. Zeros turn out to matter a lot, as the next section shows.

The problem also promises that the product of any prefix or suffix of `nums` fits in a 32-bit integer. A prefix is a run of numbers taken from the start of the list, like `[2, 3]`. A suffix is a run taken from the end, like `[4, 5]`. A 32-bit integer holds whole numbers from −2,147,483,648 to 2,147,483,647, about 2 billion either way. Every answer fits too, since the problem asks for the answers as 32-bit integers.

This promise matters because the four languages behave differently when a number gets too big. Python's whole numbers grow as large as they need to, so they never overflow. Java's `int` is 32 bits and silently wraps around: one more than the largest `int` becomes the most negative one. JavaScript stores every number as a 64-bit floating-point value, which holds whole numbers exactly up to about 9 × 10¹⁵. Go's `int` is 64 bits on today's 64-bit machines. The promise only covers prefix products, suffix products and the answers, so the code below is written so that every product it builds is one of those three. Then none of the problems above can happen. This rules out some code that looks just as natural, as the first approach shows.

Finally, 100,000 numbers is a lot. An approach that does about n × n steps would make 10 billion multiplications here, so we need something that goes along the list only a few times.

### Why division is not allowed, and why it breaks anyway

The first idea most people have is to multiply everything once and then divide. For `[2, 3, 4, 5]` the total is 120, and 120 ÷ 2 = 60, 120 ÷ 3 = 40, 120 ÷ 4 = 30, 120 ÷ 5 = 24. That is the right answer, in one pass over the list. The problem forbids division to make you find the idea in the approaches below, the one that splits each answer into a left part and a right part. The same idea comes back in other problems. Trapping Rain Water needs the tallest bar to the left and to the right of each position, and range sum queries add up any stretch of a list using running totals from the start. So the rule is there to make you learn it.

Division also has a real flaw: zeros. Take `[1, 2, 0, 4]`. The total is 0. For positions 0, 1 and 3, dividing gives 0, which happens to be right, because the zero is among the other numbers. For position 2, the zero's own position, you would compute 0 ÷ 0. The true answer there is 1 × 2 × 4 = 8, but 0 ÷ 0 has no answer at all.

With two zeros, like `[0, 4, 0]`, every answer contains at least one zero, so every answer is 0. The total is 0 again, and the two zero positions would again try 0 ÷ 0. You can patch all this by counting the zeros and multiplying only the non-zero numbers, then handling no zeros, one zero and two or more zeros as three separate cases. That works, but it is three special cases where the approaches below need none, and the rule forbids it anyway.

## Approach 1: Multiply everything else, for each position

### Intuition

Imagine four friends standing in a line, each holding a card: 2, 3, 4 and 5. To find the answer for the friend holding the 3, ask her to step forward out of the line. Multiply the cards of everyone to her left, starting from the front of the line: that is just 2. Then multiply the cards of everyone to her right, starting from the back of the line and walking toward her: 5, then 5 × 4 = 20. Her answer is 2 × 20 = 40. She steps back in, and you do the same for the next friend, from scratch.

That is all this approach does. For each position, multiply everything before it, then everything after it, and multiply the two results.

The order of the walking matters, even though multiplication doesn't care about order. Walking from the front up to her, every product you hold is the product of a prefix, and walking from the back toward her, every product is the product of a suffix. The problem promises both of those fit in 32 bits. The more obvious way, one walk from the front to the back that skips her card, can break that promise. Take a valid list with a zero at each end and 209 thirties in between, `[0, 30, 30, …, 30, 0]`. Every prefix and suffix product is 0 and every answer is 0, so the input is allowed. But for position 0 that single walk skips the first zero and multiplies 30 × 30 × 30 and so on before it ever meets the second zero. Seven thirties already pass the 32-bit limit. Stopping once the product hits 0 doesn't help, because the damage happens before the second zero is reached.

### Algorithm

1. Start with an empty answer list.
2. For each position `i`, start `before` at 1 and multiply in every number from position 0 up to, but not including, `i`.
3. Start `after` at 1 and multiply in every number from the last position down to, but not including, `i`.
4. Add `before × after` to the end of the answer.
5. When every position has its product, return the answer.


```go
package main

import "fmt"

func productExceptSelf(nums []int) []int {
	n := len(nums)
	answer := []int{}
	for i := 0; i < n; i++ {
		before := 1
		for j := 0; j < i; j++ {
			before *= nums[j]
		}
		after := 1
		for j := n - 1; j > i; j-- {
			after *= nums[j]
		}
		answer = append(answer, before*after)
	}
	return answer
}

// --- tests ---
func main() {
	in := [][]int{{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}}
	want := [][]int{{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}}
	big := make([]int, 211)
	for k := 1; k < 210; k++ {
		big[k] = 30
	}
	in = append(in, big)
	want = append(want, make([]int, 211))
	for t := range in {
		before := fmt.Sprint(in[t])
		got := productExceptSelf(in[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		if fmt.Sprint(got) != fmt.Sprint(want[t]) {
			panic(fmt.Sprintf("case %d: got %v", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function productExceptSelf(nums) {
  const n = nums.length;
  const answer = [];
  for (let i = 0; i < n; i++) {
    let before = 1;
    for (let j = 0; j < i; j++) {
      before *= nums[j];
    }
    let after = 1;
    for (let j = n - 1; j > i; j--) {
      after *= nums[j];
    }
    answer.push(before * after);
  }
  return answer;
}

// --- tests ---
const cases = [
  [[2, 3, 4, 5], [60, 40, 30, 24]],
  [[3, 7], [7, 3]],
  [[1, 2, 0, 4], [0, 0, 8, 0]],
  [[0, 4, 0], [0, 0, 0]],
  [[-2, 3, -4], [-12, 8, -6]],
  [[-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]],
  [[2, 2, 2], [4, 4, 4]],
  [[0, ...Array(209).fill(30), 0], Array(211).fill(0)],
];
for (const [nums, want] of cases) {
  const before = [...nums];
  const got = productExceptSelf(nums);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  // JSON turns -0 into 0, so a zero answer with a minus sign still matches.
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
def product_except_self(nums):
    n = len(nums)
    answer = []
    for i in range(n):
        before = 1
        for j in range(i):
            before *= nums[j]
        after = 1
        for j in range(n - 1, i, -1):
            after *= nums[j]
        answer.append(before * after)
    return answer

# --- tests ---
CASES = [
    ([2, 3, 4, 5], [60, 40, 30, 24]),
    ([3, 7], [7, 3]),
    ([1, 2, 0, 4], [0, 0, 8, 0]),
    ([0, 4, 0], [0, 0, 0]),
    ([-2, 3, -4], [-12, 8, -6]),
    ([-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]),
    ([2, 2, 2], [4, 4, 4]),
    # Valid input (every prefix and suffix product is 0) whose middle product is far past 32 bits.
    ([0] + [30] * 209 + [0], [0] * 211),
]
for nums, want in CASES:
    before = list(nums)
    got = product_except_self(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
```

```java
class Solution {
    int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] answer = new int[n];
        for (int i = 0; i < n; i++) {
            int before = 1;
            for (int j = 0; j < i; j++) {
                before *= nums[j];
            }
            int after = 1;
            for (int j = n - 1; j > i; j--) {
                after *= nums[j];
            }
            answer[i] = before * after;
        }
        return answer;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[] big = new int[211];
        java.util.Arrays.fill(big, 1, 210, 30);
        int[][] in = {{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}, big};
        int[][] want = {{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}, new int[211]};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().productExceptSelf(in[t]);
            if (!java.util.Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            if (!java.util.Arrays.equals(got, want[t])) throw new RuntimeException("case " + t + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

For position 0 we leave out the 2. Nothing is before it, so `before` stays 1. `after` starts at 1 and walks in from the end: 5, then 5 × 4 = 20, then 20 × 3 = 60. So `answer[0]` is 1 × 60 = 60.

For position 1 we leave out the 3. `before` is 2. `after` goes 5, then 20, and stops at position 1. `answer[1]` is 2 × 20 = 40.

For position 2, `before` goes 2, then 6, and `after` is 5, so `answer[2]` is 30. For position 3, `before` goes 2, 6, then 24, and nothing is after it, so `after` stays 1 and `answer[3]` is 24. The answer is `[60, 40, 30, 24]`.

| Position i | Left out | before | after | answer[i] |
|---|---|---|---|---|
| 0 | 2 | 1 | 3 × 4 × 5 = 60 | 60 |
| 1 | 3 | 2 | 4 × 5 = 20 | 40 |
| 2 | 4 | 2 × 3 = 6 | 5 | 30 |
| 3 | 5 | 2 × 3 × 4 = 24 | 1 | 24 |

### How the code works

Line numbers are from the Python tab.

Line 2 stores the length of the list in `n`, and line 3 starts `answer` as an empty list.

Line 4 moves `i` through every position. Line 5 starts `before` at 1, not 0. Multiplying by 1 changes nothing, so the first number multiplied in goes through unchanged. Starting at 0 would be a bug: 0 times anything is 0, so every answer would come out as 0.

Lines 6 and 7 multiply in the numbers before `i`. `range(i)` gives the positions 0 up to `i - 1`, so for `i = 0` it gives nothing and `before` stays 1. `before *= nums[j]` is short for `before = before * nums[j]`.

Lines 8 to 10 do the same for the numbers after `i`, walking from the end. `range(n - 1, i, -1)` counts down from the last position, `n - 1`, and stops before reaching `i`. The last −1 means "go down by one each time". Walking from the end is what keeps every value of `after` a suffix product, which the problem promises will fit.

Line 11 multiplies the two parts and adds the result to the end of `answer`. Line 12 returns it once every position has had its turn.

The other languages follow the same steps. Java makes `answer` as an array of `n` places up front and writes `answer[i] = before * after`, because Java arrays can't grow.

### Why it's correct

For each position `i`, `before` multiplies every number at positions 0 to `i − 1`, and `after` every number at positions `i + 1` to `n − 1`. Together that is every position except `i`, each exactly once, which is word for word what `answer[i]` is supposed to be.

### Edge cases

Zeros need no special handling here. For `[1, 2, 0, 4]`, when `i` is 2 the zero is the left-out number, so `before` is 1 × 2 = 2, `after` is 4, and the answer is 8. For every other position the zero is in `before` or `after`, so those answers are 0. The result is `[0, 0, 8, 0]`. With two zeros, like `[0, 4, 0]`, every product includes at least one zero, so the answer is `[0, 0, 0]`.

With only two numbers, like `[3, 7]`, each answer is just the other number: `[7, 3]`.

Negative numbers just flip signs. `[-2, 3, -4]` gives 3 × −4 = −12, −2 × −4 = 8 and −2 × 3 = −6.

One JavaScript detail: −1 × 0 in JavaScript is −0, a zero with a minus sign. For `[-1, 1, 0, -3, 3]` the answers at positions 0 and 3 come out as −0. It is equal to 0 (`-0 === 0` is `true`) and most ways of printing it show 0, but `console.log` shows `-0`. The other three languages use whole-number types, which have only one zero. This is true of all three approaches.

### Complexity

Let `n` be the length of `nums`. For each of the `n` positions, the two inner loops together visit the other `n − 1` positions, so the time is O(n²), about n × n. For 100,000 numbers that is 10 billion visits, which takes many seconds even in a fast language.

Apart from the answer list, the only memory used is `before`, `after`, `i` and `j`, a fixed amount however long the list is. That is O(1) extra space.

This approach repeats almost all its work. `answer[0]` multiplies 5 × 4 into `after`, and `answer[1]` multiplies 5 × 4 all over again. The next approach works out each `before` and `after` once and keeps it.

## Approach 2: Products from the left and from the right

### Intuition

Go back to the line of friends. The friend holding the 4 needs everyone else's cards multiplied together. "Everyone else" is two groups: the friends to her left, holding 2 and 3, and the friends to her right, holding 5. So her answer is (2 × 3) × 5.

Now walk along the line from left to right with a calculator. Before each friend, the calculator shows the product of everyone you have passed so far. Write that number on a note for her, then multiply her card into the calculator and move on. The first friend's note says 1, because nobody is to her left yet. Then walk back from right to left and do the same, giving each friend a second note with the product of everyone to her right. Each friend now multiplies her two notes together, and that is her answer.

The product of the numbers before a position is called a prefix product, and the product of the numbers after it is a suffix product. Keeping a running total like this as you walk is the same trick as a running score in a game: each new score is the old score plus one more turn, so you never add up from the start again.

### Algorithm

1. Make a list `left` of `n` ones. Going from position 1 to the end, set `left[i]` to `left[i − 1]` times `nums[i − 1]`.
2. Make a list `right` of `n` ones. Going from position `n − 2` down to 0, set `right[i]` to `right[i + 1]` times `nums[i + 1]`.
3. For each position `i`, set `answer[i]` to `left[i]` times `right[i]`.
4. Return the answer.


```go
package main

import "fmt"

func productExceptSelf(nums []int) []int {
	n := len(nums)
	left := make([]int, n)
	left[0] = 1
	for i := 1; i < n; i++ {
		left[i] = left[i-1] * nums[i-1]
	}
	right := make([]int, n)
	right[n-1] = 1
	for i := n - 2; i >= 0; i-- {
		right[i] = right[i+1] * nums[i+1]
	}
	answer := make([]int, n)
	for i := 0; i < n; i++ {
		answer[i] = left[i] * right[i]
	}
	return answer
}

// --- tests ---
func main() {
	in := [][]int{{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}}
	want := [][]int{{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}}
	big := make([]int, 211)
	for k := 1; k < 210; k++ {
		big[k] = 30
	}
	in = append(in, big)
	want = append(want, make([]int, 211))
	for t := range in {
		before := fmt.Sprint(in[t])
		got := productExceptSelf(in[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		if fmt.Sprint(got) != fmt.Sprint(want[t]) {
			panic(fmt.Sprintf("case %d: got %v", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function productExceptSelf(nums) {
  const n = nums.length;
  const left = new Array(n).fill(1);
  for (let i = 1; i < n; i++) {
    left[i] = left[i - 1] * nums[i - 1];
  }
  const right = new Array(n).fill(1);
  for (let i = n - 2; i >= 0; i--) {
    right[i] = right[i + 1] * nums[i + 1];
  }
  const answer = new Array(n);
  for (let i = 0; i < n; i++) {
    answer[i] = left[i] * right[i];
  }
  return answer;
}

// --- tests ---
const cases = [
  [[2, 3, 4, 5], [60, 40, 30, 24]],
  [[3, 7], [7, 3]],
  [[1, 2, 0, 4], [0, 0, 8, 0]],
  [[0, 4, 0], [0, 0, 0]],
  [[-2, 3, -4], [-12, 8, -6]],
  [[-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]],
  [[2, 2, 2], [4, 4, 4]],
  [[0, ...Array(209).fill(30), 0], Array(211).fill(0)],
];
for (const [nums, want] of cases) {
  const before = [...nums];
  const got = productExceptSelf(nums);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  // JSON turns -0 into 0, so a zero answer with a minus sign still matches.
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
def product_except_self(nums):
    n = len(nums)
    left = [1] * n
    for i in range(1, n):
        left[i] = left[i - 1] * nums[i - 1]
    right = [1] * n
    for i in range(n - 2, -1, -1):
        right[i] = right[i + 1] * nums[i + 1]
    answer = [0] * n
    for i in range(n):
        answer[i] = left[i] * right[i]
    return answer

# --- tests ---
CASES = [
    ([2, 3, 4, 5], [60, 40, 30, 24]),
    ([3, 7], [7, 3]),
    ([1, 2, 0, 4], [0, 0, 8, 0]),
    ([0, 4, 0], [0, 0, 0]),
    ([-2, 3, -4], [-12, 8, -6]),
    ([-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]),
    ([2, 2, 2], [4, 4, 4]),
    # Valid input (every prefix and suffix product is 0) whose middle product is far past 32 bits.
    ([0] + [30] * 209 + [0], [0] * 211),
]
for nums, want in CASES:
    before = list(nums)
    got = product_except_self(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
```

```java
class Solution {
    int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] left = new int[n];
        left[0] = 1;
        for (int i = 1; i < n; i++) {
            left[i] = left[i - 1] * nums[i - 1];
        }
        int[] right = new int[n];
        right[n - 1] = 1;
        for (int i = n - 2; i >= 0; i--) {
            right[i] = right[i + 1] * nums[i + 1];
        }
        int[] answer = new int[n];
        for (int i = 0; i < n; i++) {
            answer[i] = left[i] * right[i];
        }
        return answer;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[] big = new int[211];
        java.util.Arrays.fill(big, 1, 210, 30);
        int[][] in = {{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}, big};
        int[][] want = {{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}, new int[211]};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().productExceptSelf(in[t]);
            if (!java.util.Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            if (!java.util.Arrays.equals(got, want[t])) throw new RuntimeException("case " + t + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

`left[0]` is 1, because nothing is to the left of the first number. `left[1]` is `left[0]` × 2 = 2, the product of the one number before position 1. `left[2]` is `left[1]` × 3 = 6, which is 2 × 3. `left[3]` is `left[2]` × 4 = 24, which is 2 × 3 × 4. So `left` is `[1, 2, 6, 24]`.

`right` is built the same way from the other end. `right[3]` is 1, because nothing is to the right of the last number. `right[2]` is `right[3]` × 5 = 5. `right[1]` is `right[2]` × 4 = 20. `right[0]` is `right[1]` × 3 = 60. So `right` is `[60, 20, 5, 1]`.

Multiplying them position by position gives 1 × 60 = 60, 2 × 20 = 40, 6 × 5 = 30 and 24 × 1 = 24. The answer is `[60, 40, 30, 24]`.

| Position i | nums[i] | left[i] | right[i] | answer[i] |
|---|---|---|---|---|
| 0 | 2 | 1 | 60 | 60 |
| 1 | 3 | 2 | 20 | 40 |
| 2 | 4 | 6 | 5 | 30 |
| 3 | 5 | 24 | 1 | 24 |

### How the code works

Line numbers are from the Python tab.

Line 3 makes `left` as a list of `n` ones. `[1] * n` repeats the one-item list `[1]` n times. That is safe for numbers, but `[[]] * n` would put the same inner list in every slot, so changing one would change them all.

Line 4 starts `i` at 1, not 0, because `left[0]` must stay 1. Line 5 is the running product: the product of everything before position `i - 1`, times the number at `i - 1`, is the product of everything before position `i`. Each step does one multiplication and reuses the step before it.

Lines 6 to 8 are the mirror image. `range(n - 2, -1, -1)` counts down from `n - 2` to 0. It stops before −1, and the last −1 means "go down by one each time". It starts at `n - 2` because `right[n - 1]`, the last position, must stay 1.

Line 9 makes `answer` with `n` places, and lines 10 and 11 fill each place with `left[i] * right[i]`. Line 12 returns it.

The other languages follow the same steps. Java's `new int[n]` and Go's `make([]int, n)` start every place at 0, so those versions set `left[0] = 1` and `right[n - 1] = 1` by hand. Only those two places need it, because every other place is overwritten.

### Why it's correct

`left[0]` is 1, the product of no numbers at all, and each later step multiplies in exactly one more number, the one just before the new position. So `left[i]` is always the product of every number before position `i`. In the same way, `right[i]` is the product of every number after position `i`. Every position other than `i` is either before it or after it, never both, so `left[i] × right[i]` multiplies each other number exactly once and leaves out `nums[i]`.

### Edge cases

Zeros are just numbers here, because nothing is ever divided. For `[1, 2, 0, 4]`, `left` is `[1, 1, 2, 0]` and `right` is `[0, 0, 4, 1]`. Position 2 gets 2 × 4 = 8, and every other position has a 0 on one side, so the answer is `[0, 0, 8, 0]`, the same as before.

With two numbers, like `[3, 7]`, `left` is `[1, 3]` and `right` is `[7, 1]`, so the answer is `[7, 3]`.

### Complexity

Let `n` be the length of `nums`. The code goes along the list three times, doing one multiplication per position each time, so the time is O(n). For 100,000 numbers that is about 300,000 multiplications, instead of 10 billion.

The extra space is O(n): the `left` and `right` lists hold `n` numbers each, 200,000 numbers for a list of 100,000.

The problem's follow-up asks whether you can do it with O(1) extra space. Look at how `answer` gets filled: each `left[i]` and `right[i]` is used exactly once, at position `i`. The last approach drops both lists.

## Approach 3: One answer list and one running number

### Intuition

In the line of friends, the notes from the first walk don't need their own sheet of paper. Write each left product straight onto the friend's answer card. For the walk back, you don't need notes at all. Keep the right product in your calculator, and at each friend multiply her answer card by what the calculator shows. Then multiply her own card into the calculator and step to the next friend on the left.

So the answer list first holds the left products, exactly the numbers `left` held before. The backward walk carries the right product in a single number called `suffix` and finishes each place as it passes.

### Algorithm

1. Make `answer`, a list of `n` ones. Going from position 1 to the end, set `answer[i]` to `answer[i − 1]` times `nums[i − 1]`.
2. Set `suffix` to 1.
3. Going from the last position down to 0, multiply `answer[i]` by `suffix`, then multiply `suffix` by `nums[i]`.
4. Return the answer.


```go
package main

import "fmt"

func productExceptSelf(nums []int) []int {
	n := len(nums)
	answer := make([]int, n)
	answer[0] = 1
	for i := 1; i < n; i++ {
		answer[i] = answer[i-1] * nums[i-1]
	}
	suffix := 1
	for i := n - 1; i >= 0; i-- {
		answer[i] *= suffix
		suffix *= nums[i]
	}
	return answer
}

// --- tests ---
func main() {
	in := [][]int{{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}}
	want := [][]int{{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}}
	big := make([]int, 211)
	for k := 1; k < 210; k++ {
		big[k] = 30
	}
	in = append(in, big)
	want = append(want, make([]int, 211))
	for t := range in {
		before := fmt.Sprint(in[t])
		got := productExceptSelf(in[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		if fmt.Sprint(got) != fmt.Sprint(want[t]) {
			panic(fmt.Sprintf("case %d: got %v", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function productExceptSelf(nums) {
  const n = nums.length;
  const answer = new Array(n).fill(1);
  for (let i = 1; i < n; i++) {
    answer[i] = answer[i - 1] * nums[i - 1];
  }
  let suffix = 1;
  for (let i = n - 1; i >= 0; i--) {
    answer[i] *= suffix;
    suffix *= nums[i];
  }
  return answer;
}

// --- tests ---
const cases = [
  [[2, 3, 4, 5], [60, 40, 30, 24]],
  [[3, 7], [7, 3]],
  [[1, 2, 0, 4], [0, 0, 8, 0]],
  [[0, 4, 0], [0, 0, 0]],
  [[-2, 3, -4], [-12, 8, -6]],
  [[-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]],
  [[2, 2, 2], [4, 4, 4]],
  [[0, ...Array(209).fill(30), 0], Array(211).fill(0)],
];
for (const [nums, want] of cases) {
  const before = [...nums];
  const got = productExceptSelf(nums);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  // JSON turns -0 into 0, so a zero answer with a minus sign still matches.
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
```

```python
def product_except_self(nums):
    n = len(nums)
    answer = [1] * n
    for i in range(1, n):
        answer[i] = answer[i - 1] * nums[i - 1]
    suffix = 1
    for i in range(n - 1, -1, -1):
        answer[i] *= suffix
        suffix *= nums[i]
    return answer

# --- tests ---
CASES = [
    ([2, 3, 4, 5], [60, 40, 30, 24]),
    ([3, 7], [7, 3]),
    ([1, 2, 0, 4], [0, 0, 8, 0]),
    ([0, 4, 0], [0, 0, 0]),
    ([-2, 3, -4], [-12, 8, -6]),
    ([-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]),
    ([2, 2, 2], [4, 4, 4]),
    # Valid input (every prefix and suffix product is 0) whose middle product is far past 32 bits.
    ([0] + [30] * 209 + [0], [0] * 211),
]
for nums, want in CASES:
    before = list(nums)
    got = product_except_self(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
```

```java
class Solution {
    int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] answer = new int[n];
        answer[0] = 1;
        for (int i = 1; i < n; i++) {
            answer[i] = answer[i - 1] * nums[i - 1];
        }
        int suffix = 1;
        for (int i = n - 1; i >= 0; i--) {
            answer[i] *= suffix;
            suffix *= nums[i];
        }
        return answer;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[] big = new int[211];
        java.util.Arrays.fill(big, 1, 210, 30);
        int[][] in = {{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}, big};
        int[][] want = {{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}, new int[211]};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().productExceptSelf(in[t]);
            if (!java.util.Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            if (!java.util.Arrays.equals(got, want[t])) throw new RuntimeException("case " + t + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for 2, 3, 4 and 5, a walk from the left fills answer with the products to the left of each position, 1, 2, 6 and 24; a walk back from the right multiplies in a running suffix product, giving 60, 40, 30 and 24](/diagrams/dsa/product-of-array-except-self.svg)

### Walkthrough on the example

The first walk fills `answer` with the left products, `[1, 2, 6, 24]`, just as `left` was filled in the last approach.

The walk back starts with `suffix` at 1. At position 3, `answer[3]` becomes 24 × 1 = 24, and `suffix` becomes 1 × 5 = 5. At position 2, `answer[2]` becomes 6 × 5 = 30, and `suffix` becomes 5 × 4 = 20. At position 1, `answer[1]` becomes 2 × 20 = 40, and `suffix` becomes 20 × 3 = 60. At position 0, `answer[0]` becomes 1 × 60 = 60, and `suffix` becomes 60 × 2 = 120, which nobody uses. The answer is `[60, 40, 30, 24]`.

| Position i | answer[i] after the first walk | suffix when we reach i | answer[i] at the end | suffix after i |
|---|---|---|---|---|
| 3 | 24 | 1 | 24 | 5 |
| 2 | 6 | 5 | 30 | 20 |
| 1 | 2 | 20 | 40 | 60 |
| 0 | 1 | 60 | 60 | 120 |

### How the code works

Line numbers are from the Python tab.

Lines 3 to 5 are the first walk of the last approach, writing into `answer` instead of a separate `left` list.

Line 6 starts `suffix` at 1, because nothing is to the right of the last position. Line 7 moves `i` from `n - 1` down to 0.

The order of lines 8 and 9 matters. Line 8 multiplies `answer[i]` by `suffix` while `suffix` still holds only the numbers after `i`. Line 9 then multiplies `nums[i]` into `suffix`, ready for position `i - 1`, which needs it. If the two lines were swapped, every answer would wrongly include its own number.

The other languages follow the same steps. As before, Java and Go start with a list of zeros and set `answer[0] = 1` by hand.

### Why it's correct

After the first walk, `answer[i]` is the product of everything before position `i`, for the same reason `left[i]` was. The walk back keeps one promise: when it reaches position `i`, `suffix` is the product of everything after `i`. That is true at the last position, where `suffix` is 1, and line 9 keeps it true one step to the left each time. The walk back only changes `answer[i]` when it is standing at `i`, so the left product there is still untouched when it gets multiplied by `suffix`. The result is everything before `i` times everything after `i`.

### Edge cases

For `[1, 2, 0, 4]`, the first walk gives `[1, 1, 2, 0]`. The walk back multiplies these by 1, 4, 0 and 0 from the right, giving `[0, 0, 8, 0]`.

At the end, `suffix` holds the product of the whole list. The problem's promise covers it, since the whole list is itself a prefix. If you ever take this code to a problem without that promise, that last, unused multiplication is the first one that could overflow.

### Complexity

Let `n` be the length of `nums`. The code goes along the list twice, so the time is O(n), about 200,000 multiplications for 100,000 numbers. That is as fast as the problem allows, because changing any one number changes almost every answer, so every number has to be read at least once.

Apart from the answer list, the only memory used is `suffix`, `i` and `n`, so the extra space is O(1). The answer list itself is not counted, and that is the usual rule, not a trick. Every solution to this problem, fast or slow, has to hand back a list of `n` numbers, so that memory says nothing about the method. "Extra space" means the memory a method uses on top of its input and the output it must return. Counting the output would call all three approaches O(n) space and hide the real difference: the second approach adds 200,000 numbers of its own for a list of 100,000, and this one adds a couple of single numbers.

## Which one to use

The last approach is the one to give in an interview: O(n) time and no extra lists. The second approach is the clearest way to explain the idea, so it helps to describe it first and then point out that the `left` list can live inside `answer` and the `right` list can shrink to one number. The first approach is only a starting point to show you understand what is being asked.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Multiply everything else | O(n²) | O(1) | checking your understanding on tiny lists |
| Left and right lists | O(n) | O(n) | explaining the idea |
| One answer list, one running number | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **How do you solve it without division?** Multiply prefix products by suffix products.
- **How do you get O(1) extra space?** Store prefixes in the output array, then multiply by a running suffix product.
- **Why avoid division?** Zeros break it, and the problem forbids it.
- **How do zeros affect the answer?** One zero makes all but its position 0; two zeros make everything 0.
- **Where else do prefix products or sums help?** Range sum queries, running totals and subarray sums.
