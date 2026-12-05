package main

import (
	"fmt"
	"sort"
)

func containsDuplicate(nums []int) bool {
	sorted := append([]int(nil), nums...)
	sort.Ints(sorted)
	for i := 1; i < len(sorted); i++ {
		if sorted[i] == sorted[i-1] {
			return true
		}
	}
	return false
}

// --- tests ---
func main() {
	in := [][]int{{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}}
	want := []bool{true, false, false, true, true, false}
	for k := range in {
		before := fmt.Sprint(in[k])
		if got := containsDuplicate(in[k]); got != want[k] || fmt.Sprint(in[k]) != before {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
