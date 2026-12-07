---
title: Minimum Window Substring
summary: >-
  Find the shortest stretch of a string that contains every character of
  another string, counts included: checking windows from every start,
  then a sliding window that grows until it's valid and shrinks while it
  stays valid, tracked with a single "still missing" counter.
status: published
updated: '2026-12-07'
level: advanced
---
## Understanding the problem

You are given two strings, `s` and `t`. Return the shortest substring of `s` that contains every character of `t`, **including repeats**: if `t` has two `a`s, the window needs at least two `a`s. If no such substring exists, return the empty string. When there is an answer, it is unique.

For `s = "ADOBECODEBANC"` and `t = "ABC"`, the answer is `"BANC"`. For `s = "a"` and `t = "aa"`, `s` has only one `a`, so the answer is `""`.

### What the limits tell us

Both strings have between 1 and 100,000 characters, upper- and lowercase letters. Letter case matters: `a` and `A` are different. There are about 5 billion substrings of `s`, so we want a single pass over `s`, O(|s| + |t|).

## Approach 1: Shortest valid window from every start

### Intuition

For each start, extend the end until the window contains everything `t` needs, then record its length. Tracking how many required characters are still missing makes each extension O(1).

### Algorithm

1. Count the characters of `t` in `need`.
2. For each start `i`: start with empty window counts and `missing = len(t)`. Extend the end `j` one character at a time, decrementing `missing` whenever the character is one the window still needs. When `missing` reaches 0, compare the window with the best and move to the next start.


```go
package main

import "fmt"

func minWindow(s, t string) string {
	need := map[byte]int{}
	for i := 0; i < len(t); i++ {
		need[t[i]]++
	}
	best := ""
	for i := 0; i < len(s); i++ {
		have := map[byte]int{}
		missing := len(t)
		for j := i; j < len(s) && missing > 0; j++ {
			c := s[j]
			have[c]++
			if have[c] <= need[c] {
				missing--
			}
			if missing == 0 && (best == "" || j-i+1 < len(best)) {
				best = s[i : j+1]
			}
		}
	}
	return best
}

// --- tests ---
func main() {
	ss := []string{"ADOBECODEBANC", "a", "a", "aa", "ab", "cabwefgewcwaefgcf", "bba"}
	ts := []string{"ABC", "a", "aa", "aa", "b", "cae", "ab"}
	want := []string{"BANC", "a", "", "aa", "b", "cwae", "ba"}
	for k := range ss {
		if got := minWindow(ss[k], ts[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %q", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function minWindow(s, t) {
  const need = new Map();
  for (const c of t) need.set(c, (need.get(c) ?? 0) + 1);
  let best = '';
  for (let i = 0; i < s.length; i++) {
    const have = new Map();
    let missing = t.length;
    for (let j = i; j < s.length && missing > 0; j++) {
      const c = s[j];
      have.set(c, (have.get(c) ?? 0) + 1);
      if (have.get(c) <= (need.get(c) ?? 0)) missing--;
      if (missing === 0 && (best === '' || j - i + 1 < best.length)) best = s.slice(i, j + 1);
    }
  }
  return best;
}

// --- tests ---
const cases = [
  ['ADOBECODEBANC', 'ABC', 'BANC'], ['a', 'a', 'a'], ['a', 'aa', ''], ['aa', 'aa', 'aa'],
  ['ab', 'b', 'b'], ['cabwefgewcwaefgcf', 'cae', 'cwae'], ['bba', 'ab', 'ba'],
];
for (const [s, t, want] of cases) {
  const got = minWindow(s, t);
  if (got !== want) throw new Error(`${s}, ${t}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
from collections import Counter


def min_window(s, t):
    need = Counter(t)
    best = ""
    for i in range(len(s)):
        have = Counter()
        missing = len(t)
        j = i
        while j < len(s) and missing > 0:
            c = s[j]
            have[c] += 1
            if have[c] <= need[c]:
                missing -= 1
            j += 1
        if missing == 0 and (best == "" or j - i < len(best)):
            best = s[i:j]
    return best

# --- tests ---
CASES = [
    ("ADOBECODEBANC", "ABC", "BANC"), ("a", "a", "a"), ("a", "aa", ""), ("aa", "aa", "aa"),
    ("ab", "b", "b"), ("cabwefgewcwaefgcf", "cae", "cwae"), ("bba", "ab", "ba"),
]
for s, t, want in CASES:
    assert min_window(s, t) == want, (s, t, want)
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

class Solution {
    String minWindow(String s, String t) {
        Map<Character, Integer> need = new HashMap<>();
        for (char c : t.toCharArray()) need.merge(c, 1, Integer::sum);
        String best = "";
        for (int i = 0; i < s.length(); i++) {
            Map<Character, Integer> have = new HashMap<>();
            int missing = t.length();
            for (int j = i; j < s.length() && missing > 0; j++) {
                char c = s.charAt(j);
                have.merge(c, 1, Integer::sum);
                if (have.get(c) <= need.getOrDefault(c, 0)) missing--;
                if (missing == 0 && (best.isEmpty() || j - i + 1 < best.length())) best = s.substring(i, j + 1);
            }
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] ss = {"ADOBECODEBANC", "a", "a", "aa", "ab", "cabwefgewcwaefgcf", "bba"};
        String[] ts = {"ABC", "a", "aa", "aa", "b", "cae", "ab"};
        String[] want = {"BANC", "a", "", "aa", "b", "cwae", "ba"};
        for (int k = 0; k < ss.length; k++) {
            String got = new Solution().minWindow(ss[k], ts[k]);
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### How the code works

Line numbers are from the Python tab.

Line 5 counts what `t` needs; a `Counter` is a dictionary whose missing keys count as 0. For each start, lines 8 and 9 reset the window's counts and set `missing` to the number of characters still to find. Lines 11 to 16 extend the window. Line 14 is the key: a character reduces `missing` only while the window has no more of it than `t` needs, so a third `a` when `t` needs two doesn't count. Lines 17 and 18 keep the shortest complete window.

### Complexity

Each start may scan to the end of `s`: O(|s|²) time, about 5 billion steps at the limits. The counts take O(k) space for an alphabet of size `k`. The waste is that every start begins again from nothing, though the window for start `i + 1` overlaps almost entirely with the one for start `i`.

## Approach 2: Expand, then shrink

### Intuition

Use one window that only moves forwards:

1. **Expand** the right edge, one character at a time, until the window contains everything `t` needs.
2. Then **shrink** from the left, one character at a time, for as long as the window still contains everything. Each valid window is a candidate; record the shortest.
3. When removing a character makes the window incomplete, go back to expanding.

The same `missing` counter tracks completeness. Adding a character that's still needed decrements it; removing a character that drops below what's needed increments it. The window is complete exactly when `missing` is 0.

Both edges only move right, so each character enters the window once and leaves it at most once.

### Algorithm

1. Count `t` into `need`. Set `missing = len(t)`, `left = 0`, and the best window to none.
2. For each `right`, with character `c`:
   1. If `need[c] > 0`, decrement `missing`. Decrement `need[c]` (it can go negative, meaning "surplus").
   2. While `missing == 0`:
      1. If the window `s[left..right]` is shorter than the best, record it.
      2. Increment `need[s[left]]`; if it becomes positive, the window now lacks that character, so increment `missing`.
      3. Move `left` forward.
3. Return the best window, or `""`.

Using one `need` map that goes negative avoids keeping a second map for the window: `need[c]` is "how many more `c` the window still needs", negative when it has extras.


```go
package main

import "fmt"

func minWindow(s, t string) string {
	need := map[byte]int{}
	for i := 0; i < len(t); i++ {
		need[t[i]]++
	}
	missing, left := len(t), 0
	bestL, bestLen := 0, -1
	for right := 0; right < len(s); right++ {
		c := s[right]
		if need[c] > 0 {
			missing--
		}
		need[c]--
		for missing == 0 {
			if bestLen == -1 || right-left+1 < bestLen {
				bestL, bestLen = left, right-left+1
			}
			need[s[left]]++
			if need[s[left]] > 0 {
				missing++
			}
			left++
		}
	}
	if bestLen == -1 {
		return ""
	}
	return s[bestL : bestL+bestLen]
}

// --- tests ---
func main() {
	ss := []string{"ADOBECODEBANC", "a", "a", "aa", "ab", "cabwefgewcwaefgcf", "bba"}
	ts := []string{"ABC", "a", "aa", "aa", "b", "cae", "ab"}
	want := []string{"BANC", "a", "", "aa", "b", "cwae", "ba"}
	for k := range ss {
		if got := minWindow(ss[k], ts[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %q", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function minWindow(s, t) {
  const need = new Map();
  for (const c of t) need.set(c, (need.get(c) ?? 0) + 1);
  let missing = t.length;
  let left = 0;
  let bestL = 0;
  let bestLen = Infinity;
  for (let right = 0; right < s.length; right++) {
    const c = s[right];
    if ((need.get(c) ?? 0) > 0) missing--;
    need.set(c, (need.get(c) ?? 0) - 1);
    while (missing === 0) {
      if (right - left + 1 < bestLen) {
        bestL = left;
        bestLen = right - left + 1;
      }
      const d = s[left];
      need.set(d, need.get(d) + 1);
      if (need.get(d) > 0) missing++;
      left++;
    }
  }
  return bestLen === Infinity ? '' : s.slice(bestL, bestL + bestLen);
}

// --- tests ---
const cases = [
  ['ADOBECODEBANC', 'ABC', 'BANC'], ['a', 'a', 'a'], ['a', 'aa', ''], ['aa', 'aa', 'aa'],
  ['ab', 'b', 'b'], ['cabwefgewcwaefgcf', 'cae', 'cwae'], ['bba', 'ab', 'ba'],
];
for (const [s, t, want] of cases) {
  const got = minWindow(s, t);
  if (got !== want) throw new Error(`${s}, ${t}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
from collections import Counter


def min_window(s, t):
    need = Counter(t)
    missing = len(t)
    left = 0
    best = (0, float("inf"))
    for right, c in enumerate(s):
        if need[c] > 0:
            missing -= 1
        need[c] -= 1
        while missing == 0:
            if right - left + 1 < best[1]:
                best = (left, right - left + 1)
            need[s[left]] += 1
            if need[s[left]] > 0:
                missing += 1
            left += 1
    start, length = best
    return "" if length == float("inf") else s[start:start + length]

# --- tests ---
CASES = [
    ("ADOBECODEBANC", "ABC", "BANC"), ("a", "a", "a"), ("a", "aa", ""), ("aa", "aa", "aa"),
    ("ab", "b", "b"), ("cabwefgewcwaefgcf", "cae", "cwae"), ("bba", "ab", "ba"),
]
for s, t, want in CASES:
    assert min_window(s, t) == want, (s, t, want)
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

class Solution {
    String minWindow(String s, String t) {
        Map<Character, Integer> need = new HashMap<>();
        for (char c : t.toCharArray()) need.merge(c, 1, Integer::sum);
        int missing = t.length(), left = 0, bestL = 0, bestLen = Integer.MAX_VALUE;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (need.getOrDefault(c, 0) > 0) missing--;
            need.merge(c, -1, Integer::sum);
            while (missing == 0) {
                if (right - left + 1 < bestLen) {
                    bestL = left;
                    bestLen = right - left + 1;
                }
                char d = s.charAt(left);
                need.merge(d, 1, Integer::sum);
                if (need.get(d) > 0) missing++;
                left++;
            }
        }
        return bestLen == Integer.MAX_VALUE ? "" : s.substring(bestL, bestL + bestLen);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] ss = {"ADOBECODEBANC", "a", "a", "aa", "ab", "cabwefgewcwaefgcf", "bba"};
        String[] ts = {"ABC", "a", "aa", "aa", "b", "cae", "ab"};
        String[] want = {"BANC", "a", "", "aa", "b", "cwae", "ba"};
        for (int k = 0; k < ss.length; k++) {
            String got = new Solution().minWindow(ss[k], ts[k]);
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for s = ADOBECODEBANC and t = ABC, the window grows to ADOBEC, the first complete one, length 6; dropping A makes it incomplete, so it grows to DOBECODEBA and shrinks to CODEBA, a tie; dropping C, it grows to ODEBANC and shrinks to BANC, length 4, the answer](/diagrams/dsa/minimum-window-substring.svg)

### Walkthrough on the example

`s = "ADOBECODEBANC"`, `t = "ABC"`. The window expands until `missing` reaches 0, then shrinks:

| Event | Window | Complete? | Shortest so far |
|---|---|---|---|
| expand to `C` at 5 | `ADOBEC` | yes | `ADOBEC` (6) |
| drop `A` | `DOBEC` | no, needs `A` | |
| expand to `A` at 10 | `DOBECODEBA` | yes | |
| shrink past `D`, `O`, `B` (a second `B` is still inside), `E` | `CODEBA` | yes | `ADOBEC` (6, tie: keep first) |
| drop `C` | `ODEBA` | no, needs `C` | |
| expand to `C` at 12 | `ODEBANC` | yes | |
| shrink past `O`, `D`, `E` | `BANC` | yes | `BANC` (4) |
| drop `B` | `ANC` | no | |

### How the code works

Line numbers are from the Python tab.

Line 5 counts what's needed and line 6 sets how many characters are still missing. For each new character, lines 10 and 11 use it to reduce `missing` only if it was still needed, then record it in `need`, which may go negative for characters that aren't needed or are surplus. The `while` loop on line 13 runs only while the window is complete: line 15 records it if it's the shortest, and lines 16 to 19 drop the leftmost character, reopening the gap if that character was needed. Lines 20 and 21 turn the best start and length into the answer.

The Go version indexes bytes, which is correct here because the input is ASCII letters.

### Why it's correct

For every position of `right`, once the window is complete, the shrinking loop moves `left` as far right as possible while staying complete, so it records the shortest complete window ending at `right`. Every candidate answer ends at some `right`, so the shortest of all of them is found.

### Complexity

`right` moves |s| times and `left` at most |s| times, each with O(1) map work, plus |t| to count `t`: O(|s| + |t|) time. The map holds at most one entry per distinct character: O(k) space.

## Which one to use

Expand then shrink. It's the template for most "smallest window containing…" problems; the `missing` counter is what keeps each step O(1) instead of comparing whole count tables.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Shortest window from every start | O(\|s\|²) | O(k) | a first idea |
| Expand, then shrink | O(\|s\| + \|t\|) | O(k) | the answer to give |

## Questions interviewers ask

- **Why is the sliding window O(n) despite the inner while loop?** Each character enters and leaves the window at most once.
- **What does the `missing` counter save you?** Comparing full count tables at every step; it's O(1) per change instead of O(k).
- **How do repeated characters in `t` work?** `need` counts them; only copies up to the needed count reduce `missing`.
- **Longest window versus shortest window: what changes?** For longest, record when valid and shrink only when invalid; for shortest, shrink while valid.
- **Find All Anagrams in a String uses which variant?** A fixed-size window of length |p| with the same counts.
