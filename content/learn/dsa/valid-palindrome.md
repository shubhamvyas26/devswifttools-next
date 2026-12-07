---
title: Valid Palindrome
summary: >-
  Decide whether a sentence reads the same forwards and backwards once
  punctuation and case are ignored, first by building a cleaned copy and
  then with two pointers that walk in from both ends.
status: published
updated: '2026-12-06'
level: beginner
---
## Understanding the problem

You are given a string `s`. Ignore every character that isn't a letter or a digit, and treat capital and small letters as the same. Return `True` if what's left reads the same forwards and backwards, a palindrome, and `False` otherwise.

`"A man, a plan, a canal: Panama"` becomes `amanaplanacanalpanama` once spaces, commas and the colon are dropped and everything is lowercase, and that reads the same both ways, so the answer is `True`. `"race a car"` becomes `raceacar`, which backwards is `racaecar`, so the answer is `False`.

### What the limits tell us

The string holds between 1 and 200,000 characters, all printable ASCII. A string with no letters or digits at all, like `" "` or `",."`, leaves nothing behind, and an empty string reads the same both ways, so the answer is `True`.

200,000 characters is small for a single pass, so any O(n) method is fine. The interesting question is memory: can we decide without building a second string?

## Approach 1: Clean, then compare with the reverse

### Intuition

Do exactly what the problem says. Copy out only the letters and digits, lowercased, into a new string. Then compare that string with its own reverse.

### Algorithm

1. Build `cleaned` from the characters of `s` that are letters or digits, each lowercased.
2. Return whether `cleaned` equals `cleaned` reversed.


```go
package main

import (
	"fmt"
	"strings"
	"unicode"
)

func isPalindrome(s string) bool {
	var b strings.Builder
	for _, c := range s {
		if unicode.IsLetter(c) || unicode.IsDigit(c) {
			b.WriteRune(unicode.ToLower(c))
		}
	}
	cleaned := []rune(b.String())
	for i, j := 0, len(cleaned)-1; i < j; i, j = i+1, j-1 {
		if cleaned[i] != cleaned[j] {
			return false
		}
	}
	return true
}

// --- tests ---
func main() {
	in := []string{"A man, a plan, a canal: Panama", "race a car", " ", "0P", "ab_a", "Was it a car or a cat I saw?"}
	want := []bool{true, false, true, false, true, true}
	for k := range in {
		if got := isPalindrome(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function isPalindrome(s) {
  const cleaned = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  return cleaned === [...cleaned].reverse().join('');
}

// --- tests ---
const cases = [
  ['A man, a plan, a canal: Panama', true],
  ['race a car', false],
  [' ', true],
  ['0P', false],
  ['ab_a', true],
  ['Was it a car or a cat I saw?', true],
];
for (const [s, want] of cases) {
  const got = isPalindrome(s);
  if (got !== want) throw new Error(`${JSON.stringify(s)}: got ${got}`);
}
console.log('ok');
```

```python
def is_palindrome(s):
    cleaned = "".join(c.lower() for c in s if c.isalnum())
    return cleaned == cleaned[::-1]

# --- tests ---
CASES = [
    ("A man, a plan, a canal: Panama", True),
    ("race a car", False),
    (" ", True),
    ("0P", False),
    ("ab_a", True),
    ("Was it a car or a cat I saw?", True),
]
for s, want in CASES:
    assert is_palindrome(s) == want, (s, want)
print("ok")
```

```java
class Solution {
    boolean isPalindrome(String s) {
        StringBuilder sb = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (Character.isLetterOrDigit(c)) {
                sb.append(Character.toLowerCase(c));
            }
        }
        String cleaned = sb.toString();
        return cleaned.equals(sb.reverse().toString());
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"A man, a plan, a canal: Panama", "race a car", " ", "0P", "ab_a", "Was it a car or a cat I saw?"};
        boolean[] want = {true, false, true, false, true, true};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isPalindrome(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

For `"race a car"`, cleaning gives `raceacar`, eight characters. Reversed, it is `racaecar`. They match for the first three characters, `rac`, and differ at the fourth: `e` against `a`. So the answer is `False`.

### How the code works

Line numbers are from the Python tab.

Line 2 keeps each character `c` for which `c.isalnum()` is true, meaning it's a letter or a digit, lowercases it, and joins the pieces into one string. The underscore in `"ab_a"` is neither, so it's dropped, leaving `aba`.

Line 3 compares the cleaned string with `cleaned[::-1]`, a reversed copy.

The JavaScript version lowercases first and then removes everything that isn't `a`–`z` or `0`–`9` with a regular expression. Java's `StringBuilder` has a `reverse()` method; note that the code takes `cleaned` before calling it, because `reverse()` changes the builder itself. Go has no built-in string reverse, so it compares the cleaned characters from both ends, which is the next approach's idea in miniature.

### Complexity

Let `n` be the length of `s`. Cleaning reads every character once, and comparing with the reverse reads the cleaned string twice more, so the time is O(n). The cleaned copy and its reverse take O(n) extra space.

That's fast enough. But both copies exist only to be read once from each end, which suggests reading the original from each end instead.

## Approach 2: Two pointers from both ends

### Intuition

Picture checking a printed sentence with two fingers, one on the first character and one on the last. If a finger is on a space or a comma, slide it inwards past it. When both fingers rest on letters or digits, compare them, ignoring case. If they differ, it isn't a palindrome. If they match, move both fingers one step inwards and repeat. When the fingers meet or cross, every pair has matched.

This is the **two-pointer** pattern: two positions moving towards each other, each step settling one pair and shrinking the problem. It needs no copy at all.

### Algorithm

1. Set `left` to 0 and `right` to the last position.
2. While `left < right`:
   1. Move `left` right while it points at a character that isn't a letter or digit (and `left < right`).
   2. Move `right` left the same way.
   3. If the lowercased characters at `left` and `right` differ, return `False`.
   4. Move `left` one step right and `right` one step left.
3. Return `True`.


```go
package main

import (
	"fmt"
	"unicode"
)

func isPalindrome(s string) bool {
	r := []rune(s)
	ok := func(c rune) bool { return unicode.IsLetter(c) || unicode.IsDigit(c) }
	left, right := 0, len(r)-1
	for left < right {
		for left < right && !ok(r[left]) {
			left++
		}
		for left < right && !ok(r[right]) {
			right--
		}
		if unicode.ToLower(r[left]) != unicode.ToLower(r[right]) {
			return false
		}
		left++
		right--
	}
	return true
}

// --- tests ---
func main() {
	in := []string{"A man, a plan, a canal: Panama", "race a car", " ", "0P", "ab_a", "Was it a car or a cat I saw?"}
	want := []bool{true, false, true, false, true, true}
	for k := range in {
		if got := isPalindrome(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function isPalindrome(s) {
  const ok = (c) => /[a-z0-9]/i.test(c);
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    while (left < right && !ok(s[left])) left++;
    while (left < right && !ok(s[right])) right--;
    if (s[left].toLowerCase() !== s[right].toLowerCase()) {
      return false;
    }
    left++;
    right--;
  }
  return true;
}

// --- tests ---
const cases = [
  ['A man, a plan, a canal: Panama', true],
  ['race a car', false],
  [' ', true],
  ['0P', false],
  ['ab_a', true],
  ['Was it a car or a cat I saw?', true],
];
for (const [s, want] of cases) {
  const got = isPalindrome(s);
  if (got !== want) throw new Error(`${JSON.stringify(s)}: got ${got}`);
}
console.log('ok');
```

```python
def is_palindrome(s):
    left, right = 0, len(s) - 1
    while left < right:
        while left < right and not s[left].isalnum():
            left += 1
        while left < right and not s[right].isalnum():
            right -= 1
        if s[left].lower() != s[right].lower():
            return False
        left += 1
        right -= 1
    return True

# --- tests ---
CASES = [
    ("A man, a plan, a canal: Panama", True),
    ("race a car", False),
    (" ", True),
    ("0P", False),
    ("ab_a", True),
    ("Was it a car or a cat I saw?", True),
]
for s, want in CASES:
    assert is_palindrome(s) == want, (s, want)
print("ok")
```

```java
class Solution {
    boolean isPalindrome(String s) {
        int left = 0, right = s.length() - 1;
        while (left < right) {
            while (left < right && !Character.isLetterOrDigit(s.charAt(left))) left++;
            while (left < right && !Character.isLetterOrDigit(s.charAt(right))) right--;
            if (Character.toLowerCase(s.charAt(left)) != Character.toLowerCase(s.charAt(right))) {
                return false;
            }
            left++;
            right--;
        }
        return true;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"A man, a plan, a canal: Panama", "race a car", " ", "0P", "ab_a", "Was it a car or a cat I saw?"};
        boolean[] want = {true, false, true, false, true, true};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isPalindrome(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for ab_a, left and right start on the two a characters and match; right then skips the underscore and lands on b, where it meets left, so nothing is left to compare and the answer is True](/diagrams/dsa/valid-palindrome.svg)

### Walkthrough on the example

Take `"0P"`. `left` is 0 on `0` and `right` is 1 on `P`. Both are letters or digits, so neither moves. Lowercased, `0` and `p` differ, so we return `False`. Digits count as characters to compare, so a digit never matches a letter.

For `"ab_a"`:

| `left` | `s[left]` | `right` | `s[right]` | Result |
|---|---|---|---|---|
| 0 | a | 3 | a | match, move both |
| 1 | b | 2 | _ | `right` skips the underscore to 1 |
| 1 | b | 1 | b | `left` is no longer below `right`; loop ends |

The fingers met on the middle `b`, which has nothing to be compared with, so the answer is `True`.

### How the code works

Line numbers are from the Python tab.

Line 2 puts `left` on the first character and `right` on the last. Line 3 keeps going while there are at least two characters between the fingers, inclusive.

Lines 4 and 5 slide `left` past anything that isn't a letter or digit. The `left < right` test inside that loop matters: in a string like `",."`, without it `left` would run past `right` and off the end.

Lines 6 and 7 do the same for `right`, moving left.

Line 8 compares the two characters after lowercasing both, and line 9 returns `False` on the first mismatch.

Lines 10 and 11 move both fingers inwards, because the pair they were on has been settled.

Line 12 is reached when the fingers meet or cross with no mismatch.

### Why it's correct

A cleaned string is a palindrome exactly when its first character equals its last, its second equals its second-to-last, and so on up to the middle. The skipping loops make `left` and `right` land on the k-th cleaned character from the front and the k-th from the back at step k, so the code compares exactly those pairs, and stops at the middle.

### Edge cases

A string with no letters or digits: the skipping loops push `left` up to `right` and the outer loop ends, returning `True`. A single character: `left` equals `right` from the start, so the loop never runs. Odd lengths leave a middle character that's never compared, which is right, because it's its own mirror.

### Complexity

Each character is passed over by `left` or `right` at most once, because the two only move inwards and stop when they meet. So the time is O(n). The extra space is O(1) in Python, Java and JavaScript: two positions. The Go version converts the string to a slice of runes first so it can step through characters rather than bytes, which costs O(n); for ASCII-only input you could index the bytes directly and keep O(1).

## Which one to use

Two pointers. It reads each character at most once, stops at the first mismatch, and needs no copies. Cleaning and reversing is a fine first answer to say out loud, and the step from it to two pointers is exactly what an interviewer wants to see.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Clean, then compare with the reverse | O(n) | O(n) | the obvious first version |
| Two pointers from both ends | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **What's the time and space of the two-pointer solution?** O(n) time, O(1) extra space.
- **Why check `left < right` inside the skipping loops?** So a run of punctuation can't push a pointer past the other or off the end.
- **Valid Palindrome II: can you delete at most one character?** On the first mismatch, check whether skipping either character leaves a palindrome.
- **How would you handle full Unicode, like accented letters?** Normalise the string first (NFKC), then compare by code points or graphemes.
- **What is the two-pointer pattern good for?** Problems on sequences where each comparison lets you discard one end: palindromes, sorted pair sums, partitioning.
