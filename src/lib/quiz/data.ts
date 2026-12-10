import type { Category, Question, QuizIndex } from './types.ts';

/** Questions live in the public repo; jsDelivr serves the built files, so loading them costs the site nothing. */
export const QUIZ_BASE = process.env.NEXT_PUBLIC_QUIZ_BASE ?? 'https://cdn.jsdelivr.net/gh/shubhamvyas26/devswifttools@main/quiz/dist/';
export const QUIZ_REPO = 'https://github.com/shubhamvyas26/devswifttools/tree/main/quiz';
/** A category appears once it has enough questions for a full round. */
export const MIN_QUESTIONS = 10;

export const wrongAnswerUrl = (q: Question) =>
  `https://github.com/shubhamvyas26/devswifttools/issues/new?template=wrong-quiz-answer.yml&title=${encodeURIComponent(`Quiz: ${q.id}`)}&question=${encodeURIComponent(q.id)}`;

const get = async <T,>(file: string): Promise<T> => {
  const r = await fetch(QUIZ_BASE + file);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};

let index: Promise<Category[]> | null = null;
export function loadIndex(): Promise<Category[]> {
  index ??= get<QuizIndex>('index.json')
    .then((d) => d.categories.filter((c) => c.counts.total >= MIN_QUESTIONS))
    .catch((e) => { index = null; throw e; });
  return index;
}

const bundles = new Map<string, Promise<Question[]>>();
export function loadCategory(id: string): Promise<Question[]> {
  if (!bundles.has(id)) bundles.set(id, get<{ questions: Question[] }>(`${id}.json`).then((d) => d.questions).catch((e) => { bundles.delete(id); throw e; }));
  return bundles.get(id)!;
}
