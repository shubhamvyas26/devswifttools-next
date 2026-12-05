package main

import (
	"bytes"
	"fmt"
	"sort"
)

func isAnagram(s, t string) bool {
	if len(s) != len(t) {
		return false
	}
	a, b := []byte(s), []byte(t)
	sort.Slice(a, func(i, j int) bool { return a[i] < a[j] })
	sort.Slice(b, func(i, j int) bool { return b[i] < b[j] })
	return bytes.Equal(a, b)
}

// --- tests ---
func main() {
	in := [][2]string{{"anagram", "nagaram"}, {"rat", "car"}, {"a", "a"}, {"ab", "a"}, {"aacc", "ccac"}, {"listen", "silent"}}
	want := []bool{true, false, true, false, false, true}
	for k := range in {
		if got := isAnagram(in[k][0], in[k][1]); got != want[k] {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
