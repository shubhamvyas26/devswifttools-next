def product_except_self(nums):
    n = len(nums)
    answer = []
    for i in range(n):
        product = 1
        for j in range(n):
            if j != i:
                product *= nums[j]
        answer.append(product)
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
]
for nums, want in CASES:
    before = list(nums)
    got = product_except_self(nums)
    assert nums == before, ("input changed", nums)
    assert got == want, (nums, got)
print("ok")
