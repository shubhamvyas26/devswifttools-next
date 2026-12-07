---
title: Longest Common Prefix
summary: >-
  Find the longest run of letters that every word in a list starts with, three
  ways, from a finger sliding down a column to divide and conquer.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

A prefix is the beginning of a word. "Un" is a prefix of "undo", and "fl" is a prefix of "flower". A whole word also counts as a prefix of itself, and the empty string, the one with no letters at all, is a prefix of every word.

You are given a list of words. Your job is to find the longest prefix that all of them share. Take `["flower", "flow", "flight"]`. All three start with "f". All three also start with "fl". But "flower" and "flow" go on with "o" while "flight" goes on with "i", so "flo" is not shared. The answer is `"fl"`.

Sometimes the words share nothing. In `["dog", "racecar", "car"]` the first letters are already different, so the answer is the empty string `""`. Returning an empty string is a normal answer here, not an error.

### What the limits tell us

The list holds between 1 and 200 words. Because there is always at least one word, we can safely look at the first word without checking whether the list is empty.

Each word has between 0 and 200 letters. A length of 0 means a word can be empty. If any word is empty, the answer must be empty too, and the code has to handle that without reading a letter that isn't there.

The words use only lowercase English letters. We never have to think about capital letters or accents, so comparing two letters is a plain equality check.

The largest input is 200 words of 200 letters, which is 40,000 letters in total. Even a method that reads every letter a few times finishes instantly, so here the goal is clear, correct code more than raw speed.

## Approach 1: Vertical scan

### Intuition

Imagine you write each word on its own strip of paper and stack the strips neatly, one under another, with their left edges lined up. Now the first letters of all the words sit in one column, the second letters in the next column, and so on.

Put your finger on the first column and slide it down. If every strip shows the same letter, that letter belongs to the answer. Move your finger one column to the right and do it again. The moment you reach a column where one strip shows a different letter, or a strip has ended and shows nothing, you stop. Everything to the left of your finger is the longest common prefix.

The code just does what your finger did. It uses the first word as a ruler, because the answer can never go past the end of any word, including the first one. For each position along the ruler, it checks that same position in every other word.

### Algorithm

1. Take the first word as the ruler.
2. For each position `i` in the ruler, from left to right, read the ruler's letter `c` at that position.
3. Check every other word. If a word has no letter at position `i` (it is too short), or its letter there is not `c`, return the ruler's first `i` letters.
4. If every position of the ruler matched in every word, return the whole ruler.


```go
package main

import "fmt"

func longestCommonPrefix(strs []string) string {
	first := strs[0]
	for i := 0; i < len(first); i++ {
		c := first[i]
		for _, word := range strs[1:] {
			if i == len(word) || word[i] != c {
				return first[:i]
			}
		}
	}
	return first
}

// --- tests ---
func main() {
	in := [][]string{{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}}
	want := []string{"fl", "alone", "", "", "test", "a"}
	for k := range in {
		if got := longestCommonPrefix(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %q", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function longestCommonPrefix(strs) {
  const first = strs[0];
  for (let i = 0; i < first.length; i++) {
    const c = first[i];
    for (let j = 1; j < strs.length; j++) {
      const word = strs[j];
      if (i === word.length || word[i] !== c) {
        return first.slice(0, i);
      }
    }
  }
  return first;
}

// --- tests ---
const cases = [
  [['flower', 'flow', 'flight'], 'fl'],
  [['alone'], 'alone'],
  [['flower', '', 'flight'], ''],
  [['dog', 'racecar', 'car'], ''],
  [['test', 'test', 'test'], 'test'],
  [['ab', 'a'], 'a'],
];
for (const [strs, want] of cases) {
  const got = longestCommonPrefix(strs);
  if (got !== want) throw new Error(`${JSON.stringify(strs)}: got ${got}`);
}
console.log('ok');
```

```python
def longest_common_prefix(strs):
    first = strs[0]
    for i in range(len(first)):
        c = first[i]
        for j in range(1, len(strs)):
            word = strs[j]
            if i == len(word) or word[i] != c:
                return first[:i]
    return first

# --- tests ---
CASES = [
    (["flower", "flow", "flight"], "fl"),
    (["alone"], "alone"),
    (["flower", "", "flight"], ""),
    (["dog", "racecar", "car"], ""),
    (["test", "test", "test"], "test"),
    (["ab", "a"], "a"),
]
for strs, want in CASES:
    assert longest_common_prefix(strs) == want, (strs, want)
print("ok")
```

```java
class Solution {
    String longestCommonPrefix(String[] strs) {
        String first = strs[0];
        for (int i = 0; i < first.length(); i++) {
            char c = first.charAt(i);
            for (int j = 1; j < strs.length; j++) {
                String word = strs[j];
                if (i == word.length() || word.charAt(i) != c) {
                    return first.substring(0, i);
                }
            }
        }
        return first;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}};
        String[] want = {"fl", "alone", "", "", "test", "a"};
        for (int k = 0; k < in.length; k++) {
            String got = new Solution().longestCommonPrefix(in[k]);
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `strs = ["flower", "flow", "flight"]`. The ruler is "flower".

At column 0 the ruler's letter is "f". We look at "flow": its letter in column 0 is "f", a match. We look at "flight": also "f". No words are left to check, so column 0 is shared.

At column 1 the ruler's letter is "l". "flow" has "l" there and so does "flight". Column 1 is shared too.

At column 2 the ruler's letter is "o". "flow" has "o", a match. Then "flight" has "i". That is a mismatch, so we stop right away and return the ruler's first 2 letters, "fl". The last three letters of "flower" are never looked at.

| `i` | `c` | "flow" | "flight" | Result |
|---|---|---|---|---|
| 0 | f | f | f | shared |
| 1 | l | l | l | shared |
| 2 | o | o | i | stop, "fl" |

In total the scan made 6 letter checks, two per column.

### How the code works

Line numbers are from the Python tab.

Line 2 picks the first word as the ruler. Any word would do, because the answer is a prefix of every word, but the first one is always there.

Line 3 walks across the ruler one position at a time. The answer is a prefix of the first word, so it can never be longer than the first word, and that is why the loop can stop after the ruler's last letter.

Line 4 saves the ruler's letter at this position in `c`, so the inner loop compares against one stored letter instead of looking it up again for every word.

Line 5 counts `j` from 1 up to the last position in the list, so it visits every word except the first. Comparing the ruler with itself would always match, so we skip it. Line 6 picks up the word at position `j`. We use positions here instead of `strs[1:]`, because `strs[1:]` would build a new copy of the list for every column.

Line 7 decides whether the column still holds, and the order of its two checks matters. `i == len(word)` asks whether this word has already run out of letters. Only if it hasn't does Python go on to read `word[i]` and compare it with `c`. If the checks were the other way round, a short word like "ab" checked at position 2 would make the program crash with an index error, the error Python raises when you ask for a position that a word or list doesn't have. Python stops reading an `or` as soon as one side is true, which is what keeps the second check safe.

Line 8 returns `first[:i]`, the ruler's letters before position `i`. Position `i` is the column that broke, so it is left out.

Line 9 is reached only when the loop on line 3 finished without returning. That means every column of the ruler matched in every word, so the whole first word is the answer.

The other three languages follow the same steps. Java uses `charAt(i)` and `substring(0, i)`, JavaScript uses `slice(0, i)` and Go slices with `first[:i]`. Each keeps the length check before the letter check for the same reason.

### Why it's correct

The answer is shared by every word, so it is shared by the first word too. That means the answer is always some starting piece of the ruler: its first 0 letters, its first 1 letter, its first 2 letters, and so on. We only need to find how far along the ruler we can go.

We move along the ruler one column at a time and only move on after every word has passed that column. So when we stop at column `i`, columns 0 to `i - 1` are shared by every word, and column `i` is not shared because some word disagrees or has ended there. No longer prefix can work, because any longer prefix would include column `i`. The ruler's first `i` letters are therefore the longest common prefix.

### Edge cases

With a single word, the inner loop has nothing to check, so every column passes and the code returns the word itself. That is right: a word shares all of itself with itself.

If some word is empty, as in `["flower", "", "flight"]`, the empty word fails the length check at column 0, and the code returns `""`.

If the first word is empty, the loop on line 3 runs zero times and line 9 returns the empty first word, which is the right answer.

If the first word is longer than another word, as in `["ab", "a"]`, the shorter word runs out at column 1, the length check catches it, and the answer is "a".

If the first letters already differ, as in `["dog", "racecar", "car"]`, the very first comparison fails and the answer is `""`. If all the words are the same, as in `["test", "test", "test"]`, every column passes and the whole word comes back.

### Complexity

Let `n` be the number of words and `m` the length of the shortest word. The scan can never pass column `m`, because the shortest word runs out there, and at each column it checks up to `n - 1` words. So the time is O(n · m). O, read "big O", describes how the work grows as the input grows, so O(n · m) means the work grows in step with the number of words times the length of the shortest one. In plain words, it reads each letter of the shared part once per word, and nothing more. For the largest input, 200 words of 200 letters, that is at most 40,000 letter checks.

The extra space is O(1), meaning it stays the same however big the input gets. Apart from the answer, which we have to build anyway, the code keeps only two positions, one letter and a reference to the current word.

This is already as fast as the problem allows. Think about the worst case, where every word is the same. To be sure the answer is the whole word, any method has to look at every letter of every word at least once, which is n · m letters. So the two approaches that follow are not faster. They are here because each one teaches an idea you will use on harder problems: sorting brings similar things next to each other, and divide and conquer splits a big job into two smaller copies of itself.

## Approach 2: Sort, then compare two words

### Intuition

Think of how words are laid out in a dictionary. All the words that start with "fl" sit together in one block: "flag", "flame", "flight", "flow", "flower". A word that doesn't start with "fl", like "fog", can't sneak into the middle of that block, because dictionary order puts it either before the block or after it.

So if we sort our words into dictionary order, the first word and the last word are the two that share the least at the start. Every other word sits between them. Whatever prefix the first and the last word share, every word in between must share it too, or it couldn't sit between them. That means we only need to compare two words, the first and the last, instead of all of them.

### Algorithm

1. Sort the words into dictionary order.
2. Take the first word and the last word of the sorted list.
3. Count how many letters at the start of these two words are equal, stopping at the first difference or when either word ends.
4. Return that many letters of the first word.


```go
package main

import (
	"fmt"
	"sort"
)

func longestCommonPrefix(strs []string) string {
	sorted := append([]string(nil), strs...)
	sort.Strings(sorted)
	first, last := sorted[0], sorted[len(sorted)-1]
	i := 0
	for i < len(first) && i < len(last) && first[i] == last[i] {
		i++
	}
	return first[:i]
}

// --- tests ---
func main() {
	in := [][]string{{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}}
	want := []string{"fl", "alone", "", "", "test", "a"}
	for k := range in {
		if got := longestCommonPrefix(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %q", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function longestCommonPrefix(strs) {
  const sorted = [...strs].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  let i = 0;
  while (i < first.length && i < last.length && first[i] === last[i]) {
    i++;
  }
  return first.slice(0, i);
}

// --- tests ---
const cases = [
  [['flower', 'flow', 'flight'], 'fl'],
  [['alone'], 'alone'],
  [['flower', '', 'flight'], ''],
  [['dog', 'racecar', 'car'], ''],
  [['test', 'test', 'test'], 'test'],
  [['ab', 'a'], 'a'],
];
for (const [strs, want] of cases) {
  const got = longestCommonPrefix(strs);
  if (got !== want) throw new Error(`${JSON.stringify(strs)}: got ${got}`);
}
console.log('ok');
```

```python
def longest_common_prefix(strs):
    strs = sorted(strs)
    first, last = strs[0], strs[-1]
    i = 0
    while i < len(first) and i < len(last) and first[i] == last[i]:
        i += 1
    return first[:i]

# --- tests ---
CASES = [
    (["flower", "flow", "flight"], "fl"),
    (["alone"], "alone"),
    (["flower", "", "flight"], ""),
    (["dog", "racecar", "car"], ""),
    (["test", "test", "test"], "test"),
    (["ab", "a"], "a"),
]
for strs, want in CASES:
    assert longest_common_prefix(strs) == want, (strs, want)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    String longestCommonPrefix(String[] strs) {
        String[] sorted = strs.clone();
        Arrays.sort(sorted);
        String first = sorted[0];
        String last = sorted[sorted.length - 1];
        int i = 0;
        while (i < first.length() && i < last.length() && first.charAt(i) == last.charAt(i)) {
            i++;
        }
        return first.substring(0, i);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}};
        String[] want = {"fl", "alone", "", "", "test", "a"};
        for (int k = 0; k < in.length; k++) {
            String got = new Solution().longestCommonPrefix(in[k]);
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `["flower", "flow", "flight"]`. Sorting compares words letter by letter, the way a dictionary does. "flight" comes first because its third letter "i" comes before "o" in the alphabet. "flow" comes before "flower" because "flow" is the beginning of "flower", and a shorter word that is the start of a longer one always comes first. The sorted list is `["flight", "flow", "flower"]`.

The first word is "flight" and the last word is "flower". We compare them column by column. Column 0 has "f" and "f", a match, so the count becomes 1. Column 1 has "l" and "l", a match, so the count becomes 2. Column 2 has "i" and "o", which differ, so we stop. The answer is the first 2 letters of "flight", which is "fl".

| `i` | "flight" | "flower" | Same? |
|---|---|---|---|
| 0 | f | f | yes |
| 1 | l | l | yes |
| 2 | i | o | no, stop |

Notice that "flow" was never compared letter by letter with anything after the sort. Its place between the other two words was enough.

### How the code works

Line numbers are from the Python tab.

Line 2 sorts the words. Python's `sorted` builds a new sorted list and leaves the caller's list alone, which is polite: a function that quietly reorders the list it was handed can surprise whoever called it. The Java, JavaScript and Go versions copy the list before sorting for the same reason.

Line 3 picks the two ends of the sorted list. `strs[-1]` is Python's way of saying "the last item".

Line 4 starts the count `i` at 0. It counts matching letters and also points at the next column to check.

Line 5 keeps going while three things hold: `first` still has a letter at position `i`, `last` still has a letter at position `i`, and the two letters are equal. The two length checks come first so that the letter check never reads past the end of a word.

Line 6 moves one column to the right after a match.

Line 7 returns the first `i` letters of `first`. They are equal to the first `i` letters of `last`, so either word would give the same answer.

### Why it's correct

Suppose the first and the last sorted words share a prefix `p`. Take any word `w` from the middle of the sorted list. If `w` did not start with `p`, then at the first place where `w` differs from `p`, its letter is either smaller or larger. If smaller, `w` would sort before the first word. If larger, `w` would sort after the last word. Both are impossible, because `w` sits between them. So `w` starts with `p` too.

That shows every word shares the prefix of the first and last words. It is also the longest possible answer, because the answer has to be shared by the first and last words themselves, and we measured exactly how much they share.

### Edge cases

With one word, the first and the last word are the same word, so the loop runs to its end and returns the whole word.

An empty word sorts before every other word, so it becomes `first`. The loop stops at once because `first` has no letters, and the answer is `""`.

When the first letters differ, as in `["dog", "racecar", "car"]`, the sorted list is `["car", "dog", "racecar"]`. "car" and "racecar" differ at column 0, so the answer is `""`. When all the words are equal, the first and last words are equal and the whole word comes back.

### Complexity

Let `n` be the number of words and `L` the length of the longest word. Sorting needs about n · log₂ n comparisons, where log₂ n is how many times you can halve n before you reach 1, and comparing two words can read up to `L` letters, so sorting costs O(L · n · log n). The final comparison of two words is at most `L` more steps, which is small next to the sort. For 200 words of 200 letters, log₂ 200 is about 8, so the sort can read up to about 200 × 8 × 200 = 320,000 letters, against at most 40,000 for the vertical scan.

The extra space is O(n) for the sorted copy of the list. In Python, Java, JavaScript and Go that copy holds references, small pointers that say where each word lives in memory, not copies of the letters.

So this approach is slower than the vertical scan and uses more memory. Its value is the idea. Once words are sorted, words with the same beginning sit next to each other, and the two ends of the list tell you about everything in between. The same trick shows up in [Group Anagrams](/learn/dsa/group-anagrams), later in this chapter, where sorting the letters of each word makes words like "eat" and "tea" look the same.

## Approach 3: Divide and conquer

### Intuition

Picture a teacher who wants to know the longest prefix shared by the names of everyone in a big class. Asking all of them at once is a lot to keep track of. So the teacher splits the class into a left group and a right group and asks each group to work out its own shared prefix. Each group does the same thing: it splits in two again, and so on, until a group has only one student. A group of one is easy, because the shared prefix of one name is the whole name.

Then the answers travel back up. Two groups each hand in a prefix, and the teacher only has to compare those two short answers to get the prefix for the combined group. The answer for the whole class appears when the last two halves are combined.

This way of working, split the job into two smaller copies of itself, solve each, then combine, is called divide and conquer. A function that solves a smaller copy of its own problem by calling itself is called recursive.

### Algorithm

1. If the list has exactly one word, return that word.
2. Otherwise, split the list in the middle into a left half and a right half.
3. Find the longest common prefix of the left half by calling the same function on it. Do the same for the right half.
4. Compare the two answers letter by letter from the start and return the part they share.


```go
package main

import "fmt"

func longestCommonPrefix(strs []string) string {
	if len(strs) == 1 {
		return strs[0]
	}
	mid := len(strs) / 2
	left := longestCommonPrefix(strs[:mid])
	right := longestCommonPrefix(strs[mid:])
	i := 0
	for i < len(left) && i < len(right) && left[i] == right[i] {
		i++
	}
	return left[:i]
}

// --- tests ---
func main() {
	in := [][]string{{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}}
	want := []string{"fl", "alone", "", "", "test", "a"}
	for k := range in {
		if got := longestCommonPrefix(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %q", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function longestCommonPrefix(strs) {
  if (strs.length === 1) {
    return strs[0];
  }
  const mid = Math.floor(strs.length / 2);
  const left = longestCommonPrefix(strs.slice(0, mid));
  const right = longestCommonPrefix(strs.slice(mid));
  let i = 0;
  while (i < left.length && i < right.length && left[i] === right[i]) {
    i++;
  }
  return left.slice(0, i);
}

// --- tests ---
const cases = [
  [['flower', 'flow', 'flight'], 'fl'],
  [['alone'], 'alone'],
  [['flower', '', 'flight'], ''],
  [['dog', 'racecar', 'car'], ''],
  [['test', 'test', 'test'], 'test'],
  [['ab', 'a'], 'a'],
];
for (const [strs, want] of cases) {
  const got = longestCommonPrefix(strs);
  if (got !== want) throw new Error(`${JSON.stringify(strs)}: got ${got}`);
}
console.log('ok');
```

```python
def longest_common_prefix(strs):
    if len(strs) == 1:
        return strs[0]
    mid = len(strs) // 2
    left = longest_common_prefix(strs[:mid])
    right = longest_common_prefix(strs[mid:])
    i = 0
    while i < len(left) and i < len(right) and left[i] == right[i]:
        i += 1
    return left[:i]

# --- tests ---
CASES = [
    (["flower", "flow", "flight"], "fl"),
    (["alone"], "alone"),
    (["flower", "", "flight"], ""),
    (["dog", "racecar", "car"], ""),
    (["test", "test", "test"], "test"),
    (["ab", "a"], "a"),
]
for strs, want in CASES:
    assert longest_common_prefix(strs) == want, (strs, want)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    String longestCommonPrefix(String[] strs) {
        if (strs.length == 1) {
            return strs[0];
        }
        int mid = strs.length / 2;
        String left = longestCommonPrefix(Arrays.copyOfRange(strs, 0, mid));
        String right = longestCommonPrefix(Arrays.copyOfRange(strs, mid, strs.length));
        int i = 0;
        while (i < left.length() && i < right.length() && left.charAt(i) == right.charAt(i)) {
            i++;
        }
        return left.substring(0, i);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}};
        String[] want = {"fl", "alone", "", "", "test", "a"};
        for (int k = 0; k < in.length; k++) {
            String got = new Solution().longestCommonPrefix(in[k]);
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Tree: the list flower, flow, flight splits into flower and the pair flow, flight; the pair splits into flow and flight, which share fl; then flower and fl share fl, the answer](/diagrams/dsa/longest-common-prefix.svg)

### Walkthrough on the example

The first call gets `["flower", "flow", "flight"]`. That is more than one word, so it splits at the middle. With 3 words, `mid = 3 // 2 = 1`, so the left half is `["flower"]` and the right half is `["flow", "flight"]`.

The left half has a single word, so its call returns "flower" straight away.

The right half has two words, so its call splits again into `["flow"]` and `["flight"]`. Each of those has one word and returns it. Now this call compares "flow" with "flight". Column 0 is "f" and "f", column 1 is "l" and "l", column 2 is "o" and "i", which differ. It returns "fl".

Back in the first call, the left half gave "flower" and the right half gave "fl". Columns 0 and 1 match. At column 2, "fl" has no letter left, so the loop stops and the call returns "fl". That is the final answer.

| Call on | Left | Right | Returns |
|---|---|---|---|
| ["flower"] | base case | base case | "flower" |
| ["flow"] | base case | base case | "flow" |
| ["flight"] | base case | base case | "flight" |
| ["flow", "flight"] | "flow" | "flight" | "fl" |
| ["flower", "flow", "flight"] | "flower" | "fl" | "fl" |

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 are the base case, the smallest version of the problem that we answer directly without splitting. A list with one word has that word as its prefix. Without a base case, the function would keep splitting forever.

Line 4 finds the middle. `//` divides and drops the remainder, so 3 words give `mid = 1` and 2 words give `mid = 1`. Both halves always have at least one word, because the list here has at least two.

Lines 5 and 6 are the two recursive calls. `strs[:mid]` is every word before position `mid`, and `strs[mid:]` is every word from `mid` onwards. Each call returns the shared prefix of its half.

Lines 7 to 9 compare the two answers. This is the same counting loop as in the sorting approach: keep going while both words still have a letter at position `i` and the letters are equal.

Line 10 returns the shared part. That is the prefix for the whole list this call was given.

The Java version copies each half into a new array of references, like Python's slices do. Go's `strs[:mid]` makes a view of the same list without copying, which is a small saving the other languages don't get for free.

### Why it's correct

We can argue from the bottom up. A call with one word is right, since one word is its own longest common prefix. Now take a call with more words and assume both of its halves returned the right answer. A prefix is shared by the whole list exactly when it is shared by the left half and shared by the right half. The left answer is the longest prefix of the left half, and the right answer is the longest prefix of the right half, so the longest prefix shared by everyone is the longest prefix those two answers share. That is what lines 7 to 10 compute. Since every call is right once the calls below it are right, the first call is right too.

### Edge cases

With one word, the base case answers at once and no split happens.

An empty word ends up alone in some call at the bottom and is returned as `""`. Any comparison with `""` stops at column 0, so `""` travels all the way up and the final answer is `""`.

Words of different lengths are fine, because the comparison loop checks both lengths before reading a letter. In the example, the last comparison stopped because "fl" ran out of letters, not because of a mismatch.

The function assumes the list has at least one word, which the problem promises. An empty list would never reach the base case of one word and would keep splitting forever, so if your interviewer allows an empty list, return `""` for it first.

### Complexity

Let `n` be the number of words, `S` the total number of letters across all of them, and `L` the length of the longest word. The splits make `n - 1` comparisons of two answers in all, and each comparison reads at most as many letters as the shorter of its two answers. Adding those up never goes past S. The slices also cost time, because each level of calls copies about n references in total, which adds n · log n. So the time is O(S + n · log n). When all the words are the same length `m`, S is n · m, and the n · log n part is small next to it.

The calls go about log₂ n levels deep (the number of times you can halve n before you reach 1), which is 8 levels for 200 words. Each level keeps its own slice of the list and up to two answer strings, and the slices along one chain of calls add up to fewer than `n` words. So the extra space is O(n + L · log n). Passing start and end positions instead of slicing would bring this down to O(L · log n), at the cost of a slightly harder function to read.

This approach is no faster than the vertical scan and uses more memory, so it isn't the one to pick for this problem. We show it because the same split, solve and combine shape works for problems where there is no single ruler to walk along, such as merge sort or finding the largest sum in part of a list.

## Which one to use

The vertical scan is the one to write in an interview. It reads only the letters it needs and stops at the first mismatch. The other two are worth knowing because an interviewer may ask for "another way" to see how you think.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Vertical scan | O(n · m) | O(1) | the answer to give |
| Sort, then compare two | O(L · n · log n) | O(n) | showing what sorted order buys you |
| Divide and conquer | O(S + n · log n) | O(n + L · log n) | practising split, solve and combine |

## Questions interviewers ask

- **What's the simplest efficient approach?** Compare characters column by column across all words: O(S), S the total letters.
- **Why does sorting help?** After sorting, only the first and last words need comparing.
- **How would you speed up many prefix queries?** Build a trie of the words.
- **What's the answer for an empty list or an empty word?** An empty string.
- **Can you binary search on the prefix length?** Yes: check whether all words share a prefix of length mid; O(S log m).
