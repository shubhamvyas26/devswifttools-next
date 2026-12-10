import type { Difficulty, Question } from './types.ts';

/** A round climbs: 3 easy, then 4 medium, then 3 hard. */
export const ROUND: Record<Difficulty, number> = { easy: 3, medium: 4, hard: 3 };
const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];
// a short level borrows from the nearest level first
const BORROW: Record<Difficulty, Difficulty[]> = { easy: ['medium', 'hard'], medium: ['easy', 'hard'], hard: ['medium', 'easy'] };

const shuffle = <T,>(a: T[], rand: () => number) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** Up to 10 questions, easy → hard, random within a level, questions not seen yet first. */
export function pickRound(pool: Question[], seen: ReadonlySet<string>, rand: () => number = Math.random): Question[] {
  const queue = Object.fromEntries(LEVELS.map((l) => {
    const qs = pool.filter((q) => q.difficulty === l);
    return [l, [...shuffle(qs.filter((q) => !seen.has(q.id)), rand), ...shuffle(qs.filter((q) => seen.has(q.id)), rand)]];
  })) as Record<Difficulty, Question[]>;
  const take = Object.fromEntries(LEVELS.map((l) => [l, Math.min(ROUND[l], queue[l].length)])) as Record<Difficulty, number>;
  let left = Math.min(10, pool.length) - LEVELS.reduce((n, l) => n + take[l], 0);
  for (const l of LEVELS) {
    let short = ROUND[l] - take[l];
    for (const b of BORROW[l]) while (left > 0 && short > 0 && take[b] < queue[b].length) { take[b]++; left--; short--; }
  }
  return LEVELS.flatMap((l) => queue[l].slice(0, take[l]));
}

/** The same question with its options in a new order and the answer index moved with them. */
export function shuffleOptions(q: Question, rand: () => number = Math.random): Question {
  const order = shuffle([0, 1, 2, 3].slice(0, q.options.length), rand);
  return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
}

/** 1 point a correct answer, half a point when the hint was used. */
export const scoreOf = (answers: { correct: boolean; hinted: boolean }[]) =>
  answers.reduce((n, a) => n + (a.correct ? (a.hinted ? 0.5 : 1) : 0), 0);

/** Won from 8, close from 5; half points don't lift a tier. */
export const tierOf = (score: number): 'won' | 'close' | 'lost' => (Math.floor(score) >= 8 ? 'won' : Math.floor(score) >= 5 ? 'close' : 'lost');
