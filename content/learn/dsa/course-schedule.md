---
title: Course Schedule
summary: >-
  Decide whether every course can be finished when some must come before
  others, which is asking whether a directed graph has a cycle:
  depth-first search with three colours, then Kahn's algorithm, which
  takes courses in a valid order and sees whether any are left.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

There are `numCourses` courses, numbered `0` to `numCourses − 1`. Each entry `[a, b]` in `prerequisites` means you must take course `b` before course `a`. Return `True` if it's possible to finish every course.

- 2 courses, `[[1, 0]]`: take 0, then 1. `True`.
- 2 courses, `[[1, 0], [0, 1]]`: 1 needs 0 and 0 needs 1. Neither can go first. `False`.

Draw each course as a node and each prerequisite as an arrow `b → a`. The courses can all be finished exactly when this **directed graph has no cycle**. A cycle is a chain of courses that each wait on the next, round in a loop; a graph without one can be put in a **topological order**, where every arrow points forward.

This is the problem behind every build system, package manager and task scheduler: `make`, `npm install` and spreadsheet recalculation all need an order that respects dependencies, and all must report circular ones.

### What the limits tell us

Up to 2,000 courses and 5,000 prerequisites. O(V + E), visiting each course and arrow a constant number of times, is the target. Prerequisites can include a course that requires itself, `[0, 0]`, which is a cycle of length one.

## Approach 1: Depth-first search with three colours

### Intuition

Follow arrows depth-first. A cycle shows up as reaching a course that is **still on the current path**: you've followed arrows from it and come back to it.

Ordinary "visited or not" isn't enough. A course might be reached twice through two separate paths without any cycle, as in a diamond: 0 → 1 → 3 and 0 → 2 → 3. So use three states:

- **white**: not visited yet;
- **grey**: on the current path, its search not finished;
- **black**: finished, known to lead to no cycle.

Reaching a grey course means a cycle. Reaching a black one is fine, and there's nothing more to do there.


```go
package main

import "fmt"

func canFinish(numCourses int, prerequisites [][]int) bool {
	graph := make([][]int, numCourses)
	for _, p := range prerequisites {
		graph[p[1]] = append(graph[p[1]], p[0])
	}
	const white, grey, black = 0, 1, 2
	state := make([]int, numCourses)
	var hasCycle func(u int) bool
	hasCycle = func(u int) bool {
		state[u] = grey
		for _, v := range graph[u] {
			if state[v] == grey || (state[v] == white && hasCycle(v)) {
				return true
			}
		}
		state[u] = black
		return false
	}
	for u := range numCourses {
		if state[u] == white && hasCycle(u) {
			return false
		}
	}
	return true
}

// --- tests ---
func main() {
	cases := []struct {
		n    int
		pre  [][]int
		want bool
	}{
		{2, [][]int{{1, 0}}, true},
		{2, [][]int{{1, 0}, {0, 1}}, false},
		{3, [][]int{}, true},
		{4, [][]int{{1, 0}, {2, 1}, {3, 2}}, true},
		{3, [][]int{{0, 1}, {1, 2}, {2, 0}}, false},
		{1, [][]int{{0, 0}}, false},
		{4, [][]int{{1, 0}, {2, 0}, {3, 1}, {3, 2}}, true},
	}
	for _, c := range cases {
		if got := canFinish(c.n, c.pre); got != c.want {
			panic(fmt.Sprint(c.pre, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function canFinish(numCourses, prerequisites) {
  const graph = Array.from({ length: numCourses }, () => []);
  for (const [a, b] of prerequisites) graph[b].push(a);
  const WHITE = 0;
  const GREY = 1;
  const BLACK = 2;
  const state = new Array(numCourses).fill(WHITE);
  const hasCycle = (u) => {
    state[u] = GREY;
    for (const v of graph[u]) {
      if (state[v] === GREY || (state[v] === WHITE && hasCycle(v))) return true;
    }
    state[u] = BLACK;
    return false;
  };
  for (let u = 0; u < numCourses; u++) {
    if (state[u] === WHITE && hasCycle(u)) return false;
  }
  return true;
}

// --- tests ---
const cases = [
  [2, [[1, 0]], true], [2, [[1, 0], [0, 1]], false], [3, [], true],
  [4, [[1, 0], [2, 1], [3, 2]], true], [3, [[0, 1], [1, 2], [2, 0]], false],
  [1, [[0, 0]], false], [4, [[1, 0], [2, 0], [3, 1], [3, 2]], true],
];
for (const [n, pre, want] of cases) {
  const got = canFinish(n, pre);
  if (got !== want) throw new Error(`${JSON.stringify(pre)}: got ${got}`);
}
console.log('ok');
```

```python
WHITE, GREY, BLACK = 0, 1, 2


def can_finish(num_courses, prerequisites):
    graph = [[] for _ in range(num_courses)]
    for a, b in prerequisites:
        graph[b].append(a)
    state = [WHITE] * num_courses

    def has_cycle(u):
        state[u] = GREY
        for v in graph[u]:
            if state[v] == GREY or (state[v] == WHITE and has_cycle(v)):
                return True
        state[u] = BLACK
        return False

    return not any(state[u] == WHITE and has_cycle(u) for u in range(num_courses))

# --- tests ---
CASES = [
    (2, [[1, 0]], True), (2, [[1, 0], [0, 1]], False), (3, [], True),
    (4, [[1, 0], [2, 1], [3, 2]], True), (3, [[0, 1], [1, 2], [2, 0]], False),
    (1, [[0, 0]], False), (4, [[1, 0], [2, 0], [3, 1], [3, 2]], True),
]
for n, pre, want in CASES:
    assert can_finish(n, pre) == want, pre
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

class Solution {
    private static final int WHITE = 0, GREY = 1, BLACK = 2;
    private List<List<Integer>> graph;
    private int[] state;

    boolean canFinish(int numCourses, int[][] prerequisites) {
        graph = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) graph.add(new ArrayList<>());
        for (int[] p : prerequisites) graph.get(p[1]).add(p[0]);
        state = new int[numCourses];
        for (int u = 0; u < numCourses; u++) {
            if (state[u] == WHITE && hasCycle(u)) return false;
        }
        return true;
    }

    private boolean hasCycle(int u) {
        state[u] = GREY;
        for (int v : graph.get(u)) {
            if (state[v] == GREY || (state[v] == WHITE && hasCycle(v))) return true;
        }
        state[u] = BLACK;
        return false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {2, new int[][] {{1, 0}}, true}, {2, new int[][] {{1, 0}, {0, 1}}, false}, {3, new int[][] {}, true},
            {4, new int[][] {{1, 0}, {2, 1}, {3, 2}}, true}, {3, new int[][] {{0, 1}, {1, 2}, {2, 0}}, false},
            {1, new int[][] {{0, 0}}, false}, {4, new int[][] {{1, 0}, {2, 0}, {3, 1}, {3, 2}}, true},
        };
        for (Object[] c : cases) {
            boolean got = new Solution().canFinish((int) c[0], (int[][]) c[1]);
            if (got != (boolean) c[2]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Each course turns grey and black once, and each arrow is followed once: O(V + E) time. The graph, the states and the recursion take O(V + E) space; the recursion can be V deep for a long chain of courses.

## Approach 2: Kahn's algorithm (take courses with no prerequisites left)

### Intuition

Simulate actually taking the courses. Count each course's unmet prerequisites, its **in-degree**. Any course with zero can be taken now; put them all in a queue. Taking a course satisfies one prerequisite for each course it points to; any of those that drops to zero joins the queue.

If the graph has no cycle, every course eventually reaches zero and is taken. Courses on a cycle wait on each other forever and never reach zero. So the answer is simply whether the number of courses taken equals `numCourses`. The order in which they come out of the queue is a valid schedule.

### Algorithm

1. Build the graph `b → a` and count `indegree[a]` for each prerequisite.
2. Queue every course with in-degree 0.
3. While the queue isn't empty: take a course, count it as taken, and lower the in-degree of each course it points to, queueing any that reach 0.
4. Return `taken == numCourses`.


```go
package main

import "fmt"

func canFinish(numCourses int, prerequisites [][]int) bool {
	graph := make([][]int, numCourses)
	indegree := make([]int, numCourses)
	for _, p := range prerequisites {
		graph[p[1]] = append(graph[p[1]], p[0])
		indegree[p[0]]++
	}
	queue := []int{}
	for u, d := range indegree {
		if d == 0 {
			queue = append(queue, u)
		}
	}
	taken := 0
	for len(queue) > 0 {
		u := queue[0]
		queue = queue[1:]
		taken++
		for _, v := range graph[u] {
			indegree[v]--
			if indegree[v] == 0 {
				queue = append(queue, v)
			}
		}
	}
	return taken == numCourses
}

// --- tests ---
func main() {
	cases := []struct {
		n    int
		pre  [][]int
		want bool
	}{
		{2, [][]int{{1, 0}}, true},
		{2, [][]int{{1, 0}, {0, 1}}, false},
		{3, [][]int{}, true},
		{4, [][]int{{1, 0}, {2, 1}, {3, 2}}, true},
		{3, [][]int{{0, 1}, {1, 2}, {2, 0}}, false},
		{1, [][]int{{0, 0}}, false},
		{4, [][]int{{1, 0}, {2, 0}, {3, 1}, {3, 2}}, true},
	}
	for _, c := range cases {
		if got := canFinish(c.n, c.pre); got != c.want {
			panic(fmt.Sprint(c.pre, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function canFinish(numCourses, prerequisites) {
  const graph = Array.from({ length: numCourses }, () => []);
  const indegree = new Array(numCourses).fill(0);
  for (const [a, b] of prerequisites) {
    graph[b].push(a);
    indegree[a]++;
  }
  const queue = [];
  indegree.forEach((d, u) => { if (d === 0) queue.push(u); });
  let taken = 0;
  for (let head = 0; head < queue.length; head++) {
    taken++;
    for (const v of graph[queue[head]]) {
      if (--indegree[v] === 0) queue.push(v);
    }
  }
  return taken === numCourses;
}

// --- tests ---
const cases = [
  [2, [[1, 0]], true], [2, [[1, 0], [0, 1]], false], [3, [], true],
  [4, [[1, 0], [2, 1], [3, 2]], true], [3, [[0, 1], [1, 2], [2, 0]], false],
  [1, [[0, 0]], false], [4, [[1, 0], [2, 0], [3, 1], [3, 2]], true],
];
for (const [n, pre, want] of cases) {
  const got = canFinish(n, pre);
  if (got !== want) throw new Error(`${JSON.stringify(pre)}: got ${got}`);
}
console.log('ok');
```

```python
from collections import deque


def can_finish(num_courses, prerequisites):
    graph = [[] for _ in range(num_courses)]
    indegree = [0] * num_courses
    for a, b in prerequisites:
        graph[b].append(a)
        indegree[a] += 1
    queue = deque(u for u in range(num_courses) if indegree[u] == 0)
    taken = 0
    while queue:
        u = queue.popleft()
        taken += 1
        for v in graph[u]:
            indegree[v] -= 1
            if indegree[v] == 0:
                queue.append(v)
    return taken == num_courses

# --- tests ---
CASES = [
    (2, [[1, 0]], True), (2, [[1, 0], [0, 1]], False), (3, [], True),
    (4, [[1, 0], [2, 1], [3, 2]], True), (3, [[0, 1], [1, 2], [2, 0]], False),
    (1, [[0, 0]], False), (4, [[1, 0], [2, 0], [3, 1], [3, 2]], True),
]
for n, pre, want in CASES:
    assert can_finish(n, pre) == want, pre
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

class Solution {
    boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> graph = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) graph.add(new ArrayList<>());
        int[] indegree = new int[numCourses];
        for (int[] p : prerequisites) {
            graph.get(p[1]).add(p[0]);
            indegree[p[0]]++;
        }
        Deque<Integer> queue = new ArrayDeque<>();
        for (int u = 0; u < numCourses; u++) if (indegree[u] == 0) queue.add(u);
        int taken = 0;
        while (!queue.isEmpty()) {
            int u = queue.poll();
            taken++;
            for (int v : graph.get(u)) {
                if (--indegree[v] == 0) queue.add(v);
            }
        }
        return taken == numCourses;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {2, new int[][] {{1, 0}}, true}, {2, new int[][] {{1, 0}, {0, 1}}, false}, {3, new int[][] {}, true},
            {4, new int[][] {{1, 0}, {2, 1}, {3, 2}}, true}, {3, new int[][] {{0, 1}, {1, 2}, {2, 0}}, false},
            {1, new int[][] {{0, 0}}, false}, {4, new int[][] {{1, 0}, {2, 0}, {3, 1}, {3, 2}}, true},
        };
        for (Object[] c : cases) {
            boolean got = new Solution().canFinish((int) c[0], (int[][]) c[1]);
            if (got != (boolean) c[2]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: in the first graph course 0 has no prerequisites and unlocks courses 1 and 2, which both unlock 3, so all four can be taken; in the second, courses 0, 1 and 2 form a cycle, every course waits on another, and none can be taken](/diagrams/dsa/course-schedule.svg)

### Walkthrough on the example

4 courses, `[[1, 0], [2, 0], [3, 1], [3, 2]]`: 0 unlocks 1 and 2, which both unlock 3.

| Take | In-degrees after (0, 1, 2, 3) | Queue after | Taken |
|---|---|---|---|
| start | 0, 1, 1, 2 | 0 | 0 |
| 0 | 0, 0, 0, 2 | 1, 2 | 1 |
| 1 | 0, 0, 0, 1 | 2 | 2 |
| 2 | 0, 0, 0, 0 | 3 | 3 |
| 3 | 0, 0, 0, 0 | empty | 4 |

All 4 taken: `True`, and 0, 1, 2, 3 is a valid order. With the cycle `[[0, 1], [1, 2], [2, 0]]`, every course starts at in-degree 1, the queue starts empty, and 0 courses are taken: `False`.

### How the code works

Line numbers are from the Python tab.

Lines 5 to 9 build the arrows and count each course's prerequisites. Line 10 queues every course that's free to take. Lines 12 to 18 take courses one at a time; line 16 lowers each dependant's count and lines 17 and 18 queue it once its last prerequisite is done. Line 19 compares the number taken with the total.

### Why it's correct

A course is taken only after all its prerequisites, so the order produced is valid. If there's a cycle, no course on it can be taken first, since each waits on another, so `taken` falls short. If there's no cycle, some course always has in-degree 0 among those left (otherwise following prerequisites backwards would go on forever, which in a finite graph means a loop), so every course is eventually taken.

### Complexity

Each course is queued once and each arrow lowers one count once: O(V + E) time, O(V + E) space, no recursion.

## Which one to use

Kahn's algorithm. It has no recursion, and the same loop returns the actual order, which is the follow-up (Course Schedule II). The three-colour search is equally correct and worth knowing: it's how you find *which* courses form the cycle.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Depth-first, three colours | O(V + E) | O(V + E) plus stack | finding the cycle itself |
| Kahn's algorithm | O(V + E) | O(V + E) | the answer to give; producing an order |

## Questions interviewers ask

- **What does this problem reduce to?** Detecting a cycle in a directed graph.
- **Why three colours rather than "visited"?** A finished node reached again by another path isn't a cycle; only a node still on the path is.
- **How do you return a valid course order (Course Schedule II)?** Record courses as Kahn's queue releases them; empty if any are left.
- **How does a self-prerequisite like `[0, 0]` behave?** It's a cycle of length one; course 0 never reaches in-degree 0.
- **Where are topological sorts used?** Build systems, package managers, task schedulers, spreadsheet recalculation.
