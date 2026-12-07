---
title: Maximum Depth of Binary Tree
summary: >-
  Count the nodes on the longest path from the root down to a leaf: one
  line of recursion, then breadth-first search that counts levels, the
  two traversals every tree problem builds on.
status: published
updated: '2026-12-07'
level: beginner
---
## Understanding the problem

Given the root of a binary tree, return its **maximum depth**: the number of nodes on the longest path from the root down to a leaf (a node with no children).

`[3, 9, 20, null, null, 15, 7]` is this tree:

```text
    3
   / \
  9   20
     /  \
    15   7
```

Its depth is 3, along 3 → 20 → 15 (or 3 → 20 → 7). An empty tree has depth 0 and a single node has depth 1.

### What the limits tell us

Up to 10,000 nodes. Every node must be looked at, so O(n) time. A tree of 10,000 nodes can be a single chain 10,000 deep, which matters for recursion: Python's default limit is 1,000 frames.

## Approach 1: Recursion (depth-first)

### Intuition

The depth of a tree is 1 for its root plus the depth of its deeper subtree. The depth of an empty tree is 0. That's the whole algorithm, and the code says it almost word for word.


```go
package main

import (
	"fmt"
	"math"
)

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

func maxDepth(root *TreeNode) int {
	if root == nil {
		return 0
	}
	return 1 + max(maxDepth(root.Left), maxDepth(root.Right))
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

func main() {
	in := [][]int{{3, 9, 20, null, null, 15, 7}, {1, null, 2}, {}, {1}, {1, 2, null, 3, null, 4}}
	want := []int{3, 2, 0, 1, 4}
	for k := range in {
		if got := maxDepth(build(in[k])); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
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

function maxDepth(root) {
  if (!root) return 0;
  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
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
const cases = [
  [[3, 9, 20, null, null, 15, 7], 3], [[1, null, 2], 2], [[], 0], [[1], 1], [[1, 2, null, 3, null, 4], 4],
];
for (const [xs, want] of cases) {
  const got = maxDepth(build(xs));
  if (got !== want) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def max_depth(root):
    if root is None:
        return 0
    return 1 + max(max_depth(root.left), max_depth(root.right))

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

CASES = [
    ([3, 9, 20, None, None, 15, 7], 3), ([1, None, 2], 2), ([], 0), ([1], 1),
    ([1, 2, None, 3, None, 4], 4),
]
for xs, want in CASES:
    assert max_depth(build(xs)) == want, xs
print("ok")
```

```java
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    int maxDepth(TreeNode root) {
        if (root == null) return 0;
        return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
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
    public static void main(String[] args) {
        Integer[][] in = {{3, 9, 20, null, null, 15, 7}, {1, null, 2}, {}, {1}, {1, 2, null, 3, null, 4}};
        int[] want = {3, 2, 0, 1, 4};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().maxDepth(Trees.build(in[k]));
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### How the code works

Line numbers are from the Python tab.

Lines 7 and 8 handle the empty tree. Line 9 asks each subtree for its depth, keeps the larger, and adds 1 for the current node. Each call returns a number upwards; this "compute from the children's answers" shape is called **post-order** and solves a large share of tree problems: height, size, diameter, balance checks.

### Complexity

Each node is visited once: O(n) time. The call stack is as deep as the tree: O(h) space, from O(log n) when balanced to O(n) for a chain.

## Approach 2: Count levels breadth-first

### Intuition

Visit the tree **one level at a time** with a queue. The depth is just the number of levels.

The trick is knowing where one level ends. At the start of each round, the queue holds exactly the nodes of one level, so note its size, take exactly that many nodes, and queue their children. Those children are the next level. Each round is one level; count the rounds.

### Algorithm

1. If the root is empty, return 0.
2. Put the root in a queue and set `depth = 0`.
3. While the queue isn't empty: add 1 to `depth`; take `size = len(queue)` nodes from it, adding each one's children.
4. Return `depth`.


```go
package main

import (
	"fmt"
	"math"
)

type TreeNode struct {
	Val         int
	Left, Right *TreeNode
}

func maxDepth(root *TreeNode) int {
	if root == nil {
		return 0
	}
	depth := 0
	level := []*TreeNode{root}
	for len(level) > 0 {
		depth++
		next := []*TreeNode{}
		for _, n := range level {
			if n.Left != nil {
				next = append(next, n.Left)
			}
			if n.Right != nil {
				next = append(next, n.Right)
			}
		}
		level = next
	}
	return depth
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

func main() {
	in := [][]int{{3, 9, 20, null, null, 15, 7}, {1, null, 2}, {}, {1}, {1, 2, null, 3, null, 4}}
	want := []int{3, 2, 0, 1, 4}
	for k := range in {
		if got := maxDepth(build(in[k])); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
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

function maxDepth(root) {
  if (!root) return 0;
  let depth = 0;
  let level = [root];
  while (level.length) {
    depth++;
    const next = [];
    for (const n of level) {
      if (n.left) next.push(n.left);
      if (n.right) next.push(n.right);
    }
    level = next;
  }
  return depth;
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
const cases = [
  [[3, 9, 20, null, null, 15, 7], 3], [[1, null, 2], 2], [[], 0], [[1], 1], [[1, 2, null, 3, null, 4], 4],
];
for (const [xs, want] of cases) {
  const got = maxDepth(build(xs));
  if (got !== want) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
from collections import deque


class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def max_depth(root):
    if root is None:
        return 0
    depth = 0
    queue = deque([root])
    while queue:
        depth += 1
        for _ in range(len(queue)):
            n = queue.popleft()
            if n.left:
                queue.append(n.left)
            if n.right:
                queue.append(n.right)
    return depth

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

CASES = [
    ([3, 9, 20, None, None, 15, 7], 3), ([1, None, 2], 2), ([], 0), ([1], 1),
    ([1, 2, None, 3, None, 4], 4),
]
for xs, want in CASES:
    assert max_depth(build(xs)) == want, xs
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    int maxDepth(TreeNode root) {
        if (root == null) return 0;
        int depth = 0;
        Deque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            depth++;
            for (int size = queue.size(); size > 0; size--) {
                TreeNode n = queue.poll();
                if (n.left != null) queue.add(n.left);
                if (n.right != null) queue.add(n.right);
            }
        }
        return depth;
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
    public static void main(String[] args) {
        Integer[][] in = {{3, 9, 20, null, null, 15, 7}, {1, null, 2}, {}, {1}, {1, 2, null, 3, null, 4}};
        int[] want = {3, 2, 0, 1, 4};
        for (int k = 0; k < in.length; k++) {
            int got = new Solution().maxDepth(Trees.build(in[k]));
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Diagram: the tree 3 with children 9 and 20, where 20 has children 15 and 7, has three levels, so its depth is 3, along 3, 20, 15](/diagrams/dsa/maximum-depth-of-binary-tree.svg)

### Walkthrough on the example

`[3, 9, 20, null, null, 15, 7]`:

| Round | Nodes taken (one level) | Queue after | `depth` |
|---|---|---|---|
| 1 | 3 | 9, 20 | 1 |
| 2 | 9, 20 | 15, 7 | 2 |
| 3 | 15, 7 | empty | 3 |

### How the code works

Line numbers are from the Python tab.

Line 15 counts a level. Line 16 is the key: `range(len(queue))` is computed **once**, when the loop starts, so the children appended during the loop wait for the next round. Lines 17 to 21 take a node and queue its children. The Go and JavaScript tabs make the same split explicit by building a separate `next` slice or array for each level.

### Complexity

Each node is queued and taken once: O(n) time. The queue holds at most one level, up to about n/2 nodes: O(n) space in the worst case, but no recursion, so a 10,000-deep chain is fine.

## Which one to use

Recursion for its clarity. Mention the level-by-level version, because its "take `len(queue)` nodes" loop is the template for every level-order problem.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Recursion | O(n) | O(h) stack | the answer to give |
| Breadth-first, counting levels | O(n) | O(width) | very deep trees; level problems |

## Questions interviewers ask

- **What's the recurrence?** Depth is 0 for an empty tree, else 1 plus the larger child depth.
- **How do you find the minimum depth?** Breadth-first; return at the first leaf. Watch nodes with only one child.
- **How do you check whether a tree is balanced?** Compute heights bottom-up and fail when two siblings differ by more than one.
- **What's the diameter of a tree?** The longest path between any two nodes: the max over nodes of left height plus right height.
- **Recursion or iteration?** Recursion is clearer; iteration avoids stack overflow on deep trees.
