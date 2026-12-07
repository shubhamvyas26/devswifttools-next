---
title: Longest Repeating Character Replacement
summary: >-
  With at most k letter changes, how long a run of one repeated letter
  can you make? Checking every substring with running counts, then a
  sliding window kept valid by the rule "window length minus its most
  common letter is at most k".
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given a string `s` of uppercase English letters and a number `k`. You may change any letter into any other letter, at most `k` times in total. Return the length of the longest substring that can be made of **one repeated letter**.

For `s = "AABABBA"` and `k = 1`, take the substring `"BABB"` at positions 2 to 5. It has three `B`s and one `A`; changing that `A` to `B` gives `"BBBB"`, length **4**. No substring of length 5 differs from its most common letter in only one place, so 4 is the answer.

For `s = "ABAB"` and `k = 2`, change both `A`s (or both `B`s) and the whole string becomes one letter: 4.

### The key observation

For any substring, the cheapest way to make it all one letter is to keep its **most common letter** and change everything else. So a substring of length `L` whose most common letter appears `m` times needs exactly `L − m` changes. It works when:

```text
L − m ≤ k
```

The whole problem is finding the longest substring that passes this test.

### What the limits tell us

`s` has between 1 and 100,000 letters, and `k` is between 0 and the length of `s`. Only 26 letters exist, so counting them costs at most 26 steps. Checking all 5 billion substrings is too slow; we want O(n), or O(26 · n).

## Approach 1: Every start, growing with running counts

### Intuition

For each start position, extend the end one letter at a time, keeping a count of each letter and the largest count so far. Check the test at each length. Counts are updated in O(1) per step, so this is O(n²) rather than O(n³).


```go
package main

import "fmt"

func characterReplacement(s string, k int) int {
	best := 0
	for i := 0; i < len(s); i++ {
		var count [26]int
		most := 0
		for j := i; j < len(s); j++ {
			count[s[j]-'A']++
			most = max(most, count[s[j]-'A'])
			if j-i+1-most <= k {
				best = max(best, j-i+1)
			}
		}
	}
	return best
}

// --- tests ---
func main() {
	in := []string{"ABAB", "AABABBA", "A", "AAAA", "ABCDE", "ABBB", "BAAAB"}
	ks := []int{2, 1, 0, 0, 1, 2, 2}
	want := []int{4, 4, 1, 4, 2, 4, 5}
	for c := range in {
		if got := characterReplacement(in[c], ks[c]); got != want[c] {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function characterReplacement(s, k) {
  let best = 0;
  for (let i = 0; i < s.length; i++) {
    const count = new Array(26).fill(0);
    let most = 0;
    for (let j = i; j < s.length; j++) {
      const c = s.charCodeAt(j) - 65;
      count[c]++;
      most = Math.max(most, count[c]);
      if (j - i + 1 - most <= k) best = Math.max(best, j - i + 1);
    }
  }
  return best;
}

// --- tests ---
const cases = [['ABAB', 2, 4], ['AABABBA', 1, 4], ['A', 0, 1], ['AAAA', 0, 4], ['ABCDE', 1, 2], ['ABBB', 2, 4], ['BAAAB', 2, 5]];
for (const [s, k, want] of cases) {
  const got = characterReplacement(s, k);
  if (got !== want) throw new Error(`${s}, ${k}: got ${got}`);
}
console.log('ok');
```

```python
def character_replacement(s, k):
    best = 0
    for i in range(len(s)):
        count = [0] * 26
        most = 0
        for j in range(i, len(s)):
            c = ord(s[j]) - ord("A")
            count[c] += 1
            most = max(most, count[c])
            if j - i + 1 - most <= k:
                best = max(best, j - i + 1)
    return best

# --- tests ---
CASES = [("ABAB", 2, 4), ("AABABBA", 1, 4), ("A", 0, 1), ("AAAA", 0, 4), ("ABCDE", 1, 2), ("ABBB", 2, 4), ("BAAAB", 2, 5)]
for s, k, want in CASES:
    assert character_replacement(s, k) == want, (s, k, want)
print("ok")
```

```java
class Solution {
    int characterReplacement(String s, int k) {
        int best = 0;
        for (int i = 0; i < s.length(); i++) {
            int[] count = new int[26];
            int most = 0;
            for (int j = i; j < s.length(); j++) {
                int c = s.charAt(j) - 'A';
                count[c]++;
                most = Math.max(most, count[c]);
                if (j - i + 1 - most <= k) best = Math.max(best, j - i + 1);
            }
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"ABAB", "AABABBA", "A", "AAAA", "ABCDE", "ABBB", "BAAAB"};
        int[] ks = {2, 1, 0, 0, 1, 2, 2};
        int[] want = {4, 4, 1, 4, 2, 4, 5};
        for (int c = 0; c < in.length; c++) {
            int got = new Solution().characterReplacement(in[c], ks[c]);
            if (got != want[c]) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n²) time: 5 billion steps at the top of the limits. O(26) = O(1) space for the counts.

## Approach 2: Sliding window

### Intuition

Keep a window `s[left..right]` and counts of the letters in it. Move `right` one letter at a time. If the window now needs more than `k` changes (`length − most > k`), slide `left` forward by one, removing that letter from the counts. Record the window length when it's valid.

Two details make this fast and correct.

**The window never needs to shrink by more than one.** We only care about the *longest* valid window. Once we've seen a valid window of length `L`, a shorter one can't improve the answer, so when the window turns invalid we slide it (both edges move by one) instead of shrinking it. Its length never goes down.

**`most` never needs to go down either.** When `left` moves, the true maximum count in the window might drop, but the code keeps the old, larger `most`. That seems wrong, but the answer only grows when a window of length `L + 1` becomes valid, which needs some letter with a count of at least `L + 1 − k`, bigger than any count seen before. Until a count beats the old `most`, the window can't grow past its current length anyway; a stale `most` only delays shrinking that wouldn't have produced a better answer. So `most` can be "the largest count ever seen in any window", and we never rescan the 26 counts.

### Algorithm

1. Set `left`, `most` and `best` to 0, and every letter count to 0.
2. For each `right`:
   1. Add `s[right]` to the counts and update `most`.
   2. If `(right − left + 1) − most > k`, remove `s[left]` from the counts and move `left` forward by one.
   3. Update `best` with `right − left + 1`.
3. Return `best`.


```go
package main

import "fmt"

func characterReplacement(s string, k int) int {
	var count [26]int
	left, most, best := 0, 0, 0
	for right := 0; right < len(s); right++ {
		count[s[right]-'A']++
		most = max(most, count[s[right]-'A'])
		if right-left+1-most > k {
			count[s[left]-'A']--
			left++
		}
		best = max(best, right-left+1)
	}
	return best
}

// --- tests ---
func main() {
	in := []string{"ABAB", "AABABBA", "A", "AAAA", "ABCDE", "ABBB", "BAAAB"}
	ks := []int{2, 1, 0, 0, 1, 2, 2}
	want := []int{4, 4, 1, 4, 2, 4, 5}
	for c := range in {
		if got := characterReplacement(in[c], ks[c]); got != want[c] {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function characterReplacement(s, k) {
  const count = new Array(26).fill(0);
  let left = 0;
  let most = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const c = s.charCodeAt(right) - 65;
    count[c]++;
    most = Math.max(most, count[c]);
    if (right - left + 1 - most > k) {
      count[s.charCodeAt(left) - 65]--;
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}

// --- tests ---
const cases = [['ABAB', 2, 4], ['AABABBA', 1, 4], ['A', 0, 1], ['AAAA', 0, 4], ['ABCDE', 1, 2], ['ABBB', 2, 4], ['BAAAB', 2, 5]];
for (const [s, k, want] of cases) {
  const got = characterReplacement(s, k);
  if (got !== want) throw new Error(`${s}, ${k}: got ${got}`);
}
console.log('ok');
```

```python
def character_replacement(s, k):
    count = [0] * 26
    left = most = best = 0
    for right in range(len(s)):
        c = ord(s[right]) - ord("A")
        count[c] += 1
        most = max(most, count[c])
        if right - left + 1 - most > k:
            count[ord(s[left]) - ord("A")] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best

# --- tests ---
CASES = [("ABAB", 2, 4), ("AABABBA", 1, 4), ("A", 0, 1), ("AAAA", 0, 4), ("ABCDE", 1, 2), ("ABBB", 2, 4), ("BAAAB", 2, 5)]
for s, k, want in CASES:
    assert character_replacement(s, k) == want, (s, k, want)
print("ok")
```

```java
class Solution {
    int characterReplacement(String s, int k) {
        int[] count = new int[26];
        int left = 0, most = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            int c = s.charAt(right) - 'A';
            count[c]++;
            most = Math.max(most, count[c]);
            if (right - left + 1 - most > k) {
                count[s.charAt(left) - 'A']--;
                left++;
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"ABAB", "AABABBA", "A", "AAAA", "ABCDE", "ABBB", "BAAAB"};
        int[] ks = {2, 1, 0, 0, 1, 2, 2};
        int[] want = {4, 4, 1, 4, 2, 4, 5};
        for (int c = 0; c < in.length; c++) {
            int got = new Solution().characterReplacement(in[c], ks[c]);
            if (got != want[c]) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: with k = 1 over AABABBA, the window AABA needs one change and sets the best to 4; adding B makes AABAB need two changes, so the window slides instead of growing, and it slides again for ABABB and BABBA, so the answer stays 4](/diagrams/dsa/longest-repeating-character-replacement.svg)

### Walkthrough on the example

`s = "AABABBA"`, `k = 1`:

| `right` | Letter | Window | `most` | Changes needed | Action | `best` |
|---|---|---|---|---|---|---|
| 0 | A | `A` | 1 | 0 | — | 1 |
| 1 | A | `AA` | 2 | 0 | — | 2 |
| 2 | B | `AAB` | 2 | 1 | — | 3 |
| 3 | A | `AABA` | 3 | 1 | — | 4 |
| 4 | B | `AABAB` | 3 | 2 | slide: drop `A` | 4 |
| 5 | B | `ABABB` | 3 | 2 | slide: drop `A` | 4 |
| 6 | A | `BABBA` | 3 | 2 | slide: drop `B` | 4 |

The window found length 4 at step 3 (`AABA`, change the `B`) and never found a valid window of length 5.

### How the code works

Line numbers are from the Python tab.

Lines 5 to 7 add the new letter and update `most`. Line 8 checks the rule; if the window needs too many changes, lines 9 and 10 drop the leftmost letter, so the window keeps its previous length. Line 11 records the length. Because the window never shrinks, `best` always equals the current length; the `max` just makes that obvious.

### Complexity

`right` and `left` each move at most n times, with O(1) work each: O(n) time. The 26 counts are O(1) space.

## Which one to use

The sliding window. If explaining the stale `most` feels risky in an interview, a safe variant recomputes the maximum of the 26 counts whenever the window shrinks: O(26 · n), still linear.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Every start with running counts | O(n²) | O(1) | a first idea |
| Sliding window, recomputing the max | O(26 · n) | O(1) | easy to justify |
| Sliding window with a non-decreasing `most` | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **What's the test for a window being fixable?** Its length minus the count of its most common letter is at most `k`.
- **Why can the window slide instead of shrinking?** Only longer windows can improve the answer, so its length never needs to drop.
- **Why is it safe not to decrease `most`?** A larger answer needs a letter count above the old `most`, which updates it.
- **What if the alphabet were all of Unicode?** Use a map for counts; the logic is the same.
- **How does this relate to Max Consecutive Ones III?** Same window: count zeros instead of "letters that aren't the most common".
