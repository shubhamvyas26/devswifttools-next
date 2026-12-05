package main

import "fmt"

func productExceptSelf(nums []int) []int {
	n := len(nums)
	answer := []int{}
	for i := 0; i < n; i++ {
		before := 1
		for j := 0; j < i; j++ {
			before *= nums[j]
		}
		after := 1
		for j := n - 1; j > i; j-- {
			after *= nums[j]
		}
		answer = append(answer, before*after)
	}
	return answer
}

// --- tests ---
func main() {
	in := [][]int{{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}}
	want := [][]int{{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}}
	big := make([]int, 211)
	for k := 1; k < 210; k++ {
		big[k] = 30
	}
	in = append(in, big)
	want = append(want, make([]int, 211))
	for t := range in {
		before := fmt.Sprint(in[t])
		got := productExceptSelf(in[t])
		if fmt.Sprint(in[t]) != before {
			panic(fmt.Sprintf("case %d: input changed", t))
		}
		if fmt.Sprint(got) != fmt.Sprint(want[t]) {
			panic(fmt.Sprintf("case %d: got %v", t, got))
		}
	}
	fmt.Println("ok")
}
