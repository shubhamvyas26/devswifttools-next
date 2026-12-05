function isAnagram(s, t) {
  if (s.length !== t.length) {
    return false;
  }
  const count = new Map();
  for (const c of s) {
    count.set(c, (count.get(c) ?? 0) + 1);
  }
  for (const c of t) {
    if ((count.get(c) ?? 0) === 0) {
      return false;
    }
    count.set(c, count.get(c) - 1);
  }
  return true;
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
