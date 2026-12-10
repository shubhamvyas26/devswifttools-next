/** Mirrors quiz/dist/*.json in the public repo (built by scripts/build-quiz.mjs there). */
export type Difficulty = 'easy' | 'medium' | 'hard';
export type QType = 'choice' | 'output' | 'bug';
export interface Question {
  id: string; category: string; difficulty: Difficulty; type: QType;
  question: string; code?: string; lang?: string;
  options: string[]; answer: number;
  hint: string; explanation: string; learn?: string; author: string;
}
export interface Category {
  id: string; section: 'tech' | 'everyday'; name: string; blurb: string; order: number; learn?: string;
  counts: { easy: number; medium: number; hard: number; total: number };
}
export interface QuizIndex { version: 1; categories: Category[] }
