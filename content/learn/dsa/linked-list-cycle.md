---
title: Linked List Cycle
summary: >-
  Tell whether a linked list loops back on itself: remembering every
  node seen, then Floyd's tortoise and hare, two pointers at different
  speeds that must meet inside any loop, in constant space.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

You are given the head of a linked list. Return `True` if the list has a **cycle**: some node's `next` points back to an earlier node, so following `next` goes round forever. Return `False` if following `next` eventually reaches the end.

In `3 → 2 → 0 → −4` where `−4.next` points back to the node `2`, there's a cycle. In `1 → 2` with nothing after 2, there isn't.

The cycle is about **nodes**, not values. Two different nodes can hold the same value without any cycle, so comparing values doesn't work.

### What the limits tell us

Up to 10,000 nodes. The follow-up asks for O(1) extra memory, which rules out remembering the nodes you've visited.

A naive walk "until the end" never ends on a cyclic list. Any solution needs either memory of where it's been, or another way to notice it's going round.

## Approach 1: Remember every node seen

### Intuition

Walk the list and put each **node** (its identity, not its value) in a set. If you reach a node that's already in the set, you've come round: a cycle. If you reach the end, there's none.

The tests build a list from an array plus a position `pos`: the last node's `next` points to the node at index `pos`, or nowhere if `pos` is −1.


```go
package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func hasCycle(head *ListNode) bool {
	seen := map[*ListNode]bool{}
	for n := head; n != nil; n = n.Next {
		if seen[n] {
			return true
		}
		seen[n] = true
	}
	return false
}

// --- tests ---
func build(xs []int, pos int) *ListNode {
	nodes := make([]*ListNode, len(xs))
	for i, v := range xs {
		nodes[i] = &ListNode{Val: v}
		if i > 0 {
			nodes[i-1].Next = nodes[i]
		}
	}
	if len(xs) == 0 {
		return nil
	}
	if pos >= 0 {
		nodes[len(xs)-1].Next = nodes[pos]
	}
	return nodes[0]
}

func main() {
	xs := [][]int{{3, 2, 0, -4}, {1, 2}, {1}, {1}, {}, {1, 1, 1}, {1, 2, 3, 4, 5}}
	pos := []int{1, 0, -1, 0, -1, -1, 4}
	want := []bool{true, true, false, true, false, false, true}
	for k := range xs {
		if got := hasCycle(build(xs[k], pos[k])); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class ListNode {
  constructor(val) {
    this.val = val;
    this.next = null;
  }
}

function hasCycle(head) {
  const seen = new Set();
  for (let n = head; n; n = n.next) {
    if (seen.has(n)) return true;
    seen.add(n);
  }
  return false;
}

// --- tests ---
function build(xs, pos) {
  const nodes = xs.map((v) => new ListNode(v));
  nodes.forEach((n, i) => { if (i > 0) nodes[i - 1].next = n; });
  if (pos >= 0) nodes.at(-1).next = nodes[pos];
  return nodes[0] ?? null;
}
const cases = [
  [[3, 2, 0, -4], 1, true], [[1, 2], 0, true], [[1], -1, false], [[1], 0, true],
  [[], -1, false], [[1, 1, 1], -1, false], [[1, 2, 3, 4, 5], 4, true],
];
for (const [xs, pos, want] of cases) {
  const got = hasCycle(build(xs, pos));
  if (got !== want) throw new Error(`${xs}, ${pos}: got ${got}`);
}
console.log('ok');
```

```python
class ListNode:
    def __init__(self, val):
        self.val = val
        self.next = None


def has_cycle(head):
    seen = set()
    n = head
    while n:
        if n in seen:
            return True
        seen.add(n)
        n = n.next
    return False

# --- tests ---
def build(xs, pos):
    nodes = [ListNode(v) for v in xs]
    for a, b in zip(nodes, nodes[1:]):
        a.next = b
    if pos >= 0:
        nodes[-1].next = nodes[pos]
    return nodes[0] if nodes else None

CASES = [
    ([3, 2, 0, -4], 1, True), ([1, 2], 0, True), ([1], -1, False), ([1], 0, True),
    ([], -1, False), ([1, 1, 1], -1, False), ([1, 2, 3, 4, 5], 4, True),
]
for xs, pos, want in CASES:
    assert has_cycle(build(xs, pos)) == want, (xs, pos)
print("ok")
```

```java
import java.util.HashSet;
import java.util.Set;

class ListNode {
    int val;
    ListNode next;
    ListNode(int val) { this.val = val; }
}

class Solution {
    boolean hasCycle(ListNode head) {
        Set<ListNode> seen = new HashSet<>();
        for (ListNode n = head; n != null; n = n.next) {
            if (!seen.add(n)) return true;
        }
        return false;
    }
}

// --- tests ---
class Main {
    static ListNode build(int[] xs, int pos) {
        if (xs.length == 0) return null;
        ListNode[] nodes = new ListNode[xs.length];
        for (int i = 0; i < xs.length; i++) {
            nodes[i] = new ListNode(xs[i]);
            if (i > 0) nodes[i - 1].next = nodes[i];
        }
        if (pos >= 0) nodes[xs.length - 1].next = nodes[pos];
        return nodes[0];
    }

    public static void main(String[] args) {
        int[][] xs = {{3, 2, 0, -4}, {1, 2}, {1}, {1}, {}, {1, 1, 1}, {1, 2, 3, 4, 5}};
        int[] pos = {1, 0, -1, 0, -1, -1, 4};
        boolean[] want = {true, true, false, true, false, false, true};
        for (int k = 0; k < xs.length; k++) {
            boolean got = new Solution().hasCycle(build(xs[k], pos[k]));
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each node is visited once before a repeat or the end: O(n) time. The set holds up to n nodes: O(n) space. Java's `HashSet` and Python's `set` use the node's identity here because `ListNode` doesn't override equality; Go's map keys are the pointers themselves.

## Approach 2: Tortoise and hare

### Intuition

Send two pointers down the list: a **slow** one that moves one node per step and a **fast** one that moves two.

- With no cycle, the fast pointer reaches the end first, and we're done.
- With a cycle, both pointers end up going round it. Once both are inside, the fast one gains exactly one node on the slow one each step, so the gap between them shrinks by one every step. It can't jump over: a gap of 1 becomes 0. They must meet.

This is **Floyd's cycle detection**. It needs only the two pointers, no memory of the path.

### Algorithm

1. Set `slow` and `fast` to `head`.
2. While `fast` and `fast.next` are non-empty:
   1. `slow = slow.next`, `fast = fast.next.next`.
   2. If `slow` and `fast` are the same node, return `True`.
3. Return `False`.


```go
package main

import "fmt"

type ListNode struct {
	Val  int
	Next *ListNode
}

func hasCycle(head *ListNode) bool {
	slow, fast := head, head
	for fast != nil && fast.Next != nil {
		slow, fast = slow.Next, fast.Next.Next
		if slow == fast {
			return true
		}
	}
	return false
}

// --- tests ---
func build(xs []int, pos int) *ListNode {
	nodes := make([]*ListNode, len(xs))
	for i, v := range xs {
		nodes[i] = &ListNode{Val: v}
		if i > 0 {
			nodes[i-1].Next = nodes[i]
		}
	}
	if len(xs) == 0 {
		return nil
	}
	if pos >= 0 {
		nodes[len(xs)-1].Next = nodes[pos]
	}
	return nodes[0]
}

func main() {
	xs := [][]int{{3, 2, 0, -4}, {1, 2}, {1}, {1}, {}, {1, 1, 1}, {1, 2, 3, 4, 5}}
	pos := []int{1, 0, -1, 0, -1, -1, 4}
	want := []bool{true, true, false, true, false, false, true}
	for k := range xs {
		if got := hasCycle(build(xs[k], pos[k])); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class ListNode {
  constructor(val) {
    this.val = val;
    this.next = null;
  }
}

function hasCycle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}

// --- tests ---
function build(xs, pos) {
  const nodes = xs.map((v) => new ListNode(v));
  nodes.forEach((n, i) => { if (i > 0) nodes[i - 1].next = n; });
  if (pos >= 0) nodes.at(-1).next = nodes[pos];
  return nodes[0] ?? null;
}
const cases = [
  [[3, 2, 0, -4], 1, true], [[1, 2], 0, true], [[1], -1, false], [[1], 0, true],
  [[], -1, false], [[1, 1, 1], -1, false], [[1, 2, 3, 4, 5], 4, true],
];
for (const [xs, pos, want] of cases) {
  const got = hasCycle(build(xs, pos));
  if (got !== want) throw new Error(`${xs}, ${pos}: got ${got}`);
}
console.log('ok');
```

```python
class ListNode:
    def __init__(self, val):
        self.val = val
        self.next = None


def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False

# --- tests ---
def build(xs, pos):
    nodes = [ListNode(v) for v in xs]
    for a, b in zip(nodes, nodes[1:]):
        a.next = b
    if pos >= 0:
        nodes[-1].next = nodes[pos]
    return nodes[0] if nodes else None

CASES = [
    ([3, 2, 0, -4], 1, True), ([1, 2], 0, True), ([1], -1, False), ([1], 0, True),
    ([], -1, False), ([1, 1, 1], -1, False), ([1, 2, 3, 4, 5], 4, True),
]
for xs, pos, want in CASES:
    assert has_cycle(build(xs, pos)) == want, (xs, pos)
print("ok")
```

```java
class ListNode {
    int val;
    ListNode next;
    ListNode(int val) { this.val = val; }
}

class Solution {
    boolean hasCycle(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) return true;
        }
        return false;
    }
}

// --- tests ---
class Main {
    static ListNode build(int[] xs, int pos) {
        if (xs.length == 0) return null;
        ListNode[] nodes = new ListNode[xs.length];
        for (int i = 0; i < xs.length; i++) {
            nodes[i] = new ListNode(xs[i]);
            if (i > 0) nodes[i - 1].next = nodes[i];
        }
        if (pos >= 0) nodes[xs.length - 1].next = nodes[pos];
        return nodes[0];
    }

    public static void main(String[] args) {
        int[][] xs = {{3, 2, 0, -4}, {1, 2}, {1}, {1}, {}, {1, 1, 1}, {1, 2, 3, 4, 5}};
        int[] pos = {1, 0, -1, 0, -1, -1, 4};
        boolean[] want = {true, true, false, true, false, false, true};
        for (int k = 0; k < xs.length; k++) {
            boolean got = new Solution().hasCycle(build(xs[k], pos[k]));
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Diagram: the list 3, 2, 0, minus 4, where minus 4 points back to 2; slow moves one node a step and fast moves two, and after three steps both are on minus 4, which proves the cycle](/diagrams/dsa/linked-list-cycle.svg)

### Walkthrough on the example

`3 → 2 → 0 → −4`, with `−4` pointing back to `2`. Nodes are named by value:

| Step | `slow` | `fast` | Same? |
|---|---|---|---|
| start | 3 | 3 | (not checked) |
| 1 | 2 | 0 | no |
| 2 | 0 | 2 | no |
| 3 | −4 | −4 | yes: cycle |

### How the code works

Line numbers are from the Python tab.

Line 8 starts both pointers at the head. Line 9 checks `fast` and `fast.next` before the double step on line 11, so a list without a cycle never dereferences an empty pointer; `slow` needs no check, since it's always behind `fast`. Line 12 compares **identity** with `is`: two nodes with equal values aren't the same node, as the `[1, 1, 1]` test shows. The check comes after moving, because at the start both pointers are on the head and would match trivially.

### Why it's correct

Without a cycle, `fast` reaches the end and the loop stops with `False`; it never reports a false cycle, since two pointers on a straight list at different speeds can't land on the same node after the start. With a cycle of length `c`, both pointers enter it within n steps. From then on, the distance from `fast` forward to `slow` around the cycle drops by 1 each step, so within `c` more steps it reaches 0 and they meet.

### Complexity

O(n) time: at most n steps to enter the cycle and at most `c ≤ n` more to meet. O(1) extra space.

## Which one to use

Tortoise and hare. The set is a fine first answer and easy to explain, but the follow-up always asks for O(1) space.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Set of visited nodes | O(n) | O(n) | a first answer |
| Tortoise and hare | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **Why must the pointers meet inside a cycle?** The gap between them shrinks by exactly one each step, so it can't skip zero.
- **Why compare nodes rather than values?** Different nodes can hold equal values.
- **How do you find where the cycle starts?** After they meet, move one pointer to the head; step both one at a time; they meet at the start.
- **How do you find the cycle's length?** From the meeting point, walk until you return to it, counting steps.
- **Where else is this used?** Find the Duplicate Number, Happy Number, and finding the middle of a list (fast reaches the end when slow is halfway).
