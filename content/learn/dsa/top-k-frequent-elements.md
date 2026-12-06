---
title: Top K Frequent Elements
summary: >-
  Find the k numbers that appear most often in a list, three ways, by sorting
  the counts, by keeping a small heap of the best so far, and by dropping
  numbers into buckets.
status: draft
updated: '2026-12-06'
level: intermediate
---
## Understanding the problem

You are given a list of whole numbers, `nums`, and a number `k`. Return the `k` numbers that appear most often in the list. The answer can be in any order.

Take `nums = [3, 1, 3, 2, 1, 3, 4, 1, 3]` and `k = 2`. The number 3 appears 4 times, 1 appears 3 times, and 2 and 4 appear once each. The two most frequent are 3 and 1, so the answer is `[3, 1]`. `[1, 3]` is just as correct.

The problem promises that the answer is unique. That means there is never a tie right at the cut-off. With `[5, 5, 7, 7, 9]` and `k = 1`, both 5 and 7 appear twice, so "the one most frequent number" could be either. Inputs like that are not allowed. Ties inside the answer are fine: with `[1, 1, 2, 2, 3]` and `k = 2`, the answer is 1 and 2, in either order.

### What the limits tell us

The list has between 1 and 100,000 numbers, and each number is between −10,000 and 10,000. Negative numbers are allowed, so a number can't be used directly as a position in a list. A hash map, which stores pairs of a key and a value and finds a key quickly without searching, handles them without any trouble.

`k` is at least 1 and at most the number of different values in the list, so there are always enough numbers to return.

Everything starts with counting, because we can't know which numbers are most frequent until we know how often each one appears. Counting 100,000 numbers with a hash map is 100,000 quick updates. [Hash maps and sets](/interview/dsa/hash-maps-and-sets) walks through counting with a map. The three approaches below all count the same way. They differ in how they pick the `k` biggest counts.

The problem also asks for something faster than O(n log n), the time it takes to sort the whole list. The first approach sorts. The other two show how to avoid it.

## Approach 1: Count, then sort by count

### Intuition

Imagine a class voting for a favourite fruit, with each child writing a fruit on a slip of paper. To find the two most popular fruits, you first make a tally: apple 4, banana 3, cherry 1, date 1. Then you rewrite the tally in order, biggest count at the top. The top two lines are the answer.

That is the whole approach. Count how many times each number appears, list the different numbers in order of their counts, from most to least, and take the first `k`.

### Algorithm

1. Make a map from each number to how many times it appears.
2. Sort the different numbers by their counts, biggest count first.
3. Return the first `k` numbers of that order.


```go
package main

import (
	"fmt"
	"sort"
)

func topKFrequent(nums []int, k int) []int {
	count := map[int]int{}
	for i := 0; i < len(nums); i++ {
		x := nums[i]
		count[x]++
	}
	order := []int{}
	for x := range count {
		order = append(order, x)
	}
	sort.Slice(order, func(a, b int) bool { return count[order[a]] > count[order[b]] })
	return order[:k]
}

// --- tests ---
func main() {
	in := [][]int{{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}}
	ks := []int{2, 2, 1, 1, 2, 2, 3}
	want := [][]int{{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}}
	for t := range in {
		before := fmt.Sprint(in[t])
		got := topKFrequent(in[t], ks[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		sorted := append([]int{}, got...)
		sort.Ints(sorted)
		if fmt.Sprint(sorted) != fmt.Sprint(want[t]) {
			panic(fmt.Sprintf("case %d: got %v", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function topKFrequent(nums, k) {
  const count = new Map();
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i];
    count.set(x, (count.get(x) ?? 0) + 1);
  }
  const order = [...count.keys()].sort((a, b) => count.get(b) - count.get(a));
  return order.slice(0, k);
}

// --- tests ---
const cases = [
  [[3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]],
  [[1, 1, 1, 2, 2, 3], 2, [1, 2]],
  [[7], 1, [7]],
  [[-1, -1, 5, -1, 5, 9], 1, [-1]],
  [[4, 4, 4, 6, 6, 8], 2, [4, 6]],
  [[1, 1, 2, 2, 3], 2, [1, 2]],
  [[1, 2, 3], 3, [1, 2, 3]],
];
for (const [nums, k, want] of cases) {
  const before = [...nums];
  const got = topKFrequent(nums, k);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  const sorted = [...got].sort((a, b) => a - b);
  if (JSON.stringify(sorted) !== JSON.stringify(want)) throw new Error(`${nums}, ${k}: got ${got}`);
}
console.log('ok');
```

```python
def top_k_frequent(nums, k):
    count = {}
    for i in range(len(nums)):
        x = nums[i]
        count[x] = count.get(x, 0) + 1
    order = sorted(count, key=count.get, reverse=True)
    return order[:k]

# --- tests ---
CASES = [
    ([3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]),
    ([1, 1, 1, 2, 2, 3], 2, [1, 2]),
    ([7], 1, [7]),
    ([-1, -1, 5, -1, 5, 9], 1, [-1]),
    ([4, 4, 4, 6, 6, 8], 2, [4, 6]),
    ([1, 1, 2, 2, 3], 2, [1, 2]),
    ([1, 2, 3], 3, [1, 2, 3]),
]
for nums, k, want in CASES:
    before = list(nums)
    got = top_k_frequent(nums, k)
    assert nums == before, ("input changed", nums)
    assert sorted(got) == want, (nums, k, got)
print("ok")
```

```java
import java.util.*;

class Solution {
    int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            count.put(x, count.getOrDefault(x, 0) + 1);
        }
        List<Integer> order = new ArrayList<>(count.keySet());
        order.sort((a, b) -> Integer.compare(count.get(b), count.get(a)));
        int[] result = new int[k];
        for (int j = 0; j < k; j++) {
            result[j] = order.get(j);
        }
        return result;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}};
        int[] ks = {2, 2, 1, 1, 2, 2, 3};
        int[][] want = {{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().topKFrequent(in[t], ks[t]);
            if (!Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            int[] sorted = got.clone();
            Arrays.sort(sorted);
            if (!Arrays.equals(sorted, want[t])) throw new RuntimeException("case " + t + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

We read `[3, 1, 3, 2, 1, 3, 4, 1, 3]` from left to right. Each number adds 1 to its count. After all nine, the map holds 3 → 4, 1 → 3, 2 → 1 and 4 → 1.

Sorting the four different numbers by their counts, biggest first, gives `[3, 1, 2, 4]`. The first two are 3 and 1, so we return `[3, 1]`.

| Number | Count | Place after sorting |
|---|---|---|
| 3 | 4 | 1st |
| 1 | 3 | 2nd |
| 2 | 1 | 3rd |
| 4 | 1 | 4th |

2 and 4 have the same count. Which comes first doesn't matter, because neither is in the answer.

### How the code works

Line numbers are from the Python tab.

Lines 2 to 5 count. Line 3 moves `i` along the positions of `nums`, line 4 reads the number there into `x`, and line 5 adds 1 to its count. `count.get(x, 0)` reads the count for `x`, or 0 if `x` hasn't been seen yet.

Line 6 sorts. Looping over a Python map gives its keys, so `sorted(count, ...)` sorts the different numbers, not the counts. `key=count.get` tells `sorted` to order each number by its count instead of by its own value, and `reverse=True` puts the biggest count first.

Line 7 returns the first `k` numbers. `order[:k]` is a slice, a new list holding positions 0 up to, but not including, `k`.

The other languages follow the same steps. Each one first copies the map's keys into a list and then sorts that list with a rule that compares counts: Java with `order.sort(...)` and a comparator, C++ with `sort` and a small function called a lambda, JavaScript with `sort((a, b) => count.get(b) - count.get(a))` and Go with `sort.Slice`. The map's keys come out in no promised order in Java, C++ and Go (Go even shuffles it on every run), so numbers with equal counts can come out in any order. That never changes the answer, because the problem guarantees there is no tie at the cut-off.

### Why it's correct

After counting, the map holds exactly how often each different number appears. Sorting by count puts every number with a bigger count ahead of every number with a smaller one. So the first `k` numbers of the sorted order have the `k` biggest counts. Since there is no tie at the cut-off, no number left out has the same count as the last one taken, so the answer is the only correct one.

### Edge cases

A list with one number, like `[7]` with `k = 1`, counts 7 once and returns `[7]`.

Negative numbers, like `[-1, -1, 5, -1, 5, 9]`, are counted like any others, because the map doesn't care what the key looks like. −1 appears 3 times and is the answer for `k = 1`.

If every number is different and `k` is the number of different values, every number has count 1 and all of them are returned.

### Complexity

Let `n` be the length of `nums` and `u` the number of different values in it. Counting takes O(n) time, one map update per number. Sorting `u` numbers takes O(u log u), where log u is roughly how many times you can halve `u` before reaching 1 ([Big O in plain words](/interview/dsa/big-o-in-plain-words) explains this). So the time is O(n + u log u). In the worst case every number is different, `u` is `n`, and this is O(n log n). For 100,000 different numbers, log₂ 100,000 is about 17, so the sort makes roughly 1.7 million comparisons.

The extra space is O(u): the map holds one entry per different number, and the sorted list holds the same numbers again.

This sorts all `u` numbers just to keep `k` of them. If `k` is 10 and `u` is 100,000, almost all of that ordering is thrown away. The next approach keeps only the best `k` as it goes.

## Approach 2: Keep a heap of the k best

### What a heap is

A heap is a way of storing numbers so that the smallest one is always on top and can be found at once. Picture a family tree where every parent has at most two children and every parent is no bigger than its children. The smallest number has to be at the very top, because everything below it is at least as big. The tree is stored in an ordinary list, row by row: the top sits in slot 0, its children in slots 1 and 2, their children in slots 3 to 6, and so on, so the children of slot `p` are always in slots `2p + 1` and `2p + 2`. To add a number, you put it in the first free slot at the bottom and swap it with its parent for as long as it is smaller than that parent. To remove the top, you move the last number into the top slot and swap it with its smaller child for as long as it is bigger than one of them. Each swap moves one row, and a tree of `s` numbers has only about log₂ s rows, so adding or removing takes O(log s) time. A heap of 1,000 numbers has about 10 rows.

![heap](/diagrams/prep/top-k-frequent-elements/heap.svg)

The picture is the list `[1, 3, 2, 7, 4]` drawn as a tree. 1 in slot 0 is smaller than its children 3 and 2. 3 in slot 1 is smaller than its children, 7 in slot 3 and 4 in slot 4. Notice that the list is not sorted, since 2 comes after 3. A heap only promises that each parent is no bigger than its children, and that is enough to keep the smallest on top. This kind is called a min-heap. A max-heap is the mirror image, with the biggest on top.

### Intuition

Imagine a talent show with only two chairs on the stage. Acts come up one at a time, each with a score. Each new act takes a seat. Whenever three people are on stage, the one with the lowest score has to leave. When every act has had its turn, the two left on stage are the two best, because anyone who left was beaten by both people who stayed.

To run this quickly, you need to find the lowest score on stage instantly. A min-heap does exactly that, with the lowest score always on top. It may seem odd to use a heap that keeps the smallest on top when we want the biggest counts, but the smallest is the one we keep throwing out.

Here the acts are the different numbers, the scores are their counts, and the stage holds `k` seats. The heap never holds more than `k + 1` pairs, so each step costs O(log k), not O(log u).

### Algorithm

1. Make a map from each number to how many times it appears.
2. For each different number, push the pair (count, number) onto a min-heap.
3. If the heap now holds more than `k` pairs, pop the top pair, the one with the smallest count.
4. When every number has had its turn, the heap holds the `k` most frequent. Pop them one by one, smallest count first, and fill the answer from the back, so that it reads most frequent first.


```go
package main

import (
	"container/heap"
	"fmt"
	"sort"
)

type pair struct{ count, num int }

// minHeap tells container/heap how to compare, swap, add and remove pairs.
type minHeap []pair

func (h minHeap) Len() int           { return len(h) }
func (h minHeap) Less(a, b int) bool { return h[a].count < h[b].count }
func (h minHeap) Swap(a, b int)      { h[a], h[b] = h[b], h[a] }
func (h *minHeap) Push(x any)        { *h = append(*h, x.(pair)) }
func (h *minHeap) Pop() any {
	old := *h
	last := old[len(old)-1]
	*h = old[:len(old)-1]
	return last
}

func topKFrequent(nums []int, k int) []int {
	count := map[int]int{}
	for i := 0; i < len(nums); i++ {
		x := nums[i]
		count[x]++
	}
	h := &minHeap{}
	for x, c := range count {
		heap.Push(h, pair{c, x})
		if h.Len() > k {
			heap.Pop(h)
		}
	}
	result := make([]int, k)
	for j := k - 1; j >= 0; j-- {
		result[j] = heap.Pop(h).(pair).num
	}
	return result
}

// --- tests ---
func main() {
	in := [][]int{{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}}
	ks := []int{2, 2, 1, 1, 2, 2, 3}
	want := [][]int{{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}}
	for t := range in {
		before := fmt.Sprint(in[t])
		got := topKFrequent(in[t], ks[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		sorted := append([]int{}, got...)
		sort.Ints(sorted)
		if fmt.Sprint(sorted) != fmt.Sprint(want[t]) {
			panic(fmt.Sprintf("case %d: got %v", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
// JavaScript has no built-in heap, so this is a small min-heap of [count, number] pairs.
class MinHeap {
  constructor() {
    this.a = [];
  }

  size() {
    return this.a.length;
  }

  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (a[parent][0] <= a[i][0]) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }

  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      while (true) {
        const left = 2 * i + 1;
        const right = 2 * i + 2;
        let smallest = i;
        if (left < a.length && a[left][0] < a[smallest][0]) smallest = left;
        if (right < a.length && a[right][0] < a[smallest][0]) smallest = right;
        if (smallest === i) break;
        [a[smallest], a[i]] = [a[i], a[smallest]];
        i = smallest;
      }
    }
    return top;
  }
}

function topKFrequent(nums, k) {
  const count = new Map();
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i];
    count.set(x, (count.get(x) ?? 0) + 1);
  }
  const heap = new MinHeap();
  for (const [x, c] of count) {
    heap.push([c, x]);
    if (heap.size() > k) {
      heap.pop();
    }
  }
  const result = new Array(k);
  for (let j = k - 1; j >= 0; j--) {
    result[j] = heap.pop()[1];
  }
  return result;
}

// --- tests ---
const cases = [
  [[3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]],
  [[1, 1, 1, 2, 2, 3], 2, [1, 2]],
  [[7], 1, [7]],
  [[-1, -1, 5, -1, 5, 9], 1, [-1]],
  [[4, 4, 4, 6, 6, 8], 2, [4, 6]],
  [[1, 1, 2, 2, 3], 2, [1, 2]],
  [[1, 2, 3], 3, [1, 2, 3]],
];
for (const [nums, k, want] of cases) {
  const before = [...nums];
  const got = topKFrequent(nums, k);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  const sorted = [...got].sort((a, b) => a - b);
  if (JSON.stringify(sorted) !== JSON.stringify(want)) throw new Error(`${nums}, ${k}: got ${got}`);
}
console.log('ok');
```

```python
import heapq

def top_k_frequent(nums, k):
    count = {}
    for i in range(len(nums)):
        x = nums[i]
        count[x] = count.get(x, 0) + 1
    heap = []
    for x in count:
        heapq.heappush(heap, (count[x], x))
        if len(heap) > k:
            heapq.heappop(heap)
    result = [0] * k
    for j in range(k - 1, -1, -1):
        result[j] = heapq.heappop(heap)[1]
    return result

# --- tests ---
CASES = [
    ([3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]),
    ([1, 1, 1, 2, 2, 3], 2, [1, 2]),
    ([7], 1, [7]),
    ([-1, -1, 5, -1, 5, 9], 1, [-1]),
    ([4, 4, 4, 6, 6, 8], 2, [4, 6]),
    ([1, 1, 2, 2, 3], 2, [1, 2]),
    ([1, 2, 3], 3, [1, 2, 3]),
]
for nums, k, want in CASES:
    before = list(nums)
    got = top_k_frequent(nums, k)
    assert nums == before, ("input changed", nums)
    assert sorted(got) == want, (nums, k, got)
print("ok")
```

```java
import java.util.*;

class Solution {
    int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            count.put(x, count.getOrDefault(x, 0) + 1);
        }
        // Each entry is {count, number}; the comparator makes the smallest count come out first.
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        for (int x : count.keySet()) {
            heap.offer(new int[] {count.get(x), x});
            if (heap.size() > k) {
                heap.poll();
            }
        }
        int[] result = new int[k];
        for (int j = k - 1; j >= 0; j--) {
            result[j] = heap.poll()[1];
        }
        return result;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}};
        int[] ks = {2, 2, 1, 1, 2, 2, 3};
        int[][] want = {{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().topKFrequent(in[t], ks[t]);
            if (!Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            int[] sorted = got.clone();
            Arrays.sort(sorted);
            if (!Arrays.equals(sorted, want[t])) throw new RuntimeException("case " + t + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

Counting gives 3 → 4, 1 → 3, 2 → 1 and 4 → 1, exactly as before. Now the numbers take their turns, with `k = 2` seats.

3 goes in as the pair (4, 3). The heap holds one pair, which is not more than 2. 1 goes in as (3, 1). Its count is smaller, so it rises to the top, and the heap is `[(3, 1), (4, 3)]`. Two pairs, still not more than 2.

2 goes in as (1, 2), rises to the top, and now there are three pairs. That is one too many, so we pop the top, (1, 2). The number 2 is out, because two numbers with bigger counts are already on stage. 4 goes in as (1, 4) and is popped straight back out for the same reason.

The heap ends with (3, 1) on top and (4, 3) below it. Popping gives (3, 1) first, so 1 goes in the last place of the answer, and then (4, 3), so 3 goes in the first place. We return `[3, 1]`.

| Number | Pair pushed | Heap after the push | Popped |
|---|---|---|---|
| 3 | (4, 3) | (4, 3) | nothing |
| 1 | (3, 1) | (3, 1), (4, 3) | nothing |
| 2 | (1, 2) | (1, 2), (4, 3), (3, 1) | (1, 2) |
| 4 | (1, 4) | (1, 4), (4, 3), (3, 1) | (1, 4) |

### How the code works

Line numbers are from the Python tab.

Line 1 imports `heapq`, Python's heap tools. `heapq` doesn't have a heap type of its own. It works on an ordinary list, `heap` on line 8, and keeps that list arranged as a min-heap.

Lines 4 to 7 count, as in the first approach.

Line 9 goes through the different numbers in the map. Line 10 pushes the pair `(count[x], x)`. The player draws each pair in square brackets, like `[3, 1]`, because the recording stores pairs as lists. Python compares pairs by their first item, and only looks at the second when the first items are equal, so the heap is ordered by count. When two counts are equal, the smaller number is treated as smaller, which is harmless.

Lines 11 and 12 keep the heap to `k` pairs. As soon as a push makes it `k + 1`, `heapq.heappop` removes the pair with the smallest count. Pushing first and popping second means a new number with a small count can come in and leave again at once, which is what happened to 2 and 4.

Lines 13 to 15 build the answer. Pops come out smallest count first, so `j` starts at the last place, `k - 1`, and moves left, and `range(k - 1, -1, -1)` counts down from `k - 1` to 0. `heapq.heappop(heap)[1]` takes the second item of the popped pair, the number. The problem accepts any order, so returning the heap's contents directly would also be correct. Filling from the back just makes the answer read most frequent first, like the other two approaches.

The other languages follow the same steps, but each has its own way of getting a heap. Java's `PriorityQueue` is a min-heap ordered by the comparator you give it. Here the comparator looks only at the count, and `offer` adds and `poll` removes the top. C++'s `priority_queue` is a max-heap by default, so the code passes `greater<pair<int, int>>` to turn it into a min-heap. `top()` reads the top and `pop()` removes it. Go's `container/heap` package has no heap type you can use as it is: you write a type with five methods, `Len`, `Less`, `Swap`, `Push` and `Pop`, and then call `heap.Push(h, …)` and `heap.Pop(h)`, which do the swapping for you. JavaScript has no heap at all, so the JavaScript tab includes a small `MinHeap` class. Its `push` adds at the end and swaps up, and its `pop` moves the last item to the top and swaps down, exactly as described above.

### Why it's correct

Take any number that ends up popped while the loop is running. It was popped because the heap held `k + 1` pairs and it had the smallest count among them, so at least `k` other numbers have a count at least as big. Since the problem guarantees no tie at the cut-off, a popped number can't be one of the `k` most frequent. Now take one of the `k` most frequent numbers. Whenever it is in a heap of `k + 1` pairs, at most `k − 1` of the other `k` pairs can belong to the top `k`, so at least one comes from outside it, and by the no-tie promise that one has a strictly smaller count. The pair popped is never ours, so the `k` most frequent numbers are never popped during the loop, and the `k` pairs left at the end are exactly them.

### Edge cases

With `k = 1`, the heap keeps a single pair, and every new number either replaces it or is popped at once.

If `k` equals the number of different values, the heap never grows past `k`, nothing is popped during the loop, and every number is returned.

Equal counts inside the answer, like 1 and 2 in `[1, 1, 2, 2, 3]` with `k = 2`, can come out in either order, and different languages may order them differently. The answer order is free, so the tests compare the numbers without caring about their order.

### Complexity

Let `n` be the length of `nums`, `u` the number of different values and `k` as given. Counting takes O(n). Each of the `u` numbers is pushed once and popped at most once, on a heap that never holds more than `k + 1` pairs, so each push or pop takes O(log k). The final `k` pops take O(k log k). So the time is O(n + u log k). For 100,000 different numbers and `k = 10`, log₂ 11 is about 3.5, so the heap work is about 100,000 × 2 × 3.5, roughly 700,000 steps, against 1.7 million comparisons for the full sort. When `k` is close to `u`, the two are about the same.

The extra space is O(u + k): O(u) for the map and O(k) for the heap.

There is another way to use a heap here. You can put all `u` pairs into a list and turn the whole list into a max-heap in one go, which takes only O(u) time because most items sit near the bottom and move only a short way. Then you pop `k` times, at O(log u) each, for O(n + u + k log u) in total. Python's `heapq.heapify` does that conversion for a min-heap, so the usual trick is to store negative counts to get the biggest on top. Python 3.14 also added `heapq.heapify_max` for max-heaps. Java does the same O(u) build when you pass a whole collection to `new PriorityQueue<>(collection)`, and C++ when you build a `priority_queue` from a range of items or call `make_heap` on a vector. The size-`k` heap shown above has one extra strength: it never holds more than `k + 1` pairs, so it still works when the numbers arrive one at a time and you can't keep them all.

Both heap versions still pay a log for every number. The last approach gets rid of it by using a fact about the counts themselves.

## Approach 3: Drop each number into a bucket for its count

### Intuition

Go back to the fruit tally. A count can't be just any number. In a list of 9 numbers, no number can appear more than 9 times, because there are only 9 places. So the counts can only be 1, 2, 3 and so on up to 9.

Picture a shelf with one box for each possible count, numbered 0 to 9. Put every number in the box labelled with its count: 3 goes in box 4, 1 in box 3, and 2 and 4 both in box 1. Now walk along the boxes from the highest label down, picking numbers out as you go, and stop when you have `k`. The first numbers you meet are the most frequent ones. Nothing was sorted. The box labels already are the order.

This is called bucket sort: when the values to sort can only fall in a small, known range, you make one bucket for each value and drop things straight in.

### Algorithm

1. Make a map from each number to how many times it appears.
2. Make a list of `n + 1` empty buckets, one for each count from 0 to `n`.
3. Put each different number in the bucket for its count.
4. Walk the buckets from `n` down to 1, adding their numbers to the answer, and return as soon as the answer holds `k` numbers.


```go
package main

import (
	"fmt"
	"sort"
)

func topKFrequent(nums []int, k int) []int {
	count := map[int]int{}
	for i := 0; i < len(nums); i++ {
		x := nums[i]
		count[x]++
	}
	buckets := make([][]int, len(nums)+1)
	for x, c := range count {
		buckets[c] = append(buckets[c], x)
	}
	result := []int{}
	for c := len(nums); c > 0; c-- {
		for j := 0; j < len(buckets[c]); j++ {
			result = append(result, buckets[c][j])
			if len(result) == k {
				return result
			}
		}
	}
	return result
}

// --- tests ---
func main() {
	in := [][]int{{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}}
	ks := []int{2, 2, 1, 1, 2, 2, 3}
	want := [][]int{{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}}
	for t := range in {
		before := fmt.Sprint(in[t])
		got := topKFrequent(in[t], ks[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		sorted := append([]int{}, got...)
		sort.Ints(sorted)
		if fmt.Sprint(sorted) != fmt.Sprint(want[t]) {
			panic(fmt.Sprintf("case %d: got %v", t, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function topKFrequent(nums, k) {
  const count = new Map();
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i];
    count.set(x, (count.get(x) ?? 0) + 1);
  }
  const buckets = [];
  for (let c = 0; c <= nums.length; c++) {
    buckets.push([]);
  }
  for (const [x, c] of count) {
    buckets[c].push(x);
  }
  const result = [];
  for (let c = nums.length; c > 0; c--) {
    for (let j = 0; j < buckets[c].length; j++) {
      result.push(buckets[c][j]);
      if (result.length === k) {
        return result;
      }
    }
  }
  return result;
}

// --- tests ---
const cases = [
  [[3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]],
  [[1, 1, 1, 2, 2, 3], 2, [1, 2]],
  [[7], 1, [7]],
  [[-1, -1, 5, -1, 5, 9], 1, [-1]],
  [[4, 4, 4, 6, 6, 8], 2, [4, 6]],
  [[1, 1, 2, 2, 3], 2, [1, 2]],
  [[1, 2, 3], 3, [1, 2, 3]],
];
for (const [nums, k, want] of cases) {
  const before = [...nums];
  const got = topKFrequent(nums, k);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  const sorted = [...got].sort((a, b) => a - b);
  if (JSON.stringify(sorted) !== JSON.stringify(want)) throw new Error(`${nums}, ${k}: got ${got}`);
}
console.log('ok');
```

```python
def top_k_frequent(nums, k):
    count = {}
    for i in range(len(nums)):
        x = nums[i]
        count[x] = count.get(x, 0) + 1
    buckets = []
    for c in range(len(nums) + 1):
        buckets.append([])
    for x in count:
        buckets[count[x]].append(x)
    result = []
    for c in range(len(nums), 0, -1):
        for j in range(len(buckets[c])):
            result.append(buckets[c][j])
            if len(result) == k:
                return result
    return result

# --- tests ---
CASES = [
    ([3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]),
    ([1, 1, 1, 2, 2, 3], 2, [1, 2]),
    ([7], 1, [7]),
    ([-1, -1, 5, -1, 5, 9], 1, [-1]),
    ([4, 4, 4, 6, 6, 8], 2, [4, 6]),
    ([1, 1, 2, 2, 3], 2, [1, 2]),
    ([1, 2, 3], 3, [1, 2, 3]),
]
for nums, k, want in CASES:
    before = list(nums)
    got = top_k_frequent(nums, k)
    assert nums == before, ("input changed", nums)
    assert sorted(got) == want, (nums, k, got)
print("ok")
```

```java
import java.util.*;

class Solution {
    int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            count.put(x, count.getOrDefault(x, 0) + 1);
        }
        List<List<Integer>> buckets = new ArrayList<>();
        for (int c = 0; c <= nums.length; c++) {
            buckets.add(new ArrayList<>());
        }
        for (int x : count.keySet()) {
            buckets.get(count.get(x)).add(x);
        }
        int[] result = new int[k];
        int filled = 0;
        for (int c = nums.length; c > 0; c--) {
            List<Integer> bucket = buckets.get(c);
            for (int j = 0; j < bucket.size(); j++) {
                result[filled] = bucket.get(j);
                filled++;
                if (filled == k) {
                    return result;
                }
            }
        }
        return result;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}};
        int[] ks = {2, 2, 1, 1, 2, 2, 3};
        int[][] want = {{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().topKFrequent(in[t], ks[t]);
            if (!Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            int[] sorted = got.clone();
            Arrays.sort(sorted);
            if (!Arrays.equals(sorted, want[t])) throw new RuntimeException("case " + t + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
```

### Walkthrough on the example

Counting gives 3 → 4, 1 → 3, 2 → 1 and 4 → 1. The list has 9 numbers, so we make 10 buckets, numbered 0 to 9. 3 goes in bucket 4, 1 in bucket 3, and 2 and 4 in bucket 1.

Now we walk down from bucket 9. Buckets 9, 8, 7, 6 and 5 are empty, so no number appears that often. Bucket 4 holds 3, so 3 joins the answer. Bucket 3 holds 1, so 1 joins the answer. Now we have `k = 2` numbers and return `[3, 1]` without ever looking at bucket 1.

| Bucket | 0 | 1 | 2 | 3 | 4 | 5 to 9 |
|---|---|---|---|---|---|---|
| Numbers | none | 2, 4 | none | 1 | 3 | none |

### How the code works

Line numbers are from the Python tab.

Lines 2 to 5 count, as in the other approaches.

Lines 6 to 8 build the buckets. The loop runs `len(nums) + 1` times, so there is a bucket for every count from 0 up to `n`, and each bucket is its own empty list. Bucket 0 is never used, since every number in the map appears at least once, but having it means bucket `c` sits at position `c`, with no adjusting. Python also has a shorter way to write this, `[[] for _ in range(len(nums) + 1)]`. The shortcut `[[]] * (len(nums) + 1)` looks similar but is a trap: it makes one list and puts it in every slot, so a number dropped into one bucket shows up in all of them.

Lines 9 and 10 put each different number in the bucket for its count.

Line 12 moves `c` from `n` down to 1. `range(len(nums), 0, -1)` counts down and stops before 0. Line 13 moves `j` along the numbers in bucket `c`, and does nothing if the bucket is empty. Line 14 adds the number to the answer, and line 15 checks whether we have `k` of them yet. If so, line 16 returns straight away.

Line 17 is never reached for valid input, because `k` is at most the number of different values, so the loop always collects `k` numbers first. It is there so the function always returns a list.

The other languages follow the same steps. C++ makes all `n + 1` empty buckets at once with `vector<vector<int>> buckets(nums.size() + 1)`, and Go with `make([][]int, len(nums)+1)`, where each bucket starts as an empty slice that `append` can add to. Java and JavaScript add the empty lists one by one in a loop, like the Python version. Java can't easily make an array of lists, so it uses a list of lists, and it fills a plain `int[]` answer with a counter called `filled`.

### Why it's correct

Every different number goes in exactly one bucket, the one for its count. Walking the buckets from the highest count down meets every number with a bigger count before any number with a smaller count. So the first `k` numbers met are `k` numbers with the biggest counts, and since there is no tie at the cut-off, they are the answer.

### Edge cases

`[7]` with `k = 1` makes buckets 0 and 1. 7 goes in bucket 1, and the walk finds it at once.

If one bucket holds several numbers, like bucket 2 in `[1, 1, 2, 2, 3]` with `k = 2`, the walk takes them one at a time and stops when it has `k`. The no-tie promise means it never has to stop halfway through a bucket and choose.

### Complexity

Let `n` be the length of `nums`. Counting takes O(n). Making `n + 1` buckets takes O(n). Placing the `u` different numbers takes O(u), which is at most O(n). The walk visits at most `n` buckets and adds at most `k` numbers. So the time is O(n), with no log at all. For 100,000 numbers that is a few hundred thousand simple steps.

The extra space is O(n): the map, plus `n + 1` buckets that together hold `u` numbers. That is the price of this approach. With 100,000 numbers there are 100,001 buckets, even if almost all of them stay empty.

This is as fast as the problem allows. Any method has to look at every number at least once, because changing one number can change which numbers are most frequent, so O(n) can't be beaten.

## Which one to use

Bucket sort is the answer to give when asked for something faster than O(n log n). It runs in O(n) and needs nothing more than lists. The heap is the one to reach for when `k` is small, or when the numbers arrive one at a time and you can't keep them all, because it only ever holds `k + 1` pairs. Sorting is the quickest to write and is fine when the list is small.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Count, then sort | O(n + u log u) | O(u) | a short first answer |
| Heap of the k best | O(n + u log k) | O(u + k) | small k, or numbers arriving one at a time |
| Buckets by count | O(n) | O(n) | the answer to give |

