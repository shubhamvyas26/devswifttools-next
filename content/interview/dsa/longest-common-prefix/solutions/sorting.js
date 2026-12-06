function longestCommonPrefix(strs) {
  const sorted = [...strs].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  let i = 0;
  while (i < first.length && i < last.length && first[i] === last[i]) {
    i++;
  }
  return first.slice(0, i);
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
