---
title: Hash maps and sets
summary: >-
  How a hash map finds a value by its name without searching, what a set is for,
  and why trading a little memory for speed solves so many interview problems.
status: published
updated: '2026-12-06'
level: intermediate
---
## A cloakroom with a rule

Picture a cloakroom at a theatre with 8 hooks, numbered 0 to 7. When you hand in your coat, the attendant doesn't hang it on any free hook and write it down somewhere. She uses a rule that turns your name into a hook number, and hangs the coat there. When you come back and say your name, she uses the same rule, gets the same hook number, and walks straight to your coat. She never looks along the hooks one by one.

A hash map is that cloakroom. It stores pairs: a key, which is the thing you look up by, like your name, and a value, the thing you want back, like your coat. Give it a key and it hands back the value, and on average it does this in a fixed number of steps, however many pairs it holds. Python calls it a `dict`, Java a `HashMap`, JavaScript a `Map` and Go a `map`.

A list can't do this. If you keep names and coats in a list, finding a name means checking the items one by one, which is O(n): the work grows with the number of items. A hash map finds it in O(1) on average: the work stays about the same at any size. ([Big-O in plain words](/learn/dsa/big-o-in-plain-words), the first page of this stop, explains these terms from the start.)

## The rule is called a hash function

The rule that turns a key into a number is called a hash function, and the number it gives is the key's hash. Inside, a hash map is an array, a row of numbered slots, and the hash tells it which slot to use. ([Arrays and strings](/learn/dsa/arrays-and-strings), the page before this one, explains why jumping to a numbered slot is instant.)

Let's build a tiny hash function by hand so you can see it work. Give each letter its place in the alphabet, a = 1, b = 2, up to z = 26, and add up the letters of the key. That sum can be any size, but we only have 8 slots, so we divide by 8 and keep the remainder. Keeping the remainder is called taking the number "mod 8", and it always gives a number from 0 to 7.

For "cat", c is 3, a is 1 and t is 20, so the sum is 24. 24 divided by 8 is 3 with nothing left over, so "cat" goes in slot 0. For "dog", the sum is 4 + 15 + 7 = 26, and 26 divided by 8 is 3 with 2 left over, so "dog" goes in slot 2. To look up "dog" later, the map works out the same sum, gets slot 2 again, and reads it. No searching.

![slots](/diagrams/prep/hash-maps-and-sets/slots.svg)

## When two keys land in the same slot

Now add "act". Its letters are the same as those of "cat", so its sum is also 24, and it also wants slot 0. Two different keys getting the same slot is called a collision.

Collisions can't be avoided completely, since there are endless possible keys and only so many slots. So each slot holds a short list of the pairs that landed there. To look up "act", the map goes to slot 0 and checks the two or so keys in that short list until it finds the one that matches exactly. That check is quick as long as the lists stay short. This is how Java do it. Python's `dict` and Go's `map` instead put the second key in another free slot chosen by a fixed rule, and a lookup follows the same rule, but the idea is the same: only a few keys in one small area are ever checked.

Our letter-sum rule is a poor one, because every rearrangement of the same letters collides. The hash functions built into real languages mix the letters and their positions together, so "cat" and "act" get very different hashes and keys spread evenly over the slots.

The map also keeps the lists short by growing. When it gets too full, it makes a bigger array and moves every pair into its new slot. Java's `HashMap`, for example, doubles its number of slots once it is three-quarters full. Like a growing array, this copy happens rarely enough that adding a pair still costs O(1) on average.

In the worst case, if every key landed in the same slot, one lookup would check every pair, which is O(n). With the built-in hash functions this almost never happens by accident, so people say a hash map lookup is O(1) and mean "on average".

One more detail: working out the hash of a key reads the whole key. For a word of `k` letters, hashing it is O(k). That is still independent of how many pairs the map holds, which is the part that matters.

## A worked example: counting words

Say we have the words `["the", "cat", "saw", "the", "dog"]` and want to know how many times each one appears. With a hash map, we keep a counter for each word we have met. For each word, we look up its counter, add 1, and store it back. A word we haven't met yet has no counter, so we treat it as 0.

```go
package main

import (
	"fmt"
	"maps"
)

func countWords(words []string) map[string]int {
	counts := map[string]int{}
	for _, w := range words {
		counts[w]++
	}
	return counts
}

// --- tests ---
func main() {
	in := [][]string{{"the", "cat", "saw", "the", "dog"}, {"a", "a", "a"}, {}}
	want := []map[string]int{{"the": 2, "cat": 1, "saw": 1, "dog": 1}, {"a": 3}, {}}
	for k := range in {
		if got := countWords(in[k]); !maps.Equal(got, want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function countWords(words) {
  const counts = new Map();
  for (const w of words) {
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return counts;
}

// --- tests ---
const cases = [
  [['the', 'cat', 'saw', 'the', 'dog'], { the: 2, cat: 1, saw: 1, dog: 1 }],
  [['a', 'a', 'a'], { a: 3 }],
  [[], {}],
];
for (const [words, want] of cases) {
  const got = Object.fromEntries(countWords(words));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
def count_words(words):
    counts = {}
    for w in words:
        counts[w] = counts.get(w, 0) + 1
    return counts

# --- tests ---
CASES = [
    (["the", "cat", "saw", "the", "dog"], {"the": 2, "cat": 1, "saw": 1, "dog": 1}),
    (["a", "a", "a"], {"a": 3}),
    ([], {}),
]
for words, want in CASES:
    assert count_words(words) == want, (words, want)
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

class Solution {
    Map<String, Integer> countWords(String[] words) {
        Map<String, Integer> counts = new HashMap<>();
        for (String w : words) {
            counts.put(w, counts.getOrDefault(w, 0) + 1);
        }
        return counts;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"the", "cat", "saw", "the", "dog"}, {"a", "a", "a"}, {}};
        java.util.List<Map<String, Integer>> want = java.util.List.of(
            Map.of("the", 2, "cat", 1, "saw", 1, "dog", 1), Map.of("a", 3), Map.of());
        for (int k = 0; k < in.length; k++) {
            Map<String, Integer> got = new Solution().countWords(in[k]);
            if (!got.equals(want.get(k))) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

Here is the map after each word. The first three words are new, so each gets a counter of 1. The fourth word, "the", is already in the map with a counter of 1, so it becomes 2. The last word, "dog", is new and gets 1.

| Word | Seen before? | Map after |
|---|---|---|
| "the" | no | the: 1 |
| "cat" | no | the: 1, cat: 1 |
| "saw" | no | the: 1, cat: 1, saw: 1 |
| "the" | yes | the: 2, cat: 1, saw: 1 |
| "dog" | no | the: 2, cat: 1, saw: 1, dog: 1 |

The loop looks at each of the `n` words once, and each lookup and update is O(1) on average, so counting takes O(n) time. The map holds at most one entry per different word, so the extra space is O(n) in the worst case, when every word is different.

Each language has its own way of saying "the counter, or 0 if there isn't one yet". Python uses `counts.get(w, 0)`, Java `getOrDefault(w, 0)` and JavaScript `counts.get(w) ?? 0`, where `??` means "use the right side if the left is missing". Python also has a ready-made counter, `collections.Counter`, that does this whole job in one line.

## Sets: a hash map with only keys

Sometimes you don't need a value at all. You only want to know "have I seen this before?" A set is a collection of keys with no values and no repeats, stored with the same hash trick. Adding a key and checking whether a key is in the set are both O(1) on average. Python calls it a `set`, Java a `HashSet` and JavaScript a `Set`. Go has no set of its own, so people use a map whose values they ignore, such as `map[string]bool`.

Here is a set finding the first letter that repeats in "swiss". We read the letters in order. "s" isn't in the set, so we add it. "w" isn't, so we add it. "i" isn't, so we add it. Then comes "s" again, and this time it is already in the set, so "s" is the answer. We found it after reading 4 letters, with 4 quick checks.

| Letter | In the set? | Set after |
|---|---|---|
| s | no | {s} |
| w | no | {s, w} |
| i | no | {s, w, i} |
| s | yes, stop | answer "s" |

The saving gets large as the input grows. To find out whether a list of 1,000,000 numbers has any number twice, comparing every number with every other number takes 499,999,500,000 comparisons, which is O(n²). Putting the numbers in a set one by one and stopping when one is already there takes at most 1,000,000 adds and checks, which is O(n). The cost is memory: the set can hold up to 1,000,000 numbers. Trading memory for speed like this is behind many of the problems in the next chapter.

## What can be a key

A key must not change after it goes into the map. If it did, its hash would change too, and the map would look in the wrong slot and never find it again. Numbers and strings are safe keys. In Python a list can't be a key at all, and Python stops you with an error saying the type is "unhashable". Use a tuple, a list that can't be changed, instead. In Java you can use any object as a key, but if you change it after putting it in, lookups quietly stop finding it.

## Common mistakes

The most common mistake is checking "have I seen this?" with a list instead of a set. The code looks the same, `x in seen`, but on a list that check is a hidden loop of up to `n` steps, so a loop around it makes the whole solution O(n²). Changing one word, list to set, makes it O(n).

The second is expecting a hash map to keep things in order. Python's `dict` and JavaScript's `Map` and `Set` remember the order you added keys in, but Python's `set`, Java's `HashMap` and Go's `map` make no such promise. Go even shuffles the order on purpose each time you loop over a map, so nobody comes to rely on it. If you need sorted keys, sort them.

The third is reading a key that isn't there. In Python, `counts[w]` on a missing key raises an error, while `counts.get(w)` returns `None`.

The last is forgetting the "on average". A hash map lookup is O(1) on average, not in every possible case, and hashing a long string key costs time in proportion to its length. Saying both in an interview shows you know where the O(1) comes from.

## Questions interviewers ask

- **How does a hash map find a key in O(1)?** It hashes the key to a slot index and checks only that slot.
- **What is a collision?** Two keys hashing to the same slot; handled with chaining or probing.
- **What is the worst case for a hash map lookup?** O(n), when many keys collide.
- **Map or set?** A map stores a value per key; a set only records membership.
- **Why can't a mutable list be a key in Python?** Its hash would change when it changed, so the map couldn't find it.
- **Does a hash map keep insertion order?** Depends on the language: Python's dict and JavaScript's Map do; Java's HashMap and Go's map don't.
