import heapq

def top_k_frequent(nums, k):
    count = {}
    for i in range(len(nums)):
        x = nums[i]
        count[x] = count.get(x, 0) + 1
    heap = []
    for x in count:
        heapq.heappush(heap, (count[x], x))
        if len(heap) > k:
            heapq.heappop(heap)
    result = [0] * k
    for j in range(k - 1, -1, -1):
        result[j] = heapq.heappop(heap)[1]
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
