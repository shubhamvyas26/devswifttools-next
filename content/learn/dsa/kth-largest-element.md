---
title: Kth Largest Element in an Array
summary: >-
  Find the k-th largest number without fully sorting: sorting first for
  comparison, then a min-heap that keeps only the k largest values seen,
  with quickselect as the average-linear alternative.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Given a list `nums` and a number `k`, return the **k-th largest** value: the value that would be at position `k` if the list were sorted from largest to smallest, counting from 1. Duplicates count separately.

For `[3, 2, 1, 5, 6, 4]` and `k = 2`, the answer is 5: sorted from largest, the list is 6, 5, 4, 3, 2, 1. For `[3, 2, 3, 1, 2, 4, 5, 5, 6]` and `k = 4`, the answer is 4: 6, 5, 5, **4**.

### What the limits tell us

Up to 100,000 numbers, and `k` is between 1 and the length. Sorting is O(n log n), about 1.7 million comparisons, and would pass. The question is whether you can do better when `k` is small compared with `n`, and whether you know the data structure that does it: a **heap**.

## Approach 1: Sort

### Intuition

Sort the list in increasing order. The k-th largest is k places from the end, at index `n − k`.


```go
package main

import (
	"fmt"
	"slices"
)

func findKthLargest(nums []int, k int) int {
	s := slices.Clone(nums)
	slices.Sort(s)
	return s[len(s)-k]
}

// --- tests ---
func main() {
	nums := [][]int{{3, 2, 1, 5, 6, 4}, {3, 2, 3, 1, 2, 4, 5, 5, 6}, {1}, {2, 1}, {-1, -1}, {7, 7, 7}}
	ks := []int{2, 4, 1, 2, 1, 3}
	want := []int{5, 4, 1, 1, -1, 7}
	for c := range nums {
		if got := findKthLargest(nums[c], ks[c]); got != want[c] {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function findKthLargest(nums, k) {
  return nums.toSorted((a, b) => a - b)[nums.length - k];
}

// --- tests ---
const cases = [
  [[3, 2, 1, 5, 6, 4], 2, 5], [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4, 4], [[1], 1, 1],
  [[2, 1], 2, 1], [[-1, -1], 1, -1], [[7, 7, 7], 3, 7],
];
for (const [nums, k, want] of cases) {
  const got = findKthLargest(nums, k);
  if (got !== want) throw new Error(`${nums}, ${k}: got ${got}`);
}
console.log('ok');
```

```python
def find_kth_largest(nums, k):
    return sorted(nums)[len(nums) - k]

# --- tests ---
CASES = [
    ([3, 2, 1, 5, 6, 4], 2, 5), ([3, 2, 3, 1, 2, 4, 5, 5, 6], 4, 4), ([1], 1, 1),
    ([2, 1], 2, 1), ([-1, -1], 1, -1), ([7, 7, 7], 3, 7),
]
for nums, k, want in CASES:
    assert find_kth_largest(nums, k) == want, (nums, k)
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int findKthLargest(int[] nums, int k) {
        int[] s = nums.clone();
        Arrays.sort(s);
        return s[s.length - k];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{3, 2, 1, 5, 6, 4}, {3, 2, 3, 1, 2, 4, 5, 5, 6}, {1}, {2, 1}, {-1, -1}, {7, 7, 7}};
        int[] ks = {2, 4, 1, 2, 1, 3};
        int[] want = {5, 4, 1, 1, -1, 7};
        for (int c = 0; c < nums.length; c++) {
            int got = new Solution().findKthLargest(nums[c], ks[c]);
            if (got != want[c]) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

The JavaScript tab passes a comparison function to `toSorted`. Without it, JavaScript sorts numbers as **strings**, so `[10, 9, 1]` sorts to `[1, 10, 9]`. `toSorted` (ES2023) returns a sorted copy and leaves the input alone.

### Complexity

O(n log n) time. The copy is O(n) extra space; sorting in place avoids it but changes the caller's list.

## Approach 2: A min-heap of the k largest

### Intuition

A **heap** is a tree stored in an array that always keeps its smallest element at the top (a **min-heap**). Adding an element and removing the top are both O(log size), and reading the top is O(1). Every mainstream language has one: Python's `heapq`, Java's `PriorityQueue`, Go's `container/heap`. JavaScript has none built in, so the JavaScript tab includes a small one.

Walk through the numbers keeping a min-heap of **the k largest values seen so far**. Push each number; if the heap now has more than k values, pop the smallest. The heap's top is then the smallest of the k largest, which is exactly the k-th largest so far. At the end, it's the answer.

The heap never holds more than k + 1 values, so each step costs O(log k), not O(log n).

### Algorithm

1. Make an empty min-heap.
2. For each number: push it; if the heap's size is more than `k`, pop the top.
3. Return the top.


```go
package main

import (
	"container/heap"
	"fmt"
)

// minHeap implements heap.Interface over ints.
type minHeap []int

func (h minHeap) Len() int           { return len(h) }
func (h minHeap) Less(i, j int) bool { return h[i] < h[j] }
func (h minHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *minHeap) Push(x any)        { *h = append(*h, x.(int)) }
func (h *minHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

func findKthLargest(nums []int, k int) int {
	h := &minHeap{}
	for _, x := range nums {
		heap.Push(h, x)
		if h.Len() > k {
			heap.Pop(h)
		}
	}
	return (*h)[0]
}

// --- tests ---
func main() {
	nums := [][]int{{3, 2, 1, 5, 6, 4}, {3, 2, 3, 1, 2, 4, 5, 5, 6}, {1}, {2, 1}, {-1, -1}, {7, 7, 7}}
	ks := []int{2, 4, 1, 2, 1, 3}
	want := []int{5, 4, 1, 1, -1, 7}
	for c := range nums {
		if got := findKthLargest(nums[c], ks[c]); got != want[c] {
			panic(fmt.Sprintf("case %d: got %v", c, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class MinHeap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  peek() {
    return this.a[0];
  }
  push(x) {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p] <= a[i]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l] < a[m]) m = l;
        if (r < a.length && a[r] < a[m]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

function findKthLargest(nums, k) {
  const h = new MinHeap();
  for (const x of nums) {
    h.push(x);
    if (h.size > k) h.pop();
  }
  return h.peek();
}

// --- tests ---
const cases = [
  [[3, 2, 1, 5, 6, 4], 2, 5], [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4, 4], [[1], 1, 1],
  [[2, 1], 2, 1], [[-1, -1], 1, -1], [[7, 7, 7], 3, 7],
];
for (const [nums, k, want] of cases) {
  const got = findKthLargest(nums, k);
  if (got !== want) throw new Error(`${nums}, ${k}: got ${got}`);
}
console.log('ok');
```

```python
import heapq


def find_kth_largest(nums, k):
    heap = []
    for x in nums:
        heapq.heappush(heap, x)
        if len(heap) > k:
            heapq.heappop(heap)
    return heap[0]

# --- tests ---
CASES = [
    ([3, 2, 1, 5, 6, 4], 2, 5), ([3, 2, 3, 1, 2, 4, 5, 5, 6], 4, 4), ([1], 1, 1),
    ([2, 1], 2, 1), ([-1, -1], 1, -1), ([7, 7, 7], 3, 7),
]
for nums, k, want in CASES:
    assert find_kth_largest(nums, k) == want, (nums, k)
print("ok")
```

```java
import java.util.PriorityQueue;

class Solution {
    int findKthLargest(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>(); // smallest on top
        for (int x : nums) {
            heap.add(x);
            if (heap.size() > k) heap.poll();
        }
        return heap.peek();
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] nums = {{3, 2, 1, 5, 6, 4}, {3, 2, 3, 1, 2, 4, 5, 5, 6}, {1}, {2, 1}, {-1, -1}, {7, 7, 7}};
        int[] ks = {2, 4, 1, 2, 1, 3};
        int[] want = {5, 4, 1, 1, -1, 7};
        for (int c = 0; c < nums.length; c++) {
            int got = new Solution().findKthLargest(nums[c], ks[c]);
            if (got != want[c]) throw new RuntimeException("case " + c + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

![Flowchart: for k = 2 over 3, 2, 1, 5, 6 and 4, a min-heap holding at most two values ends with 5 and 6; 1 and 4 never stay because they are smaller than the top, and the top, 5, is the second largest](/diagrams/dsa/kth-largest-element.svg)

### Walkthrough on the example

`nums = [3, 2, 1, 5, 6, 4]`, `k = 2`:

| Number | Heap after push | Popped | Heap (the 2 largest so far) |
|---|---|---|---|
| 3 | 3 | | 3 |
| 2 | 2, 3 | | 2, 3 |
| 1 | 1, 2, 3 | 1 | 2, 3 |
| 5 | 2, 3, 5 | 2 | 3, 5 |
| 6 | 3, 5, 6 | 3 | 5, 6 |
| 4 | 4, 5, 6 | 4 | 5, 6 |

The top is 5, the 2nd largest.

### How the code works

Line numbers are from the Python tab.

Line 5 is the heap, a plain list that `heapq` keeps in heap order; `heap[0]` is always the smallest. Line 7 adds each number. Lines 8 and 9 drop the smallest once there are more than `k`, so the heap holds the `k` largest. Line 10 reads the top. Python's `heapq.nlargest(k, nums)[-1]` does the same in one line, using the same idea internally.

In the JavaScript heap, the children of index `i` are at `2i + 1` and `2i + 2`, and its parent is at `(i − 1) >> 1`. `push` adds at the end and swaps upwards while the parent is larger; `pop` moves the last element to the top and swaps it downwards with its smaller child. Both walk one path of the tree: O(log n).

### Complexity

n pushes and up to n pops on a heap of size at most k + 1: O(n log k) time, O(k) extra space. When `k` is small, that's close to linear. It also works on a **stream**: numbers arriving one at a time, too many to store.

## Approach 3: Quickselect, briefly

Quicksort's partition step puts one pivot in its final sorted position, with smaller values on one side and larger on the other. If the pivot lands at index `n − k`, it's the answer; otherwise recurse into **only the side** that contains index `n − k`. On average the side shrinks by half each time, n + n/2 + n/4 + … ≈ 2n: O(n) average time and O(1) extra space. With unlucky pivots it degrades to O(n²), so pick the pivot at random. Many values equal to the pivot also hurt; a three-way partition handles that.

## Which one to use

The heap is the standard answer: short, always O(n log k), and it works on streams. Mention quickselect for average O(n) when the whole list is in memory and it may be reordered.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Sort | O(n log n) | O(n) or O(1) | simplicity |
| Min-heap of size k | O(n log k) | O(k) | the answer to give; streams |
| Quickselect | O(n) average, O(n²) worst | O(1) | fastest on average |

## Questions interviewers ask

- **Why a min-heap for the k largest, not a max-heap?** Its top is the smallest of the k kept, the one to drop when something larger arrives.
- **What's the time complexity, and why log k?** O(n log k): the heap never grows past k + 1.
- **How would you find the k-th largest in a stream?** Keep the same size-k min-heap; its top answers at any moment.
- **What's quickselect's worst case, and how do you avoid it?** O(n²) with bad pivots; choose pivots randomly.
- **How do you find the median of a stream?** Two heaps: a max-heap for the lower half and a min-heap for the upper half.
