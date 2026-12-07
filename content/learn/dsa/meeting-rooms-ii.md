---
title: Meeting Rooms II
summary: >-
  Find how many rooms a day of meetings needs: counting the meetings in
  progress at each start time, then sweeping through sorted start and end
  times, adding a room when a meeting starts and freeing one when a
  meeting ends.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given a list of meetings, each `[start, end]`. Return the smallest number of rooms needed so that no two meetings in the same room overlap.

A meeting occupies its room from `start` up to, but not including, `end`. So a meeting ending at 10 frees its room for one starting at 10.

- `[[0, 30], [5, 10], [15, 20]]` needs 2 rooms: the long meeting takes one, and the other two take turns in the second.
- `[[7, 10], [2, 4]]` needs 1.
- `[[1, 5], [5, 10]]` needs 1: the second starts exactly when the first ends.

### What the limits tell us

Up to 10,000 meetings, with times up to 1,000,000. O(n²) is about 100 million steps: too slow in most languages. Sorting is the way in again.

The key fact: the number of rooms needed is the **largest number of meetings happening at the same moment**. You can never do with fewer, and assigning each meeting any free room when it starts never needs more.

## Approach 1: Count the meetings in progress at each start

### Intuition

The busiest moment is always the start of some meeting: the count of meetings in progress only goes up when a meeting starts. So for each meeting's start time `t`, count the meetings with `start <= t < end`, and take the largest count.


```go
package main

import "fmt"

func minMeetingRooms(meetings [][]int) int {
	best := 0
	for _, m := range meetings {
		t, count := m[0], 0
		for _, o := range meetings {
			if o[0] <= t && t < o[1] {
				count++
			}
		}
		best = max(best, count)
	}
	return best
}

// --- tests ---
func main() {
	cases := []struct {
		in   [][]int
		want int
	}{
		{[][]int{{0, 30}, {5, 10}, {15, 20}}, 2}, {[][]int{{7, 10}, {2, 4}}, 1},
		{[][]int{{1, 5}, {5, 10}}, 1}, {[][]int{{1, 10}, {2, 7}, {3, 19}, {8, 12}, {10, 20}, {11, 30}}, 4},
		{[][]int{{5, 8}, {6, 8}}, 2}, {[][]int{{1, 2}}, 1}, {[][]int{}, 0},
	}
	for _, c := range cases {
		if got := minMeetingRooms(c.in); got != c.want {
			panic(fmt.Sprint(c.in, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function minMeetingRooms(meetings) {
  let best = 0;
  for (const [t] of meetings) {
    const count = meetings.filter(([s, e]) => s <= t && t < e).length;
    best = Math.max(best, count);
  }
  return best;
}

// --- tests ---
const cases = [
  [[[0, 30], [5, 10], [15, 20]], 2], [[[7, 10], [2, 4]], 1], [[[1, 5], [5, 10]], 1],
  [[[1, 10], [2, 7], [3, 19], [8, 12], [10, 20], [11, 30]], 4], [[[5, 8], [6, 8]], 2], [[[1, 2]], 1], [[], 0],
];
for (const [meetings, want] of cases) {
  const got = minMeetingRooms(meetings);
  if (got !== want) throw new Error(`${JSON.stringify(meetings)}: got ${got}`);
}
console.log('ok');
```

```python
def min_meeting_rooms(meetings):
    best = 0
    for t, _ in meetings:
        count = sum(1 for s, e in meetings if s <= t < e)
        best = max(best, count)
    return best

# --- tests ---
CASES = [
    ([[0, 30], [5, 10], [15, 20]], 2), ([[7, 10], [2, 4]], 1), ([[1, 5], [5, 10]], 1),
    ([[1, 10], [2, 7], [3, 19], [8, 12], [10, 20], [11, 30]], 4), ([[5, 8], [6, 8]], 2), ([[1, 2]], 1), ([], 0),
]
for meetings, want in CASES:
    assert min_meeting_rooms(meetings) == want, meetings
print("ok")
```

```java
class Solution {
    int minMeetingRooms(int[][] meetings) {
        int best = 0;
        for (int[] m : meetings) {
            int t = m[0], count = 0;
            for (int[] o : meetings) if (o[0] <= t && t < o[1]) count++;
            best = Math.max(best, count);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[][] {{0, 30}, {5, 10}, {15, 20}}, 2}, {new int[][] {{7, 10}, {2, 4}}, 1},
            {new int[][] {{1, 5}, {5, 10}}, 1}, {new int[][] {{1, 10}, {2, 7}, {3, 19}, {8, 12}, {10, 20}, {11, 30}}, 4},
            {new int[][] {{5, 8}, {6, 8}}, 2}, {new int[][] {{1, 2}}, 1}, {new int[][] {}, 0},
        };
        for (Object[] c : cases) {
            int got = new Solution().minMeetingRooms((int[][]) c[0]);
            if (got != (int) c[1]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

n start times, each checked against n meetings: O(n²) time, O(1) extra space.

## Approach 2: Sweep through sorted starts and ends

### Intuition

Picture walking through the day with a counter of rooms in use. Each start adds 1; each end subtracts 1. The largest value the counter reaches is the answer.

You don't need to know which start belongs to which end for this. Sort all start times into one list and all end times into another. Walk through the starts in order with a pointer into the ends: before counting a start, release every meeting whose end is **at or before** that start. The `<=` is what lets a meeting starting at 10 reuse the room of one ending at 10.

### Algorithm

1. `starts` = sorted start times; `ends` = sorted end times.
2. `rooms = best = 0`, `j = 0`.
3. For each `s` in `starts`: while `ends[j] <= s`, subtract 1 from `rooms` and move `j` on. Then add 1 to `rooms` and update `best`.
4. Return `best`.


```go
package main

import (
	"fmt"
	"slices"
)

func minMeetingRooms(meetings [][]int) int {
	starts := make([]int, len(meetings))
	ends := make([]int, len(meetings))
	for i, m := range meetings {
		starts[i], ends[i] = m[0], m[1]
	}
	slices.Sort(starts)
	slices.Sort(ends)
	rooms, best, j := 0, 0, 0
	for _, s := range starts {
		for ends[j] <= s {
			rooms--
			j++
		}
		rooms++
		best = max(best, rooms)
	}
	return best
}

// --- tests ---
func main() {
	cases := []struct {
		in   [][]int
		want int
	}{
		{[][]int{{0, 30}, {5, 10}, {15, 20}}, 2}, {[][]int{{7, 10}, {2, 4}}, 1},
		{[][]int{{1, 5}, {5, 10}}, 1}, {[][]int{{1, 10}, {2, 7}, {3, 19}, {8, 12}, {10, 20}, {11, 30}}, 4},
		{[][]int{{5, 8}, {6, 8}}, 2}, {[][]int{{1, 2}}, 1}, {[][]int{}, 0},
	}
	for _, c := range cases {
		if got := minMeetingRooms(c.in); got != c.want {
			panic(fmt.Sprint(c.in, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function minMeetingRooms(meetings) {
  const starts = meetings.map(([s]) => s).sort((a, b) => a - b);
  const ends = meetings.map(([, e]) => e).sort((a, b) => a - b);
  let rooms = 0;
  let best = 0;
  let j = 0;
  for (const s of starts) {
    while (ends[j] <= s) {
      rooms--;
      j++;
    }
    rooms++;
    best = Math.max(best, rooms);
  }
  return best;
}

// --- tests ---
const cases = [
  [[[0, 30], [5, 10], [15, 20]], 2], [[[7, 10], [2, 4]], 1], [[[1, 5], [5, 10]], 1],
  [[[1, 10], [2, 7], [3, 19], [8, 12], [10, 20], [11, 30]], 4], [[[5, 8], [6, 8]], 2], [[[1, 2]], 1], [[], 0],
];
for (const [meetings, want] of cases) {
  const got = minMeetingRooms(meetings);
  if (got !== want) throw new Error(`${JSON.stringify(meetings)}: got ${got}`);
}
console.log('ok');
```

```python
def min_meeting_rooms(meetings):
    starts = sorted(s for s, _ in meetings)
    ends = sorted(e for _, e in meetings)
    rooms = best = j = 0
    for s in starts:
        while ends[j] <= s:
            rooms -= 1
            j += 1
        rooms += 1
        best = max(best, rooms)
    return best

# --- tests ---
CASES = [
    ([[0, 30], [5, 10], [15, 20]], 2), ([[7, 10], [2, 4]], 1), ([[1, 5], [5, 10]], 1),
    ([[1, 10], [2, 7], [3, 19], [8, 12], [10, 20], [11, 30]], 4), ([[5, 8], [6, 8]], 2), ([[1, 2]], 1), ([], 0),
]
for meetings, want in CASES:
    assert min_meeting_rooms(meetings) == want, meetings
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int minMeetingRooms(int[][] meetings) {
        int n = meetings.length;
        int[] starts = new int[n], ends = new int[n];
        for (int i = 0; i < n; i++) {
            starts[i] = meetings[i][0];
            ends[i] = meetings[i][1];
        }
        Arrays.sort(starts);
        Arrays.sort(ends);
        int rooms = 0, best = 0, j = 0;
        for (int s : starts) {
            while (ends[j] <= s) {
                rooms--;
                j++;
            }
            rooms++;
            best = Math.max(best, rooms);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[][] {{0, 30}, {5, 10}, {15, 20}}, 2}, {new int[][] {{7, 10}, {2, 4}}, 1},
            {new int[][] {{1, 5}, {5, 10}}, 1}, {new int[][] {{1, 10}, {2, 7}, {3, 19}, {8, 12}, {10, 20}, {11, 30}}, 4},
            {new int[][] {{5, 8}, {6, 8}}, 2}, {new int[][] {{1, 2}}, 1}, {new int[][] {}, 0},
        };
        for (Object[] c : cases) {
            int got = new Solution().minMeetingRooms((int[][]) c[0]);
            if (got != (int) c[1]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: at time 11 four meetings are running, so four rooms are needed: room 1 holds 1 to 10 then 10 to 20, room 2 holds 2 to 7 then 8 to 12, room 3 holds 3 to 19, and room 4 holds 11 to 30](/diagrams/dsa/meeting-rooms-ii.svg)

### Walkthrough on the example

`[[1, 10], [2, 7], [3, 19], [8, 12], [10, 20], [11, 30]]`. Starts: 1, 2, 3, 8, 10, 11. Ends: 7, 10, 12, 19, 20, 30.

| Start | Ends released (≤ start) | Rooms after | Best |
|---|---|---|---|
| 1 | — | 1 | 1 |
| 2 | — | 2 | 2 |
| 3 | — | 3 | 3 |
| 8 | 7 | 3 | 3 |
| 10 | 10 | 3 | 3 |
| 11 | — | 4 | 4 |

4 rooms. At time 11, the meetings `[3, 19]`, `[8, 12]`, `[10, 20]` and `[11, 30]` are all running.

### How the code works

Line numbers are from the Python tab.

Lines 2 and 3 sort starts and ends separately. Line 5 walks the starts in time order. Lines 6 to 8 release every meeting that has ended by this start. The `while` can't run past the end of `ends`: each meeting's end is after its own start, so before the last start is counted, at most n − 1 ends can be at or before it. Lines 9 and 10 take a room and record the peak.

### Why it's correct

`rooms` after each start equals the number of meetings with `start ≤ s < end`: every earlier start was counted, and every end at or before `s` was released. Since the peak occurs at some start, the maximum of `rooms` is the answer. That many rooms always suffice: when a meeting starts, fewer than the peak are in use, so a free room exists.

### Complexity

Two sorts: O(n log n). The sweep is O(n), since `j` only moves forward. The two lists are O(n) space.

## Which one to use

The sorted sweep. The other common answer sorts meetings by start and keeps a **min-heap of end times**, one per room in use: pop the earliest end if it's at or before the new start, then push the new end; the heap's largest size is the answer. Same O(n log n), and the heap version tells you which room each meeting gets.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Count overlaps at each start | O(n²) | O(1) | small inputs |
| Sorted starts and ends sweep | O(n log n) | O(n) | the answer to give |
| Sort by start + min-heap of ends | O(n log n) | O(n) | assigning actual rooms |

## Questions interviewers ask

- **Why is the answer the maximum overlap?** You need at least that many rooms at that moment, and greedy assignment never needs more.
- **Does a meeting ending at 10 conflict with one starting at 10?** Not here; the `<=` releases the room first. Confirm the rule in the interview.
- **Why can starts and ends be sorted separately?** Only the count in progress matters, not which meeting is which.
- **How do you check whether one person can attend everything (Meeting Rooms I)?** Sort by start and check no meeting starts before the previous one ends.
- **What if you also need which room each meeting gets?** Use the min-heap of end times, storing room numbers with them.
