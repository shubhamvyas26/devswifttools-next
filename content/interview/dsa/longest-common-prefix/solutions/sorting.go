package main

import (
	"fmt"
	"sort"
)

func longestCommonPrefix(strs []string) string {
	sorted := append([]string(nil), strs...)
	sort.Strings(sorted)
	first, last := sorted[0], sorted[len(sorted)-1]
	i := 0
	for i < len(first) && i < len(last) && first[i] == last[i] {
		i++
	}
	return first[:i]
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
