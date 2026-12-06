def two_sum(nums, target):
    pairs = sorted(zip(nums, range(len(nums))))
    lo, hi = 0, len(pairs) - 1
    while lo < hi:
        total = pairs[lo][0] + pairs[hi][0]
        if total == target:
            return [pairs[lo][1], pairs[hi][1]]
        if total < target:
            lo += 1
        else:
            hi -= 1
    return []

# --- tests ---
CASES = [
    ([3, 8, 2, 11, 5], 8, [0, 4]),
    ([3, 2, 4], 6, [1, 2]),
    ([3, 3], 6, [0, 1]),
    ([2, 7, 11, 15], 9, [0, 1]),
    ([-3, 4, 3, 90], 0, [0, 2]),
    ([1, 5, 1, 5], 10, [1, 3]),
]
for nums, target, want in CASES:
    assert sorted(two_sum(nums, target)) == want, (nums, target, want)
print("ok")
