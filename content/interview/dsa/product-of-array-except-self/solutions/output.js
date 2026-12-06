function productExceptSelf(nums) {
  const n = nums.length;
  const answer = new Array(n).fill(1);
  for (let i = 1; i < n; i++) {
    answer[i] = answer[i - 1] * nums[i - 1];
  }
  let suffix = 1;
  for (let i = n - 1; i >= 0; i--) {
    answer[i] *= suffix;
    suffix *= nums[i];
  }
  return answer;
}

// --- tests ---
const cases = [
  [[2, 3, 4, 5], [60, 40, 30, 24]],
  [[3, 7], [7, 3]],
  [[1, 2, 0, 4], [0, 0, 8, 0]],
  [[0, 4, 0], [0, 0, 0]],
  [[-2, 3, -4], [-12, 8, -6]],
  [[-1, 1, 0, -3, 3], [0, 0, 9, 0, 0]],
  [[2, 2, 2], [4, 4, 4]],
  [[0, ...Array(209).fill(30), 0], Array(211).fill(0)],
];
for (const [nums, want] of cases) {
  const before = [...nums];
  const got = productExceptSelf(nums);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  // JSON turns -0 into 0, so a zero answer with a minus sign still matches.
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
