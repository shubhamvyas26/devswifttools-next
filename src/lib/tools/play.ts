// Pure helpers for the typing test and the spin-the-wheel tool.

/** Standard WPM: correct characters / 5 per minute. Characters past the end of the target count as errors. */
export function typingStats(target: string, typed: string, ms: number) {
  let ok = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) ok++;
  const errors = typed.length - ok;
  return {
    wpm: ms > 0 ? Math.round(ok / 5 / (ms / 60000)) : 0,
    accuracy: typed.length ? Math.round((ok / typed.length) * 100) : 100,
    errors,
  };
}

/** Index for a uniform random value in [0, 1); -1 when there is nothing to pick. */
export function wheelPick(n: number, rand: number): number {
  return n < 1 ? -1 : Math.min(n - 1, Math.floor(rand * n));
}

export const PASSAGES = [
  'The quick brown fox jumps over the lazy dog while the rain keeps falling on the quiet street outside the window.',
  'A good test fails for one clear reason, and the message tells you exactly what went wrong and where to look next.',
  'Small steady habits beat big bursts of effort: write a little every day, read the error twice, and ship the fix.',
  'Before you change the code, reproduce the bug. Before you call it fixed, prove that the same steps now pass.',
  'The server returned a response with a status code, a few headers and a body, and the client had to make sense of it.',
  'Great tools stay out of your way. You paste the input, you read the answer, and you get back to the real work.',
  'Every cache is a promise that the answer has not changed, so write down when that promise should expire.',
  'Names are the cheapest documentation you will ever write, and the one that most people read first and trust most.',
];
