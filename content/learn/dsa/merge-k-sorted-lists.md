---
title: Merge k Sorted Lists
summary: >-
  Merge k sorted linked lists into one: folding them in one at a time,
  then a min-heap holding the front node of every list so the next
  smallest is always one pop away, with pairwise merging as the
  heap-free alternative.
status: published
updated: '2026-12-07'
level: advanced
---
## Understanding the problem

You are given an array of `k` linked lists, each sorted in increasing order. Merge them all into one sorted linked list and return its head.

`[1 → 4 → 5, 1 → 3 → 4, 2 → 6]` merges into `1 → 1 → 2 → 3 → 4 → 4 → 5 → 6`. The array can be empty, and any list in it can be empty.

This is the problem behind external sorting: when data is too big for memory, sort it in chunks, write each sorted chunk to disk, then merge the k chunks. Databases and log systems do this constantly.

### What the limits tell us

Up to 10,000 lists, and up to 10,000 nodes in total; call the total `N`. The cost depends on how often each node is compared. Merging two lists is a solved problem (see [Merge Two Sorted Lists](/learn/dsa/merge-two-sorted-lists)); the question is how to combine k of them without redoing work.

## Approach 1: Fold the lists in one at a time

### Intuition

Merge the first two lists, then merge the result with the third, and so on. It reuses the two-list merge directly.

The problem is that the merged result keeps getting longer, and it's walked again at every step. The first list's nodes are walked up to k − 1 times.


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

func mergeTwo(a, b *ListNode) *ListNode {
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

func mergeKLists(lists []*ListNode) *ListNode {
	var result *ListNode
	for _, l := range lists {
		result = mergeTwo(result, l)
	}
	return result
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
	inputs := [][][]int{{{1, 4, 5}, {1, 3, 4}, {2, 6}}, {}, {{}}, {{2}, {}, {1}}, {{-1, 5, 11}, {6, 10}}}
	want := [][]int{{1, 1, 2, 3, 4, 4, 5, 6}, {}, {}, {1, 2}, {-1, 5, 6, 10, 11}}
	for c, in := range inputs {
		lists := []*ListNode{}
		for _, xs := range in {
			lists = append(lists, build(xs))
		}
		if got := toSlice(mergeKLists(lists)); !slices.Equal(got, want[c]) {
			panic(fmt.Sprintf("case %d: got %v", c, got))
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

function mergeTwo(a, b) {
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

function mergeKLists(lists) {
  let result = null;
  for (const l of lists) result = mergeTwo(result, l);
  return result;
}

// --- tests ---
const build = (xs) => xs.reduceRight((next, v) => new ListNode(v, next), null);
const toArray = (n) => {
  const out = [];
  for (; n; n = n.next) out.push(n.val);
  return out;
};
const cases = [
  [[[1, 4, 5], [1, 3, 4], [2, 6]], [1, 1, 2, 3, 4, 4, 5, 6]], [[], []], [[[]], []],
  [[[2], [], [1]], [1, 2]], [[[-1, 5, 11], [6, 10]], [-1, 5, 6, 10, 11]],
];
for (const [lists, want] of cases) {
  const got = toArray(mergeKLists(lists.map(build)));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(lists)}: got ${got}`);
}
console.log('ok');
```

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


def merge_two(a, b):
    dummy = tail = ListNode()
    while a and b:
        if a.val <= b.val:
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b
    return dummy.next


def merge_k_lists(lists):
    result = None
    for l in lists:
        result = merge_two(result, l)
    return result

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
    ([[1, 4, 5], [1, 3, 4], [2, 6]], [1, 1, 2, 3, 4, 4, 5, 6]), ([], []), ([[]], []),
    ([[2], [], [1]], [1, 2]), ([[-1, 5, 11], [6, 10]], [-1, 5, 6, 10, 11]),
]
for lists, want in CASES:
    assert to_list(merge_k_lists([build(xs) for xs in lists])) == want, lists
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
    private ListNode mergeTwo(ListNode a, ListNode b) {
        ListNode dummy = new ListNode(0, null), tail = dummy;
        while (a != null && b != null) {
            if (a.val <= b.val) { tail.next = a; a = a.next; }
            else { tail.next = b; b = b.next; }
            tail = tail.next;
        }
        tail.next = a != null ? a : b;
        return dummy.next;
    }

    ListNode mergeKLists(ListNode[] lists) {
        ListNode result = null;
        for (ListNode l : lists) result = mergeTwo(result, l);
        return result;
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
        int[][][] inputs = {{{1, 4, 5}, {1, 3, 4}, {2, 6}}, {}, {{}}, {{2}, {}, {1}}, {{-1, 5, 11}, {6, 10}}};
        int[][] want = {{1, 1, 2, 3, 4, 4, 5, 6}, {}, {}, {1, 2}, {-1, 5, 6, 10, 11}};
        for (int c = 0; c < inputs.length; c++) {
            ListNode[] lists = new ListNode[inputs[c].length];
            for (int i = 0; i < lists.length; i++) lists[i] = build(inputs[c][i]);
            List<Integer> got = toList(new Solution().mergeKLists(lists));
            if (!got.equals(toList(build(want[c])))) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

With k lists of about N/k nodes each, the i-th merge walks about i · N/k nodes. Adding those up gives O(k · N) time: up to 100 million steps at the limits. O(1) extra space, since nodes are spliced, not copied.

## Approach 2: A min-heap of the list fronts

### Intuition

The next node of the answer is always the smallest **front** among the k lists. Keep the k fronts in a min-heap (see [Kth Largest Element](/learn/dsa/kth-largest-element) for how heaps work). Pop the smallest, attach it to the result, and push that node's successor, the new front of its list. The heap never holds more than k nodes, so each step costs O(log k).

Heaps compare their entries, and nodes usually can't be compared directly. Python's `heapq` compares tuples element by element, so push `(value, index, node)`: the unique index breaks ties before Python ever tries to compare two nodes. Java's `PriorityQueue` and Go's `container/heap` take a comparison you write, so they can compare values directly.

### Algorithm

1. Push the head of every non-empty list into a min-heap ordered by value.
2. Make a `dummy` node and `tail = dummy`.
3. While the heap isn't empty: pop the smallest node, attach it at `tail`, move `tail` to it, and push its `next` if there is one.
4. Return `dummy.next`.


```go
package main

import (
	"container/heap"
	"fmt"
	"slices"
)

type ListNode struct {
	Val  int
	Next *ListNode
}

// nodeHeap is a min-heap of list nodes ordered by value.
type nodeHeap []*ListNode

func (h nodeHeap) Len() int           { return len(h) }
func (h nodeHeap) Less(i, j int) bool { return h[i].Val < h[j].Val }
func (h nodeHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *nodeHeap) Push(x any)        { *h = append(*h, x.(*ListNode)) }
func (h *nodeHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

func mergeKLists(lists []*ListNode) *ListNode {
	h := &nodeHeap{}
	for _, l := range lists {
		if l != nil {
			heap.Push(h, l)
		}
	}
	dummy := &ListNode{}
	tail := dummy
	for h.Len() > 0 {
		n := heap.Pop(h).(*ListNode)
		tail.Next = n
		tail = n
		if n.Next != nil {
			heap.Push(h, n.Next)
		}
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
	inputs := [][][]int{{{1, 4, 5}, {1, 3, 4}, {2, 6}}, {}, {{}}, {{2}, {}, {1}}, {{-1, 5, 11}, {6, 10}}}
	want := [][]int{{1, 1, 2, 3, 4, 4, 5, 6}, {}, {}, {1, 2}, {-1, 5, 6, 10, 11}}
	for c, in := range inputs {
		lists := []*ListNode{}
		for _, xs := range in {
			lists = append(lists, build(xs))
		}
		if got := toSlice(mergeKLists(lists)); !slices.Equal(got, want[c]) {
			panic(fmt.Sprintf("case %d: got %v", c, got))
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

// A binary min-heap ordered by a key function.
class MinHeap {
  constructor(key) {
    this.key = key;
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(x) {
    const { a, key } = this;
    a.push(x);
    for (let i = a.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (key(a[p]) <= key(a[i])) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const { a, key } = this;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        let m = i;
        if (l < a.length && key(a[l]) < key(a[m])) m = l;
        if (l + 1 < a.length && key(a[l + 1]) < key(a[m])) m = l + 1;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

function mergeKLists(lists) {
  const heap = new MinHeap((n) => n.val);
  for (const l of lists) if (l) heap.push(l);
  const dummy = new ListNode(0);
  let tail = dummy;
  while (heap.size) {
    const n = heap.pop();
    tail.next = n;
    tail = n;
    if (n.next) heap.push(n.next);
  }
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
  [[[1, 4, 5], [1, 3, 4], [2, 6]], [1, 1, 2, 3, 4, 4, 5, 6]], [[], []], [[[]], []],
  [[[2], [], [1]], [1, 2]], [[[-1, 5, 11], [6, 10]], [-1, 5, 6, 10, 11]],
];
for (const [lists, want] of cases) {
  const got = toArray(mergeKLists(lists.map(build)));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(lists)}: got ${got}`);
}
console.log('ok');
```

```python
import heapq


class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


def merge_k_lists(lists):
    heap = [(l.val, i, l) for i, l in enumerate(lists) if l]
    heapq.heapify(heap)
    dummy = tail = ListNode()
    while heap:
        _, i, n = heapq.heappop(heap)
        tail.next = tail = n
        if n.next:
            heapq.heappush(heap, (n.next.val, i, n.next))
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
    ([[1, 4, 5], [1, 3, 4], [2, 6]], [1, 1, 2, 3, 4, 4, 5, 6]), ([], []), ([[]], []),
    ([[2], [], [1]], [1, 2]), ([[-1, 5, 11], [6, 10]], [-1, 5, 6, 10, 11]),
]
for lists, want in CASES:
    assert to_list(merge_k_lists([build(xs) for xs in lists])) == want, lists
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;
import java.util.PriorityQueue;

class ListNode {
    int val;
    ListNode next;
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}

class Solution {
    ListNode mergeKLists(ListNode[] lists) {
        PriorityQueue<ListNode> heap = new PriorityQueue<>((a, b) -> Integer.compare(a.val, b.val));
        for (ListNode l : lists) if (l != null) heap.add(l);
        ListNode dummy = new ListNode(0, null), tail = dummy;
        while (!heap.isEmpty()) {
            ListNode n = heap.poll();
            tail.next = n;
            tail = n;
            if (n.next != null) heap.add(n.next);
        }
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
        int[][][] inputs = {{{1, 4, 5}, {1, 3, 4}, {2, 6}}, {}, {{}}, {{2}, {}, {1}}, {{-1, 5, 11}, {6, 10}}};
        int[][] want = {{1, 1, 2, 3, 4, 4, 5, 6}, {}, {}, {1, 2}, {-1, 5, 6, 10, 11}};
        for (int c = 0; c < inputs.length; c++) {
            ListNode[] lists = new ListNode[inputs[c].length];
            for (int i = 0; i < lists.length; i++) lists[i] = build(inputs[c][i]);
            List<Integer> got = toList(new Solution().mergeKLists(lists));
            if (!got.equals(toList(build(want[c])))) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: the fronts of lists 1, 4, 5 and 1, 3, 4 and 2, 6 go into a min-heap; each round pops the smallest front into the result and pushes the next node from the same list, producing 1, 1, 2, 3, 4, 4, 5, 6](/diagrams/dsa/merge-k-sorted-lists.svg)

### Walkthrough on the example

Lists A = `1 → 4 → 5`, B = `1 → 3 → 4`, C = `2 → 6`. The heap shows the fronts as `value(list)`:

| Heap before | Pop | Push | Result so far |
|---|---|---|---|
| 1(A), 1(B), 2(C) | 1(A) | 4(A) | 1 |
| 1(B), 2(C), 4(A) | 1(B) | 3(B) | 1, 1 |
| 2(C), 3(B), 4(A) | 2(C) | 6(C) | 1, 1, 2 |
| 3(B), 4(A), 6(C) | 3(B) | 4(B) | 1, 1, 2, 3 |
| 4(A), 4(B), 6(C) | 4(A) | 5(A) | …, 4 |
| 4(B), 5(A), 6(C) | 4(B) | — | …, 4 |
| 5(A), 6(C) | 5(A) | — | …, 5 |
| 6(C) | 6(C) | — | …, 6 |

### How the code works

Line numbers are from the Python tab.

Line 11 builds a tuple for each non-empty list's head, and line 12 turns the list into a heap in O(k). Line 13 sets up the dummy. Line 15 pops the smallest front. Line 16 attaches it and moves `tail` to it in one statement; Python assigns targets left to right, so `tail.next` is set before `tail` changes. Lines 17 and 18 push the next node from the same list, with the same index `i` as tie-breaker.

### Complexity

Each of the N nodes is pushed and popped once, on a heap of at most k entries: O(N log k) time. The heap is O(k) extra space.

### Without a heap: merge in pairs

Merge list 1 with list 2, list 3 with list 4, and so on; then merge those results in pairs, and repeat. Each round walks every node once and halves the number of lists, so there are log k rounds: also O(N log k), with O(1) extra space when done iteratively. It's the merge step of merge sort, and a good answer if the interviewer asks for no heap.

## Which one to use

The heap of fronts. It's the most direct, and it works when the lists are streams that can't be held in memory.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Fold in one at a time | O(k · N) | O(1) | small k |
| Min-heap of fronts | O(N log k) | O(k) | the answer to give; streams |
| Merge in pairs | O(N log k) | O(1) iterative | no heap available |

## Questions interviewers ask

- **Why O(N log k) and not O(N log N)?** The heap holds at most k entries, one front per list.
- **How do you handle ties in Python's `heapq`?** Push `(value, index, node)` so tuples never compare nodes.
- **Why is folding lists in one at a time slow?** The growing result is walked again at every merge.
- **How does this relate to merge sort?** Pairwise merging is merge sort's merge phase, run on k sorted runs.
- **Where is k-way merge used for real?** External sorting, merging sorted database runs, LSM-tree compaction.
