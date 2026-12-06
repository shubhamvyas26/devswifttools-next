function groupAnagrams(strs) {
  const groups = new Map();
  for (let i = 0; i < strs.length; i++) {
    const word = strs[i];
    const count = new Array(26).fill(0);
    for (let j = 0; j < word.length; j++) {
      count[word.charCodeAt(j) - 97]++;
    }
    const key = count.join(',');
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(word);
  }
  return [...groups.values()];
}

// --- tests ---
const norm = (groups) => groups.map((g) => [...g].sort()).map((g) => JSON.stringify(g)).sort();
const cases = [
  [['eat', 'tea', 'tan', 'ate', 'nat', 'bat'], [['ate', 'eat', 'tea'], ['bat'], ['nat', 'tan']]],
  [[''], [['']]],
  [['a'], [['a']]],
  [[], []],
  [['ab', 'ba', 'ab'], [['ab', 'ab', 'ba']]],
  [['abc', 'def'], [['abc'], ['def']]],
  [['abbbbbbbbbbb', 'aaaaaaaaaaab'], [['aaaaaaaaaaab'], ['abbbbbbbbbbb']]],
];
for (const [strs, want] of cases) {
  const before = [...strs];
  const got = groupAnagrams(strs);
  if (JSON.stringify(strs) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  if (JSON.stringify(norm(got)) !== JSON.stringify(norm(want))) throw new Error(`${strs}: got ${JSON.stringify(got)}`);
}
console.log('ok');
