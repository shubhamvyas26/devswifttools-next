package main

import (
	"fmt"
	"sort"
)

func groupAnagrams(strs []string) [][]string {
	groups := map[[26]int][]string{}
	for i := 0; i < len(strs); i++ {
		word := strs[i]
		var count [26]int
		for j := 0; j < len(word); j++ {
			count[word[j]-'a']++
		}
		groups[count] = append(groups[count], word)
	}
	result := [][]string{}
	for _, group := range groups {
		result = append(result, group)
	}
	return result
}

// --- tests ---
func norm(groups [][]string) []string {
	out := []string{}
	for _, g := range groups {
		s := append([]string{}, g...)
		sort.Strings(s)
		out = append(out, fmt.Sprint(s))
	}
	sort.Strings(out)
	return out
}

func main() {
	in := [][]string{{"eat", "tea", "tan", "ate", "nat", "bat"}, {""}, {"a"}, {}, {"ab", "ba", "ab"}, {"abc", "def"}, {"abbbbbbbbbbb", "aaaaaaaaaaab"}}
	want := [][][]string{
		{{"ate", "eat", "tea"}, {"bat"}, {"nat", "tan"}}, {{""}}, {{"a"}}, {}, {{"ab", "ab", "ba"}}, {{"abc"}, {"def"}}, {{"aaaaaaaaaaab"}, {"abbbbbbbbbbb"}}}
	for k := range in {
		before := fmt.Sprint(in[k])
		got := groupAnagrams(in[k])
		if fmt.Sprint(in[k]) != before {
			panic(fmt.Sprintf("case %d: input changed", k))
		}
		if fmt.Sprint(norm(got)) != fmt.Sprint(norm(want[k])) {
			panic(fmt.Sprintf("case %d: got %v", k, got))
		}
	}
	fmt.Println("ok")
}
