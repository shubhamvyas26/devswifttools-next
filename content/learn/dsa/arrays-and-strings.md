---
title: Arrays and strings
summary: >-
  What an array really is in memory, why reading any item is instant but
  inserting at the front is not, and how strings behave like arrays of letters.
status: published
updated: '2026-12-06'
level: intermediate
---
## A row of lockers

Picture a long row of school lockers, all the same size, standing side by side with no gaps. Each locker has a number painted on its door, and each one holds one thing. If someone tells you "your book is in locker 3", you don't open lockers 0, 1 and 2 first. You walk straight to locker 3.

An array is that row of lockers inside a computer. It is a list of items stored right next to each other in memory, all the same size, each with a number called its index. You can read or change any item by its index: `nums[3]` means "the item in locker 3".

Indexes start at 0, not 1. That feels odd at first, but there is a simple reason. The index is not "which number in line" but "how many steps from the start". The first item is 0 steps from the start, so its index is 0. In a list of 5 items the indexes go from 0 to 4, and the last index is always one less than the length.

## Why reading any item is instant

Memory is a very long row of tiny boxes called bytes, each with its own number, called its address. A byte is the smallest piece of memory with its own address. A whole number usually takes 4 bytes.

Say we have the array `[7, 3, 9, 4, 1]` and the computer put it at address 1000. The first number takes bytes 1000 to 1003, the second starts at 1004, the third at 1008, and so on, every 4 bytes.

![memory](/diagrams/prep/arrays-and-strings/memory.svg)

To read `nums[3]`, the computer doesn't search. It does one sum: start address plus index times size, which is 1000 + 3 × 4 = 1012, and reads the number at 1012. That is 4. The sum is the same amount of work for index 3 or index 3,000,000, and for an array of 5 items or 5 million. So reading or changing an item by its index is O(1), constant time: the work doesn't grow with the size of the array. (If O(1) and O(n) are new to you, start with [Big-O in plain words](/learn/dsa/big-o-in-plain-words), the first page of this stop.)

This is also why all the items must be the same size and sit with no gaps. The sum only works if every locker is the same width.

## Why inserting in the middle is slow

Now say you want to put 5 in at index 1 of `[7, 3, 9, 4, 1]`. There is no empty locker between 7 and 3. To make room, the 1 moves one place to the right, then the 4, then the 9, then the 3, and only then does 5 go into locker 1. The result is `[7, 5, 3, 9, 4, 1]`, and it took 4 moves.

Inserting at the very front of an array of `n` items moves all `n` of them, so inserting is O(n). Removing an item from the front or the middle is the same story in reverse: everything after it slides one place left to close the gap. Adding or removing at the end moves nothing, which is why the end of an array is the cheap place to work.

Finding a value when you don't know its index is also O(n). The computer can jump to any locker, but it doesn't know which locker holds the 9 until it looks, so it opens them one by one.

## Arrays that grow

A plain array has a fixed length. A Java `int[]` made with room for 5 numbers will always hold exactly 5. But most of the time you use an array that can grow: a Python `list`, a Java `ArrayList`, a JavaScript array or a Go slice.

These keep a block of memory with some spare lockers at the end. Adding an item at the end just fills the next spare locker. When the spare lockers run out, the array asks for a new, bigger block, copies every item across, and lets go of the old one.

Copying everything sounds expensive, and once in a while it is. But the new block is bigger by a share of the current size, not by a fixed few lockers, so the copies get rarer as the array grows. Imagine an array that doubles each time it fills up, starting with room for 1. Adding 8 items causes copies when it grows from 1 to 2 (1 item copied), from 2 to 4 (2 copied) and from 4 to 8 (4 copied). That is 7 copies for 8 items, fewer than one per item. Spread over many additions, adding at the end costs O(1) on average. The usual name for this is amortised O(1), where amortised means "averaged over a long run of operations". Each language picks its own amount of spare room, but they all grow by a share of the size, which is what keeps the average low.

## Strings are arrays of letters

A string is a piece of text, like `"hello"`. Inside the computer it is stored much like an array: the letters sit side by side, each with an index, so in Python and JavaScript `"hello"[1]` is `"e"` (Java writes it `"hello".charAt(1)`, and Go gives back the letter's number, 101). Reading a letter by its index is O(1), and the length of `"hello"` is 5.

Computers store letters as numbers. The standard table of numbers for English letters is called ASCII, and Unicode, the larger table that covers every language, uses the same numbers for them. In it, `"a"` is 97, `"b"` is 98 and so on up to `"z"`, which is 122. That is why you can do arithmetic with letters. Subtracting the code of `"a"` from the code of a lowercase letter gives its place in the alphabet, from 0 for `"a"` to 25 for `"z"`, which lets you use a letter as an index into an array of 26 counters.

Comparing two strings is not one step. The computer compares them letter by letter until it finds a difference or one of them ends, so comparing two words of length `n` can take up to `n` steps.

## You can't change most strings

In Python, Java, JavaScript and Go, a string can't be changed once it has been made. The name for this is immutable. You can't swap one of its letters in place. Anything that looks like it changes a string, such as adding a letter to the end, builds a brand-new string and copies all the old letters into it.

This matters when you build a string one letter at a time in a loop with `s = s + c`. Each time round the loop, the whole string so far is copied. Building a 10,000-letter string that way copies 1 letter, then 2, then 3, up to 10,000, which adds up to 50,005,000 letter copies. That is O(n²) work for something that should be O(n). Some Python and JavaScript versions notice this pattern and avoid the copy, but you can't count on it, and in Java the copy happens every time.

The fix is to collect the pieces first and join them once at the end. In Python you add the pieces to a list and call `"".join(pieces)`. In Java you use a `StringBuilder`, in Go a `strings.Builder`, and in JavaScript you can collect the pieces in an array and call `join("")`. Each of these copies every letter only once or a few times, so building the string costs O(n).

Taking a slice of a string, such as `s[1:]` in Python or `s.substring(1)` in Java, also makes a new string and copies the letters in it. A slice of `k` letters costs O(k), so slicing inside a loop is one more hidden loop to watch for. Go is the exception: a Go slice shares the letters of the original string instead of copying them, so it costs O(1).

## A worked example: reverse an array in place

Let's reverse `[1, 2, 3, 4, 5]` into `[5, 4, 3, 2, 1]` without making a second array. "In place" means we only move items around inside the array we were given.

Think of two children standing at the two ends of a line of five friends. Each child taps the friend nearest them, and those two friends swap places. Then each child takes one step towards the middle and does it again. When the two children meet, every pair has swapped, and the line is reversed.

In code, the two children are two indexes. `left` starts at 0, the first item, and `right` starts at the last index, which is the length minus 1. While `left` is still before `right`, we swap the items at those two indexes, move `left` one place right and `right` one place left.

```go
package main

import (
	"fmt"
	"slices"
)

func reverse(nums []int) {
	left, right := 0, len(nums)-1
	for left < right {
		nums[left], nums[right] = nums[right], nums[left]
		left++
		right--
	}
}

// --- tests ---
func main() {
	in := [][]int{{1, 2, 3, 4, 5}, {1, 2, 3, 4}, {7}, {}}
	want := [][]int{{5, 4, 3, 2, 1}, {4, 3, 2, 1}, {7}, {}}
	for k := range in {
		reverse(in[k])
		if !slices.Equal(in[k], want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, in[k]))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function reverse(nums) {
  let left = 0, right = nums.length - 1;
  while (left < right) {
    [nums[left], nums[right]] = [nums[right], nums[left]];
    left++;
    right--;
  }
}

// --- tests ---
const cases = [
  [[1, 2, 3, 4, 5], [5, 4, 3, 2, 1]],
  [[1, 2, 3, 4], [4, 3, 2, 1]],
  [[7], [7]],
  [[], []],
];
for (const [nums, want] of cases) {
  reverse(nums);
  if (JSON.stringify(nums) !== JSON.stringify(want)) throw new Error(`got ${nums}`);
}
console.log('ok');
```

```python
def reverse(nums):
    left, right = 0, len(nums) - 1
    while left < right:
        nums[left], nums[right] = nums[right], nums[left]
        left += 1
        right -= 1

# --- tests ---
CASES = [
    ([1, 2, 3, 4, 5], [5, 4, 3, 2, 1]),
    ([1, 2, 3, 4], [4, 3, 2, 1]),
    ([7], [7]),
    ([], []),
]
for nums, want in CASES:
    reverse(nums)
    assert nums == want, (nums, want)
print("ok")
```

```java
class Solution {
    void reverse(int[] nums) {
        int left = 0, right = nums.length - 1;
        while (left < right) {
            int t = nums[left];
            nums[left] = nums[right];
            nums[right] = t;
            left++;
            right--;
        }
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{1, 2, 3, 4, 5}, {1, 2, 3, 4}, {7}, {}};
        int[][] want = {{5, 4, 3, 2, 1}, {4, 3, 2, 1}, {7}, {}};
        for (int k = 0; k < in.length; k++) {
            new Solution().reverse(in[k]);
            if (!java.util.Arrays.equals(in[k], want[k])) throw new RuntimeException("case " + k);
        }
        System.out.println("ok");
    }
}
```

Here is what happens on `[1, 2, 3, 4, 5]`. At first `left` is 0 and `right` is 4. We swap 1 and 5, which gives `[5, 2, 3, 4, 1]`, and move to `left` 1 and `right` 3. We swap 2 and 4, which gives `[5, 4, 3, 2, 1]`, and move to `left` 2 and `right` 2. Now `left` is no longer before `right`, so we stop. The middle item, 3, is already in the right place and never moves.

| `left` | `right` | Swap | Array after |
|---|---|---|---|
| 0 | 4 | 1 and 5 | [5, 2, 3, 4, 1] |
| 1 | 3 | 2 and 4 | [5, 4, 3, 2, 1] |
| 2 | 2 | stop | [5, 4, 3, 2, 1] |

The loop runs `n // 2` times, where `//` means divide and drop the remainder, so 5 items take 2 swaps. Each swap reads and writes two items by index, which is O(1), so the whole reversal is O(n). The extra space is O(1), because apart from the array itself we only keep two indexes, whatever the size of the array.

The condition is `left < right`, not `left <= right`. With an odd number of items the two indexes meet on the middle item, and swapping an item with itself is pointless. With an even number of items, such as `[1, 2, 3, 4]`, they cross without ever meeting: after swapping 1 and 4, then 2 and 3, `left` is 2 and `right` is 1, and the loop stops. This pattern of two indexes walking towards each other has its own chapter later, Two Pointers.

The Java version swaps through a spare variable `t`, because Java has no one-line swap for two items of an array.

## Common mistakes

The most common mistake with arrays is the off-by-one error, being one index out at the start or the end of a loop. The last item of an array of length `n` is at index `n - 1`, not `n`. When you write a loop, check its first and last turn by hand on a tiny array.

Another mistake is adding or removing items from a list while looping over that same list. The items shift under the loop, so it skips some or visits some twice. Java's for-each loop refuses instead: it stops with a `ConcurrentModificationException`. Build a new list instead, or loop over the indexes from the end back to the start.

Building a string with `+` inside a loop is the third, for the reasons above. In an interview it can turn an O(n) answer into an O(n²) one without anyone noticing.

In Java, comparing two strings with `==` checks whether they are the very same object in memory (an object is one value the program has made and stored, here one string), not whether they hold the same letters. Two strings that both read `"cat"` can still fail that check. Use `a.equals(b)` instead. Python, JavaScript and Go compare the letters when you use `==`.

## Questions interviewers ask

- **Why is reading `a[i]` O(1)?** The address is computed directly from the start address and the index.
- **Why is inserting at the front of an array O(n)?** Every later item has to shift one place.
- **Why is appending to a dynamic array O(1) on average?** It doubles its capacity when full, so copies are rare (amortised O(1)).
- **Why is `s = s + c` in a loop slow?** Strings are immutable, so each step copies the whole string: O(n²); collect parts and join.
- **How do you reverse an array in place?** Swap from both ends towards the middle with two indexes.
