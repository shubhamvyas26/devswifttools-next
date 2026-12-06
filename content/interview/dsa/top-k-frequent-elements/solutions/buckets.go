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
