function isAnagram(s, t) {
  if (s.length !== t.length) {
    return false;
  }
  const a = [...s].sort().join('');
  const b = [...t].sort().join('');
  return a === b;
}

// --- tests ---
const cases = [
  ['anagram', 'nagaram', true],
  ['rat', 'car', false],
  ['a', 'a', true],
  ['ab', 'a', false],
  ['aacc', 'ccac', false],
  ['listen', 'silent', true],
];
for (const [s, t, want] of cases) {
  const got = isAnagram(s, t);
  if (got !== want) throw new Error(`${s}, ${t}: got ${got}`);
}
console.log('ok');
