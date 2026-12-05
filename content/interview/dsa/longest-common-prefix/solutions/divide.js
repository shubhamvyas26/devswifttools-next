function longestCommonPrefix(strs) {
  if (strs.length === 1) {
    return strs[0];
  }
  const mid = Math.floor(strs.length / 2);
  const left = longestCommonPrefix(strs.slice(0, mid));
  const right = longestCommonPrefix(strs.slice(mid));
  let i = 0;
  while (i < left.length && i < right.length && left[i] === right[i]) {
    i++;
  }
  return left.slice(0, i);
}

// --- tests ---
const cases = [
  [['flower', 'flow', 'flight'], 'fl'],
  [['alone'], 'alone'],
  [['flower', '', 'flight'], ''],
  [['dog', 'racecar', 'car'], ''],
  [['test', 'test', 'test'], 'test'],
  [['ab', 'a'], 'a'],
];
for (const [strs, want] of cases) {
  const got = longestCommonPrefix(strs);
  if (got !== want) throw new Error(`${JSON.stringify(strs)}: got ${got}`);
}
console.log('ok');
