def longest_consecutive(nums):
    if len(nums) == 0:
        return 0
    s = sorted(nums)
    best = 1
    length = 1
    for i in range(1, len(s)):
        if s[i] == s[i - 1]:
            continue
        if s[i] == s[i - 1] + 1:
            length += 1
        else:
            length = 1
        best = max(best, length)
    return best

# --- tests ---
CASES = [
    ([0, -1, 5, 1, 6, 1, 2, 8], 4),
    ([], 0),
    ([7], 1),
    ([3, 3, 3], 1),
    ([10, 30, 20], 1),
    ([9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6], 7),
    ([1, 2, 0, 1], 3),
    ([-3, -2, -1, 5], 3),
]
for nums, want in CASES:
    before = list(nums)
    got = longest_consecutive(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
