package main

import (
	"fmt"
	"sort"
)

func groupAnagrams(strs []string) [][]string {
	groups := map[string][]string{}
	for i := 0; i < len(strs); i++ {
		word := strs[i]
		letters := []byte(word)
		sort.Slice(letters, func(a, b int) bool { return letters[a] < letters[b] })
		key := string(letters)
		groups[key] = append(groups[key], word)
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
