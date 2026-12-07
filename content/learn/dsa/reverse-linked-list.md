---
title: Reverse Linked List
summary: >-
  Reverse a singly linked list: copying values into an array, then
  turning every arrow around in place with three pointers, and the
  recursive version that does the same from the back.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

A **singly linked list** is a chain of nodes. Each node holds a value and a pointer, `next`, to the following node; the last node's `next` is empty (`nil`, `null` or `None`). You hold only the first node, the **head**.

Given the head, reverse the list and return the new head. `1 → 2 → 3 → 4 → 5` becomes `5 → 4 → 3 → 2 → 1`. An empty list stays empty.

### What the limits tell us

Up to 5,000 nodes. Any O(n) method is fine. The interesting parts are doing it in O(1) extra space and not losing the rest of the list while you rewire it.

## Approach 1: Copy the values out and back

### Intuition

Walk the list and collect the values in an array. Walk it again and write them back in reverse order. The nodes stay where they are; only their values change.

The tests in every tab build a list from an array, run the function, and turn the result back into an array to compare.


```go
package main

import (
	"fmt"
	"slices"
)

type ListNode struct {
	Val  int
	Next *ListNode
}

func reverseList(head *ListNode) *ListNode {
	vals := []int{}
	for n := head; n != nil; n = n.Next {
		vals = append(vals, n.Val)
	}
	for n, i := head, len(vals)-1; n != nil; n, i = n.Next, i-1 {
		n.Val = vals[i]
	}
	return head
}

// --- tests ---
func build(xs []int) *ListNode {
	var head *ListNode
	for i := len(xs) - 1; i >= 0; i-- {
		head = &ListNode{xs[i], head}
	}
	return head
}

func toSlice(n *ListNode) []int {
	out := []int{}
	for ; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func main() {
	for _, xs := range [][]int{{1, 2, 3, 4, 5}, {1, 2}, {7}, {}} {
		want := slices.Clone(xs)
		slices.Reverse(want)
		if got := toSlice(reverseList(build(xs))); !slices.Equal(got, want) {
			panic(fmt.Sprint(xs, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class ListNode {
  constructor(val, next = null) {
    this.val = val;
    this.next = next;
  }
}

function reverseList(head) {
  const vals = [];
  for (let n = head; n; n = n.next) vals.push(n.val);
  for (let n = head; n; n = n.next) n.val = vals.pop();
  return head;
}

// --- tests ---
const build = (xs) => xs.reduceRight((next, v) => new ListNode(v, next), null);
const toArray = (n) => {
  const out = [];
  for (; n; n = n.next) out.push(n.val);
  return out;
};
for (const xs of [[1, 2, 3, 4, 5], [1, 2], [7], []]) {
  const got = toArray(reverseList(build(xs)));
  if (JSON.stringify(got) !== JSON.stringify(xs.toReversed())) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
class ListNode:
    def __init__(self, val, next=None):
        self.val = val
        self.next = next


def reverse_list(head):
    vals = []
    n = head
    while n:
        vals.append(n.val)
        n = n.next
    n = head
    while n:
        n.val = vals.pop()
        n = n.next
    return head

# --- tests ---
def build(xs):
    head = None
    for v in reversed(xs):
        head = ListNode(v, head)
    return head

def to_list(n):
    out = []
    while n:
        out.append(n.val)
        n = n.next
    return out

for xs in ([1, 2, 3, 4, 5], [1, 2], [7], []):
    assert to_list(reverse_list(build(xs))) == xs[::-1], xs
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

class ListNode {
    int val;
    ListNode next;
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}

class Solution {
    ListNode reverseList(ListNode head) {
        List<Integer> vals = new ArrayList<>();
        for (ListNode n = head; n != null; n = n.next) vals.add(n.val);
        for (ListNode n = head; n != null; n = n.next) n.val = vals.removeLast();
        return head;
    }
}

// --- tests ---
class Main {
    static ListNode build(int[] xs) {
        ListNode head = null;
        for (int i = xs.length - 1; i >= 0; i--) head = new ListNode(xs[i], head);
        return head;
    }

    static List<Integer> toList(ListNode n) {
        List<Integer> out = new ArrayList<>();
        for (; n != null; n = n.next) out.add(n.val);
        return out;
    }

    public static void main(String[] args) {
        int[][] cases = {{1, 2, 3, 4, 5}, {1, 2}, {7}, {}};
        for (int[] xs : cases) {
            List<Integer> want = new ArrayList<>();
            for (int i = xs.length - 1; i >= 0; i--) want.add(xs[i]);
            List<Integer> got = toList(new Solution().reverseList(build(xs)));
            if (!got.equals(want)) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Two passes: O(n) time. The array of values is O(n) extra space. It also isn't really reversing the list: code elsewhere holding a pointer to the node with value 5 now finds it holds 1. Interviewers usually ask for the nodes themselves to be relinked.

## Approach 2: Turn the arrows around in place

### Intuition

Walk the list once and flip each node's `next` to point backwards. The danger is that flipping `cur.next` loses the only way to the rest of the list. So save it first.

Keep three pointers:

- `prev`: the head of the part already reversed (empty at the start),
- `cur`: the node being flipped,
- `nxt`: the rest of the list, saved before flipping.

Each step: save `nxt = cur.next`, point `cur.next` at `prev`, then move both `prev` and `cur` one step forward. When `cur` runs off the end, `prev` is the last node, which is the new head.

### Algorithm

1. Set `prev` to empty and `cur` to `head`.
2. While `cur` isn't empty:
   1. `nxt = cur.next`.
   2. `cur.next = prev`.
   3. `prev = cur`, then `cur = nxt`.
3. Return `prev`.


```go
package main

import (
	"fmt"
	"slices"
)

type ListNode struct {
	Val  int
	Next *ListNode
}

func reverseList(head *ListNode) *ListNode {
	var prev *ListNode
	cur := head
	for cur != nil {
		nxt := cur.Next
		cur.Next = prev
		prev, cur = cur, nxt
	}
	return prev
}

// --- tests ---
func build(xs []int) *ListNode {
	var head *ListNode
	for i := len(xs) - 1; i >= 0; i-- {
		head = &ListNode{xs[i], head}
	}
	return head
}

func toSlice(n *ListNode) []int {
	out := []int{}
	for ; n != nil; n = n.Next {
		out = append(out, n.Val)
	}
	return out
}

func main() {
	for _, xs := range [][]int{{1, 2, 3, 4, 5}, {1, 2}, {7}, {}} {
		want := slices.Clone(xs)
		slices.Reverse(want)
		if got := toSlice(reverseList(build(xs))); !slices.Equal(got, want) {
			panic(fmt.Sprint(xs, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class ListNode {
  constructor(val, next = null) {
    this.val = val;
    this.next = next;
  }
}

function reverseList(head) {
  let prev = null;
  let cur = head;
  while (cur) {
    const nxt = cur.next;
    cur.next = prev;
    prev = cur;
    cur = nxt;
  }
  return prev;
}

// --- tests ---
const build = (xs) => xs.reduceRight((next, v) => new ListNode(v, next), null);
const toArray = (n) => {
  const out = [];
  for (; n; n = n.next) out.push(n.val);
  return out;
};
for (const xs of [[1, 2, 3, 4, 5], [1, 2], [7], []]) {
  const got = toArray(reverseList(build(xs)));
  if (JSON.stringify(got) !== JSON.stringify(xs.toReversed())) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
class ListNode:
    def __init__(self, val, next=None):
        self.val = val
        self.next = next


def reverse_list(head):
    prev, cur = None, head
    while cur:
        nxt = cur.next
        cur.next = prev
        prev, cur = cur, nxt
    return prev

# --- tests ---
def build(xs):
    head = None
    for v in reversed(xs):
        head = ListNode(v, head)
    return head

def to_list(n):
    out = []
    while n:
        out.append(n.val)
        n = n.next
    return out

for xs in ([1, 2, 3, 4, 5], [1, 2], [7], []):
    assert to_list(reverse_list(build(xs))) == xs[::-1], xs
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

class ListNode {
    int val;
    ListNode next;
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}

class Solution {
    ListNode reverseList(ListNode head) {
        ListNode prev = null, cur = head;
        while (cur != null) {
            ListNode nxt = cur.next;
            cur.next = prev;
            prev = cur;
            cur = nxt;
        }
        return prev;
    }
}

// --- tests ---
class Main {
    static ListNode build(int[] xs) {
        ListNode head = null;
        for (int i = xs.length - 1; i >= 0; i--) head = new ListNode(xs[i], head);
        return head;
    }

    static List<Integer> toList(ListNode n) {
        List<Integer> out = new ArrayList<>();
        for (; n != null; n = n.next) out.add(n.val);
        return out;
    }

    public static void main(String[] args) {
        int[][] cases = {{1, 2, 3, 4, 5}, {1, 2}, {7}, {}};
        for (int[] xs : cases) {
            List<Integer> want = new ArrayList<>();
            for (int i = xs.length - 1; i >= 0; i--) want.add(xs[i]);
            List<Integer> got = toList(new Solution().reverseList(build(xs)));
            if (!got.equals(want)) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Diagram: after step 2 of reversing 1, 2, 3, the reversed part is 2 pointing to 1 pointing to nothing, prev points at 2 and cur at 3, which still has to be turned around](/diagrams/dsa/reverse-linked-list.svg)

### Walkthrough on the example

`1 → 2 → 3`:

| Step | `prev` | `cur` | `nxt` | Reversed part | Rest |
|---|---|---|---|---|---|
| start | ∅ | 1 | | ∅ | 1 → 2 → 3 |
| 1 | 1 | 2 | 2 | 1 → ∅ | 2 → 3 |
| 2 | 2 | 3 | 3 | 2 → 1 → ∅ | 3 |
| 3 | 3 | ∅ | ∅ | 3 → 2 → 1 → ∅ | ∅ |

`cur` is empty, so the loop stops and `prev`, node 3, is the new head.

### How the code works

Line numbers are from the Python tab.

Line 8 starts with nothing reversed. Line 10 saves the rest of the list before line 11 overwrites `cur.next`; swapping those two lines is the classic bug, and it cuts the list off after the first node. Line 12 moves both pointers forward in one assignment. Line 13 returns `prev`, not `head`: the old head is now the tail.

### A recursive version

Recursion reads naturally: reverse everything after the head, then hook the head on at the end.

```text
reverse(head):
    if head is empty or head.next is empty: return head
    new_head = reverse(head.next)
    head.next.next = head      # the node after head now points back at it
    head.next = empty          # head becomes the tail
    return new_head
```

It's O(n) time but uses O(n) stack space, one frame per node. Python's default recursion limit is 1,000 frames, so it fails on a 5,000-node list unless you raise it. In an interview, give the loop and mention the recursion.

### Complexity

One pass with O(1) work per node: O(n) time. Three pointers: O(1) extra space.

## Which one to use

The three-pointer loop. It relinks the real nodes, uses constant space and can't run out of stack.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Copy values out and back | O(n) | O(n) | when only values matter |
| Recursive relinking | O(n) | O(n) stack | short lists, elegant code |
| Iterative relinking | O(n) | O(1) | the answer to give |

## Questions interviewers ask

- **Why save `cur.next` first?** Overwriting it would lose the only pointer to the rest of the list.
- **What do you return, and why?** `prev`: when `cur` runs off the end, `prev` is the old tail, the new head.
- **What's the space cost of the recursive version?** O(n) call stack; it can overflow on long lists.
- **How would you reverse only positions `left` to `right`?** Walk to the node before `left`, reverse that stretch, and reconnect both ends.
- **How do you check if a list is a palindrome in O(1) space?** Find the middle, reverse the second half, compare, then reverse it back.
