---
title: Implement Trie (Prefix Tree)
summary: >-
  Build a structure that stores words and answers "is this word stored?"
  and "does any stored word start with this prefix?": a plain set that
  scans every word for prefixes, then a trie, where every word is a path
  of letters from the root and shared prefixes are stored once.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Implement a `Trie` class with three operations:

- `insert(word)` stores `word`.
- `search(word)` returns `True` if `word` was stored, exactly.
- `startsWith(prefix)` returns `True` if any stored word begins with `prefix`.

After `insert("apple")`: `search("apple")` is `True`, `search("app")` is `False` (it's only a prefix), and `startsWith("app")` is `True`. After `insert("app")`, `search("app")` becomes `True`.

Autocomplete, spell checkers, phone contact search and IP routing tables all answer "what starts with this?" questions, and tries (from re*trie*val, usually said "try") are a classic way to do it.

### What the limits tell us

Words and prefixes are 1 to 2,000 lowercase letters, with up to 30,000 calls in total. With a set, `search` is easy, but `startsWith` has to look at every stored word: up to 30,000 words of up to 2,000 letters. The goal is to make both operations depend only on the length of the query.

## Approach 1: A set, scanning for prefixes

### Intuition

Store the words in a hash set. `search` is a set lookup. `startsWith` checks each stored word to see whether it begins with the prefix.


```go
package main

import (
	"fmt"
	"strings"
)

type Trie struct{ words map[string]bool }

func Constructor() Trie { return Trie{words: map[string]bool{}} }

func (t *Trie) Insert(word string)      { t.words[word] = true }
func (t *Trie) Search(word string) bool { return t.words[word] }
func (t *Trie) StartsWith(prefix string) bool {
	for w := range t.words {
		if strings.HasPrefix(w, prefix) {
			return true
		}
	}
	return false
}

// --- tests ---
func main() {
	t := Constructor()
	t.Insert("apple")
	got := []bool{t.Search("apple"), t.Search("app"), t.StartsWith("app")}
	t.Insert("app")
	got = append(got, t.Search("app"), t.Search("apples"), t.StartsWith("b"), t.StartsWith("apple"), t.Search("ap"))
	want := []bool{true, false, true, true, false, false, true, false}
	if fmt.Sprint(got) != fmt.Sprint(want) {
		panic(fmt.Sprint("got ", got))
	}
	fmt.Println("ok")
}
```

```javascript
class Trie {
  constructor() {
    this.words = new Set();
  }
  insert(word) {
    this.words.add(word);
  }
  search(word) {
    return this.words.has(word);
  }
  startsWith(prefix) {
    for (const w of this.words) if (w.startsWith(prefix)) return true;
    return false;
  }
}

// --- tests ---
const t = new Trie();
t.insert('apple');
const got = [t.search('apple'), t.search('app'), t.startsWith('app')];
t.insert('app');
got.push(t.search('app'), t.search('apples'), t.startsWith('b'), t.startsWith('apple'), t.search('ap'));
if (JSON.stringify(got) !== JSON.stringify([true, false, true, true, false, false, true, false])) throw new Error(`got ${got}`);
console.log('ok');
```

```python
class Trie:
    def __init__(self):
        self.words = set()

    def insert(self, word):
        self.words.add(word)

    def search(self, word):
        return word in self.words

    def starts_with(self, prefix):
        return any(w.startswith(prefix) for w in self.words)

# --- tests ---
t = Trie()
t.insert("apple")
got = [t.search("apple"), t.search("app"), t.starts_with("app")]
t.insert("app")
got += [t.search("app"), t.search("apples"), t.starts_with("b"), t.starts_with("apple"), t.search("ap")]
assert got == [True, False, True, True, False, False, True, False], got
print("ok")
```

```java
import java.util.HashSet;
import java.util.List;
import java.util.Set;

class Trie {
    private final Set<String> words = new HashSet<>();

    void insert(String word) { words.add(word); }
    boolean search(String word) { return words.contains(word); }
    boolean startsWith(String prefix) {
        for (String w : words) if (w.startsWith(prefix)) return true;
        return false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Trie t = new Trie();
        t.insert("apple");
        boolean a = t.search("apple"), b = t.search("app"), c = t.startsWith("app");
        t.insert("app");
        List<Boolean> got = List.of(a, b, c, t.search("app"), t.search("apples"), t.startsWith("b"), t.startsWith("apple"), t.search("ap"));
        if (!got.equals(List.of(true, false, true, true, false, false, true, false))) throw new RuntimeException("got " + got);
        System.out.println("ok");
    }
}
```

### Complexity

`insert` and `search` are O(L) for a word of length `L` (hashing reads every letter). `startsWith` is O(N · P) for `N` stored words and a prefix of length `P`: it gets slower as the set grows. Space is the total length of all words.

## Approach 2: A trie

### Intuition

Store words as **paths** in a tree. The root stands for the empty string. Each node has up to 26 children, one per letter; following the edges for `c`, `a`, `t` from the root spells `"cat"`. Each node also has a flag, `end`, saying whether a stored word ends exactly there.

- `insert` walks down letter by letter, creating missing children, and sets `end` on the last node.
- `search` walks down; it fails if a child is missing, and at the end it needs `end` to be set. `"app"` exists as a path inside `"apple"`, but until `"app"` is inserted, its last node's `end` is false.
- `startsWith` is the same walk without the `end` check: if the path exists, some word continues it.

Words that share a prefix share the nodes for it, so `"apple"`, `"apply"` and `"app"` store `a → p → p` once. And every operation costs the length of the query, no matter how many words are stored.

### Algorithm

- A node has `children` (letter → node) and `end` (bool).
- `walk(s)`: start at the root; for each letter, move to that child, or return nothing if it's missing. Return the node reached.
- `insert(word)`: walk, creating children as needed; set `end = True` on the last node.
- `search(word)`: `node = walk(word)`; return `node` exists and `node.end`.
- `startsWith(prefix)`: return `walk(prefix)` exists.


```go
package main

import "fmt"

type node struct {
	children [26]*node
	end      bool
}

type Trie struct{ root *node }

func Constructor() Trie { return Trie{root: &node{}} }

func (t *Trie) Insert(word string) {
	n := t.root
	for i := 0; i < len(word); i++ {
		c := word[i] - 'a'
		if n.children[c] == nil {
			n.children[c] = &node{}
		}
		n = n.children[c]
	}
	n.end = true
}

func (t *Trie) walk(s string) *node {
	n := t.root
	for i := 0; i < len(s) && n != nil; i++ {
		n = n.children[s[i]-'a']
	}
	return n
}

func (t *Trie) Search(word string) bool {
	n := t.walk(word)
	return n != nil && n.end
}

func (t *Trie) StartsWith(prefix string) bool { return t.walk(prefix) != nil }

// --- tests ---
func main() {
	t := Constructor()
	t.Insert("apple")
	got := []bool{t.Search("apple"), t.Search("app"), t.StartsWith("app")}
	t.Insert("app")
	got = append(got, t.Search("app"), t.Search("apples"), t.StartsWith("b"), t.StartsWith("apple"), t.Search("ap"))
	want := []bool{true, false, true, true, false, false, true, false}
	if fmt.Sprint(got) != fmt.Sprint(want) {
		panic(fmt.Sprint("got ", got))
	}
	fmt.Println("ok")
}
```

```javascript
class TrieNode {
  constructor() {
    this.children = new Map();
    this.end = false;
  }
}

class Trie {
  constructor() {
    this.root = new TrieNode();
  }
  insert(word) {
    let n = this.root;
    for (const c of word) {
      if (!n.children.has(c)) n.children.set(c, new TrieNode());
      n = n.children.get(c);
    }
    n.end = true;
  }
  walk(s) {
    let n = this.root;
    for (const c of s) {
      n = n.children.get(c);
      if (!n) return null;
    }
    return n;
  }
  search(word) {
    return this.walk(word)?.end === true;
  }
  startsWith(prefix) {
    return this.walk(prefix) !== null;
  }
}

// --- tests ---
const t = new Trie();
t.insert('apple');
const got = [t.search('apple'), t.search('app'), t.startsWith('app')];
t.insert('app');
got.push(t.search('app'), t.search('apples'), t.startsWith('b'), t.startsWith('apple'), t.search('ap'));
if (JSON.stringify(got) !== JSON.stringify([true, false, true, true, false, false, true, false])) throw new Error(`got ${got}`);
console.log('ok');
```

```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.end = False


class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        n = self.root
        for c in word:
            n = n.children.setdefault(c, TrieNode())
        n.end = True

    def _walk(self, s):
        n = self.root
        for c in s:
            n = n.children.get(c)
            if n is None:
                return None
        return n

    def search(self, word):
        n = self._walk(word)
        return n is not None and n.end

    def starts_with(self, prefix):
        return self._walk(prefix) is not None

# --- tests ---
t = Trie()
t.insert("apple")
got = [t.search("apple"), t.search("app"), t.starts_with("app")]
t.insert("app")
got += [t.search("app"), t.search("apples"), t.starts_with("b"), t.starts_with("apple"), t.search("ap")]
assert got == [True, False, True, True, False, False, True, False], got
print("ok")
```

```java
import java.util.List;

class Trie {
    private static final class Node {
        final Node[] children = new Node[26];
        boolean end;
    }

    private final Node root = new Node();

    void insert(String word) {
        Node n = root;
        for (char ch : word.toCharArray()) {
            int c = ch - 'a';
            if (n.children[c] == null) n.children[c] = new Node();
            n = n.children[c];
        }
        n.end = true;
    }

    private Node walk(String s) {
        Node n = root;
        for (int i = 0; i < s.length() && n != null; i++) n = n.children[s.charAt(i) - 'a'];
        return n;
    }

    boolean search(String word) {
        Node n = walk(word);
        return n != null && n.end;
    }

    boolean startsWith(String prefix) { return walk(prefix) != null; }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Trie t = new Trie();
        t.insert("apple");
        boolean a = t.search("apple"), b = t.search("app"), c = t.startsWith("app");
        t.insert("app");
        List<Boolean> got = List.of(a, b, c, t.search("app"), t.search("apples"), t.startsWith("b"), t.startsWith("apple"), t.search("ap"));
        if (!got.equals(List.of(true, false, true, true, false, false, true, false))) throw new RuntimeException("got " + got);
        System.out.println("ok");
    }
}
```

![Diagram: a trie holding app and apple is one path from the root through a, p and p, where app ends, then l and e, where apple ends; searching for ap reaches a node that is not a word end, so it returns False](/diagrams/dsa/implement-trie.svg)

### Walkthrough on the example

After `insert("apple")` and `insert("app")`, the trie is one path; `*` marks nodes where a word ends:

```text
root ─ a ─ p ─ p* ─ l ─ e*
```

| Call | Walk | Result |
|---|---|---|
| `search("app")` | a, p, p: node exists, `end` set | `True` |
| `search("ap")` | a, p: node exists, `end` not set | `False` |
| `search("apples")` | a, p, p, l, e, then no `s` child | `False` |
| `startsWith("apple")` | a, p, p, l, e: node exists | `True` |
| `startsWith("b")` | no `b` child at the root | `False` |

### How the code works

Line numbers are from the Python tab.

Lines 1 to 4 define a node: a dictionary of children and the `end` flag. Lines 11 to 15 insert: `setdefault` returns the existing child or creates and stores a new one in one call, and line 15 marks the word's end. Lines 17 to 23 walk a string and return the node reached, or `None` as soon as a letter is missing. `search` on lines 25 to 27 needs the node **and** its flag; `starts_with` on lines 29 and 30 needs only the node.

The Go and Java tabs use a fixed array of 26 children per node, indexed by `letter − 'a'`: faster than a hash map, at the cost of 26 slots per node even when most are empty. Python and JavaScript use a map, which only stores the letters actually present and works for any alphabet.

### Complexity

Every operation walks the query once: O(L) time for a word or prefix of length `L`, however many words are stored. Space is at most one node per letter inserted, O(total letters), and less when words share prefixes.

## Which one to use

The trie. It's the only option here where `startsWith` doesn't slow down as more words are added. Choose the child representation to fit the alphabet: arrays for a small fixed alphabet, maps for anything else.

| Approach | `search` | `startsWith` | Good for |
|---|---|---|---|
| Hash set | O(L) | O(N · P) | exact lookups only |
| Sorted list + binary search | O(L log N) | O(P log N) | a static word list |
| Trie | O(L) | O(P) | the answer to give |

## Questions interviewers ask

- **Why does a node need an `end` flag?** A path can exist as the prefix of a longer word without being a stored word.
- **Array or map for children?** An array of 26 is faster for lowercase letters; a map saves memory and handles any alphabet.
- **How do you list every word with a given prefix (autocomplete)?** Walk to the prefix's node, then depth-first through everything below it.
- **How do you delete a word?** Unset its `end` flag, then remove nodes on the way back up that have no children and no `end`.
- **Where do tries make other problems easier?** Word Search II, Design Add and Search Words (with `.` wildcards), and Word Break with many words.
