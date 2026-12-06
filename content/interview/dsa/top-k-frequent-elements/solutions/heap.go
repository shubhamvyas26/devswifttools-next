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
