---
title: Longest Common Subsequence
summary: >-
  Find the length of the longest sequence of characters that appears, in
  order, in both of two strings: a two-dimensional table built from
  "match the last characters or drop one", then the same table squeezed
  into a single row. The idea behind diff tools.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Given two strings `text1` and `text2`, return the length of their **longest common subsequence**: the longest sequence of characters that appears in both, in the same order, not necessarily next to each other. Return 0 if they share nothing.

For `"abcde"` and `"ace"`, the answer is 3: `"ace"` is a subsequence of both. For `"abc"` and `"def"`, it's 0.

This is the algorithm inside `diff` and `git diff`: the lines two versions of a file have in common form a longest common subsequence, and everything else is shown as added or removed.

### What the limits tell us

Both strings have up to 1,000 lowercase letters. Each string has 2^1000 subsequences, so comparing subsequences is impossible. A table with one entry per pair of prefixes has about a million entries, which is fine.

### The key observation

Compare the **last** characters of the two strings.

- If they match, that character can end a common subsequence. Take it, and solve the problem for both strings without their last character: `1 + lcs(text1[:-1], text2[:-1])`.
- If they differ, at least one of them isn't in the answer's last position. Drop the last character of one string or the other, and keep the better result: `max(lcs(text1[:-1], text2), lcs(text1, text2[:-1]))`.

With `dp[i][j]` as the answer for the first `i` characters of `text1` and the first `j` of `text2`:

```text
dp[i][j] = dp[i−1][j−1] + 1                   if text1[i−1] == text2[j−1]
         = max(dp[i−1][j], dp[i][j−1])         otherwise
dp[0][j] = dp[i][0] = 0                        (an empty string shares nothing)
```

## Approach 1: Full two-dimensional table

### Intuition

Fill a table of `(m + 1) × (n + 1)` entries, row by row. Every entry needs only the entries above, to the left, and diagonally above-left, which are already filled. The bottom-right entry is the answer.


```go
package main

import "fmt"

func longestCommonSubsequence(text1, text2 string) int {
	m, n := len(text1), len(text2)
	dp := make([][]int, m+1)
	for i := range dp {
		dp[i] = make([]int, n+1)
	}
	for i := 1; i <= m; i++ {
		for j := 1; j <= n; j++ {
			if text1[i-1] == text2[j-1] {
				dp[i][j] = dp[i-1][j-1] + 1
			} else {
				dp[i][j] = max(dp[i-1][j], dp[i][j-1])
			}
		}
	}
	return dp[m][n]
}

// --- tests ---
func main() {
	cases := []struct {
		a, b string
		want int
	}{
		{"abcde", "ace", 3}, {"abc", "abc", 3}, {"abc", "def", 0}, {"a", "a", 1},
		{"bsbininm", "jmjkbkjkv", 1}, {"oxcpqrsvwf", "shmtulqrypy", 2}, {"abcba", "abcbcba", 5},
	}
	for _, c := range cases {
		if got := longestCommonSubsequence(c.a, c.b); got != c.want {
			panic(fmt.Sprint(c.a, " ", c.b, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function longestCommonSubsequence(text1, text2) {
  const m = text1.length;
  const n = text2.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = text1[i - 1] === text2[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][n];
}

// --- tests ---
const cases = [
  ['abcde', 'ace', 3], ['abc', 'abc', 3], ['abc', 'def', 0], ['a', 'a', 1],
  ['bsbininm', 'jmjkbkjkv', 1], ['oxcpqrsvwf', 'shmtulqrypy', 2], ['abcba', 'abcbcba', 5],
];
for (const [a, b, want] of cases) {
  const got = longestCommonSubsequence(a, b);
  if (got !== want) throw new Error(`${a} ${b}: got ${got}`);
}
console.log('ok');
```

```python
def longest_common_subsequence(text1, text2):
    m, n = len(text1), len(text2)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if text1[i - 1] == text2[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[m][n]

# --- tests ---
CASES = [
    ("abcde", "ace", 3), ("abc", "abc", 3), ("abc", "def", 0), ("a", "a", 1),
    ("bsbininm", "jmjkbkjkv", 1), ("oxcpqrsvwf", "shmtulqrypy", 2), ("abcba", "abcbcba", 5),
]
for a, b, want in CASES:
    assert longest_common_subsequence(a, b) == want, (a, b)
print("ok")
```

```java
class Solution {
    int longestCommonSubsequence(String text1, String text2) {
        int m = text1.length(), n = text2.length();
        int[][] dp = new int[m + 1][n + 1];
        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (text1.charAt(i - 1) == text2.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1] + 1;
                else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
        return dp[m][n];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] cases = {
            {"abcde", "ace"}, {"abc", "abc"}, {"abc", "def"}, {"a", "a"},
            {"bsbininm", "jmjkbkjkv"}, {"oxcpqrsvwf", "shmtulqrypy"}, {"abcba", "abcbcba"},
        };
        int[] want = {3, 3, 0, 1, 1, 2, 5};
        for (int k = 0; k < cases.length; k++) {
            int got = new Solution().longestCommonSubsequence(cases[k][0], cases[k][1]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: each table cell compares one character from each string; if they match, it takes the diagonal cell plus one; if not, it takes the larger of the cell above, which drops a character of the first string, and the cell to the left, which drops one of the second](/diagrams/dsa/longest-common-subsequence.svg)

### Walkthrough on the example

`text1 = "abcde"` (rows), `text2 = "ace"` (columns). Matches are in bold; each one is the diagonal entry plus 1:

| | "" | a | c | e |
|---|---|---|---|---|
| "" | 0 | 0 | 0 | 0 |
| a | 0 | **1** | 1 | 1 |
| b | 0 | 1 | 1 | 1 |
| c | 0 | 1 | **2** | 2 |
| d | 0 | 1 | 2 | 2 |
| e | 0 | 1 | 2 | **3** |

The bottom-right entry is 3.

### Complexity

`m · n` entries, each O(1): O(m · n) time, a million steps at the limits. The table is O(m · n) space, a million integers.

## Approach 2: Keep one row

### Intuition

Each row reads only the row above it. So keep one row and overwrite it as you go. The one subtlety is the diagonal: by the time `dp[j]` is updated, `dp[j − 1]` already holds the **new** row's value, and the old one, needed for a match, is gone. Save it in a variable, `diag`, before overwriting.

Making the shorter string the columns reduces memory to O(min(m, n)).

### Algorithm

1. Make `text2` the shorter string (swap if needed). `dp = [0] * (n + 1)`.
2. For each character `a` of `text1`: set `diag = 0`. For `j` from 1 to `n`: save `above = dp[j]`; if `a == text2[j − 1]`, set `dp[j] = diag + 1`, else `dp[j] = max(dp[j], dp[j − 1])`; then `diag = above`.
3. Return `dp[n]`.


```go
package main

import "fmt"

func longestCommonSubsequence(text1, text2 string) int {
	if len(text2) > len(text1) {
		text1, text2 = text2, text1
	}
	n := len(text2)
	dp := make([]int, n+1)
	for i := 0; i < len(text1); i++ {
		diag := 0
		for j := 1; j <= n; j++ {
			above := dp[j]
			if text1[i] == text2[j-1] {
				dp[j] = diag + 1
			} else {
				dp[j] = max(dp[j], dp[j-1])
			}
			diag = above
		}
	}
	return dp[n]
}

// --- tests ---
func main() {
	cases := []struct {
		a, b string
		want int
	}{
		{"abcde", "ace", 3}, {"abc", "abc", 3}, {"abc", "def", 0}, {"a", "a", 1},
		{"bsbininm", "jmjkbkjkv", 1}, {"oxcpqrsvwf", "shmtulqrypy", 2}, {"abcba", "abcbcba", 5},
	}
	for _, c := range cases {
		if got := longestCommonSubsequence(c.a, c.b); got != c.want {
			panic(fmt.Sprint(c.a, " ", c.b, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function longestCommonSubsequence(text1, text2) {
  if (text2.length > text1.length) [text1, text2] = [text2, text1];
  const n = text2.length;
  const dp = new Array(n + 1).fill(0);
  for (const a of text1) {
    let diag = 0;
    for (let j = 1; j <= n; j++) {
      const above = dp[j];
      dp[j] = a === text2[j - 1] ? diag + 1 : Math.max(dp[j], dp[j - 1]);
      diag = above;
    }
  }
  return dp[n];
}

// --- tests ---
const cases = [
  ['abcde', 'ace', 3], ['abc', 'abc', 3], ['abc', 'def', 0], ['a', 'a', 1],
  ['bsbininm', 'jmjkbkjkv', 1], ['oxcpqrsvwf', 'shmtulqrypy', 2], ['abcba', 'abcbcba', 5],
];
for (const [a, b, want] of cases) {
  const got = longestCommonSubsequence(a, b);
  if (got !== want) throw new Error(`${a} ${b}: got ${got}`);
}
console.log('ok');
```

```python
def longest_common_subsequence(text1, text2):
    if len(text2) > len(text1):
        text1, text2 = text2, text1
    n = len(text2)
    dp = [0] * (n + 1)
    for a in text1:
        diag = 0
        for j in range(1, n + 1):
            above = dp[j]
            if a == text2[j - 1]:
                dp[j] = diag + 1
            else:
                dp[j] = max(dp[j], dp[j - 1])
            diag = above
    return dp[n]

# --- tests ---
CASES = [
    ("abcde", "ace", 3), ("abc", "abc", 3), ("abc", "def", 0), ("a", "a", 1),
    ("bsbininm", "jmjkbkjkv", 1), ("oxcpqrsvwf", "shmtulqrypy", 2), ("abcba", "abcbcba", 5),
]
for a, b, want in CASES:
    assert longest_common_subsequence(a, b) == want, (a, b)
print("ok")
```

```java
class Solution {
    int longestCommonSubsequence(String text1, String text2) {
        if (text2.length() > text1.length()) {
            String t = text1; text1 = text2; text2 = t;
        }
        int n = text2.length();
        int[] dp = new int[n + 1];
        for (int i = 0; i < text1.length(); i++) {
            int diag = 0;
            for (int j = 1; j <= n; j++) {
                int above = dp[j];
                if (text1.charAt(i) == text2.charAt(j - 1)) dp[j] = diag + 1;
                else dp[j] = Math.max(dp[j], dp[j - 1]);
                diag = above;
            }
        }
        return dp[n];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] cases = {
            {"abcde", "ace"}, {"abc", "abc"}, {"abc", "def"}, {"a", "a"},
            {"bsbininm", "jmjkbkjkv"}, {"oxcpqrsvwf", "shmtulqrypy"}, {"abcba", "abcbcba"},
        };
        int[] want = {3, 3, 0, 1, 1, 2, 5};
        for (int k = 0; k < cases.length; k++) {
            int got = new Solution().longestCommonSubsequence(cases[k][0], cases[k][1]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 make `text2` the shorter string, so the row is as short as possible. Line 5 is the single row, initially the empty-prefix row of zeros. Line 7 starts each new row with `diag = 0`, the value of the column-0 entry above-left. Line 9 saves the old value of `dp[j]` before it's overwritten; after this entry is done, line 14 makes it the next entry's diagonal. Line 11 is the match case using the old diagonal. Line 13 is the no-match case: `dp[j]` still holds the value from the row above, and `dp[j − 1]` the value just written to the left.

### Complexity

O(m · n) time, unchanged. O(min(m, n)) space: 1,001 integers instead of a million.

## Which one to use

Write the full table first, since it's the clearest and lets you rebuild the subsequence itself by walking back from the corner. Shrink it to one row when the interviewer asks about memory.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Full 2D table | O(m · n) | O(m · n) | the answer to give; rebuilding the sequence |
| One row with a saved diagonal | O(m · n) | O(min(m, n)) | memory-constrained follow-up |

## Questions interviewers ask

- **What does `dp[i][j]` mean?** The LCS length of the first `i` characters of one string and the first `j` of the other.
- **Why `max` of dropping one character when they don't match?** At least one of the two last characters isn't used; try both.
- **How do you recover the subsequence itself?** From the corner, step diagonally on a match, otherwise toward the larger neighbour.
- **How does edit distance differ?** Same table shape; it counts insertions, deletions and replacements instead of matches.
- **What's the space-saving trick?** Each row uses only the row above, so keep one row plus the saved diagonal.
