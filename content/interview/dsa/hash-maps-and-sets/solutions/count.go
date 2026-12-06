package main

import (
	"fmt"
	"maps"
)

func countWords(words []string) map[string]int {
	counts := map[string]int{}
	for _, w := range words {
		counts[w]++
	}
	return counts
}

// --- tests ---
func main() {
	in := [][]string{{"the", "cat", "saw", "the", "dog"}, {"a", "a", "a"}, {}}
	want := []map[string]int{{"the": 2, "cat": 1, "saw": 1, "dog": 1}, {"a": 3}, {}}
	for k := range in {
		if got := countWords(in[k]); !maps.Equal(got, want[k]) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
