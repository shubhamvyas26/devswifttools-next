---
title: Invert Binary Tree
summary: >-
  Mirror a binary tree by swapping every node's children: a recursive
  depth-first version that's three lines long, and an iterative
  breadth-first version with a queue that can't overflow the stack.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

A **binary tree** is made of nodes; each node holds a value and up to two children, `left` and `right`. You get the **root**, the top node.

**Invert** the tree, so it becomes its mirror image, and return the root. Every node's left and right children swap places, all the way down.

```text
     4                4
   /   \            /   \
  2     7    →     7     2
 / \   / \        / \   / \
1   3 6   9      9   6 3   1
```

Trees in this course's tests are written in **level order**: row by row, left to right, with `null` for a missing child. The tree above is `[4, 2, 7, 1, 3, 6, 9]`, and its mirror is `[4, 7, 2, 9, 6, 3, 1]`.

### What the limits tell us

Up to 100 nodes. Every node must be visited once, so O(n) is the best possible, and any reasonable method gets there. The question is mostly about whether you can write tree recursion cleanly.

## Approach 1: Recursion (depth-first)

### Intuition

A tree is a node plus two smaller trees. To mirror it: mirror the left subtree, mirror the right subtree, then swap them. An empty tree is its own mirror, which ends the recursion.

The order doesn't matter: swap first and then recurse, or recurse first and then swap; both visit every node once and swap its children once.


```go
package main

import (
	"fmt"
	"math"
	"slices"
)

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

func invertTree(root *TreeNode) *TreeNode {
	if root == nil {
		return nil
	}
	root.Left, root.Right = invertTree(root.Right), invertTree(root.Left)
	return root
}

// --- tests ---
const null = math.MinInt

func build(xs []int) *TreeNode {
	if len(xs) == 0 || xs[0] == null {
		return nil
	}
	root := &TreeNode{Val: xs[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(xs); i += 2 {
		n := queue[0]
		queue = queue[1:]
		if xs[i] != null {
			n.Left = &TreeNode{Val: xs[i]}
			queue = append(queue, n.Left)
		}
		if i+1 < len(xs) && xs[i+1] != null {
			n.Right = &TreeNode{Val: xs[i+1]}
			queue = append(queue, n.Right)
		}
	}
	return root
}

func serialize(root *TreeNode) []int {
	out := []int{}
	queue := []*TreeNode{root}
	for len(queue) > 0 {
		n := queue[0]
		queue = queue[1:]
		if n == nil {
			out = append(out, null)
			continue
		}
		out = append(out, n.Val)
		queue = append(queue, n.Left, n.Right)
	}
	for len(out) > 0 && out[len(out)-1] == null {
		out = out[:len(out)-1]
	}
	return out
}

func main() {
	cases := [][2][]int{
		{{4, 2, 7, 1, 3, 6, 9}, {4, 7, 2, 9, 6, 3, 1}},
		{{2, 1, 3}, {2, 3, 1}},
		{{}, {}},
		{{1, 2}, {1, null, 2}},
		{{1, null, 2, 3}, {1, 2, null, null, 3}},
	}
	for _, c := range cases {
		if got := serialize(invertTree(build(c[0]))); !slices.Equal(got, c[1]) {
			panic(fmt.Sprint(c[0], " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

function invertTree(root) {
  if (!root) return null;
  [root.left, root.right] = [invertTree(root.right), invertTree(root.left)];
  return root;
}

// --- tests ---
function build(xs) {
  if (!xs.length || xs[0] === null) return null;
  const root = new TreeNode(xs[0]);
  const queue = [root];
  for (let i = 1; i < xs.length; i += 2) {
    const n = queue.shift();
    if (xs[i] !== null) queue.push((n.left = new TreeNode(xs[i])));
    if (i + 1 < xs.length && xs[i + 1] !== null) queue.push((n.right = new TreeNode(xs[i + 1])));
  }
  return root;
}
function serialize(root) {
  const out = [];
  const queue = [root];
  while (queue.length) {
    const n = queue.shift();
    if (!n) {
      out.push(null);
      continue;
    }
    out.push(n.val);
    queue.push(n.left, n.right);
  }
  while (out.length && out.at(-1) === null) out.pop();
  return out;
}
const cases = [
  [[4, 2, 7, 1, 3, 6, 9], [4, 7, 2, 9, 6, 3, 1]], [[2, 1, 3], [2, 3, 1]], [[], []],
  [[1, 2], [1, null, 2]], [[1, null, 2, 3], [1, 2, null, null, 3]],
];
for (const [xs, want] of cases) {
  const got = serialize(invertTree(build(xs)));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def invert_tree(root):
    if root is None:
        return None
    root.left, root.right = invert_tree(root.right), invert_tree(root.left)
    return root

# --- tests ---
from collections import deque

def build(xs):
    if not xs or xs[0] is None:
        return None
    root = TreeNode(xs[0])
    queue = deque([root])
    for i in range(1, len(xs), 2):
        n = queue.popleft()
        if xs[i] is not None:
            n.left = TreeNode(xs[i])
            queue.append(n.left)
        if i + 1 < len(xs) and xs[i + 1] is not None:
            n.right = TreeNode(xs[i + 1])
            queue.append(n.right)
    return root

def serialize(root):
    out, queue = [], deque([root])
    while queue:
        n = queue.popleft()
        if n is None:
            out.append(None)
            continue
        out.append(n.val)
        queue.extend((n.left, n.right))
    while out and out[-1] is None:
        out.pop()
    return out

CASES = [
    ([4, 2, 7, 1, 3, 6, 9], [4, 7, 2, 9, 6, 3, 1]), ([2, 1, 3], [2, 3, 1]), ([], []),
    ([1, 2], [1, None, 2]), ([1, None, 2, 3], [1, 2, None, None, 3]),
]
for xs, want in CASES:
    assert serialize(invert_tree(build(xs))) == want, xs
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedList;
import java.util.List;

class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    TreeNode invertTree(TreeNode root) {
        if (root == null) return null;
        TreeNode left = invertTree(root.left);
        root.left = invertTree(root.right);
        root.right = left;
        return root;
    }
}

// --- tests ---
class Trees {
    static TreeNode build(Integer... xs) {
        if (xs.length == 0 || xs[0] == null) return null;
        TreeNode root = new TreeNode(xs[0]);
        java.util.ArrayDeque<TreeNode> queue = new java.util.ArrayDeque<>(java.util.List.of(root));
        for (int i = 1; i < xs.length; i += 2) {
            TreeNode n = queue.poll();
            if (xs[i] != null) queue.add(n.left = new TreeNode(xs[i]));
            if (i + 1 < xs.length && xs[i + 1] != null) queue.add(n.right = new TreeNode(xs[i + 1]));
        }
        return root;
    }
}

class Main {
    static List<Integer> serialize(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        LinkedList<TreeNode> queue = new LinkedList<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            TreeNode n = queue.poll();
            if (n == null) { out.add(null); continue; }
            out.add(n.val);
            queue.add(n.left);
            queue.add(n.right);
        }
        while (!out.isEmpty() && out.getLast() == null) out.removeLast();
        return out;
    }

    public static void main(String[] args) {
        Integer[][][] cases = {
            {{4, 2, 7, 1, 3, 6, 9}, {4, 7, 2, 9, 6, 3, 1}}, {{2, 1, 3}, {2, 3, 1}}, {{}, {}},
            {{1, 2}, {1, null, 2}}, {{1, null, 2, 3}, {1, 2, null, null, 3}},
        };
        for (Integer[][] c : cases) {
            List<Integer> got = serialize(new Solution().invertTree(Trees.build(c[0])));
            if (!got.equals(Arrays.asList(c[1]))) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### How the code works

Line numbers are from the Python tab.

Line 7 is the base case: an empty tree. Line 9 does the whole job: it mirrors the right subtree and puts it on the left, and mirrors the left subtree and puts it on the right. Python evaluates the whole right-hand side before assigning, so the original children are both read before either is overwritten. Go's tuple assignment and JavaScript's array destructuring work the same way. Java has no tuple assignment, so it saves the mirrored left subtree in a variable first.

### Complexity

Each node is visited once: O(n) time. The recursion goes as deep as the tree's height `h`: O(h) stack space. That's O(log n) for a balanced tree but O(n) for a tree that's a single long chain.

## Approach 2: Iteration with a queue (breadth-first)

### Intuition

Swapping one node's children doesn't depend on any other node, so the nodes can be processed in any order. Use a queue: take a node, swap its children, add the children to the queue. This visits the tree level by level and uses no recursion, so a very deep tree can't overflow the call stack.

### Algorithm

1. If the root is empty, return it.
2. Put the root in a queue.
3. While the queue isn't empty: take a node, swap its `left` and `right`, and add each non-empty child to the queue.
4. Return the root.


```go
package main

import (
	"fmt"
	"math"
	"slices"
)

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

func invertTree(root *TreeNode) *TreeNode {
	if root == nil {
		return nil
	}
	queue := []*TreeNode{root}
	for len(queue) > 0 {
		n := queue[0]
		queue = queue[1:]
		n.Left, n.Right = n.Right, n.Left
		for _, c := range []*TreeNode{n.Left, n.Right} {
			if c != nil {
				queue = append(queue, c)
			}
		}
	}
	return root
}

// --- tests ---
const null = math.MinInt

func build(xs []int) *TreeNode {
	if len(xs) == 0 || xs[0] == null {
		return nil
	}
	root := &TreeNode{Val: xs[0]}
	queue := []*TreeNode{root}
	for i := 1; i < len(xs); i += 2 {
		n := queue[0]
		queue = queue[1:]
		if xs[i] != null {
			n.Left = &TreeNode{Val: xs[i]}
			queue = append(queue, n.Left)
		}
		if i+1 < len(xs) && xs[i+1] != null {
			n.Right = &TreeNode{Val: xs[i+1]}
			queue = append(queue, n.Right)
		}
	}
	return root
}

func serialize(root *TreeNode) []int {
	out := []int{}
	queue := []*TreeNode{root}
	for len(queue) > 0 {
		n := queue[0]
		queue = queue[1:]
		if n == nil {
			out = append(out, null)
			continue
		}
		out = append(out, n.Val)
		queue = append(queue, n.Left, n.Right)
	}
	for len(out) > 0 && out[len(out)-1] == null {
		out = out[:len(out)-1]
	}
	return out
}

func main() {
	cases := [][2][]int{
		{{4, 2, 7, 1, 3, 6, 9}, {4, 7, 2, 9, 6, 3, 1}},
		{{2, 1, 3}, {2, 3, 1}},
		{{}, {}},
		{{1, 2}, {1, null, 2}},
		{{1, null, 2, 3}, {1, 2, null, null, 3}},
	}
	for _, c := range cases {
		if got := serialize(invertTree(build(c[0]))); !slices.Equal(got, c[1]) {
			panic(fmt.Sprint(c[0], " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class TreeNode {
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

function invertTree(root) {
  if (!root) return null;
  const queue = [root];
  while (queue.length) {
    const n = queue.shift();
    [n.left, n.right] = [n.right, n.left];
    if (n.left) queue.push(n.left);
    if (n.right) queue.push(n.right);
  }
  return root;
}

// --- tests ---
function build(xs) {
  if (!xs.length || xs[0] === null) return null;
  const root = new TreeNode(xs[0]);
  const queue = [root];
  for (let i = 1; i < xs.length; i += 2) {
    const n = queue.shift();
    if (xs[i] !== null) queue.push((n.left = new TreeNode(xs[i])));
    if (i + 1 < xs.length && xs[i + 1] !== null) queue.push((n.right = new TreeNode(xs[i + 1])));
  }
  return root;
}
function serialize(root) {
  const out = [];
  const queue = [root];
  while (queue.length) {
    const n = queue.shift();
    if (!n) {
      out.push(null);
      continue;
    }
    out.push(n.val);
    queue.push(n.left, n.right);
  }
  while (out.length && out.at(-1) === null) out.pop();
  return out;
}
const cases = [
  [[4, 2, 7, 1, 3, 6, 9], [4, 7, 2, 9, 6, 3, 1]], [[2, 1, 3], [2, 3, 1]], [[], []],
  [[1, 2], [1, null, 2]], [[1, null, 2, 3], [1, 2, null, null, 3]],
];
for (const [xs, want] of cases) {
  const got = serialize(invertTree(build(xs)));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
from collections import deque


class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def invert_tree(root):
    if root is None:
        return None
    queue = deque([root])
    while queue:
        n = queue.popleft()
        n.left, n.right = n.right, n.left
        for child in (n.left, n.right):
            if child:
                queue.append(child)
    return root

# --- tests ---
from collections import deque

def build(xs):
    if not xs or xs[0] is None:
        return None
    root = TreeNode(xs[0])
    queue = deque([root])
    for i in range(1, len(xs), 2):
        n = queue.popleft()
        if xs[i] is not None:
            n.left = TreeNode(xs[i])
            queue.append(n.left)
        if i + 1 < len(xs) and xs[i + 1] is not None:
            n.right = TreeNode(xs[i + 1])
            queue.append(n.right)
    return root

def serialize(root):
    out, queue = [], deque([root])
    while queue:
        n = queue.popleft()
        if n is None:
            out.append(None)
            continue
        out.append(n.val)
        queue.extend((n.left, n.right))
    while out and out[-1] is None:
        out.pop()
    return out

CASES = [
    ([4, 2, 7, 1, 3, 6, 9], [4, 7, 2, 9, 6, 3, 1]), ([2, 1, 3], [2, 3, 1]), ([], []),
    ([1, 2], [1, None, 2]), ([1, None, 2, 3], [1, 2, None, None, 3]),
]
for xs, want in CASES:
    assert serialize(invert_tree(build(xs))) == want, xs
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.LinkedList;
import java.util.List;

class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    TreeNode invertTree(TreeNode root) {
        if (root == null) return null;
        Deque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            TreeNode n = queue.poll();
            TreeNode t = n.left;
            n.left = n.right;
            n.right = t;
            if (n.left != null) queue.add(n.left);
            if (n.right != null) queue.add(n.right);
        }
        return root;
    }
}

// --- tests ---
class Trees {
    static TreeNode build(Integer... xs) {
        if (xs.length == 0 || xs[0] == null) return null;
        TreeNode root = new TreeNode(xs[0]);
        java.util.ArrayDeque<TreeNode> queue = new java.util.ArrayDeque<>(java.util.List.of(root));
        for (int i = 1; i < xs.length; i += 2) {
            TreeNode n = queue.poll();
            if (xs[i] != null) queue.add(n.left = new TreeNode(xs[i]));
            if (i + 1 < xs.length && xs[i + 1] != null) queue.add(n.right = new TreeNode(xs[i + 1]));
        }
        return root;
    }
}

class Main {
    static List<Integer> serialize(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        LinkedList<TreeNode> queue = new LinkedList<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            TreeNode n = queue.poll();
            if (n == null) { out.add(null); continue; }
            out.add(n.val);
            queue.add(n.left);
            queue.add(n.right);
        }
        while (!out.isEmpty() && out.getLast() == null) out.removeLast();
        return out;
    }

    public static void main(String[] args) {
        Integer[][][] cases = {
            {{4, 2, 7, 1, 3, 6, 9}, {4, 7, 2, 9, 6, 3, 1}}, {{2, 1, 3}, {2, 3, 1}}, {{}, {}},
            {{1, 2}, {1, null, 2}}, {{1, null, 2, 3}, {1, 2, null, null, 3}},
        };
        for (Integer[][] c : cases) {
            List<Integer> got = serialize(new Solution().invertTree(Trees.build(c[0])));
            if (!got.equals(Arrays.asList(c[1]))) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Diagram: the tree 4 with children 2 and 7, where 2 has 1 and 3 and 7 has 6 and 9, becomes its mirror: 4 with children 7 and 2, where 7 has 9 and 6 and 2 has 3 and 1](/diagrams/dsa/invert-binary-tree.svg)

### Walkthrough on the example

`[4, 2, 7, 1, 3, 6, 9]`:

| Taken from the queue | Children before → after | Queue after |
|---|---|---|
| 4 | 2, 7 → 7, 2 | 7, 2 |
| 7 | 6, 9 → 9, 6 | 2, 9, 6 |
| 2 | 1, 3 → 3, 1 | 9, 6, 3, 1 |
| 9, 6, 3, 1 | leaves: nothing to swap | empty |

### How the code works

Line numbers are from the Python tab.

Line 12 seeds the queue with the root. Line 14 takes the oldest node, line 15 swaps its children, and lines 16 to 18 queue the non-empty ones. Python's `deque.popleft` is O(1); `list.pop(0)` would be O(n). The JavaScript tab uses `shift`, which is fine for 100 nodes but O(n) per call in general; a real queue keeps a head index instead.

### Complexity

O(n) time. The queue holds at most one level of the tree, up to about n/2 nodes for the bottom level of a full tree: O(n) space in the worst case, but no recursion.

## Which one to use

The recursive version for its clarity, unless the tree can be very deep. Both visit each node once. Say which one you'd pick and why: recursion depth is O(h), and a chain of 100,000 nodes would exceed Python's default limit of 1,000 frames.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Recursion | O(n) | O(h) stack | the answer to give |
| Queue (breadth-first) | O(n) | O(width) | very deep trees |

## Questions interviewers ask

- **What's the base case?** An empty tree, which is its own mirror.
- **Does it matter whether you swap before or after recursing?** No; each node's children are swapped exactly once either way.
- **What's the recursion's space cost?** O(h), the height: O(log n) if balanced, O(n) for a chain.
- **How would you check whether a tree is symmetric?** Compare the left subtree with the mirror of the right, recursively.
- **Can you do it with an explicit stack?** Yes: same as the queue version, popping from the end instead.
