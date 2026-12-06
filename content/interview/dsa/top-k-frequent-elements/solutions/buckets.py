def top_k_frequent(nums, k):
    count = {}
    for i in range(len(nums)):
        x = nums[i]
        count[x] = count.get(x, 0) + 1
    buckets = []
    for c in range(len(nums) + 1):
        buckets.append([])
    for x in count:
        buckets[count[x]].append(x)
    result = []
    for c in range(len(nums), 0, -1):
        for j in range(len(buckets[c])):
            result.append(buckets[c][j])
            if len(result) == k:
                return result
    return result

# --- tests ---
CASES = [
    ([3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]),
    ([1, 1, 1, 2, 2, 3], 2, [1, 2]),
    ([7], 1, [7]),
    ([-1, -1, 5, -1, 5, 9], 1, [-1]),
    ([4, 4, 4, 6, 6, 8], 2, [4, 6]),
    ([1, 1, 2, 2, 3], 2, [1, 2]),
    ([1, 2, 3], 3, [1, 2, 3]),
]
for nums, k, want in CASES:
    before = list(nums)
    got = top_k_frequent(nums, k)
    assert nums == before, ("input changed", nums)
    assert sorted(got) == want, (nums, k, got)
print("ok")
