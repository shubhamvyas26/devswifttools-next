function containsDuplicate(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1]) {
      return true;
    }
  }
  return false;
}

// --- tests ---
const cases = [
  [[5, 3, 8, 3, 1], true],
  [[1, 2, 3, 4], false],
  [[7], false],
  [[1, 1, 1, 3, 3, 4, 3, 2, 4, 2], true],
  [[-4, 0, 9, -4], true],
  [[10, 9, 1, 100], false],
];
for (const [nums, want] of cases) {
  const before = JSON.stringify(nums);
  const got = containsDuplicate(nums);
  if (JSON.stringify(nums) !== before) throw new Error(`${before}: input changed`);
  if (got !== want) throw new Error(`${JSON.stringify(nums)}: got ${got}`);
}
console.log('ok');
