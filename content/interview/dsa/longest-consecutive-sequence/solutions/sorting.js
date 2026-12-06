function longestConsecutive(nums) {
  if (nums.length === 0) {
    return 0;
  }
  const s = [...nums].sort((a, b) => a - b);
  let best = 1;
  let length = 1;
  for (let i = 1; i < s.length; i++) {
    if (s[i] === s[i - 1]) {
      continue;
    }
    if (s[i] === s[i - 1] + 1) {
      length++;
    } else {
      length = 1;
    }
    best = Math.max(best, length);
  }
  return best;
}

// --- tests ---
const cases = [
  [[0, -1, 5, 1, 6, 1, 2, 8], 4],
  [[], 0],
  [[7], 1],
  [[3, 3, 3], 1],
  [[10, 30, 20], 1],
  [[9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6], 7],
  [[1, 2, 0, 1], 3],
  [[-3, -2, -1, 5], 3],
];
for (const [nums, want] of cases) {
  const before = [...nums];
  const got = longestConsecutive(nums);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  if (got !== want) throw new Error(`${nums}: got ${got}`);
}
console.log('ok');
