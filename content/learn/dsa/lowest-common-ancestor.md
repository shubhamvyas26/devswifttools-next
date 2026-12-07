---
title: Lowest Common Ancestor of a Binary Tree
summary: >-
  Find the deepest node that has two given nodes below it: recording each
  node's path from the root and comparing, then one recursive pass where
  each subtree reports what it found.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Given the root of a binary tree and two of its nodes, `p` and `q`, return their **lowest common ancestor** (LCA): the deepest node that has both `p` and `q` in its subtree. A node counts as being in its own subtree, so a node can be its own ancestor.

For `[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4]`:

```text
        3
      /   \
     5     1
    / \   / \
   6   2 0   8
      / \
     7   4
```

- The LCA of 5 and 1 is 3.
- The LCA of 5 and 4 is 5: 4 is below 5, and 5 counts as its own ancestor.
- The LCA of 6 and 4 is 5.

This is the general version: the tree is **not** a binary search tree, so values say nothing about where a node is.

### What the limits tell us

Up to 100,000 nodes with distinct values, and both `p` and `q` are guaranteed to be in the tree. One or two passes over the tree, O(n), are fine. With 100,000 nodes, the tree can be very deep, so recursion depth is worth mentioning.

## Approach 1: Compare the two root-to-node paths

### Intuition

Find the path from the root to `p` and the path from the root to `q`. Both start at the root and stay together for a while, then split. The last node they share is the LCA.

To find a path, search the tree depth-first, pushing each node on a path list as you go down and popping it when that branch fails.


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

func pathTo(n, target *TreeNode, path *[]*TreeNode) bool {
	if n == nil {
		return false
	}
	*path = append(*path, n)
	if n == target || pathTo(n.Left, target, path) || pathTo(n.Right, target, path) {
		return true
	}
	*path = (*path)[:len(*path)-1]
	return false
}

func lowestCommonAncestor(root, p, q *TreeNode) *TreeNode {
	var a, b []*TreeNode
	pathTo(root, p, &a)
	pathTo(root, q, &b)
	var lca *TreeNode
	for i := 0; i < len(a) && i < len(b) && a[i] == b[i]; i++ {
		lca = a[i]
	}
	return lca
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

func find(n *TreeNode, v int) *TreeNode {
	if n == nil || n.Val == v {
		return n
	}
	if l := find(n.Left, v); l != nil {
		return l
	}
	return find(n.Right, v)
}

func main() {
	tree := []int{3, 5, 1, 6, 2, 0, 8, null, null, 7, 4}
	cases := [][3]int{{5, 1, 3}, {5, 4, 5}, {6, 4, 5}, {7, 8, 3}, {7, 4, 2}, {0, 0, 0}}
	for _, c := range cases {
		root := build(tree)
		if got := lowestCommonAncestor(root, find(root, c[0]), find(root, c[1])); got.Val != c[2] {
			panic(fmt.Sprint(c, " got ", got.Val))
		}
	}
	small := build([]int{1, 2})
	if lowestCommonAncestor(small, find(small, 1), find(small, 2)).Val != 1 {
		panic("small")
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

function pathTo(n, target, path) {
  if (!n) return false;
  path.push(n);
  if (n === target || pathTo(n.left, target, path) || pathTo(n.right, target, path)) return true;
  path.pop();
  return false;
}

function lowestCommonAncestor(root, p, q) {
  const a = [];
  const b = [];
  pathTo(root, p, a);
  pathTo(root, q, b);
  let lca = null;
  for (let i = 0; i < a.length && i < b.length && a[i] === b[i]; i++) lca = a[i];
  return lca;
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
const find = (n, v) => (!n || n.val === v ? n : find(n.left, v) ?? find(n.right, v));
const tree = [3, 5, 1, 6, 2, 0, 8, null, null, 7, 4];
const cases = [[5, 1, 3], [5, 4, 5], [6, 4, 5], [7, 8, 3], [7, 4, 2], [0, 0, 0]];
for (const [p, q, want] of cases) {
  const root = build(tree);
  const got = lowestCommonAncestor(root, find(root, p), find(root, q)).val;
  if (got !== want) throw new Error(`${p}, ${q}: got ${got}`);
}
const small = build([1, 2]);
if (lowestCommonAncestor(small, find(small, 1), find(small, 2)).val !== 1) throw new Error('small');
console.log('ok');
```

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def path_to(n, target, path):
    if n is None:
        return False
    path.append(n)
    if n is target or path_to(n.left, target, path) or path_to(n.right, target, path):
        return True
    path.pop()
    return False


def lowest_common_ancestor(root, p, q):
    a, b = [], []
    path_to(root, p, a)
    path_to(root, q, b)
    lca = None
    for x, y in zip(a, b):
        if x is not y:
            break
        lca = x
    return lca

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

def find(n, v):
    if n is None or n.val == v:
        return n
    return find(n.left, v) or find(n.right, v)

TREE = [3, 5, 1, 6, 2, 0, 8, None, None, 7, 4]
for p, q, want in [(5, 1, 3), (5, 4, 5), (6, 4, 5), (7, 8, 3), (7, 4, 2), (0, 0, 0)]:
    root = build(TREE)
    assert lowest_common_ancestor(root, find(root, p), find(root, q)).val == want, (p, q)
small = build([1, 2])
assert lowest_common_ancestor(small, find(small, 1), find(small, 2)).val == 1
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    private boolean pathTo(TreeNode n, TreeNode target, List<TreeNode> path) {
        if (n == null) return false;
        path.add(n);
        if (n == target || pathTo(n.left, target, path) || pathTo(n.right, target, path)) return true;
        path.removeLast();
        return false;
    }

    TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        List<TreeNode> a = new ArrayList<>(), b = new ArrayList<>();
        pathTo(root, p, a);
        pathTo(root, q, b);
        TreeNode lca = null;
        for (int i = 0; i < a.size() && i < b.size() && a.get(i) == b.get(i); i++) lca = a.get(i);
        return lca;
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
    static TreeNode find(TreeNode n, int v) {
        if (n == null || n.val == v) return n;
        TreeNode l = find(n.left, v);
        return l != null ? l : find(n.right, v);
    }

    public static void main(String[] args) {
        Integer[] tree = {3, 5, 1, 6, 2, 0, 8, null, null, 7, 4};
        int[][] cases = {{5, 1, 3}, {5, 4, 5}, {6, 4, 5}, {7, 8, 3}, {7, 4, 2}, {0, 0, 0}};
        for (int[] c : cases) {
            TreeNode root = Trees.build(tree);
            int got = new Solution().lowestCommonAncestor(root, find(root, c[0]), find(root, c[1])).val;
            if (got != c[2]) throw new RuntimeException(c[0] + "," + c[1] + ": got " + got);
        }
        TreeNode small = Trees.build(1, 2);
        if (new Solution().lowestCommonAncestor(small, find(small, 1), find(small, 2)).val != 1) throw new RuntimeException("small");
        System.out.println("ok");
    }
}
```

### Complexity

Two searches and a comparison: O(n) time. The two paths and the recursion take O(h) space each. It works, but it walks the tree twice and stores both paths.

## Approach 2: One pass, each subtree reports back

### Intuition

Ask each subtree one question: "did you find `p` or `q`?" A call returns the node it found (or the LCA, once known), or nothing.

At each node:

- If the node is empty, return nothing. If it **is** `p` or `q`, return it. There's no need to look further down: if the other target is below it, this node is the LCA anyway; if not, the answer lies higher up.
- Otherwise ask both children. If **both** report something, `p` is on one side and `q` on the other, so this node is where their paths split: the LCA. Return it.
- If only one side reports something, pass that result up unchanged. It's either one of the targets, still waiting to meet the other, or an LCA already found lower down.

### Algorithm

1. `lca(node)`: if `node` is empty, or is `p`, or is `q`, return `node`.
2. `left = lca(node.left)`, `right = lca(node.right)`.
3. If both are non-empty, return `node`. Otherwise return whichever is non-empty (or nothing).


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

func lowestCommonAncestor(root, p, q *TreeNode) *TreeNode {
	if root == nil || root == p || root == q {
		return root
	}
	left := lowestCommonAncestor(root.Left, p, q)
	right := lowestCommonAncestor(root.Right, p, q)
	if left != nil && right != nil {
		return root
	}
	if left != nil {
		return left
	}
	return right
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

func find(n *TreeNode, v int) *TreeNode {
	if n == nil || n.Val == v {
		return n
	}
	if l := find(n.Left, v); l != nil {
		return l
	}
	return find(n.Right, v)
}

func main() {
	tree := []int{3, 5, 1, 6, 2, 0, 8, null, null, 7, 4}
	cases := [][3]int{{5, 1, 3}, {5, 4, 5}, {6, 4, 5}, {7, 8, 3}, {7, 4, 2}, {0, 0, 0}}
	for _, c := range cases {
		root := build(tree)
		if got := lowestCommonAncestor(root, find(root, c[0]), find(root, c[1])); got.Val != c[2] {
			panic(fmt.Sprint(c, " got ", got.Val))
		}
	}
	small := build([]int{1, 2})
	if lowestCommonAncestor(small, find(small, 1), find(small, 2)).Val != 1 {
		panic("small")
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

function lowestCommonAncestor(root, p, q) {
  if (!root || root === p || root === q) return root;
  const left = lowestCommonAncestor(root.left, p, q);
  const right = lowestCommonAncestor(root.right, p, q);
  if (left && right) return root;
  return left ?? right;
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
const find = (n, v) => (!n || n.val === v ? n : find(n.left, v) ?? find(n.right, v));
const tree = [3, 5, 1, 6, 2, 0, 8, null, null, 7, 4];
const cases = [[5, 1, 3], [5, 4, 5], [6, 4, 5], [7, 8, 3], [7, 4, 2], [0, 0, 0]];
for (const [p, q, want] of cases) {
  const root = build(tree);
  const got = lowestCommonAncestor(root, find(root, p), find(root, q)).val;
  if (got !== want) throw new Error(`${p}, ${q}: got ${got}`);
}
const small = build([1, 2]);
if (lowestCommonAncestor(small, find(small, 1), find(small, 2)).val !== 1) throw new Error('small');
console.log('ok');
```

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def lowest_common_ancestor(root, p, q):
    if root is None or root is p or root is q:
        return root
    left = lowest_common_ancestor(root.left, p, q)
    right = lowest_common_ancestor(root.right, p, q)
    if left and right:
        return root
    return left or right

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

def find(n, v):
    if n is None or n.val == v:
        return n
    return find(n.left, v) or find(n.right, v)

TREE = [3, 5, 1, 6, 2, 0, 8, None, None, 7, 4]
for p, q, want in [(5, 1, 3), (5, 4, 5), (6, 4, 5), (7, 8, 3), (7, 4, 2), (0, 0, 0)]:
    root = build(TREE)
    assert lowest_common_ancestor(root, find(root, p), find(root, q)).val == want, (p, q)
small = build([1, 2])
assert lowest_common_ancestor(small, find(small, 1), find(small, 2)).val == 1
print("ok")
```

```java
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        if (root == null || root == p || root == q) return root;
        TreeNode left = lowestCommonAncestor(root.left, p, q);
        TreeNode right = lowestCommonAncestor(root.right, p, q);
        if (left != null && right != null) return root;
        return left != null ? left : right;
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
    static TreeNode find(TreeNode n, int v) {
        if (n == null || n.val == v) return n;
        TreeNode l = find(n.left, v);
        return l != null ? l : find(n.right, v);
    }

    public static void main(String[] args) {
        Integer[] tree = {3, 5, 1, 6, 2, 0, 8, null, null, 7, 4};
        int[][] cases = {{5, 1, 3}, {5, 4, 5}, {6, 4, 5}, {7, 8, 3}, {7, 4, 2}, {0, 0, 0}};
        for (int[] c : cases) {
            TreeNode root = Trees.build(tree);
            int got = new Solution().lowestCommonAncestor(root, find(root, c[0]), find(root, c[1])).val;
            if (got != c[2]) throw new RuntimeException(c[0] + "," + c[1] + ": got " + got);
        }
        TreeNode small = Trees.build(1, 2);
        if (new Solution().lowestCommonAncestor(small, find(small, 1), find(small, 2)).val != 1) throw new RuntimeException("small");
        System.out.println("ok");
    }
}
```

![Diagram: in the tree rooted at 3, node 5 has 6 in its left subtree and 4, under 2, in its right subtree; both sides report a find, so 5 is the lowest common ancestor of 6 and 4, and that answer is passed up to the root](/diagrams/dsa/lowest-common-ancestor.svg)

### Walkthrough on the example

`p = 6`, `q = 4` in the tree above. Each row shows what a call returns:

| Node | Left reports | Right reports | Returns |
|---|---|---|---|
| 6 | | | 6 (it's `p`) |
| 7 | nothing | nothing | nothing |
| 4 | | | 4 (it's `q`) |
| 2 | nothing (from 7) | 4 | 4 |
| 5 | 6 | 4 | **5**: both sides found something |
| 1 | nothing | nothing | nothing |
| 3 | 5 | nothing | 5 |

The answer, 5, travels up from where it was found to the root.

### How the code works

Line numbers are from the Python tab.

Line 7 stops at an empty node or a target; it compares with `is` because the question is about nodes, not values. Lines 9 and 10 search both subtrees. Lines 11 and 12 recognise the split point. Line 13 passes up whichever side found something, or `None` if neither did.

### Why it's correct

A call on a subtree returns nothing if the subtree contains neither target; returns the target if it contains exactly one; and returns the LCA if it contains both. The base case satisfies this, and each node combines its children's answers to keep it true: if each side holds one target, the paths split here; if one side holds both, its answer is already the LCA. At the root, which contains both, the result is the LCA.

### Complexity

Each node is visited at most once: O(n) time. O(h) recursion depth, no extra lists.

## Which one to use

The single recursive pass. It's short, needs no extra storage, and its "each subtree reports up" pattern solves many tree problems.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Compare root-to-node paths | O(n) | O(h) | explaining the idea |
| One pass, subtrees report back | O(n) | O(h) stack | the answer to give |

## Questions interviewers ask

- **Why return as soon as you hit `p` or `q`?** If the other target is below, this node is the LCA; if not, it's higher up.
- **What if `p` or `q` might not be in the tree?** Count how many targets were really found and return nothing unless both were.
- **How is it easier for a BST?** Walk down from the root: go left if both values are smaller, right if both are larger, else stop.
- **What if nodes have parent pointers?** Walk up from both, like finding the intersection of two linked lists.
- **How do you answer many LCA queries fast?** Precompute with binary lifting: O(log n) per query.
