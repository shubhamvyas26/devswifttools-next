---
title: Valid Anagram
summary: >-
  Decide whether two words use exactly the same letters, two ways, by sorting
  the letters or by counting them in a hash map.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

An anagram is a word made by rearranging the letters of another word, using every letter exactly once. "listen" and "silent" are anagrams: both have one each of e, i, l, n, s and t. "rat" and "car" are not, because "rat" has a t and "car" has a c.

You are given two strings, `s` and `t`. Return `True` if `t` is an anagram of `s`, and `False` if it isn't. Take `s = "anagram"` and `t = "nagaram"`. Both have three a's, one g, one m, one n and one r, so the answer is `True`.

The counts have to match, not only the letters. "aacc" and "ccac" use the same two letters, but the first has two a's and the second has one, so they are not anagrams.

### What the limits tell us

Each string has between 1 and 50,000 letters. Comparing every letter of one word with every letter of the other could take 50,000 × 50,000 = 2.5 billion steps, which is too slow, so we want something close to one pass over each word.

Both strings use only lowercase English letters, a to z. That means there are only 26 different letters a word can contain, however long it is. This fact decides how much memory the second approach needs.

## Approach 1: Sort the letters

### Intuition

Imagine each word is a pile of letter tiles from a word game. Two piles in a jumble are hard to compare. So put each pile in alphabetical order, the a's first, then the b's, and so on. Now lay the two sorted rows side by side. If the words are anagrams, the rows are identical, tile for tile. If they aren't, the rows differ somewhere.

Sorting throws away the one thing anagrams are allowed to differ in, the order of the letters, and keeps everything that has to match, which letters there are and how many of each.

### Algorithm

1. If the two strings have different lengths, return `False`.
2. Sort the letters of `s` into alphabetical order.
3. Sort the letters of `t` the same way.
4. Return whether the two sorted results are equal.


```go
package main

import (
	"bytes"
	"fmt"
	"sort"
)

func isAnagram(s, t string) bool {
	if len(s) != len(t) {
		return false
	}
	a, b := []byte(s), []byte(t)
	sort.Slice(a, func(i, j int) bool { return a[i] < a[j] })
	sort.Slice(b, func(i, j int) bool { return b[i] < b[j] })
	return bytes.Equal(a, b)
}

// --- tests ---
func main() {
	in := [][2]string{{"anagram", "nagaram"}, {"rat", "car"}, {"a", "a"}, {"ab", "a"}, {"aacc", "ccac"}, {"listen", "silent"}}
	want := []bool{true, false, true, false, false, true}
	for k := range in {
		if got := isAnagram(in[k][0], in[k][1]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function isAnagram(s, t) {
  if (s.length !== t.length) {
    return false;
  }
  const a = [...s].sort().join('');
  const b = [...t].sort().join('');
  return a === b;
}

// --- tests ---
const cases = [
  ['anagram', 'nagaram', true],
  ['rat', 'car', false],
  ['a', 'a', true],
  ['ab', 'a', false],
  ['aacc', 'ccac', false],
  ['listen', 'silent', true],
];
for (const [s, t, want] of cases) {
  const got = isAnagram(s, t);
  if (got !== want) throw new Error(`${s}, ${t}: got ${got}`);
}
console.log('ok');
```

```python
def is_anagram(s, t):
    if len(s) != len(t):
        return False
    a = sorted(s)
    b = sorted(t)
    return a == b

# --- tests ---
CASES = [
    ("anagram", "nagaram", True),
    ("rat", "car", False),
    ("a", "a", True),
    ("ab", "a", False),
    ("aacc", "ccac", False),
    ("listen", "silent", True),
]
for s, t, want in CASES:
    assert is_anagram(s, t) == want, (s, t, want)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) {
            return false;
        }
        char[] a = s.toCharArray();
        char[] b = t.toCharArray();
        Arrays.sort(a);
        Arrays.sort(b);
        return Arrays.equals(a, b);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"anagram", "nagaram"}, {"rat", "car"}, {"a", "a"}, {"ab", "a"}, {"aacc", "ccac"}, {"listen", "silent"}};
        boolean[] want = {true, false, true, false, false, true};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isAnagram(in[k][0], in[k][1]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `s = "anagram"` and `t = "nagaram"`. Both have 7 letters, so the length check passes.

Sorting the letters of "anagram" gives a, a, a, g, m, n, r. Sorting the letters of "nagaram" gives the same row: a, a, a, g, m, n, r. The two rows are equal at every position, so we return `True`.

| Position | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| sorted `s` | a | a | a | g | m | n | r |
| sorted `t` | a | a | a | g | m | n | r |

For "rat" and "car", the sorted rows would be a, r, t and a, c, r. They differ at position 1, so the answer would be `False`.

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 return `False` straight away if the lengths differ. Words of different lengths can't be anagrams, and checking the length takes one step, so there is no reason to sort anything.

Line 4 sorts the letters of `s`. `sorted(s)` takes a string and gives back a new list of its letters in order, so `sorted("anagram")` is `['a', 'a', 'a', 'g', 'm', 'n', 'r']`. Line 5 does the same for `t`.

Line 6 compares the two lists. `==` on two lists checks that they have the same length and the same item at every position, so it is a letter-by-letter comparison done for us.

The other languages follow the same steps, but each has to turn the string into something it can sort. Strings can't be changed in Java, JavaScript and Go, so the code copies the letters out first: Java with `toCharArray()`, JavaScript by spreading the string into a list with `[...s]` and Go by converting it to a byte slice with `[]byte(s)`.

### Why it's correct

Sorting a word lists the same letters, each as many times as it appears, in a fixed order. If two words are anagrams, they have the same letters with the same counts, so their sorted lists are the same. If they are not anagrams, some letter appears a different number of times in each, so the sorted lists differ at least in the length of that letter's run. Equal sorted lists therefore mean anagrams, and different ones mean not.

### Edge cases

Two one-letter words, like "a" and "a", sort to themselves and compare equal. Words of different lengths, like "ab" and "a", stop at the length check.

"aacc" and "ccac" have the same length and the same set of letters, but they sort to a, a, c, c and a, c, c, c, which differ at position 1. Sorting compares counts, not just which letters appear.

### Complexity

Let `n` be the length of each string (after the length check, they are the same). Sorting `n` letters takes O(n log n) time, where log n is roughly how many times you can halve `n` before reaching 1, and the final comparison takes O(n). So the time is O(n log n). For 50,000 letters, log₂ 50,000 is about 16, so each sort makes roughly 800,000 comparisons.

The extra space is O(n), because every version shown here builds sorted copies of both words.

Sorting does more than this question needs. It puts every letter in its exact place, when we only care how many of each letter there are. The next approach counts directly and drops the log n.

## Approach 2: Count the letters

### Intuition

Go back to the tiles. Instead of sorting, take a sheet of paper and make a tally for the first word: three marks next to a, one next to g, and so on. Then go through the second word and cross off one mark for each of its letters. If you ever need to cross off a mark that isn't there, the second word has a letter the first one ran out of. If every letter of the second word finds a mark, and the two words were the same length, every mark gets crossed off and the words are anagrams.

The tally sheet in code is a hash map, a structure that stores pairs of a key and a value and finds the value for a key quickly without searching. Here the key is a letter and the value is how many of that letter are still unused. [Hash maps and sets](/learn/dsa/hash-maps-and-sets) explains how a hash map works and walks through counting words with one.

### Algorithm

1. If the two strings have different lengths, return `False`.
2. Go through `s` and, for each letter, add 1 to its count in the map.
3. Go through `t`. For each letter, if its count is 0 or the letter isn't in the map, return `False`. Otherwise take 1 away from its count.
4. If every letter of `t` was matched, return `True`.


```go
package main

import "fmt"

func isAnagram(s, t string) bool {
	if len(s) != len(t) {
		return false
	}
	count := map[byte]int{}
	for i := 0; i < len(s); i++ {
		c := s[i]
		count[c]++
	}
	for j := 0; j < len(t); j++ {
		c := t[j]
		if count[c] == 0 {
			return false
		}
		count[c]--
	}
	return true
}

// --- tests ---
func main() {
	in := [][2]string{{"anagram", "nagaram"}, {"rat", "car"}, {"a", "a"}, {"ab", "a"}, {"aacc", "ccac"}, {"listen", "silent"}}
	want := []bool{true, false, true, false, false, true}
	for k := range in {
		if got := isAnagram(in[k][0], in[k][1]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function isAnagram(s, t) {
  if (s.length !== t.length) {
    return false;
  }
  const count = new Map();
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    count.set(c, (count.get(c) ?? 0) + 1);
  }
  for (let j = 0; j < t.length; j++) {
    const c = t[j];
    if ((count.get(c) ?? 0) === 0) {
      return false;
    }
    count.set(c, count.get(c) - 1);
  }
  return true;
}

// --- tests ---
const cases = [
  ['anagram', 'nagaram', true],
  ['rat', 'car', false],
  ['a', 'a', true],
  ['ab', 'a', false],
  ['aacc', 'ccac', false],
  ['listen', 'silent', true],
];
for (const [s, t, want] of cases) {
  const got = isAnagram(s, t);
  if (got !== want) throw new Error(`${s}, ${t}: got ${got}`);
}
console.log('ok');
```

```python
def is_anagram(s, t):
    if len(s) != len(t):
        return False
    count = {}
    for i in range(len(s)):
        c = s[i]
        count[c] = count.get(c, 0) + 1
    for j in range(len(t)):
        c = t[j]
        if count.get(c, 0) == 0:
            return False
        count[c] -= 1
    return True

# --- tests ---
CASES = [
    ("anagram", "nagaram", True),
    ("rat", "car", False),
    ("a", "a", True),
    ("ab", "a", False),
    ("aacc", "ccac", False),
    ("listen", "silent", True),
]
for s, t, want in CASES:
    assert is_anagram(s, t) == want, (s, t, want)
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

class Solution {
    boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) {
            return false;
        }
        Map<Character, Integer> count = new HashMap<>();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            count.put(c, count.getOrDefault(c, 0) + 1);
        }
        for (int j = 0; j < t.length(); j++) {
            char c = t.charAt(j);
            if (count.getOrDefault(c, 0) == 0) {
                return false;
            }
            count.put(c, count.get(c) - 1);
        }
        return true;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"anagram", "nagaram"}, {"rat", "car"}, {"a", "a"}, {"ab", "a"}, {"aacc", "ccac"}, {"listen", "silent"}};
        boolean[] want = {true, false, true, false, false, true};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isAnagram(in[k][0], in[k][1]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: counting anagram gives a 3, n 1, g 1, r 1, m 1; reading nagaram subtracts one per letter and every count reaches 0, so the answer is True; counting rat gives r 1, a 1, t 1, and the first letter of car, c, has no count, so the answer is False](/diagrams/dsa/valid-anagram.svg)

### Walkthrough on the example

We start with `s = "anagram"` and `t = "nagaram"`. Both have 7 letters.

Counting the letters of "anagram" gives a: 3, n: 1, g: 1, r: 1, m: 1. The three a's are counted one at a time, at positions 0, 2 and 4.

Now we read "nagaram". The first letter is n. Its count is 1, so it is matched and drops to 0. Next is a, whose count drops from 3 to 2. Then g drops from 1 to 0, a from 2 to 1, r from 1 to 0, a from 1 to 0 and m from 1 to 0. No count was ever 0 when we needed it, so we return `True`.

| `j` | Letter of `t` | Count before | Count after |
|---|---|---|---|
| 0 | n | 1 | 0 |
| 1 | a | 3 | 2 |
| 2 | g | 1 | 0 |
| 3 | a | 2 | 1 |
| 4 | r | 1 | 0 |
| 5 | a | 1 | 0 |
| 6 | m | 1 | 0 |

For "rat" and "car", the counts after reading "rat" would be r: 1, a: 1, t: 1. The first letter of "car" is c, which has no count at all, so the code would return `False` right there.

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 check the lengths. In this approach the check is not only a shortcut, it is needed for the answer to be right. The second loop only checks that every letter of `t` can be matched. Without the length check, `s = "ab"` and `t = "a"` would pass: the a is matched, the loop ends and the code returns `True`, even though the b in `s` was never used. When the lengths are equal, matching all of `t` uses up exactly as many letters as `s` has, so none can be left over.

Line 4 creates the empty map.

Lines 5 to 7 count the letters of `s`. Line 5 moves `i` along the positions of `s`, and line 6 reads the letter there into `c`. On line 7, `count.get(c, 0)` reads the count for `c`, or 0 if `c` isn't in the map yet, and the line stores that number plus 1.

Lines 8 and 9 do the same walk over `t`, with `j` as the position. Line 10 asks whether `s` still has an unused copy of this letter. A count of 0, or a letter that was never counted, means it doesn't, so line 11 returns `False`.

Line 12 uses up one copy by taking 1 away from the count.

Line 13 is reached only if every letter of `t` found a copy, so the words are anagrams.

The other languages follow the same steps. Java uses `getOrDefault(c, 0)` and JavaScript `count.get(c) ?? 0` for "the count, or 0 if there isn't one". In Go, `count[c]++` creates a count of 0 the first time it meets a new letter and then adds 1. In Go, reading a missing key gives 0, so `count[c] == 0` covers both cases.

### Why it's correct

After the first loop, the map holds exactly how many times each letter appears in `s`. In the second loop, each letter of `t` uses up one copy from `s`, and the code returns `False` the moment `t` needs a copy that isn't there. So if the loop finishes, every letter of `t` was matched with its own letter of `s`, and no letter of `s` was used twice. That pairs all `n` letters of `t` with `n` different letters of `s`. Since `s` has exactly `n` letters, all of them were used, so the two words have the same letters with the same counts.

If the words are anagrams, every letter of `t` always finds a copy, because `s` has as many of that letter as `t` does. So the code never returns `False` and reaches line 13.

### Edge cases

"aacc" and "ccac" have the same length. Counting "aacc" gives a: 2, c: 2. Reading "ccac" uses up c, c, a, and then the last c finds a count of 0, so the code returns `False`.

A letter in `t` that never appears in `s`, like the c in "car", has no entry in the map. `count.get(c, 0)` treats it as 0, so it is caught the same way.

### Complexity

Let `n` be the length of each string. The code reads each letter of `s` once and each letter of `t` once, and each map read or update takes O(1) time on average. So the time is O(n). For 50,000 letters that is 100,000 map updates.

The extra space is O(1), meaning it doesn't grow with the length of the words. That is because the map has at most one entry per different letter, and there are only 26 lowercase letters, so the map never holds more than 26 entries, whether the words have 7 letters or 50,000.

This is as fast as the problem allows. Any method has to read every letter of both words, because changing even one letter can turn an anagram into a non-anagram. So O(n) time can't be beaten.

Since there are only 26 letters, you could also use a list of 26 counters instead of a map, with a in slot 0, b in slot 1 and so on. It does the same job a little faster in practice, because finding a slot needs no hashing. [Group Anagrams](/learn/dsa/group-anagrams), later in this chapter, uses exactly such a list of 26 counts as a label for each word. The map has a different strength: it works for any characters, not only a to z, which matters if an interviewer asks about text in other languages or with emoji. Then reading by position needs care. In Python, `s[i]` is a whole Unicode code point, the number Unicode gives each character. In Java and JavaScript, `s.charAt(i)` and `s[i]` give one 16-bit piece of the text. In Go, `s[i]` gives one byte. Some code points, including many emoji, take two or more of those pieces. Those versions would have to read code points instead, for example with Go's `range` or JavaScript's `for...of`. Even then, one emoji you see on screen can be several code points joined together, so "same letters" needs a clear definition before you start.

## Which one to use

Counting is the answer to give. It reads each letter once and needs a map of at most 26 entries. Sorting is the quicker one to write if you are short of time, and it shows the general idea that sorting removes order so that two things can be compared directly.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Sort the letters | O(n log n) | O(n) | a short, clear first answer |
| Count the letters | O(n) | O(1), at most 26 entries | the answer to give |

## Questions interviewers ask

- **What's the optimal approach?** Count letters with a map or a 26-slot array: O(n) time.
- **Why check lengths first?** Different lengths can never be anagrams, and it lets one pass decide.
- **What about Unicode input?** Use a map keyed by code point (or grapheme), not a 26-slot array.
- **Sorting or counting?** Sorting is O(n log n) and simple; counting is O(n).
- **How would you find all anagrams of p in s?** A sliding window of length |p| with letter counts.
