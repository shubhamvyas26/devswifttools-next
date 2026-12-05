package main

import "fmt"

func containsDuplicate(nums []int) bool {
	seen := map[int]bool{}
	for i := 0; i < len(nums); i++ {
		x := nums[i]
		if seen[x] {
			return true
		}
		seen[x] = true
	}
	return false
}

// --- tests ---
func main() {
	in := [][]int{{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}}
	want := []bool{true, false, false, true, true, false}
	for k := range in {
		if got := containsDuplicate(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
