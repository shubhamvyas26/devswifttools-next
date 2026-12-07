---
title: Merge Two Sorted Lists
summary: >-
  Join two sorted linked lists into one sorted list: collecting and
  sorting values, then splicing the existing nodes together behind a
  dummy head, the trick that removes every special case for the first
  node.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

You are given the heads of two linked lists, `list1` and `list2`, each sorted in increasing order. Merge them into one sorted list made by **splicing together the nodes of the two lists**, and return its head.

`1 → 2 → 4` and `1 → 3 → 4` merge into `1 → 1 → 2 → 3 → 4 → 4`. If one list is empty, the answer is the other list.

### What the limits tell us

Each list has up to 50 nodes, with values from −100 to 100. The sizes are tiny; the point is the technique, which also drives the merge step of merge sort and Merge k Sorted Lists.

## Approach 1: Collect, sort, rebuild

### Intuition

Put every value from both lists into an array, sort it, and build a new list. It's correct, but it ignores that the inputs are already sorted, allocates new nodes instead of splicing, and pays for a sort.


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

func mergeTwoLists(a, b *ListNode) *ListNode {
	vals := []int{}
	for _, n := range []*ListNode{a, b} {
		for ; n != nil; n = n.Next {
			vals = append(vals, n.Val)
		}
	}
	slices.Sort(vals)
	return build(vals)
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
	cases := [][3][]int{
		{{1, 2, 4}, {1, 3, 4}, {1, 1, 2, 3, 4, 4}},
		{{}, {}, {}},
		{{}, {0}, {0}},
		{{5}, {1, 2, 3}, {1, 2, 3, 5}},
		{{-3, 0, 9}, {-5, 10}, {-5, -3, 0, 9, 10}},
	}
	for _, c := range cases {
		if got := toSlice(mergeTwoLists(build(c[0]), build(c[1]))); !slices.Equal(got, c[2]) {
			panic(fmt.Sprint(c, " got ", got))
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

function mergeTwoLists(a, b) {
  const vals = [];
  for (let n of [a, b]) for (; n; n = n.next) vals.push(n.val);
  vals.sort((x, y) => x - y);
  return build(vals);
}

// --- tests ---
function build(xs) {
  return xs.reduceRight((next, v) => new ListNode(v, next), null);
}
const toArray = (n) => {
  const out = [];
  for (; n; n = n.next) out.push(n.val);
  return out;
};
const cases = [
  [[1, 2, 4], [1, 3, 4], [1, 1, 2, 3, 4, 4]], [[], [], []], [[], [0], [0]],
  [[5], [1, 2, 3], [1, 2, 3, 5]], [[-3, 0, 9], [-5, 10], [-5, -3, 0, 9, 10]],
];
for (const [a, b, want] of cases) {
  const got = toArray(mergeTwoLists(build(a), build(b)));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${a} + ${b}: got ${got}`);
}
console.log('ok');
```

```python
class ListNode:
    def __init__(self, val, next=None):
        self.val = val
        self.next = next


def merge_two_lists(a, b):
    vals = []
    for n in (a, b):
        while n:
            vals.append(n.val)
            n = n.next
    return build(sorted(vals))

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

CASES = [
    ([1, 2, 4], [1, 3, 4], [1, 1, 2, 3, 4, 4]), ([], [], []), ([], [0], [0]),
    ([5], [1, 2, 3], [1, 2, 3, 5]), ([-3, 0, 9], [-5, 10], [-5, -3, 0, 9, 10]),
]
for a, b, want in CASES:
    assert to_list(merge_two_lists(build(a), build(b))) == want, (a, b)
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

class ListNode {
    int val;
    ListNode next;
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}

class Solution {
    ListNode mergeTwoLists(ListNode a, ListNode b) {
        List<Integer> vals = new ArrayList<>();
        for (ListNode n = a; n != null; n = n.next) vals.add(n.val);
        for (ListNode n = b; n != null; n = n.next) vals.add(n.val);
        Collections.sort(vals);
        ListNode head = null;
        for (int i = vals.size() - 1; i >= 0; i--) head = new ListNode(vals.get(i), head);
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
        int[][][] cases = {
            {{1, 2, 4}, {1, 3, 4}, {1, 1, 2, 3, 4, 4}}, {{}, {}, {}}, {{}, {0}, {0}},
            {{5}, {1, 2, 3}, {1, 2, 3, 5}}, {{-3, 0, 9}, {-5, 10}, {-5, -3, 0, 9, 10}},
        };
        for (int[][] c : cases) {
            List<Integer> got = toList(new Solution().mergeTwoLists(build(c[0]), build(c[1])));
            if (!got.equals(toList(build(c[2])))) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O((n + m) log(n + m)) time for the sort and O(n + m) extra space for the values and new nodes.

## Approach 2: Splice behind a dummy head

### Intuition

Both lists are sorted, so the smallest remaining value is always at the front of one of them. Compare the two fronts, take the smaller node, attach it to the end of the result, and advance in that list. When one list runs out, attach the whole rest of the other: it's already sorted.

The awkward part is the very first node: before anything is attached, there's no "end of the result" to attach to. Instead of a special case, start with a **dummy** node that isn't part of the answer. The result is built after it, and the answer is `dummy.next`. A pointer `tail` always marks the last node attached.

### Algorithm

1. Make a `dummy` node and set `tail = dummy`.
2. While both lists are non-empty:
   1. Pick whichever front node has the smaller value (the first list on ties).
   2. Set `tail.next` to it, advance that list, and move `tail` to it.
3. Set `tail.next` to whichever list is left (or empty).
4. Return `dummy.next`.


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

func mergeTwoLists(a, b *ListNode) *ListNode {
	dummy := &ListNode{}
	tail := dummy
	for a != nil && b != nil {
		if a.Val <= b.Val {
			tail.Next, a = a, a.Next
		} else {
			tail.Next, b = b, b.Next
		}
		tail = tail.Next
	}
	if a != nil {
		tail.Next = a
	} else {
		tail.Next = b
	}
	return dummy.Next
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
	cases := [][3][]int{
		{{1, 2, 4}, {1, 3, 4}, {1, 1, 2, 3, 4, 4}},
		{{}, {}, {}},
		{{}, {0}, {0}},
		{{5}, {1, 2, 3}, {1, 2, 3, 5}},
		{{-3, 0, 9}, {-5, 10}, {-5, -3, 0, 9, 10}},
	}
	for _, c := range cases {
		if got := toSlice(mergeTwoLists(build(c[0]), build(c[1]))); !slices.Equal(got, c[2]) {
			panic(fmt.Sprint(c, " got ", got))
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

function mergeTwoLists(a, b) {
  const dummy = new ListNode(0);
  let tail = dummy;
  while (a && b) {
    if (a.val <= b.val) {
      tail.next = a;
      a = a.next;
    } else {
      tail.next = b;
      b = b.next;
    }
    tail = tail.next;
  }
  tail.next = a ?? b;
  return dummy.next;
}

// --- tests ---
const build = (xs) => xs.reduceRight((next, v) => new ListNode(v, next), null);
const toArray = (n) => {
  const out = [];
  for (; n; n = n.next) out.push(n.val);
  return out;
};
const cases = [
  [[1, 2, 4], [1, 3, 4], [1, 1, 2, 3, 4, 4]], [[], [], []], [[], [0], [0]],
  [[5], [1, 2, 3], [1, 2, 3, 5]], [[-3, 0, 9], [-5, 10], [-5, -3, 0, 9, 10]],
];
for (const [a, b, want] of cases) {
  const got = toArray(mergeTwoLists(build(a), build(b)));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${a} + ${b}: got ${got}`);
}
console.log('ok');
```

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


def merge_two_lists(a, b):
    dummy = tail = ListNode()
    while a and b:
        if a.val <= b.val:
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b
    return dummy.next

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

CASES = [
    ([1, 2, 4], [1, 3, 4], [1, 1, 2, 3, 4, 4]), ([], [], []), ([], [0], [0]),
    ([5], [1, 2, 3], [1, 2, 3, 5]), ([-3, 0, 9], [-5, 10], [-5, -3, 0, 9, 10]),
]
for a, b, want in CASES:
    assert to_list(merge_two_lists(build(a), build(b))) == want, (a, b)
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
    ListNode mergeTwoLists(ListNode a, ListNode b) {
        ListNode dummy = new ListNode(0, null), tail = dummy;
        while (a != null && b != null) {
            if (a.val <= b.val) {
                tail.next = a;
                a = a.next;
            } else {
                tail.next = b;
                b = b.next;
            }
            tail = tail.next;
        }
        tail.next = a != null ? a : b;
        return dummy.next;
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
        int[][][] cases = {
            {{1, 2, 4}, {1, 3, 4}, {1, 1, 2, 3, 4, 4}}, {{}, {}, {}}, {{}, {0}, {0}},
            {{5}, {1, 2, 3}, {1, 2, 3, 5}}, {{-3, 0, 9}, {-5, 10}, {-5, -3, 0, 9, 10}},
        };
        for (int[][] c : cases) {
            List<Integer> got = toList(new Solution().mergeTwoLists(build(c[0]), build(c[1])));
            if (!got.equals(toList(build(c[2])))) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Diagram: behind a dummy head, nodes are spliced in order: 1 from a, 1 from b, 2 from a, 3 from b, 4 from a, then the rest of b, 4](/diagrams/dsa/merge-two-sorted-lists.svg)

### Walkthrough on the example

`a = 1 → 2 → 4`, `b = 1 → 3 → 4`:

| Fronts (`a`, `b`) | Take | Result after `dummy` |
|---|---|---|
| 1, 1 | `a`'s 1 (tie) | 1 |
| 2, 1 | `b`'s 1 | 1 → 1 |
| 2, 3 | `a`'s 2 | 1 → 1 → 2 |
| 4, 3 | `b`'s 3 | 1 → 1 → 2 → 3 |
| 4, 4 | `a`'s 4 (tie) | 1 → 1 → 2 → 3 → 4 |
| ∅, 4 | attach the rest of `b` | 1 → 1 → 2 → 3 → 4 → 4 |

### How the code works

Line numbers are from the Python tab.

Line 8 creates the dummy and points `tail` at it. Lines 9 to 14 take the smaller front node; the `<=` takes from `a` on ties, which keeps equal values in their original order (a **stable** merge, which merge sort relies on). Line 14 moves `tail` to the node just attached. Line 15 attaches whatever is left in one go: `a or b` is the non-empty one, or `None` if both are empty. Line 16 skips the dummy.

### Why it's correct

After each step, the result holds the smallest nodes taken so far in sorted order, and every node still in `a` or `b` is at least as large as the result's last node, since both lists are sorted and we always took the smaller front. When one list empties, the other's remaining nodes are sorted and no smaller than the tail, so attaching them keeps everything sorted.

### Complexity

Each node is attached once: O(n + m) time. Only the dummy is new: O(1) extra space.

## Which one to use

Splice behind a dummy head. The dummy node is worth remembering on its own; it removes the "is this the first node?" special case from many linked-list problems, such as removing nodes or partitioning a list.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Collect, sort, rebuild | O((n + m) log(n + m)) | O(n + m) | unsorted inputs |
| Splice behind a dummy head | O(n + m) | O(1) | the answer to give |

## Questions interviewers ask

- **What's the dummy node for?** It gives the result a fixed starting point, so the first node isn't a special case.
- **Why attach the rest of the other list at the end?** It's already sorted and no smaller than anything merged so far.
- **Why `<=` rather than `<`?** It keeps the merge stable: on ties, nodes from the first list come first.
- **Can you write it recursively?** Yes: the smaller head's `next` is the merge of the rest, at O(n + m) stack space.
- **How do you merge k sorted lists?** A min-heap of the k fronts, or merge lists in pairs: O(N log k).
