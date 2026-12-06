function countWords(words) {
  const counts = new Map();
  for (const w of words) {
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return counts;
}

// --- tests ---
const cases = [
  [['the', 'cat', 'saw', 'the', 'dog'], { the: 2, cat: 1, saw: 1, dog: 1 }],
  [['a', 'a', 'a'], { a: 3 }],
  [[], {}],
];
for (const [words, want] of cases) {
  const got = Object.fromEntries(countWords(words));
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}`);
}
console.log('ok');
