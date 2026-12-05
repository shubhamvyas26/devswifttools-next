package main

import "fmt"

func isAnagram(s, t string) bool {
	if len(s) != len(t) {
		return false
	}
	count := map[rune]int{}
	for _, c := range s {
		count[c]++
	}
	for _, c := range t {
		if count[c] == 0 {
			return false
		}
		count[c]--
	}
	return true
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
