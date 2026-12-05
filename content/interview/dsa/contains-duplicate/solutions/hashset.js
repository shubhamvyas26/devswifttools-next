function containsDuplicate(nums) {
  const seen = new Set();
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i];
    if (seen.has(x)) {
      return true;
    }
    seen.add(x);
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
  const got = containsDuplicate(nums);
  if (got !== want) throw new Error(`${JSON.stringify(nums)}: got ${got}`);
}
console.log('ok');
