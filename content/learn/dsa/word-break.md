---
title: Word Break
summary: >-
  Decide whether a string can be split into words from a dictionary:
  recursion that tries every first word, made fast with a memo on the
  starting position, then a bottom-up table of which prefixes can be
  split.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Given a string `s` and a list of words `wordDict`, return `True` if `s` can be split into a sequence of one or more dictionary words, with nothing left over. Words may be reused.

- `"leetcode"` with `["leet", "code"]`: `"leet" + "code"`. `True`.
- `"applepenapple"` with `["apple", "pen"]`: `"apple" + "pen" + "apple"`. `True`; `"apple"` is used twice.
- `"catsandog"` with `["cats", "dog", "sand", "and", "cat"]`: `"cats" + "and"` leaves `"og"`, and `"cat" + "sand"` leaves `"og"` too. `False`.

### What the limits tell us

`s` has up to 300 characters, and there are up to 1,000 words of up to 20 characters each. The number of ways to split a string can be exponential: `"aaaa…a"` with the words `"a"` and `"aa"` has a Fibonacci number of splits. Any method that explores splits one by one needs to avoid repeating work.

### The key observation

Whether the rest of the string can be split depends only on **where the rest starts**, not on how you got there. In `"catsandog"`, both `"cats" + "and"` and `"cat" + "sand"` reach position 7, and from there the question "can `"og"` be split?" has one answer. So there are only `len(s) + 1` different questions: "can `s[i:]` be split?" for each `i`.

## Approach 1: Try every first word, with a memo

### Intuition

To split `s[i:]`, try each dictionary word that `s` starts with at position `i`, and ask the same question for the position just after it. The empty rest (`i == len(s)`) is a success. Store the answer for each position, so each is worked out once.

Without the memo, a string like `"aaa…ab"` with words `"a"`, `"aa"`, `"aaa"`, `"aaaa"` explores an exponential number of splits before failing. The tests include it.


```go
package main

import (
	"fmt"
	"strings"
)

func wordBreak(s string, wordDict []string) bool {
	memo := map[int]bool{}
	var can func(i int) bool
	can = func(i int) bool {
		if i == len(s) {
			return true
		}
		if v, ok := memo[i]; ok {
			return v
		}
		for _, w := range wordDict {
			if strings.HasPrefix(s[i:], w) && can(i+len(w)) {
				memo[i] = true
				return true
			}
		}
		memo[i] = false
		return false
	}
	return can(0)
}

// --- tests ---
func main() {
	cases := []struct {
		s    string
		dict []string
		want bool
	}{
		{"leetcode", []string{"leet", "code"}, true},
		{"applepenapple", []string{"apple", "pen"}, true},
		{"catsandog", []string{"cats", "dog", "sand", "and", "cat"}, false},
		{"a", []string{"b"}, false},
		{"aaaaaaa", []string{"aaaa", "aaa"}, true},
		{"cars", []string{"car", "ca", "rs"}, true},
		{strings.Repeat("a", 150) + "b", []string{"a", "aa", "aaa", "aaaa"}, false},
	}
	for _, c := range cases {
		if got := wordBreak(c.s, c.dict); got != c.want {
			panic(fmt.Sprint(c.s, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function wordBreak(s, wordDict) {
  const memo = new Map();
  const can = (i) => {
    if (i === s.length) return true;
    if (memo.has(i)) return memo.get(i);
    const ok = wordDict.some((w) => s.startsWith(w, i) && can(i + w.length));
    memo.set(i, ok);
    return ok;
  };
  return can(0);
}

// --- tests ---
const cases = [
  ['leetcode', ['leet', 'code'], true], ['applepenapple', ['apple', 'pen'], true],
  ['catsandog', ['cats', 'dog', 'sand', 'and', 'cat'], false], ['a', ['b'], false],
  ['aaaaaaa', ['aaaa', 'aaa'], true], ['cars', ['car', 'ca', 'rs'], true],
  ['a'.repeat(150) + 'b', ['a', 'aa', 'aaa', 'aaaa'], false],
];
for (const [s, dict, want] of cases) {
  const got = wordBreak(s, dict);
  if (got !== want) throw new Error(`${s}: got ${got}`);
}
console.log('ok');
```

```python
from functools import cache


def word_break(s, word_dict):
    @cache
    def can(i):
        if i == len(s):
            return True
        return any(s.startswith(w, i) and can(i + len(w)) for w in word_dict)

    return can(0)

# --- tests ---
CASES = [
    ("leetcode", ["leet", "code"], True), ("applepenapple", ["apple", "pen"], True),
    ("catsandog", ["cats", "dog", "sand", "and", "cat"], False), ("a", ["b"], False),
    ("aaaaaaa", ["aaaa", "aaa"], True), ("cars", ["car", "ca", "rs"], True),
    ("a" * 150 + "b", ["a", "aa", "aaa", "aaaa"], False),
]
for s, d, want in CASES:
    assert word_break(s, d) == want, s
print("ok")
```

```java
import java.util.List;

class Solution {
    private String s;
    private List<String> dict;
    private Boolean[] memo;

    boolean wordBreak(String s, List<String> wordDict) {
        this.s = s;
        dict = wordDict;
        memo = new Boolean[s.length() + 1];
        return can(0);
    }

    private boolean can(int i) {
        if (i == s.length()) return true;
        if (memo[i] != null) return memo[i];
        for (String w : dict) {
            if (s.startsWith(w, i) && can(i + w.length())) return memo[i] = true;
        }
        return memo[i] = false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {"leetcode", List.of("leet", "code"), true}, {"applepenapple", List.of("apple", "pen"), true},
            {"catsandog", List.of("cats", "dog", "sand", "and", "cat"), false}, {"a", List.of("b"), false},
            {"aaaaaaa", List.of("aaaa", "aaa"), true}, {"cars", List.of("car", "ca", "rs"), true},
            {"a".repeat(150) + "b", List.of("a", "aa", "aaa", "aaaa"), false},
        };
        for (Object[] c : cases) {
            @SuppressWarnings("unchecked")
            List<String> dict = (List<String>) c[1];
            boolean got = new Solution().wordBreak((String) c[0], dict);
            if (got != (boolean) c[2]) throw new RuntimeException(c[0] + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each of the `n + 1` positions is answered once, trying each of the `k` words and comparing up to `L` characters: O(n · k · L) time, about 6 million character checks at the limits. The memo and recursion depth are O(n).

## Approach 2: Bottom-up over prefixes

### Intuition

Turn it around and ask about prefixes: `ok[i]` is `True` if the first `i` characters, `s[:i]`, can be split. The empty prefix can (`ok[0] = True`). For each end position `i`, look back: `ok[i]` is `True` if some earlier `j` has `ok[j]` and `s[j:i]` is a dictionary word.

Two details make the look-back cheap. Put the words in a **set**, so checking `s[j:i]` is one hash lookup. And only look back as far as the **longest word**: a piece longer than that can't be a word.

### Algorithm

1. `words = set(wordDict)`, `longest = max word length`.
2. `ok = [True] + [False] * n`.
3. For `i` from 1 to `n`, for `j` from `i − 1` down to `max(0, i − longest)`: if `ok[j]` and `s[j:i]` is in `words`, set `ok[i] = True` and stop looking.
4. Return `ok[n]`.


```go
package main

import (
	"fmt"
	"strings"
)

func wordBreak(s string, wordDict []string) bool {
	words := map[string]bool{}
	longest := 0
	for _, w := range wordDict {
		words[w] = true
		longest = max(longest, len(w))
	}
	n := len(s)
	ok := make([]bool, n+1)
	ok[0] = true
	for i := 1; i <= n; i++ {
		for j := i - 1; j >= max(0, i-longest); j-- {
			if ok[j] && words[s[j:i]] {
				ok[i] = true
				break
			}
		}
	}
	return ok[n]
}

// --- tests ---
func main() {
	cases := []struct {
		s    string
		dict []string
		want bool
	}{
		{"leetcode", []string{"leet", "code"}, true},
		{"applepenapple", []string{"apple", "pen"}, true},
		{"catsandog", []string{"cats", "dog", "sand", "and", "cat"}, false},
		{"a", []string{"b"}, false},
		{"aaaaaaa", []string{"aaaa", "aaa"}, true},
		{"cars", []string{"car", "ca", "rs"}, true},
		{strings.Repeat("a", 150) + "b", []string{"a", "aa", "aaa", "aaaa"}, false},
	}
	for _, c := range cases {
		if got := wordBreak(c.s, c.dict); got != c.want {
			panic(fmt.Sprint(c.s, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function wordBreak(s, wordDict) {
  const words = new Set(wordDict);
  const longest = Math.max(...wordDict.map((w) => w.length));
  const n = s.length;
  const ok = new Array(n + 1).fill(false);
  ok[0] = true;
  for (let i = 1; i <= n; i++) {
    for (let j = i - 1; j >= Math.max(0, i - longest); j--) {
      if (ok[j] && words.has(s.slice(j, i))) {
        ok[i] = true;
        break;
      }
    }
  }
  return ok[n];
}

// --- tests ---
const cases = [
  ['leetcode', ['leet', 'code'], true], ['applepenapple', ['apple', 'pen'], true],
  ['catsandog', ['cats', 'dog', 'sand', 'and', 'cat'], false], ['a', ['b'], false],
  ['aaaaaaa', ['aaaa', 'aaa'], true], ['cars', ['car', 'ca', 'rs'], true],
  ['a'.repeat(150) + 'b', ['a', 'aa', 'aaa', 'aaaa'], false],
];
for (const [s, dict, want] of cases) {
  const got = wordBreak(s, dict);
  if (got !== want) throw new Error(`${s}: got ${got}`);
}
console.log('ok');
```

```python
def word_break(s, word_dict):
    words = set(word_dict)
    longest = max(map(len, word_dict))
    n = len(s)
    ok = [True] + [False] * n
    for i in range(1, n + 1):
        for j in range(i - 1, max(0, i - longest) - 1, -1):
            if ok[j] and s[j:i] in words:
                ok[i] = True
                break
    return ok[n]

# --- tests ---
CASES = [
    ("leetcode", ["leet", "code"], True), ("applepenapple", ["apple", "pen"], True),
    ("catsandog", ["cats", "dog", "sand", "and", "cat"], False), ("a", ["b"], False),
    ("aaaaaaa", ["aaaa", "aaa"], True), ("cars", ["car", "ca", "rs"], True),
    ("a" * 150 + "b", ["a", "aa", "aaa", "aaaa"], False),
]
for s, d, want in CASES:
    assert word_break(s, d) == want, s
print("ok")
```

```java
import java.util.HashSet;
import java.util.List;
import java.util.Set;

class Solution {
    boolean wordBreak(String s, List<String> wordDict) {
        Set<String> words = new HashSet<>(wordDict);
        int longest = 0;
        for (String w : wordDict) longest = Math.max(longest, w.length());
        int n = s.length();
        boolean[] ok = new boolean[n + 1];
        ok[0] = true;
        for (int i = 1; i <= n; i++) {
            for (int j = i - 1; j >= Math.max(0, i - longest); j--) {
                if (ok[j] && words.contains(s.substring(j, i))) {
                    ok[i] = true;
                    break;
                }
            }
        }
        return ok[n];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {"leetcode", List.of("leet", "code"), true}, {"applepenapple", List.of("apple", "pen"), true},
            {"catsandog", List.of("cats", "dog", "sand", "and", "cat"), false}, {"a", List.of("b"), false},
            {"aaaaaaa", List.of("aaaa", "aaa"), true}, {"cars", List.of("car", "ca", "rs"), true},
            {"a".repeat(150) + "b", List.of("a", "aa", "aaa", "aaaa"), false},
        };
        for (Object[] c : cases) {
            @SuppressWarnings("unchecked")
            List<String> dict = (List<String>) c[1];
            boolean got = new Solution().wordBreak((String) c[0], dict);
            if (got != (boolean) c[2]) throw new RuntimeException(c[0] + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Graph: in catsandog, the start can reach position 3 with cat or 4 with cats; both reach position 7, with sand or and; from 7 the rest, og, is not a word, and dog would need position 6, which is unreachable, so position 9 is never reached and the answer is False](/diagrams/dsa/word-break.svg)

### Walkthrough on the example

`s = "catsandog"`, words `cats, dog, sand, and, cat`. Positions where a split can end:

| `i` | Prefix | A word ending here, from a reachable `j` | `ok[i]` |
|---|---|---|---|
| 0 | "" | (start) | True |
| 3 | cat | `cat` from 0 | True |
| 4 | cats | `cats` from 0 | True |
| 7 | catsand | `sand` from 3, or `and` from 4 | True |
| 9 | catsandog | would need `og` from 7 or `dog` from 6; `ok[6]` is False | **False** |

Every other `i` is False. The answer is `ok[9]`: `False`.

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 build the word set and find the longest word. Line 5 marks only the empty prefix as splittable. Line 7 looks back at most `longest` characters, nearest first. Line 8 needs both halves: a splittable prefix ending at `j`, and a word from `j` to `i`. Line 10 stops at the first way found; one is enough.

### Complexity

`n` end positions, each looking back up to `L` positions (the longest word), and each check slices and hashes a piece of up to `L` characters: O(n · L²) time, about 120,000 character operations at the limits. O(n + total dictionary size) space for the table and the set.

## Which one to use

The bottom-up table, with the word set and the longest-word limit. The memoized version is a good way to discover the solution; say that the memo key is the start position, and why that's enough.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Try every split, no memo | exponential | O(n) | nothing |
| First word + memo on position | O(n · k · L) | O(n) | discovering the rule |
| Bottom-up over prefixes | O(n · L²) | O(n + dictionary) | the answer to give |

## Questions interviewers ask

- **What's the state, and why is it enough?** The start (or end) position; how you reached it doesn't affect what's left.
- **Why limit the look-back to the longest word?** Longer pieces can't be words, so checking them is wasted work.
- **How would you return every possible sentence (Word Break II)?** Memoize the list of sentences for each start position; output can be exponential.
- **How could a trie help?** Walk the trie from each position to find every word starting there in one pass.
- **Is this like Coin Change?** Yes: words are the coins, and the string is the amount to make exactly.
