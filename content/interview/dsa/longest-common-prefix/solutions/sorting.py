def longest_common_prefix(strs):
    strs = sorted(strs)
    first, last = strs[0], strs[-1]
    i = 0
    while i < len(first) and i < len(last) and first[i] == last[i]:
        i += 1
    return first[:i]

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
