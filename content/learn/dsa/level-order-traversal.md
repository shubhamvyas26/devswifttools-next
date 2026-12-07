---
title: Binary Tree Level Order Traversal
summary: >-
  List a tree's values row by row: depth-first search that files each
  value under its depth, then breadth-first search with a queue, taking
  exactly one level per round.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Given the root of a binary tree, return its values **level by level**: a list of rows, each row read left to right, from the root's row downwards.

For `[3, 9, 20, null, null, 15, 7]`:

```text
    3
   / \
  9   20
     /  \
    15   7
```

the answer is `[[3], [9, 20], [15, 7]]`. An empty tree gives `[]`.

### What the limits tell us

Up to 2,000 nodes. Every node appears in the answer, so O(n) time is required and enough.

## Approach 1: Depth-first, filing values by depth

### Intuition

Any traversal works if each value knows which row it belongs to. Walk the tree depth-first, passing the current depth down. Put each value at the end of row `depth`, creating the row the first time that depth is reached.

The left-to-right order within a row comes out right because a pre-order walk (node, then left subtree, then right subtree) reaches nodes on the same level from left to right.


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

func levelOrder(root *TreeNode) [][]int {
	rows := [][]int{}
	var walk func(n *TreeNode, depth int)
	walk = func(n *TreeNode, depth int) {
		if n == nil {
			return
		}
		if depth == len(rows) {
			rows = append(rows, []int{})
		}
		rows[depth] = append(rows[depth], n.Val)
		walk(n.Left, depth+1)
		walk(n.Right, depth+1)
	}
	walk(root, 0)
	return rows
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
	in := [][]int{{3, 9, 20, null, null, 15, 7}, {1}, {}, {1, 2, 3, 4, null, null, 5}}
	want := []string{"[[3] [9 20] [15 7]]", "[[1]]", "[]", "[[1] [2 3] [4 5]]"}
	for k := range in {
		if got := fmt.Sprint(levelOrder(build(in[k]))); got != want[k] {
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

function levelOrder(root) {
  const rows = [];
  const walk = (n, depth) => {
    if (!n) return;
    if (depth === rows.length) rows.push([]);
    rows[depth].push(n.val);
    walk(n.left, depth + 1);
    walk(n.right, depth + 1);
  };
  walk(root, 0);
  return rows;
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
  [[3, 9, 20, null, null, 15, 7], [[3], [9, 20], [15, 7]]], [[1], [[1]]], [[], []],
  [[1, 2, 3, 4, null, null, 5], [[1], [2, 3], [4, 5]]],
];
for (const [xs, want] of cases) {
  const got = levelOrder(build(xs));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${xs}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def level_order(root):
    rows = []

    def walk(n, depth):
        if n is None:
            return
        if depth == len(rows):
            rows.append([])
        rows[depth].append(n.val)
        walk(n.left, depth + 1)
        walk(n.right, depth + 1)

    walk(root, 0)
    return rows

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
    ([3, 9, 20, None, None, 15, 7], [[3], [9, 20], [15, 7]]), ([1], [[1]]), ([], []),
    ([1, 2, 3, 4, None, None, 5], [[1], [2, 3], [4, 5]]),
]
for xs, want in CASES:
    assert level_order(build(xs)) == want, xs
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
    List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> rows = new ArrayList<>();
        walk(root, 0, rows);
        return rows;
    }

    private void walk(TreeNode n, int depth, List<List<Integer>> rows) {
        if (n == null) return;
        if (depth == rows.size()) rows.add(new ArrayList<>());
        rows.get(depth).add(n.val);
        walk(n.left, depth + 1, rows);
        walk(n.right, depth + 1, rows);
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
        Integer[][] in = {{3, 9, 20, null, null, 15, 7}, {1}, {}, {1, 2, 3, 4, null, null, 5}};
        String[] want = {"[[3], [9, 20], [15, 7]]", "[[1]]", "[]", "[[1], [2, 3], [4, 5]]"};
        for (int k = 0; k < in.length; k++) {
            String got = new Solution().levelOrder(Trees.build(in[k])).toString();
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

O(n) time. The rows hold n values, and the recursion uses O(h) stack for a tree of height `h`.

## Approach 2: Breadth-first, one level per round

### Intuition

Breadth-first search visits nodes in exactly the order the answer lists them: row by row, left to right. Use a queue. At the start of each round, the queue holds exactly one level. Take that many nodes, record their values as one row, and queue their children, which form the next level.

### Algorithm

1. If the root is empty, return `[]`.
2. Put the root in a queue.
3. While the queue isn't empty: take `size = len(queue)` nodes, collecting their values into a row and queueing their non-empty children (left first). Add the row to the answer.
4. Return the rows.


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

func levelOrder(root *TreeNode) [][]int {
	rows := [][]int{}
	if root == nil {
		return rows
	}
	level := []*TreeNode{root}
	for len(level) > 0 {
		row := []int{}
		next := []*TreeNode{}
		for _, n := range level {
			row = append(row, n.Val)
			if n.Left != nil {
				next = append(next, n.Left)
			}
			if n.Right != nil {
				next = append(next, n.Right)
			}
		}
		rows = append(rows, row)
		level = next
	}
	return rows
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
	in := [][]int{{3, 9, 20, null, null, 15, 7}, {1}, {}, {1, 2, 3, 4, null, null, 5}}
	want := []string{"[[3] [9 20] [15 7]]", "[[1]]", "[]", "[[1] [2 3] [4 5]]"}
	for k := range in {
		if got := fmt.Sprint(levelOrder(build(in[k]))); got != want[k] {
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

function levelOrder(root) {
  const rows = [];
  if (!root) return rows;
  let level = [root];
  while (level.length) {
    rows.push(level.map((n) => n.val));
    level = level.flatMap((n) => [n.left, n.right].filter(Boolean));
  }
  return rows;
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
  [[3, 9, 20, null, null, 15, 7], [[3], [9, 20], [15, 7]]], [[1], [[1]]], [[], []],
  [[1, 2, 3, 4, null, null, 5], [[1], [2, 3], [4, 5]]],
];
for (const [xs, want] of cases) {
  const got = levelOrder(build(xs));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${xs}: got ${JSON.stringify(got)}`);
}
console.log('ok');
```

```python
from collections import deque


class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def level_order(root):
    if root is None:
        return []
    rows = []
    queue = deque([root])
    while queue:
        row = []
        for _ in range(len(queue)):
            n = queue.popleft()
            row.append(n.val)
            if n.left:
                queue.append(n.left)
            if n.right:
                queue.append(n.right)
        rows.append(row)
    return rows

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
    ([3, 9, 20, None, None, 15, 7], [[3], [9, 20], [15, 7]]), ([1], [[1]]), ([], []),
    ([1, 2, 3, 4, None, None, 5], [[1], [2, 3], [4, 5]]),
]
for xs, want in CASES:
    assert level_order(build(xs)) == want, xs
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> rows = new ArrayList<>();
        if (root == null) return rows;
        Deque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            List<Integer> row = new ArrayList<>();
            for (int size = queue.size(); size > 0; size--) {
                TreeNode n = queue.poll();
                row.add(n.val);
                if (n.left != null) queue.add(n.left);
                if (n.right != null) queue.add(n.right);
            }
            rows.add(row);
        }
        return rows;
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
        Integer[][] in = {{3, 9, 20, null, null, 15, 7}, {1}, {}, {1, 2, 3, 4, null, null, 5}};
        String[] want = {"[[3], [9, 20], [15, 7]]", "[[1]]", "[]", "[[1], [2, 3], [4, 5]]"};
        for (int k = 0; k < in.length; k++) {
            String got = new Solution().levelOrder(Trees.build(in[k])).toString();
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Diagram: the tree 3 with children 9 and 20, where 20 has children 15 and 7, read one level per round: row 3, then row 9 and 20, then row 15 and 7](/diagrams/dsa/level-order-traversal.svg)

### Walkthrough on the example

`[3, 9, 20, null, null, 15, 7]`:

| Round | Queue at start | Row | Queue after |
|---|---|---|---|
| 1 | 3 | [3] | 9, 20 |
| 2 | 9, 20 | [9, 20] | 15, 7 |
| 3 | 15, 7 | [15, 7] | empty |

### How the code works

Line numbers are from the Python tab.

Line 15 starts a new row. Line 16 fixes the number of nodes in this level before the loop starts, so children added on lines 19 to 22 wait for the next round. Line 23 saves the finished row. Queueing the left child before the right keeps each row in left-to-right order. The JavaScript tab expresses the same rounds with `map` for the row and `flatMap` for the next level.

### Complexity

Each node is queued and taken once: O(n) time. The queue holds at most one level, up to about n/2 nodes: O(n) space.

## Which one to use

Breadth-first. It matches the shape of the answer, and its "take `len(queue)` nodes per round" loop adapts directly to the common variants.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Depth-first with depth index | O(n) | O(h) stack | when you're already recursing |
| Breadth-first, one level per round | O(n) | O(width) | the answer to give |

## Questions interviewers ask

- **How do you know where one level ends?** Read the queue's size at the start of each round and take exactly that many nodes.
- **How do you return the right side view?** Take the last value of each row.
- **How do you do zigzag order?** Reverse every other row, or add to alternate ends of a deque.
- **How do you find each level's average or maximum?** Same loop; aggregate each row instead of storing it.
- **Why is a queue right for breadth-first search?** First in, first out processes nodes in the order they were discovered: level by level.
