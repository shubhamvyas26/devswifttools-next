function longestCommonPrefix(strs) {
  const first = strs[0];
  for (let i = 0; i < first.length; i++) {
    const c = first[i];
    for (let j = 1; j < strs.length; j++) {
      const word = strs[j];
      if (i === word.length || word[i] !== c) {
        return first.slice(0, i);
      }
    }
  }
  return first;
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
