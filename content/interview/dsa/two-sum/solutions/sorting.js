function twoSum(nums, target) {
  const pairs = nums.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]);
  let lo = 0;
  let hi = pairs.length - 1;
  while (lo < hi) {
    const total = pairs[lo][0] + pairs[hi][0];
    if (total === target) {
      return [pairs[lo][1], pairs[hi][1]];
    }
    if (total < target) {
      lo++;
    } else {
      hi--;
    }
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
