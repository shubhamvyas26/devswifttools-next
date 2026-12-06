def reverse(nums):
    left, right = 0, len(nums) - 1
    while left < right:
        nums[left], nums[right] = nums[right], nums[left]
        left += 1
        right -= 1

# --- tests ---
CASES = [
    ([1, 2, 3, 4, 5], [5, 4, 3, 2, 1]),
    ([1, 2, 3, 4], [4, 3, 2, 1]),
    ([7], [7]),
    ([], []),
]
for nums, want in CASES:
    reverse(nums)
    assert nums == want, (nums, want)
print("ok")
