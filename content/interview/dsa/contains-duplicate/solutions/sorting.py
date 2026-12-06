def contains_duplicate(nums):
    nums = sorted(nums)
    for i in range(1, len(nums)):
        if nums[i] == nums[i - 1]:
            return True
    return False

# --- tests ---
CASES = [
    ([5, 3, 8, 3, 1], True),
    ([1, 2, 3, 4], False),
    ([7], False),
    ([1, 1, 1, 3, 3, 4, 3, 2, 4, 2], True),
    ([-4, 0, 9, -4], True),
    ([10, 9, 1, 100], False),
]
for nums, want in CASES:
    original = list(nums)
    assert contains_duplicate(nums) == want, (nums, want)
    assert nums == original, "the input list must not change"
print("ok")
