---
title: Longest Substring Without Repeating Characters
summary: >-
  Find the length of the longest stretch of a string with no repeated
  character: growing a substring from every start, then a sliding window
  that remembers where each character was last seen and jumps its left
  edge past repeats.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given a string `s`. A **substring** is a run of consecutive characters. Return the length of the longest substring in which no character appears twice.

For `"abcabcbb"`, the answer is 3: `"abc"` has no repeats, and every longer stretch does. For `"pwwkew"`, the answer is 3, from `"wke"`. Note that `"pwke"` doesn't count: those letters aren't consecutive in the string. For `"bbbbb"` it's 1, and for the empty string it's 0.

### What the limits tell us

`s` has between 0 and 50,000 characters: letters, digits, symbols and spaces. A space is a character like any other, so `"a b"` has a repeated space only if there are two. There are about 1.25 billion substrings of a 50,000-character string, so checking each one is out. We want one pass.

## Approach 1: Grow from every start

### Intuition

Pick a starting position and extend to the right one character at a time, keeping a set of the characters in the current stretch. As soon as the next character is already in the set, this start can't go any further, so record the length and try the next start.


```go
package main

import "fmt"

func lengthOfLongestSubstring(s string) int {
	best := 0
	for i := 0; i < len(s); i++ {
		seen := map[byte]bool{}
		j := i
		for j < len(s) && !seen[s[j]] {
			seen[s[j]] = true
			j++
		}
		best = max(best, j-i)
	}
	return best
}

// --- tests ---
func main() {
	in := []string{"abcabcbb", "bbbbb", "pwwkew", "", " ", "dvdf", "abba", "tmmzuxt"}
	want := []int{3, 1, 3, 0, 1, 3, 2, 5}
	for k := range in {
		if got := lengthOfLongestSubstring(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function lengthOfLongestSubstring(s) {
  let best = 0;
  for (let i = 0; i < s.length; i++) {
    const seen = new Set();
    let j = i;
    while (j < s.length && !seen.has(s[j])) {
      seen.add(s[j]);
      j++;
    }
    best = Math.max(best, j - i);
  }
  return best;
}

// --- tests ---
const cases = [['abcabcbb', 3], ['bbbbb', 1], ['pwwkew', 3], ['', 0], [' ', 1], ['dvdf', 3], ['abba', 2], ['tmmzuxt', 5]];
for (const [s, want] of cases) {
  const got = lengthOfLongestSubstring(s);
  if (got !== want) throw new Error(`${JSON.stringify(s)}: got ${got}`);
}
console.log('ok');
```

```python
def length_of_longest_substring(s):
    best = 0
    for i in range(len(s)):
        seen = set()
        j = i
        while j < len(s) and s[j] not in seen:
            seen.add(s[j])
            j += 1
        best = max(best, j - i)
    return best

# --- tests ---
CASES = [("abcabcbb", 3), ("bbbbb", 1), ("pwwkew", 3), ("", 0), (" ", 1), ("dvdf", 3), ("abba", 2), ("tmmzuxt", 5)]
for s, want in CASES:
    assert length_of_longest_substring(s) == want, (s, want)
print("ok")
```

```java
import java.util.HashSet;
import java.util.Set;

class Solution {
    int lengthOfLongestSubstring(String s) {
        int best = 0;
        for (int i = 0; i < s.length(); i++) {
            Set<Character> seen = new HashSet<>();
            int j = i;
            while (j < s.length() && !seen.contains(s.charAt(j))) {
                seen.add(s.charAt(j));
                j++;
            }
            best = Math.max(best, j - i);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"abcabcbb", "bbbbb", "pwwkew", "", " ", "dvdf", "abba", "tmmzuxt"};
        int[] want = {3, 1, 3, 0, 1, 3, 2, 5};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().lengthOfLongestSubstring(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each start extends at most until a repeat. With only so many different characters (95 printable ASCII ones), a stretch can't be longer than that, so this is O(n · k) where `k` is the alphabet size. For general strings with a huge alphabet it's O(n²). It also throws away all its work at every new start, which is the waste the next approach removes.

## Approach 2: Sliding window with last-seen positions

### Intuition

Keep a **window**, `s[left..right]`, that never contains a repeat. Move `right` along the string one character at a time, adding each to the window. When the new character `c` is already inside the window, the window must shrink from the left until that earlier `c` is gone. Rather than shrinking one step at a time, remember **where each character was last seen**: the left edge can jump straight to one past that position.

The window only moves forwards. Nothing is ever re-scanned, so the whole string is processed in one pass.

There's one trap. The last-seen position of `c` might be **left of the window**, from a part of the string we've already moved past. Jumping `left` back there would let a repeat back in. So `left` only ever moves forwards: `left = max(left, last[c] + 1)`. The string `"abba"` catches this: when the second `a` arrives, the first `a` is at position 0 but the window already starts at 2.

### Algorithm

1. Set `left` to 0, `best` to 0, and `last` to an empty map from character to position.
2. For each position `right` with character `c`:
   1. If `c` is in `last`, set `left` to `max(left, last[c] + 1)`.
   2. Set `last[c]` to `right`.
   3. Update `best` with `right - left + 1`.
3. Return `best`.


```go
package main

import "fmt"

func lengthOfLongestSubstring(s string) int {
	last := map[byte]int{}
	left, best := 0, 0
	for right := 0; right < len(s); right++ {
		c := s[right]
		if p, ok := last[c]; ok {
			left = max(left, p+1)
		}
		last[c] = right
		best = max(best, right-left+1)
	}
	return best
}

// --- tests ---
func main() {
	in := []string{"abcabcbb", "bbbbb", "pwwkew", "", " ", "dvdf", "abba", "tmmzuxt"}
	want := []int{3, 1, 3, 0, 1, 3, 2, 5}
	for k := range in {
		if got := lengthOfLongestSubstring(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function lengthOfLongestSubstring(s) {
  const last = new Map();
  let left = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const c = s[right];
    if (last.has(c)) left = Math.max(left, last.get(c) + 1);
    last.set(c, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}

// --- tests ---
const cases = [['abcabcbb', 3], ['bbbbb', 1], ['pwwkew', 3], ['', 0], [' ', 1], ['dvdf', 3], ['abba', 2], ['tmmzuxt', 5]];
for (const [s, want] of cases) {
  const got = lengthOfLongestSubstring(s);
  if (got !== want) throw new Error(`${JSON.stringify(s)}: got ${got}`);
}
console.log('ok');
```

```python
def length_of_longest_substring(s):
    last = {}
    left = best = 0
    for right, c in enumerate(s):
        if c in last:
            left = max(left, last[c] + 1)
        last[c] = right
        best = max(best, right - left + 1)
    return best

# --- tests ---
CASES = [("abcabcbb", 3), ("bbbbb", 1), ("pwwkew", 3), ("", 0), (" ", 1), ("dvdf", 3), ("abba", 2), ("tmmzuxt", 5)]
for s, want in CASES:
    assert length_of_longest_substring(s) == want, (s, want)
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

class Solution {
    int lengthOfLongestSubstring(String s) {
        Map<Character, Integer> last = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last.containsKey(c)) left = Math.max(left, last.get(c) + 1);
            last.put(c, right);
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"abcabcbb", "bbbbb", "pwwkew", "", " ", "dvdf", "abba", "tmmzuxt"};
        int[] want = {3, 1, 3, 0, 1, 3, 2, 5};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().lengthOfLongestSubstring(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for abba the window grows to ab; the second b was last seen at 1, so left jumps to 2; the last a was last seen at 0, which is already outside the window, so left stays at 2 and the window is ba](/diagrams/dsa/longest-substring-without-repeating-characters.svg)

### Walkthrough on the example

`s = "abba"`:

| `right` | `c` | Last seen | `left` after | Window | `best` |
|---|---|---|---|---|---|
| 0 | a | — | 0 | `a` | 1 |
| 1 | b | — | 0 | `ab` | 2 |
| 2 | b | 1 | 2 | `b` | 2 |
| 3 | a | 0 | max(2, 1) = 2 | `ba` | 2 |

At `right = 3`, the earlier `a` at position 0 is already outside the window, so `left` stays at 2. Setting `left = last[c] + 1 = 1` without the `max` would give the window `bba`, length 3, which has a repeated `b`: the wrong answer.

### How the code works

Line numbers are from the Python tab.

Line 2 creates the last-seen map. Line 4 moves `right` along the string with its character. Lines 5 and 6 move `left` past the previous copy of `c`, but never backwards. Line 7 records where `c` was just seen. Line 8 measures the window, which now has no repeats.

The Go version indexes bytes, which is right for ASCII input. For text with multi-byte characters, range over runes and track rune positions instead.

### Why it's correct

After each step, the window `s[left..right]` holds no repeated character, and `left` is as small as it can be for that `right`: it moved only as far as needed to drop the previous copy of a character inside the window. So for each `right`, the code measures the longest repeat-free substring ending there, and the best of those is the answer.

### Complexity

`right` visits each character once and each step does O(1) map work, so O(n) time. The map holds at most one entry per distinct character, O(min(n, k)) space for an alphabet of size `k`. With a known small alphabet, an array of 128 positions can replace the map.

## Which one to use

The sliding window with last-seen positions. Mention the `max(left, …)` guard before an interviewer finds the `"abba"` case for you.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Grow from every start | O(n · k), up to O(n²) | O(k) | a first idea |
| Sliding window with last-seen positions | O(n) | O(k) | the answer to give |

## Questions interviewers ask

- **What's the time complexity, and why isn't it O(n²)?** O(n): both edges of the window only move forwards.
- **Why `max(left, last[c] + 1)`?** The previous copy may already be left of the window; moving `left` back would readmit a repeat.
- **Can you use an array instead of a map?** Yes, an array indexed by character code when the alphabet is small and known.
- **How would you return the substring itself?** Record `left` and `right` whenever `best` improves.
- **What's the general sliding-window shape?** Expand the right edge each step; shrink the left edge while the window breaks a rule.
