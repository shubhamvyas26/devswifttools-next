def longest_common_prefix(strs):
    first = strs[0]
    for i in range(len(first)):
        c = first[i]
        for j in range(1, len(strs)):
            word = strs[j]
            if i == len(word) or word[i] != c:
                return first[:i]
    return first

# --- tests ---
CASES = [
    (["flower", "flow", "flight"], "fl"),
    (["alone"], "alone"),
    (["flower", "", "flight"], ""),
    (["dog", "racecar", "car"], ""),
    (["test", "test", "test"], "test"),
    (["ab", "a"], "a"),
]
for strs, want in CASES:
    assert longest_common_prefix(strs) == want, (strs, want)
print("ok")
