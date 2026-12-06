package main

import "fmt"

func longestCommonPrefix(strs []string) string {
	first := strs[0]
	for i := 0; i < len(first); i++ {
		c := first[i]
		for _, word := range strs[1:] {
			if i == len(word) || word[i] != c {
				return first[:i]
			}
		}
	}
	return first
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
