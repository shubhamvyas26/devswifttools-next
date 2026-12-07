---
title: Number of Islands
summary: >-
  Count the separate patches of land on a grid map: flood-filling each
  island depth-first as soon as you step on it, then the breadth-first
  version with a queue, which can't overflow the stack on a huge island.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given an `m × n` grid of `"1"` (land) and `"0"` (water). An **island** is a group of land cells connected **horizontally or vertically**, not diagonally. Everything outside the grid is water. Return the number of islands.

```text
1 1 0 0 0
1 1 0 0 0
0 0 1 0 0
0 0 0 1 1
```

This grid has 3 islands: the 2 × 2 block at the top left, the single cell in the middle, and the pair at the bottom right. The middle cell touches the others only diagonally, which doesn't count.

### What the limits tell us

Up to 300 × 300 = 90,000 cells. Every cell must be looked at, so O(m · n) is the target. One island can cover all 90,000 cells, which matters if the search is recursive.

A grid is a **graph** in disguise: each land cell is a node, joined to the land cells above, below, left and right. Counting islands is counting the graph's **connected components**.

## Approach 1: Flood fill, depth-first

### Intuition

Scan the grid cell by cell. When you find land that hasn't been counted, you've found a new island: add 1, then **sink** the whole island, turning every connected land cell into water, so none of its cells is counted again. Sinking is a depth-first search: sink this cell, then sink each land neighbour, recursively.

This changes the input grid. If the caller needs it back, copy it first or keep a separate "visited" grid.


```go
package main

import "fmt"

func numIslands(grid [][]byte) int {
	m, n := len(grid), len(grid[0])
	var sink func(r, c int)
	sink = func(r, c int) {
		if r < 0 || r >= m || c < 0 || c >= n || grid[r][c] != '1' {
			return
		}
		grid[r][c] = '0'
		sink(r+1, c)
		sink(r-1, c)
		sink(r, c+1)
		sink(r, c-1)
	}
	count := 0
	for r := range m {
		for c := range n {
			if grid[r][c] == '1' {
				count++
				sink(r, c)
			}
		}
	}
	return count
}

// --- tests ---
func grid(rows ...string) [][]byte {
	g := [][]byte{}
	for _, r := range rows {
		g = append(g, []byte(r))
	}
	return g
}

func main() {
	cases := []struct {
		rows []string
		want int
	}{
		{[]string{"11000", "11000", "00100", "00011"}, 3},
		{[]string{"11110", "11010", "11000", "00000"}, 1},
		{[]string{"0"}, 0},
		{[]string{"1"}, 1},
		{[]string{"101", "010", "101"}, 5},
		{[]string{"111", "101", "111"}, 1},
	}
	for _, c := range cases {
		if got := numIslands(grid(c.rows...)); got != c.want {
			panic(fmt.Sprint(c.rows, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function numIslands(grid) {
  const m = grid.length;
  const n = grid[0].length;
  const sink = (r, c) => {
    if (r < 0 || r >= m || c < 0 || c >= n || grid[r][c] !== '1') return;
    grid[r][c] = '0';
    sink(r + 1, c);
    sink(r - 1, c);
    sink(r, c + 1);
    sink(r, c - 1);
  };
  let count = 0;
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] === '1') {
        count++;
        sink(r, c);
      }
    }
  }
  return count;
}

// --- tests ---
const grid = (...rows) => rows.map((r) => [...r]);
const cases = [
  [['11000', '11000', '00100', '00011'], 3], [['11110', '11010', '11000', '00000'], 1],
  [['0'], 0], [['1'], 1], [['101', '010', '101'], 5], [['111', '101', '111'], 1],
];
for (const [rows, want] of cases) {
  const got = numIslands(grid(...rows));
  if (got !== want) throw new Error(`${rows}: got ${got}`);
}
console.log('ok');
```

```python
def num_islands(grid):
    m, n = len(grid), len(grid[0])

    def sink(r, c):
        if not (0 <= r < m and 0 <= c < n) or grid[r][c] != "1":
            return
        grid[r][c] = "0"
        sink(r + 1, c)
        sink(r - 1, c)
        sink(r, c + 1)
        sink(r, c - 1)

    count = 0
    for r in range(m):
        for c in range(n):
            if grid[r][c] == "1":
                count += 1
                sink(r, c)
    return count

# --- tests ---
def grid(*rows):
    return [list(r) for r in rows]

CASES = [
    (("11000", "11000", "00100", "00011"), 3), (("11110", "11010", "11000", "00000"), 1),
    (("0",), 0), (("1",), 1), (("101", "010", "101"), 5), (("111", "101", "111"), 1),
]
for rows, want in CASES:
    assert num_islands(grid(*rows)) == want, rows
print("ok")
```

```java
class Solution {
    private char[][] grid;

    int numIslands(char[][] grid) {
        this.grid = grid;
        int count = 0;
        for (int r = 0; r < grid.length; r++) {
            for (int c = 0; c < grid[0].length; c++) {
                if (grid[r][c] == '1') {
                    count++;
                    sink(r, c);
                }
            }
        }
        return count;
    }

    private void sink(int r, int c) {
        if (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length || grid[r][c] != '1') return;
        grid[r][c] = '0';
        sink(r + 1, c);
        sink(r - 1, c);
        sink(r, c + 1);
        sink(r, c - 1);
    }
}

// --- tests ---
class Main {
    static char[][] grid(String... rows) {
        char[][] g = new char[rows.length][];
        for (int i = 0; i < rows.length; i++) g[i] = rows[i].toCharArray();
        return g;
    }

    public static void main(String[] args) {
        Object[][] cases = {
            {new String[] {"11000", "11000", "00100", "00011"}, 3},
            {new String[] {"11110", "11010", "11000", "00000"}, 1},
            {new String[] {"0"}, 0}, {new String[] {"1"}, 1},
            {new String[] {"101", "010", "101"}, 5}, {new String[] {"111", "101", "111"}, 1},
        };
        for (Object[] c : cases) {
            int got = new Solution().numIslands(grid((String[]) c[0]));
            if (got != (int) c[1]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each cell is sunk at most once and checked a constant number of times: O(m · n) time. The recursion can go as deep as the island is large: one snake-shaped island covering the grid needs up to 90,000 nested calls. That overflows Python's default limit of 1,000 frames and can overflow Java's default thread stack too.

## Approach 2: Flood fill, breadth-first

### Intuition

Same plan, but explore each island with a **queue** instead of recursion. When a new island is found, sink its first cell and put it in the queue. Then repeatedly take a cell from the queue and sink and queue each land neighbour.

Sink a cell **when you add it to the queue**, not when you take it out. Otherwise a cell can be added several times by different neighbours before it's processed, and the queue grows far beyond the island's size.

### Algorithm

1. `count = 0`.
2. For each cell that is land: add 1 to `count`, sink it, and put it in a queue.
3. While the queue isn't empty: take a cell; for each of its four neighbours that is land, sink it and add it to the queue.
4. Return `count`.


```go
package main

import "fmt"

func numIslands(grid [][]byte) int {
	m, n := len(grid), len(grid[0])
	dirs := [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
	count := 0
	for r := range m {
		for c := range n {
			if grid[r][c] != '1' {
				continue
			}
			count++
			grid[r][c] = '0'
			queue := [][2]int{{r, c}}
			for len(queue) > 0 {
				cell := queue[0]
				queue = queue[1:]
				for _, d := range dirs {
					nr, nc := cell[0]+d[0], cell[1]+d[1]
					if nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == '1' {
						grid[nr][nc] = '0'
						queue = append(queue, [2]int{nr, nc})
					}
				}
			}
		}
	}
	return count
}

// --- tests ---
func grid(rows ...string) [][]byte {
	g := [][]byte{}
	for _, r := range rows {
		g = append(g, []byte(r))
	}
	return g
}

func main() {
	cases := []struct {
		rows []string
		want int
	}{
		{[]string{"11000", "11000", "00100", "00011"}, 3},
		{[]string{"11110", "11010", "11000", "00000"}, 1},
		{[]string{"0"}, 0},
		{[]string{"1"}, 1},
		{[]string{"101", "010", "101"}, 5},
		{[]string{"111", "101", "111"}, 1},
	}
	for _, c := range cases {
		if got := numIslands(grid(c.rows...)); got != c.want {
			panic(fmt.Sprint(c.rows, " got ", got))
		}
	}
	big := make([][]byte, 300)
	for i := range big {
		big[i] = make([]byte, 300)
		for j := range big[i] {
			big[i][j] = '1'
		}
	}
	if numIslands(big) != 1 {
		panic("big")
	}
	fmt.Println("ok")
}
```

```javascript
function numIslands(grid) {
  const m = grid.length;
  const n = grid[0].length;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let count = 0;
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] !== '1') continue;
      count++;
      grid[r][c] = '0';
      const queue = [[r, c]];
      for (let head = 0; head < queue.length; head++) {
        const [cr, cc] = queue[head];
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] === '1') {
            grid[nr][nc] = '0';
            queue.push([nr, nc]);
          }
        }
      }
    }
  }
  return count;
}

// --- tests ---
const grid = (...rows) => rows.map((r) => [...r]);
const cases = [
  [['11000', '11000', '00100', '00011'], 3], [['11110', '11010', '11000', '00000'], 1],
  [['0'], 0], [['1'], 1], [['101', '010', '101'], 5], [['111', '101', '111'], 1],
];
for (const [rows, want] of cases) {
  const got = numIslands(grid(...rows));
  if (got !== want) throw new Error(`${rows}: got ${got}`);
}
const big = Array.from({ length: 300 }, () => Array(300).fill('1'));
if (numIslands(big) !== 1) throw new Error('big');
console.log('ok');
```

```python
from collections import deque


def num_islands(grid):
    m, n = len(grid), len(grid[0])
    count = 0
    for r in range(m):
        for c in range(n):
            if grid[r][c] != "1":
                continue
            count += 1
            grid[r][c] = "0"
            queue = deque([(r, c)])
            while queue:
                cr, cc = queue.popleft()
                for nr, nc in ((cr + 1, cc), (cr - 1, cc), (cr, cc + 1), (cr, cc - 1)):
                    if 0 <= nr < m and 0 <= nc < n and grid[nr][nc] == "1":
                        grid[nr][nc] = "0"
                        queue.append((nr, nc))
    return count

# --- tests ---
def grid(*rows):
    return [list(r) for r in rows]

CASES = [
    (("11000", "11000", "00100", "00011"), 3), (("11110", "11010", "11000", "00000"), 1),
    (("0",), 0), (("1",), 1), (("101", "010", "101"), 5), (("111", "101", "111"), 1),
]
for rows, want in CASES:
    assert num_islands(grid(*rows)) == want, rows
assert num_islands([["1"] * 300 for _ in range(300)]) == 1
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

class Solution {
    int numIslands(char[][] grid) {
        int m = grid.length, n = grid[0].length, count = 0;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (grid[r][c] != '1') continue;
                count++;
                grid[r][c] = '0';
                Deque<int[]> queue = new ArrayDeque<>();
                queue.add(new int[] {r, c});
                while (!queue.isEmpty()) {
                    int[] cell = queue.poll();
                    for (int[] d : dirs) {
                        int nr = cell[0] + d[0], nc = cell[1] + d[1];
                        if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == '1') {
                            grid[nr][nc] = '0';
                            queue.add(new int[] {nr, nc});
                        }
                    }
                }
            }
        }
        return count;
    }
}

// --- tests ---
class Main {
    static char[][] grid(String... rows) {
        char[][] g = new char[rows.length][];
        for (int i = 0; i < rows.length; i++) g[i] = rows[i].toCharArray();
        return g;
    }

    public static void main(String[] args) {
        Object[][] cases = {
            {new String[] {"11000", "11000", "00100", "00011"}, 3},
            {new String[] {"11110", "11010", "11000", "00000"}, 1},
            {new String[] {"0"}, 0}, {new String[] {"1"}, 1},
            {new String[] {"101", "010", "101"}, 5}, {new String[] {"111", "101", "111"}, 1},
        };
        for (Object[] c : cases) {
            int got = new Solution().numIslands(grid((String[]) c[0]));
            if (got != (int) c[1]) throw new RuntimeException("got " + got);
        }
        char[][] big = new char[300][300];
        for (char[] row : big) java.util.Arrays.fill(row, '1');
        if (new Solution().numIslands(big) != 1) throw new RuntimeException("big");
        System.out.println("ok");
    }
}
```

The tests here include a 300 × 300 grid of land, one island of 90,000 cells, which the queue handles without trouble.

![Diagram: the land cells form three islands: cells (0,0), (0,1), (1,0) and (1,1) are connected; (2,2) is alone; (3,3) and (3,4) are connected; each new land cell found by the scan starts a flood fill that sinks its whole island](/diagrams/dsa/number-of-islands.svg)

### Walkthrough on the example

Scanning row by row:

| Cell found | `count` | Cells sunk by the fill |
|---|---|---|
| (0,0) | 1 | (0,0), (1,0), (0,1), (1,1) |
| (2,2) | 2 | (2,2) |
| (3,3) | 3 | (3,3), (3,4) |

All other cells are water by the time the scan reaches them.

### How the code works

Line numbers are from the Python tab.

Lines 7 to 10 scan every cell and skip water. Line 11 counts a new island. Line 12 sinks its first cell before it goes in the queue on line 13. Line 15 takes the oldest cell; line 16 lists its four neighbours. Lines 17 to 19 sink each land neighbour and queue it, so it can never be queued twice. The JavaScript tab walks the queue with a moving `head` index instead of `shift()`, which would make each removal O(n).

### Complexity

Each cell is queued at most once: O(m · n) time. The queue holds at most the cells on the island's current frontier: O(min(m, n)) for a solid rectangle, at most O(m · n).

## Which one to use

Either flood fill is the expected answer; give the breadth-first one if the grid can be large, or say that the recursive one needs a raised recursion limit. Union-find also works and shines when land is added cell by cell (Number of Islands II), since it updates the count without rescanning.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Depth-first flood fill | O(m · n) | O(m · n) stack, worst case | short code |
| Breadth-first flood fill | O(m · n) | O(min(m, n)) typical | the answer to give for big grids |
| Union-find | O(m · n · α) | O(m · n) | land added over time |

## Questions interviewers ask

- **What graph idea is this?** Counting connected components; each flood fill visits one component.
- **Why mark a cell when it's queued, not when it's taken out?** Otherwise neighbours can queue the same cell many times.
- **Can you avoid changing the input?** Keep a separate visited grid, or copy the input first.
- **How would you find the largest island's area?** Have each flood fill count the cells it sinks.
- **What if diagonal neighbours count?** Check eight directions instead of four.
