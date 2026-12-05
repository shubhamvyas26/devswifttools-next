def product_except_self(nums):
    n = len(nums)
    answer = [1] * n
    for i in range(1, n):
        answer[i] = answer[i - 1] * nums[i - 1]
    suffix = 1
    for i in range(n - 1, -1, -1):
        answer[i] *= suffix
        suffix *= nums[i]
    return answer

# --- tests ---
CASES = [
    ([2, 3, 4, 5], [60, 40, 30, 24]),
    ([3, 7], [7, 3]),
    ([1, 2, 0, 4], [0, 0, 8, 0]),
    ([0, 4, 0], [0, 0, 0]),
    ([-2, 3, -4], [-12, 8, -6]),
    ([-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]),
    ([2, 2, 2], [4, 4, 4]),
    # Valid input (every prefix and suffix product is 0) whose middle product is far past 32 bits.
    ([0] + [30] * 209 + [0], [0] * 211),
]
for nums, want in CASES:
    before = list(nums)
    got = product_except_self(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
