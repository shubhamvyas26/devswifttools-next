def longest_consecutive(nums):
    seen = set(nums)
    best = 0
    for x in seen:
        if x - 1 in seen:
            continue
        length = 1
        while x + length in seen:
            length += 1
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
