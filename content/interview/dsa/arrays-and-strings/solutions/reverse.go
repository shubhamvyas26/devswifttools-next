package main

import (
	"fmt"
	"slices"
)

func reverse(nums []int) {
	left, right := 0, len(nums)-1
	for left < right {
		nums[left], nums[right] = nums[right], nums[left]
		left++
		right--
	}
}

// --- tests ---
func main() {
	in := [][]int{{1, 2, 3, 4, 5}, {1, 2, 3, 4}, {7}, {}}
	want := [][]int{{5, 4, 3, 2, 1}, {4, 3, 2, 1}, {7}, {}}
	for k := range in {
		reverse(in[k])
		if !slices.Equal(in[k], want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, in[k]))
		}
	}
	fmt.Println("ok")
}
