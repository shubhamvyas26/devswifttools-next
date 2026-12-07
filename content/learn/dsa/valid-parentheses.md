---
title: Valid Parentheses
summary: >-
  Check that every bracket in a string is closed by the right kind, in
  the right order: repeatedly deleting matched pairs, then a stack that
  remembers which brackets are still open.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

You are given a string `s` made only of the characters `(`, `)`, `{`, `}`, `[` and `]`. Return `True` if the brackets are **valid**:

- every opening bracket is closed by a bracket of the same kind,
- brackets close in the right order, the most recently opened first,
- every closing bracket has an opening bracket before it.

`"()[]{}"` and `"{[]}"` are valid. `"(]"` is not: a `(` is closed by a `]`. `"([)]"` is not either: the `[` was opened last, so it must close before the `(`. `"(("` is not, because nothing closes them, and `"))"` is not, because nothing opened them.

### What the limits tell us

`s` has between 1 and 10,000 characters. A string of odd length can never be valid, since brackets come in pairs. 10,000 is small, so even an O(n²) method would finish, but the stack method is O(n) and shorter.

## Approach 1: Delete matched pairs until nothing changes

### Intuition

In any valid string, some pair of brackets must sit right next to each other: `()`, `[]` or `{}`. Remove it, and what's left is still valid. So keep deleting adjacent pairs. If the string ends up empty, it was valid. If it gets stuck with brackets left, it wasn't.


```go
package main

import (
	"fmt"
	"strings"
)

func isValid(s string) bool {
	for {
		next := strings.NewReplacer("()", "", "[]", "", "{}", "").Replace(s)
		if next == s {
			return s == ""
		}
		s = next
	}
}

// --- tests ---
func main() {
	in := []string{"()", "()[]{}", "(]", "([)]", "{[]}", "((", "))", "(([]){})", "]"}
	want := []bool{true, true, false, false, true, false, false, true, false}
	for k := range in {
		if got := isValid(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function isValid(s) {
  for (;;) {
    const next = s.replaceAll('()', '').replaceAll('[]', '').replaceAll('{}', '');
    if (next === s) return s === '';
    s = next;
  }
}

// --- tests ---
const cases = [
  ['()', true], ['()[]{}', true], ['(]', false], ['([)]', false], ['{[]}', true],
  ['((', false], ['))', false], ['(([]){})', true], [']', false],
];
for (const [s, want] of cases) {
  const got = isValid(s);
  if (got !== want) throw new Error(`${s}: got ${got}`);
}
console.log('ok');
```

```python
def is_valid(s):
    while True:
        nxt = s.replace("()", "").replace("[]", "").replace("{}", "")
        if nxt == s:
            return s == ""
        s = nxt

# --- tests ---
CASES = [
    ("()", True), ("()[]{}", True), ("(]", False), ("([)]", False), ("{[]}", True),
    ("((", False), ("))", False), ("(([]){})", True), ("]", False),
]
for s, want in CASES:
    assert is_valid(s) == want, (s, want)
print("ok")
```

```java
class Solution {
    boolean isValid(String s) {
        while (true) {
            String next = s.replace("()", "").replace("[]", "").replace("{}", "");
            if (next.equals(s)) return s.isEmpty();
            s = next;
        }
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"()", "()[]{}", "(]", "([)]", "{[]}", "((", "))", "(([]){})", "]"};
        boolean[] want = {true, true, false, false, true, false, false, true, false};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isValid(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each round scans the whole string and removes at least one pair, and a deeply nested string like `((((…))))` loses only one pair per round. That's up to n/2 rounds of O(n) work: O(n²) time. Each round also builds a new string, O(n) space.

## Approach 2: A stack of open brackets

### Intuition

Read the string left to right, the way you'd check it by eye. Keep a pile of brackets that are open but not yet closed, with the most recent on top. That pile is a **stack**: you add to the top and remove from the top, last in, first out, exactly the order brackets must close in.

- An opening bracket goes on top of the stack.
- A closing bracket must match the bracket on top. If the stack is empty or the top is a different kind, the string is invalid. If it matches, pop the top: that pair is done.
- At the end, the stack must be empty; anything left was never closed.

### Algorithm

1. Make an empty stack and a map from each closing bracket to its opening partner.
2. For each character `c`:
   1. If `c` is an opening bracket, push it.
   2. Otherwise, if the stack is empty or its top isn't `c`'s partner, return `False`; else pop.
3. Return whether the stack is empty.


```go
package main

import "fmt"

func isValid(s string) bool {
	pair := map[rune]rune{')': '(', ']': '[', '}': '{'}
	stack := []rune{}
	for _, c := range s {
		open, isClose := pair[c]
		if !isClose {
			stack = append(stack, c)
			continue
		}
		if len(stack) == 0 || stack[len(stack)-1] != open {
			return false
		}
		stack = stack[:len(stack)-1]
	}
	return len(stack) == 0
}

// --- tests ---
func main() {
	in := []string{"()", "()[]{}", "(]", "([)]", "{[]}", "((", "))", "(([]){})", "]"}
	want := []bool{true, true, false, false, true, false, false, true, false}
	for k := range in {
		if got := isValid(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function isValid(s) {
  const pair = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const c of s) {
    if (!(c in pair)) {
      stack.push(c);
    } else if (stack.length === 0 || stack.pop() !== pair[c]) {
      return false;
    }
  }
  return stack.length === 0;
}

// --- tests ---
const cases = [
  ['()', true], ['()[]{}', true], ['(]', false], ['([)]', false], ['{[]}', true],
  ['((', false], ['))', false], ['(([]){})', true], [']', false],
];
for (const [s, want] of cases) {
  const got = isValid(s);
  if (got !== want) throw new Error(`${s}: got ${got}`);
}
console.log('ok');
```

```python
def is_valid(s):
    pair = {")": "(", "]": "[", "}": "{"}
    stack = []
    for c in s:
        if c not in pair:
            stack.append(c)
        elif not stack or stack.pop() != pair[c]:
            return False
    return not stack

# --- tests ---
CASES = [
    ("()", True), ("()[]{}", True), ("(]", False), ("([)]", False), ("{[]}", True),
    ("((", False), ("))", False), ("(([]){})", True), ("]", False),
]
for s, want in CASES:
    assert is_valid(s) == want, (s, want)
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;

class Solution {
    boolean isValid(String s) {
        Map<Character, Character> pair = Map.of(')', '(', ']', '[', '}', '{');
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (!pair.containsKey(c)) {
                stack.push(c);
            } else if (stack.isEmpty() || (char) stack.pop() != pair.get(c)) {
                return false;
            }
        }
        return stack.isEmpty();
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[] in = {"()", "()[]{}", "(]", "([)]", "{[]}", "((", "))", "(([]){})", "]"};
        boolean[] want = {true, true, false, false, true, false, false, true, false};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isValid(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for {[]} the stack pushes { and [, then ] pops [ and } pops {, leaving it empty, so the string is valid; for ([)] the stack pushes ( and [, then ) finds [ on top instead of (, so the string is invalid](/diagrams/dsa/valid-parentheses.svg)

### Walkthrough on the example

`s = "([)]"`:

| Character | Action | Stack after |
|---|---|---|
| `(` | push | `(` |
| `[` | push | `( [` |
| `)` | top is `[`, partner of `)` is `(`: mismatch | return `False` |

For `"{[]}"`: push `{`, push `[`, `]` matches `[` and pops, `}` matches `{` and pops, the stack is empty: `True`.

### How the code works

Line numbers are from the Python tab.

Line 2 maps each closing bracket to its opening partner; a character that isn't a key is an opening bracket. Line 5 pushes opening brackets. Line 6 handles a closing bracket: `not stack` catches a closing bracket with nothing open, as in `"]"`, and `stack.pop()` removes the top and compares it with the partner in one go. Popping before knowing whether it matches is fine, because a mismatch returns `False` immediately. Line 8 returns `True` only if nothing is left open.

Java uses an `ArrayDeque` as the stack; the old `Stack` class works but is slower and not recommended. In Go and JavaScript, a slice or array with push and pop at the end is the stack. One Java detail: `stack.pop()` and `pair.get(c)` both return `Character` objects, and `!=` between two objects compares identity, not value. That would happen to work for brackets, because Java caches `Character` objects up to 127, but the code casts one side to `char` so the comparison is by value and doesn't rely on the cache.

### Complexity

Each character is pushed or popped at most once: O(n) time. The stack holds at most n/2 brackets in a valid prefix, or n in the worst case like `"(((("`, so O(n) space.

## Which one to use

The stack. It reads the string once and states the rule directly: the last bracket opened must be the first closed.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Delete matched pairs until nothing changes | O(n²) | O(n) | a neat observation |
| Stack of open brackets | O(n) | O(n) | the answer to give |

## Questions interviewers ask

- **Why a stack?** Brackets must close in last-opened, first-closed order, which is exactly what a stack gives.
- **What if there's only one kind of bracket?** A counter is enough: add 1 for `(`, subtract for `)`, never go below 0, end at 0.
- **What's the minimum number of insertions to make a string valid?** Track unmatched opens and unmatched closes in one pass.
- **How would you find the longest valid substring?** A stack of indexes, or two passes with counters.
- **Where do stacks show up for real?** Parsers, undo histories, function calls, expression evaluation, HTML tag matching.
