package main

import (
	"fmt"
	"sort"
)

func longestConsecutive(nums []int) int {
	if len(nums) == 0 {
		return 0
	}
	s := append([]int{}, nums...)
	sort.Ints(s)
	best := 1
	length := 1
	for i := 1; i < len(s); i++ {
		if s[i] == s[i-1] {
			continue
		}
		if s[i] == s[i-1]+1 {
			length++
		} else {
			length = 1
		}
		best = max(best, length)
	}
	return best
}

// --- tests ---
func main() {
	in := [][]int{{0, -1, 5, 1, 6, 1, 2, 8}, {}, {7}, {3, 3, 3}, {10, 30, 20}, {9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6}, {1, 2, 0, 1}, {-3, -2, -1, 5}}
	want := []int{4, 0, 1, 1, 1, 7, 3, 3}
	for t := range in {
		before := fmt.Sprint(in[t])
		got := longestConsecutive(in[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		if got != want[t] {
			panic(fmt.Sprintf("case %d: got %d", t, got))
		}
	}
	fmt.Println("ok")
}
