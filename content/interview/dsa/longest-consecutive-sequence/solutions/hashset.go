package main

import "fmt"

func longestConsecutive(nums []int) int {
	seen := map[int]bool{}
	for i := 0; i < len(nums); i++ {
		seen[nums[i]] = true
	}
	best := 0
	for x := range seen {
		if seen[x-1] {
			continue
		}
		length := 1
		for seen[x+length] {
			length++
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
