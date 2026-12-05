package main

import "fmt"

func longestCommonPrefix(strs []string) string {
	if len(strs) == 1 {
		return strs[0]
	}
	mid := len(strs) / 2
	left := longestCommonPrefix(strs[:mid])
	right := longestCommonPrefix(strs[mid:])
	i := 0
	for i < len(left) && i < len(right) && left[i] == right[i] {
		i++
	}
	return left[:i]
}

// --- tests ---
func main() {
	in := [][]string{{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}}
	want := []string{"fl", "alone", "", "", "test", "a"}
	for k := range in {
		if got := longestCommonPrefix(in[k]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %q", k, got))
		}
	}
	fmt.Println("ok")
}
