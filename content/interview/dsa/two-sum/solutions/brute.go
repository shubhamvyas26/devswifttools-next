package main

import "fmt"

func twoSum(nums []int, target int) []int {
	for i := 0; i < len(nums); i++ {
		for j := i + 1; j < len(nums); j++ {
			if nums[i]+nums[j] == target {
				return []int{i, j}
			}
		}
	}
	return nil
}

// --- tests ---
func main() {
	in := [][]int{{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}}
	targets := []int{8, 6, 6, 9, 0, 10}
	want := [][2]int{{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}}
	for k := range in {
		got := twoSum(in[k], targets[k])
		if len(got) != 2 || min(got[0], got[1]) != want[k][0] || max(got[0], got[1]) != want[k][1] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
