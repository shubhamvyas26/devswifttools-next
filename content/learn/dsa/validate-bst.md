---
title: Validate Binary Search Tree
summary: >-
  Check that a tree follows the binary-search-tree rule everywhere, not
  just between parent and child: an in-order walk that must come out
  strictly increasing, then recursion that passes down the range each
  node's value must fall in.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

A **binary search tree** (BST) is a binary tree with an ordering rule at every node:

- every value in its **left subtree** is strictly less than the node's value,
- every value in its **right subtree** is strictly greater.

Given the root of a binary tree, return `True` if it's a valid BST.

`[2, 1, 3]` is valid. Now look at `[5, 4, 6, null, null, 3, 7]`:

```text
    5
   / \
  4   6
     / \
    3   7
```

Every parent–child pair looks fine: 4 < 5, 6 > 5, 3 < 6, 7 > 6. But 3 is in the **right subtree of 5**, so it must be greater than 5. The tree is **not** a valid BST. Checking only each node against its direct children is the classic wrong answer.

### What the limits tell us

Up to 10,000 nodes, with values anywhere in the 32-bit range, from −2³¹ to 2³¹ − 1. That range matters: code that uses the smallest or largest 32-bit integer as "no limit" gets a tree containing that exact value wrong. Duplicates make a tree invalid, since both sides need strict inequality.

## Approach 1: In-order walk must be increasing

### Intuition

An **in-order** traversal visits the left subtree, then the node, then the right subtree. In a valid BST that's exactly increasing order: everything smaller first, then the node, then everything larger. And the reverse holds too: if the in-order sequence is strictly increasing, the tree is a valid BST.

So walk the tree in order and check that each value is larger than the one before. There's no need to store the whole sequence; remember only the previous value.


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

func isValidBST(root *TreeNode) bool {
	var prev *int
	var inorder func(n *TreeNode) bool
	inorder = func(n *TreeNode) bool {
		if n == nil {
			return true
		}
		if !inorder(n.Left) {
			return false
		}
		if prev != nil && n.Val <= *prev {
			return false
		}
		prev = &n.Val
		return inorder(n.Right)
	}
	return inorder(root)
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
	in := [][]int{{2, 1, 3}, {5, 1, 4, null, null, 3, 6}, {5, 4, 6, null, null, 3, 7}, {1, 1}, {2147483647}, {-2147483648, null, 2147483647}, {10, 5, 15, null, null, 6, 20}, {}}
	want := []bool{true, false, false, false, true, true, false, true}
	for k := range in {
		if got := isValidBST(build(in[k])); got != want[k] {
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

function isValidBST(root) {
  let prev = null;
  const inorder = (n) => {
    if (!n) return true;
    if (!inorder(n.left)) return false;
    if (prev !== null && n.val <= prev) return false;
    prev = n.val;
    return inorder(n.right);
  };
  return inorder(root);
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
  [[2, 1, 3], true], [[5, 1, 4, null, null, 3, 6], false], [[5, 4, 6, null, null, 3, 7], false],
  [[1, 1], false], [[2147483647], true], [[-2147483648, null, 2147483647], true],
  [[10, 5, 15, null, null, 6, 20], false], [[], true],
];
for (const [xs, want] of cases) {
  const got = isValidBST(build(xs));
  if (got !== want) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def is_valid_bst(root):
    prev = None

    def inorder(n):
        nonlocal prev
        if n is None:
            return True
        if not inorder(n.left):
            return False
        if prev is not None and n.val <= prev:
            return False
        prev = n.val
        return inorder(n.right)

    return inorder(root)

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
    ([2, 1, 3], True), ([5, 1, 4, None, None, 3, 6], False), ([5, 4, 6, None, None, 3, 7], False),
    ([1, 1], False), ([2147483647], True), ([-2147483648, None, 2147483647], True),
    ([10, 5, 15, None, None, 6, 20], False), ([], True),
]
for xs, want in CASES:
    assert is_valid_bst(build(xs)) == want, xs
print("ok")
```

```java
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    private Integer prev;

    boolean isValidBST(TreeNode root) {
        prev = null;
        return inorder(root);
    }

    private boolean inorder(TreeNode n) {
        if (n == null) return true;
        if (!inorder(n.left)) return false;
        if (prev != null && n.val <= prev) return false;
        prev = n.val;
        return inorder(n.right);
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
        Integer[][] in = {{2, 1, 3}, {5, 1, 4, null, null, 3, 6}, {5, 4, 6, null, null, 3, 7}, {1, 1}, {2147483647}, {-2147483648, null, 2147483647}, {10, 5, 15, null, null, 6, 20}, {}};
        boolean[] want = {true, false, false, false, true, true, false, true};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isValidBST(Trees.build(in[k]));
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n) time: each node is visited once, and the walk stops at the first violation. O(h) stack space. `prev` starts as "nothing" (`None`, `null` or a nil pointer) rather than a sentinel number, so a tree whose smallest value is −2³¹ isn't rejected.

## Approach 2: Pass down the allowed range

### Intuition

Every node has a range its value must fall in, set by its ancestors. The root can be anything. Going **left** from a node with value `v` keeps the lower bound and sets the upper bound to `v`. Going **right** keeps the upper bound and sets the lower bound to `v`. In the example, 6 gets the range (5, ∞), so its left child 3 gets (5, 6), and 3 is outside it.

That turns the global rule into a check each node can do on its own, given the range passed down from its parent.

### Algorithm

1. `valid(node, low, high)`: an empty node is valid.
2. If `node.val <= low` or `node.val >= high`, return `False`.
3. Return `valid(node.left, low, node.val)` and `valid(node.right, node.val, high)`.
4. Start with `valid(root, −∞, +∞)`.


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

func isValidBST(root *TreeNode) bool {
	return valid(root, math.MinInt, math.MaxInt)
}

// low and high are exclusive; Go's int is 64-bit, so MinInt and MaxInt sit
// outside the 32-bit range of node values.
func valid(n *TreeNode, low, high int) bool {
	if n == nil {
		return true
	}
	if n.Val <= low || n.Val >= high {
		return false
	}
	return valid(n.Left, low, n.Val) && valid(n.Right, n.Val, high)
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
	in := [][]int{{2, 1, 3}, {5, 1, 4, null, null, 3, 6}, {5, 4, 6, null, null, 3, 7}, {1, 1}, {2147483647}, {-2147483648, null, 2147483647}, {10, 5, 15, null, null, 6, 20}, {}}
	want := []bool{true, false, false, false, true, true, false, true}
	for k := range in {
		if got := isValidBST(build(in[k])); got != want[k] {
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

function isValidBST(root, low = -Infinity, high = Infinity) {
  if (!root) return true;
  if (root.val <= low || root.val >= high) return false;
  return isValidBST(root.left, low, root.val) && isValidBST(root.right, root.val, high);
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
  [[2, 1, 3], true], [[5, 1, 4, null, null, 3, 6], false], [[5, 4, 6, null, null, 3, 7], false],
  [[1, 1], false], [[2147483647], true], [[-2147483648, null, 2147483647], true],
  [[10, 5, 15, null, null, 6, 20], false], [[], true],
];
for (const [xs, want] of cases) {
  const got = isValidBST(build(xs));
  if (got !== want) throw new Error(`${xs}: got ${got}`);
}
console.log('ok');
```

```python
import math


class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def is_valid_bst(root, low=-math.inf, high=math.inf):
    if root is None:
        return True
    if not low < root.val < high:
        return False
    return is_valid_bst(root.left, low, root.val) and is_valid_bst(root.right, root.val, high)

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
    ([2, 1, 3], True), ([5, 1, 4, None, None, 3, 6], False), ([5, 4, 6, None, None, 3, 7], False),
    ([1, 1], False), ([2147483647], True), ([-2147483648, None, 2147483647], True),
    ([10, 5, 15, None, None, 6, 20], False), ([], True),
]
for xs, want in CASES:
    assert is_valid_bst(build(xs)) == want, xs
print("ok")
```

```java
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    boolean isValidBST(TreeNode root) {
        return valid(root, Long.MIN_VALUE, Long.MAX_VALUE);
    }

    // Bounds are long so that they can sit outside the int range of node values.
    private boolean valid(TreeNode n, long low, long high) {
        if (n == null) return true;
        if (n.val <= low || n.val >= high) return false;
        return valid(n.left, low, n.val) && valid(n.right, n.val, high);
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
        Integer[][] in = {{2, 1, 3}, {5, 1, 4, null, null, 3, 6}, {5, 4, 6, null, null, 3, 7}, {1, 1}, {2147483647}, {-2147483648, null, 2147483647}, {10, 5, 15, null, null, 6, 20}, {}};
        boolean[] want = {true, false, false, false, true, true, false, true};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isValidBST(Trees.build(in[k]));
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Tree: root 5 allows any value; its left child 4 must be below 5 and its right child 6 above 5; 6's left child 3 must lie between 5 and 6, and it doesn't, so the tree is not a valid BST](/diagrams/dsa/validate-bst.svg)

### Walkthrough on the example

`[5, 4, 6, null, null, 3, 7]`:

| Node | Allowed range (exclusive) | Inside? |
|---|---|---|
| 5 | (−∞, ∞) | yes |
| 4 | (−∞, 5) | yes |
| 6 | (5, ∞) | yes |
| 3 | (5, 6) | **no**: return `False` |

### How the code works

Line numbers are from the Python tab.

Line 9 gives the root an unlimited range. Lines 10 and 11 accept an empty subtree. Line 12 checks the node against its range with a chained comparison, which reads like the maths: `low < val < high`. Line 14 tightens the upper bound for the left child and the lower bound for the right child. Because `and` stops at the first `False`, the search ends at the first bad node.

The bounds need to sit **outside** every possible node value. Python and JavaScript use infinity. Java uses `long` bounds because node values are `int`; with `Integer.MIN_VALUE` as the starting bound, the one-node tree `[-2147483648]` would fail the `val <= low` test. Go's `int` is 64 bits, so `math.MinInt` and `math.MaxInt` are already out of range.

### Why it's correct

By induction from the root down: the range passed to a node is exactly the set of values that respect every ancestor's rule, because each step down adds that ancestor's constraint. A tree is a BST exactly when every node is inside its range.

### Complexity

Each node is checked once: O(n) time. O(h) recursion depth.

## Which one to use

Either is a good answer; the range version states the rule most directly and avoids the shared `prev` variable. Whichever you choose, say why the parent–child check is wrong and how you avoided sentinel values that collide with real data.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Check only parent–child pairs | O(n) | O(h) | nothing: it's wrong |
| In-order walk must increase | O(n) | O(h) | showing you know BST order |
| Pass down the range | O(n) | O(h) | the answer to give |

## Questions interviewers ask

- **Why isn't checking each node against its children enough?** The rule covers whole subtrees; a grandchild can violate an ancestor.
- **Why does in-order traversal work?** In-order visits a valid BST's values in strictly increasing order.
- **How do you handle values at the integer limits?** Use infinity, a wider type, or "no bound" instead of sentinel numbers.
- **What about duplicates?** With strict inequalities they're invalid; some definitions allow them on one side.
- **How do you find the k-th smallest value in a BST?** In-order walk, stopping at the k-th node.
