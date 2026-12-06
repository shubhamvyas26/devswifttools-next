function topKFrequent(nums, k) {
  const count = new Map();
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i];
    count.set(x, (count.get(x) ?? 0) + 1);
  }
  const order = [...count.keys()].sort((a, b) => count.get(b) - count.get(a));
  return order.slice(0, k);
}

// --- tests ---
const cases = [
  [[3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]],
  [[1, 1, 1, 2, 2, 3], 2, [1, 2]],
  [[7], 1, [7]],
  [[-1, -1, 5, -1, 5, 9], 1, [-1]],
  [[4, 4, 4, 6, 6, 8], 2, [4, 6]],
  [[1, 1, 2, 2, 3], 2, [1, 2]],
  [[1, 2, 3], 3, [1, 2, 3]],
];
for (const [nums, k, want] of cases) {
  const before = [...nums];
  const got = topKFrequent(nums, k);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  const sorted = [...got].sort((a, b) => a - b);
  if (JSON.stringify(sorted) !== JSON.stringify(want)) throw new Error(`${nums}, ${k}: got ${got}`);
}
console.log('ok');
