function reverse(nums) {
  let left = 0, right = nums.length - 1;
  while (left < right) {
    [nums[left], nums[right]] = [nums[right], nums[left]];
    left++;
    right--;
  }
}

// --- tests ---
const cases = [
  [[1, 2, 3, 4, 5], [5, 4, 3, 2, 1]],
  [[1, 2, 3, 4], [4, 3, 2, 1]],
  [[7], [7]],
  [[], []],
];
for (const [nums, want] of cases) {
  reverse(nums);
  if (JSON.stringify(nums) !== JSON.stringify(want)) throw new Error(`got ${nums}`);
}
console.log('ok');
