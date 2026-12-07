---
title: Group Anagrams
summary: >-
  Sort a list of words into families of anagrams, two ways, by labelling each
  word with its sorted letters or with its 26 letter counts.
status: published
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

Two words are anagrams when one is the other with its letters rearranged, every letter used exactly once. "eat", "tea" and "ate" are all anagrams of each other. [Valid Anagram](/learn/dsa/valid-anagram) asked whether two words are anagrams. This problem asks for more: given a whole list of words, put the words that are anagrams of each other into the same group.

You are given a list of strings `strs`. Return a list of groups, where each group is a list of words that are all anagrams of each other, and every word of `strs` is in exactly one group. Take `["eat", "tea", "tan", "ate", "nat", "bat"]`. "eat", "tea" and "ate" use the letters a, e and t. "tan" and "nat" use a, n and t. "bat" is the only word with a b, so it sits in a group on its own. The answer is `[["eat", "tea", "ate"], ["tan", "nat"], ["bat"]]`.

The groups can come back in any order, and so can the words inside a group. `[["bat"], ["nat", "tan"], ["ate", "eat", "tea"]]` is just as correct. If the same word appears twice in the list, both copies go in its group.

### What the limits tell us

The list holds between 1 and 10,000 words. The obvious plan is to take each word and compare it with one word from every group made so far, using the Valid Anagram check. If most words end up in groups of their own, that is close to 10,000 × 10,000 ÷ 2 = 50 million comparisons, each one reading up to 100 letters. That is billions of steps, so we want a way for a word to find its group without comparing it with the others.

Each word has between 0 and 100 letters. A length of 0 means a word can be the empty string `""`, and it still needs a group.

The words use only lowercase English letters, a to z. So, as in Valid Anagram, there are only 26 different letters a word can contain. The second approach uses this fact directly.

## Approach 1: Label each word with its sorted letters

### Intuition

Imagine you have a pile of word cards and a row of envelopes, and you want every family of anagrams in its own envelope. For each card, write its letters in alphabetical order on a scrap of paper. "eat" becomes "aet". "tea" becomes "aet" too, and so does "ate". "tan" and "nat" both become "ant". That scrap is a label that every word in a family shares and no word outside it has.

Now write the label on the front of an envelope. When a card comes along, work out its label, find the envelope with that label and drop the card in. If there is no such envelope yet, start a new one. You never compare two cards with each other. Each card only needs its own label.

In code, the row of envelopes is a hash map, a structure that stores pairs of a key and a value and finds the value for a key quickly, without searching through the others. The key is the label, the word's sorted letters. The value is the list of words that have that label. [Hash maps and sets](/learn/dsa/hash-maps-and-sets) explains how a map finds a key without searching. Valid Anagram showed why sorting works as a test: two words are anagrams exactly when their sorted letters are the same.

### Algorithm

1. Start with an empty map called `groups`.
2. For each word, sort its letters to get its key.
3. If the key is not in the map yet, add it with an empty list.
4. Add the word to the list for its key.
5. When every word is placed, return the lists in the map.


```go
package main

import (
	"fmt"
	"sort"
)

func groupAnagrams(strs []string) [][]string {
	groups := map[string][]string{}
	for i := 0; i < len(strs); i++ {
		word := strs[i]
		letters := []byte(word)
		sort.Slice(letters, func(a, b int) bool { return letters[a] < letters[b] })
		key := string(letters)
		groups[key] = append(groups[key], word)
	}
	result := [][]string{}
	for _, group := range groups {
		result = append(result, group)
	}
	return result
}

// --- tests ---
func norm(groups [][]string) []string {
	out := []string{}
	for _, g := range groups {
		s := append([]string{}, g...)
		sort.Strings(s)
		out = append(out, fmt.Sprint(s))
	}
	sort.Strings(out)
	return out
}

func main() {
	in := [][]string{{"eat", "tea", "tan", "ate", "nat", "bat"}, {""}, {"a"}, {}, {"ab", "ba", "ab"}, {"abc", "def"}, {"abbbbbbbbbbb", "aaaaaaaaaaab"}}
	want := [][][]string{
		{{"ate", "eat", "tea"}, {"bat"}, {"nat", "tan"}}, {{""}}, {{"a"}}, {}, {{"ab", "ab", "ba"}}, {{"abc"}, {"def"}}, {{"aaaaaaaaaaab"}, {"abbbbbbbbbbb"}}}
	for k := range in {
		before := fmt.Sprint(in[k])
		got := groupAnagrams(in[k])
		if fmt.Sprint(in[k]) != before {
			panic(fmt.Sprintf("case %d: input changed", k))
		}
		if fmt.Sprint(norm(got)) != fmt.Sprint(norm(want[k])) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function groupAnagrams(strs) {
  const groups = new Map();
  for (let i = 0; i < strs.length; i++) {
    const word = strs[i];
    const key = [...word].sort().join('');
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(word);
  }
  return [...groups.values()];
}

// --- tests ---
const norm = (groups) => groups.map((g) => [...g].sort()).map((g) => JSON.stringify(g)).sort();
const cases = [
  [['eat', 'tea', 'tan', 'ate', 'nat', 'bat'], [['ate', 'eat', 'tea'], ['bat'], ['nat', 'tan']]],
  [[''], [['']]],
  [['a'], [['a']]],
  [[], []],
  [['ab', 'ba', 'ab'], [['ab', 'ab', 'ba']]],
  [['abc', 'def'], [['abc'], ['def']]],
  [['abbbbbbbbbbb', 'aaaaaaaaaaab'], [['aaaaaaaaaaab'], ['abbbbbbbbbbb']]],
];
for (const [strs, want] of cases) {
  const before = [...strs];
  const got = groupAnagrams(strs);
  if (JSON.stringify(strs) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  if (JSON.stringify(norm(got)) !== JSON.stringify(norm(want))) throw new Error(`${strs}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
def group_anagrams(strs):
    groups = {}
    for i in range(len(strs)):
        word = strs[i]
        key = "".join(sorted(word))
        if key not in groups:
            groups[key] = []
        groups[key].append(word)
    return list(groups.values())

# --- tests ---
def norm(groups):
    return sorted(sorted(g) for g in groups)

CASES = [
    (["eat", "tea", "tan", "ate", "nat", "bat"], [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]),
    ([""], [[""]]),
    (["a"], [["a"]]),
    ([], []),
    (["ab", "ba", "ab"], [["ab", "ab", "ba"]]),
    (["abc", "def"], [["abc"], ["def"]]),
    (["abbbbbbbbbbb", "aaaaaaaaaaab"], [["aaaaaaaaaaab"], ["abbbbbbbbbbb"]]),
]
for strs, want in CASES:
    before = list(strs)
    got = group_anagrams(strs)
    assert strs == before, ("input changed", strs)
    assert norm(got) == norm(want), (strs, got)
print("ok")
```

```java
import java.util.*;

class Solution {
    List<List<String>> groupAnagrams(String[] strs) {
        Map<String, List<String>> groups = new HashMap<>();
        for (int i = 0; i < strs.length; i++) {
            String word = strs[i];
            char[] letters = word.toCharArray();
            Arrays.sort(letters);
            String key = new String(letters);
            if (!groups.containsKey(key)) {
                groups.put(key, new ArrayList<>());
            }
            groups.get(key).add(word);
        }
        return new ArrayList<>(groups.values());
    }
}

// --- tests ---
class Main {
    static List<String> norm(List<List<String>> groups) {
        List<String> out = new ArrayList<>();
        for (List<String> g : groups) {
            List<String> s = new ArrayList<>(g);
            Collections.sort(s);
            out.add(s.toString());
        }
        Collections.sort(out);
        return out;
    }

    public static void main(String[] args) {
        String[][] in = {{"eat", "tea", "tan", "ate", "nat", "bat"}, {""}, {"a"}, {}, {"ab", "ba", "ab"}, {"abc", "def"}, {"abbbbbbbbbbb", "aaaaaaaaaaab"}};
        String[][][] want = {
            {{"ate", "eat", "tea"}, {"bat"}, {"nat", "tan"}}, {{""}}, {{"a"}}, {}, {{"ab", "ab", "ba"}}, {{"abc"}, {"def"}}, {{"aaaaaaaaaaab"}, {"abbbbbbbbbbb"}}};
        for (int k = 0; k < in.length; k++) {
            String[] before = in[k].clone();
            List<List<String>> got = new Solution().groupAnagrams(in[k]);
            if (!Arrays.equals(before, in[k])) throw new RuntimeException("case " + k + ": input changed");
            List<List<String>> exp = new ArrayList<>();
            for (String[] g : want[k]) exp.add(Arrays.asList(g));
            if (!norm(got).equals(norm(exp))) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We start with `["eat", "tea", "tan", "ate", "nat", "bat"]` and an empty map.

"eat" sorts to "aet". The map has no "aet" yet, so we add it with an empty list and put "eat" in it. "tea" also sorts to "aet". This time the key is already there, so "tea" joins "eat". "tan" sorts to "ant", which is new, so it starts a second group.

"ate" sorts to "aet" and joins the first group, which now holds three words. "nat" sorts to "ant" and joins "tan". Finally "bat" sorts to "abt", which no other word produced, so it gets a group of its own. The map now has three keys, and its three lists are the answer.

| `i` | Word | Key | New key? | Group after |
|---|---|---|---|---|
| 0 | eat | aet | yes | eat |
| 1 | tea | aet | no | eat, tea |
| 2 | tan | ant | yes | tan |
| 3 | ate | aet | no | eat, tea, ate |
| 4 | nat | ant | no | tan, nat |
| 5 | bat | abt | yes | bat |

### How the code works

Line numbers are from the Python tab.

Line 2 creates the empty map. Line 3 moves `i` along the positions of the list, and line 4 reads the word at that position into `word`.

Line 5 builds the key. `sorted(word)` takes the string and gives back a new list of its letters in order, so `sorted("tea")` is `['a', 'e', 't']`. `"".join(...)` glues that list back into one string, `"aet"`. We need a string rather than the list because a Python list can be changed after it is made, and a map key must never change, or the map could no longer find it. Strings can't be changed, so a string can be a key.

Lines 6 and 7 start an empty group the first time a key is seen. Line 8 adds the word to its group, whether the group is brand new or already had words in it.

Line 9 returns the groups. `groups.values()` is every list stored in the map, and `list(...)` turns them into the list of lists the problem asks for.

The other languages follow the same steps, but each makes its own copy of the letters before sorting, because strings can't be changed in Java, JavaScript and Go. Java copies them out with `toCharArray()`, JavaScript spreads the string into a list with `[...word]` and Go converts it to a byte slice with `[]byte(word)`.

The order the groups come out in depends on the map. Python's dictionaries and JavaScript's `Map` keep keys in the order they were added, so those two return the groups in the order their first word appeared. Java's `HashMap` and Go's map make no such promise, so the groups can come back in any order. The problem allows any order, so all five are correct.

### Why it's correct

Two words are anagrams exactly when they have the same letters with the same counts, and that is exactly when their sorted letters are equal. So two words get the same key if and only if they are anagrams of each other. Every word is added to the list for its own key once, so it ends up in exactly one group, together with every word that is its anagram and with no word that isn't.

### Edge cases

The empty string sorts to the empty string, so `""` gets the key `""` and a group of its own, `[""]`. Two empty strings would share that group.

A word that appears twice, like in `["ab", "ba", "ab"]`, is added twice. Both copies and "ba" share the key "ab", so the answer is `[["ab", "ba", "ab"]]`. Nothing is thrown away.

A list with no anagrams at all, like `["abc", "def"]`, gives one group per word.

### Complexity

Let `n` be the number of words and `m` the length of the longest word. Each word is sorted once, which takes O(m log m) time, where log m is roughly how many times you can halve `m` before reaching 1 (see [Big O in plain words](/learn/dsa/big-o-in-plain-words)). The map lookup takes O(m) on average, because the map has to read the whole key to hash it and to compare it, and the append takes O(1). So the time is O(n · m log m). With 10,000 words of 100 letters, log₂ 100 is about 7, so that is roughly 10,000 × 700 = 7 million letter comparisons.

The extra space is O(n · m). The map holds one key per group, up to `m` letters each, and the groups together hold all `n` words. That space is also the size of the answer, so no method can return the groups with less.

Sorting does more work than the label needs. To tell "eat" from "tan" we don't need the letters in order, only how many of each there are. The next approach builds the label by counting, which drops the log m.

## Approach 2: Label each word with its letter counts

### Intuition

Go back to the cards. Instead of rewriting each word in alphabetical order, give every card a tally sheet with 26 boxes, one for each letter from a to z. Read the word once and put a mark in the box for each letter you see. "eat" gets one mark in the a box, one in the e box and one in the t box, and every other box stays at zero. "tea" and "ate" get exactly the same marks, because they use the same letters the same number of times. "tan" gets marks in a, n and t instead.

The tally sheet is the label. Two words have the same tally exactly when they are anagrams, which is the same counting idea Valid Anagram used, just written down as a key instead of compared on the spot. Reading a word once is quicker than sorting it.

In code, the tally is a list of 26 numbers. Slot 0 counts a's, slot 1 counts b's, and so on up to slot 25 for z. The map's keys are these lists of counts.

### Algorithm

1. Start with an empty map called `groups`.
2. For each word, make a list of 26 zeros.
3. For each letter of the word, add 1 to that letter's slot.
4. Turn the 26 counts into a key that can't change.
5. If the key is not in the map yet, add it with an empty list. Then add the word to the list for its key.
6. When every word is placed, return the lists in the map.


```go
package main

import (
	"fmt"
	"sort"
)

func groupAnagrams(strs []string) [][]string {
	groups := map[[26]int][]string{}
	for i := 0; i < len(strs); i++ {
		word := strs[i]
		var count [26]int
		for j := 0; j < len(word); j++ {
			count[word[j]-'a']++
		}
		groups[count] = append(groups[count], word)
	}
	result := [][]string{}
	for _, group := range groups {
		result = append(result, group)
	}
	return result
}

// --- tests ---
func norm(groups [][]string) []string {
	out := []string{}
	for _, g := range groups {
		s := append([]string{}, g...)
		sort.Strings(s)
		out = append(out, fmt.Sprint(s))
	}
	sort.Strings(out)
	return out
}

func main() {
	in := [][]string{{"eat", "tea", "tan", "ate", "nat", "bat"}, {""}, {"a"}, {}, {"ab", "ba", "ab"}, {"abc", "def"}, {"abbbbbbbbbbb", "aaaaaaaaaaab"}}
	want := [][][]string{
		{{"ate", "eat", "tea"}, {"bat"}, {"nat", "tan"}}, {{""}}, {{"a"}}, {}, {{"ab", "ab", "ba"}}, {{"abc"}, {"def"}}, {{"aaaaaaaaaaab"}, {"abbbbbbbbbbb"}}}
	for k := range in {
		before := fmt.Sprint(in[k])
		got := groupAnagrams(in[k])
		if fmt.Sprint(in[k]) != before {
			panic(fmt.Sprintf("case %d: input changed", k))
		}
		if fmt.Sprint(norm(got)) != fmt.Sprint(norm(want[k])) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function groupAnagrams(strs) {
  const groups = new Map();
  for (let i = 0; i < strs.length; i++) {
    const word = strs[i];
    const count = new Array(26).fill(0);
    for (let j = 0; j < word.length; j++) {
      count[word.charCodeAt(j) - 97]++;
    }
    const key = count.join(',');
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(word);
  }
  return [...groups.values()];
}

// --- tests ---
const norm = (groups) => groups.map((g) => [...g].sort()).map((g) => JSON.stringify(g)).sort();
const cases = [
  [['eat', 'tea', 'tan', 'ate', 'nat', 'bat'], [['ate', 'eat', 'tea'], ['bat'], ['nat', 'tan']]],
  [[''], [['']]],
  [['a'], [['a']]],
  [[], []],
  [['ab', 'ba', 'ab'], [['ab', 'ab', 'ba']]],
  [['abc', 'def'], [['abc'], ['def']]],
  [['abbbbbbbbbbb', 'aaaaaaaaaaab'], [['aaaaaaaaaaab'], ['abbbbbbbbbbb']]],
];
for (const [strs, want] of cases) {
  const before = [...strs];
  const got = groupAnagrams(strs);
  if (JSON.stringify(strs) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  if (JSON.stringify(norm(got)) !== JSON.stringify(norm(want))) throw new Error(`${strs}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
def group_anagrams(strs):
    groups = {}
    for i in range(len(strs)):
        word = strs[i]
        count = [0] * 26
        for j in range(len(word)):
            count[ord(word[j]) - ord("a")] += 1
        key = tuple(count)
        if key not in groups:
            groups[key] = []
        groups[key].append(word)
    return list(groups.values())

# --- tests ---
def norm(groups):
    return sorted(sorted(g) for g in groups)

CASES = [
    (["eat", "tea", "tan", "ate", "nat", "bat"], [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]),
    ([""], [[""]]),
    (["a"], [["a"]]),
    ([], []),
    (["ab", "ba", "ab"], [["ab", "ab", "ba"]]),
    (["abc", "def"], [["abc"], ["def"]]),
    (["abbbbbbbbbbb", "aaaaaaaaaaab"], [["aaaaaaaaaaab"], ["abbbbbbbbbbb"]]),
]
for strs, want in CASES:
    before = list(strs)
    got = group_anagrams(strs)
    assert strs == before, ("input changed", strs)
    assert norm(got) == norm(want), (strs, got)
print("ok")
```

```java
import java.util.*;

class Solution {
    List<List<String>> groupAnagrams(String[] strs) {
        Map<String, List<String>> groups = new HashMap<>();
        for (int i = 0; i < strs.length; i++) {
            String word = strs[i];
            int[] count = new int[26];
            for (int j = 0; j < word.length(); j++) {
                count[word.charAt(j) - 'a']++;
            }
            String key = Arrays.toString(count);
            if (!groups.containsKey(key)) {
                groups.put(key, new ArrayList<>());
            }
            groups.get(key).add(word);
        }
        return new ArrayList<>(groups.values());
    }
}

// --- tests ---
class Main {
    static List<String> norm(List<List<String>> groups) {
        List<String> out = new ArrayList<>();
        for (List<String> g : groups) {
            List<String> s = new ArrayList<>(g);
            Collections.sort(s);
            out.add(s.toString());
        }
        Collections.sort(out);
        return out;
    }

    public static void main(String[] args) {
        String[][] in = {{"eat", "tea", "tan", "ate", "nat", "bat"}, {""}, {"a"}, {}, {"ab", "ba", "ab"}, {"abc", "def"}, {"abbbbbbbbbbb", "aaaaaaaaaaab"}};
        String[][][] want = {
            {{"ate", "eat", "tea"}, {"bat"}, {"nat", "tan"}}, {{""}}, {{"a"}}, {}, {{"ab", "ab", "ba"}}, {{"abc"}, {"def"}}, {{"aaaaaaaaaaab"}, {"abbbbbbbbbbb"}}};
        for (int k = 0; k < in.length; k++) {
            String[] before = in[k].clone();
            List<List<String>> got = new Solution().groupAnagrams(in[k]);
            if (!Arrays.equals(before, in[k])) throw new RuntimeException("case " + k + ": input changed");
            List<List<String>> exp = new ArrayList<>();
            for (String[] g : want[k]) exp.add(Arrays.asList(g));
            if (!norm(got).equals(norm(exp))) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: eat, tea and ate all have one a, one e and one t, so they share a key and form one group; tan and nat share the key a, n, t; bat has its own key a, b, t](/diagrams/dsa/group-anagrams.svg)

### Walkthrough on the example

We start with the same six words. For "eat", the tally starts as 26 zeros. Reading e adds 1 to slot 4, reading a adds 1 to slot 0, and reading t adds 1 to slot 19. Every other slot stays at 0. That tally is new, so it becomes a key with the group `["eat"]`.

"tea" reads t, e and a and ends with exactly the same tally, ones in slots 0, 4 and 19. That key is already in the map, so "tea" joins "eat". "tan" puts its ones in slots 0, 13 and 19, which is a new key. "ate" matches the first key, "nat" matches the "tan" key, and "bat", with ones in slots 0, 1 and 19, starts the third group.

| Word | Slots with a 1 | Letters | Group |
|---|---|---|---|
| eat | 0, 4, 19 | a, e, t | new |
| tea | 0, 4, 19 | a, e, t | joins eat |
| tan | 0, 13, 19 | a, n, t | new |
| ate | 0, 4, 19 | a, e, t | joins eat, tea |
| nat | 0, 13, 19 | a, n, t | joins tan |
| bat | 0, 1, 19 | a, b, t | new |

### How the code works

Line numbers are from the Python tab.

Lines 2 to 4 are as in the first approach.

Line 5 makes a fresh tally of 26 zeros for each word. It has to be fresh every time. If we reused one list, the counts from earlier words would pile up.

Lines 6 and 7 read the word one letter at a time and count it. `ord(c)` gives the number a computer uses for the letter `c`, and the letters a to z have consecutive numbers, so `ord(word[j]) - ord("a")` is 0 for a, 1 for b and 25 for z. That is the slot to add 1 to.

Line 8 turns the list into a tuple. A tuple holds the same 26 numbers but can't be changed after it is made, and Python only allows unchangeable values as map keys, so `tuple(count)` can be a key while `count` itself can't.

Lines 9 to 11 are the same as lines 6 to 8 of the first approach: start a group for a new key, then add the word to its group. Line 12 returns the groups.

The other languages follow the same steps, but each has to decide how a list of counts becomes a key. Go is the easiest: `[26]int` is a fixed-size array, and Go compares arrays by their contents, so the tally can be the key exactly as it is. In Java and JavaScript, two separate arrays with the same numbers are still two different objects, and a map would treat them as two different keys, so the code turns the tally into a string first. Java uses `Arrays.toString(count)`, which gives `"[1, 0, 0, 0, 1, …]"`, and JavaScript uses `count.join(',')`.

That separator matters. Without it, a word with one a and eleven b's would turn into the string "111" followed by zeros, and so would a word with eleven a's and one b. The two words would land in the same group even though they are not anagrams. With a separator they become "1#11#…" and "11#1#…", which are different. The tests include exactly these two words, "abbbbbbbbbbb" and "aaaaaaaaaaab".

### Why it's correct

Two words are anagrams exactly when each of the 26 letters appears the same number of times in both. The tally records exactly those 26 numbers, so two words get equal tallies, and therefore equal keys, if and only if they are anagrams. As in the first approach, each word is added once to the group for its own key, so the groups are exactly the families of anagrams. In Java and JavaScript the separators make sure that different tallies never turn into the same string.

### Edge cases

The empty string has a tally of 26 zeros, which no other word can have, so it gets its own group.

The two words "abbbbbbbbbbb" and "aaaaaaaaaaab" have the same length and the same two letters but different counts. Their tallies differ in slots 0 and 1, so they end up in separate groups. This is the case that would break a key built without separators.

Duplicates are kept, as in the first approach.

### Complexity

Let `n` be the number of words and `m` the length of the longest word. Each word is read once, which is O(m), and building the key reads all 26 counts, which is O(26). The map lookup also reads the 26-count key. So the time is O(n · (m + 26)), which is O(n · m) because 26 is a fixed number that doesn't grow with the input. With 10,000 words of 100 letters, that is about 10,000 × 126 = 1.26 million steps, against roughly 7 million for sorting.

The extra space is O(n · m), as before: the groups hold every word. The keys now have 26 numbers each, whatever the length of the words. Each word also gets its own 26-slot tally while it is read, which is a fixed amount.

This is as fast as the problem allows. Any correct method has to read every letter of every word, because changing a single letter can move a word to a different group. Reading them all is already O(n · m).

The counting key only works because the alphabet is small and known. If the words could hold any Unicode character, there would be far too many possible letters for a fixed list of slots, and sorting the letters, or a map of counts per word, would be the way to build the key. Valid Anagram explains what "a letter" means in each language once you leave a to z.

## Which one to use

Counting is the answer to give. It reads each word once and needs no sorting, and the 26-slot key is the same size for every word. Sorting is quicker to write and easier to explain. For very short words it can even be the faster of the two, because sorting three letters takes a few steps while the counting key always reads all 26 slots. Both rest on the same idea: give every word a label that all its anagrams share, and let a hash map collect the words by label.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Sorted letters as the key | O(n · m log m) | O(n · m) | a short first answer, or any alphabet |
| Letter counts as the key | O(n · m) | O(n · m) | the answer to give for a to z |

## Questions interviewers ask

- **What key do you group by?** The sorted letters, or a 26-count tally of the letters.
- **What's the time complexity?** O(n · m log m) with sorted keys; O(n · m) with tally keys.
- **Why does a tally key need separators?** So different counts like 1,11 and 11,1 can't produce the same string.
- **What order do groups come back in?** Insertion order in Python and JavaScript maps; unspecified in Java and Go.
- **How would you handle Unicode words?** Normalise them, then sort or count by code point.
