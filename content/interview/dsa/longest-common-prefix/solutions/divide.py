def longest_common_prefix(strs):
    if len(strs) == 1:
        return strs[0]
    mid = len(strs) // 2
    left = longest_common_prefix(strs[:mid])
    right = longest_common_prefix(strs[mid:])
    i = 0
    while i < len(left) and i < len(right) and left[i] == right[i]:
        i += 1
    return left[:i]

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
