import type { Stop } from './types.ts';

export const LANG_KEY = 'dst-learn-lang';
/** A reading-list stop has total 1: its subject page, marked read when opened. */
export type MapStop = Stop & { total: number; read: number; status: 'lessons' | 'reading-list'; done?: boolean };

/** Finished when every lesson is read, or when the reader marked the stop done. */
export const finished = (s: MapStop) => !!s.done || (s.total > 0 && s.read >= s.total);

/** Where Byte stands on the interview map, and what it says. */
export function byteSpot(stops: MapStop[], lang: string | null): { index: number; line: string } {
  if (!lang && !stops.some((s) => s.read > 0)) return { index: 0, line: 'Pick your language to start.' };
  const i = stops.findIndex((s) => !finished(s));
  return i === -1 ? { index: stops.length - 1, line: 'Path done. Go deeper in Learn.' } : { index: i, line: `${stops[i].title} next.` };
}
