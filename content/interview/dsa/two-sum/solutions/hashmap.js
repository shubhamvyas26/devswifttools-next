function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) {
      return [seen.get(need), i];
    }
    seen.set(nums[i], i);
  }
  return [];
}

// --- tests ---
const cases = [
  [[3, 8, 2, 11, 5], 8, [0, 4]],
  [[3, 2, 4], 6, [1, 2]],
  [[3, 3], 6, [0, 1]],
  [[2, 7, 11, 15], 9, [0, 1]],
  [[-3, 4, 3, 90], 0, [0, 2]],
  [[1, 5, 1, 5], 10, [1, 3]],
];
for (const [nums, target, want] of cases) {
  const got = twoSum(nums, target).sort((a, b) => a - b);
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${JSON.stringify(nums)}, ${target}: got ${got}`);
}
console.log('ok');
