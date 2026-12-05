def group_anagrams(strs):
    groups = {}
    for i in range(len(strs)):
        word = strs[i]
        count = [0] * 26
        for j in range(len(word)):
            count[ord(word[j]) - ord("a")] += 1
        key = tuple(count)
        if key not in groups:
            groups[key] = []
        groups[key].append(word)
    return list(groups.values())

# --- tests ---
def norm(groups):
    return sorted(sorted(g) for g in groups)

CASES = [
    (["eat", "tea", "tan", "ate", "nat", "bat"], [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]),
    ([""], [[""]]),
    (["a"], [["a"]]),
    ([], []),
    (["ab", "ba", "ab"], [["ab", "ab", "ba"]]),
    (["abc", "def"], [["abc"], ["def"]]),
    (["abbbbbbbbbbb", "aaaaaaaaaaab"], [["aaaaaaaaaaab"], ["abbbbbbbbbbb"]]),
]
for strs, want in CASES:
    before = list(strs)
    got = group_anagrams(strs)
    assert strs == before, ("input changed", strs)
    assert norm(got) == norm(want), (strs, got)
print("ok")
