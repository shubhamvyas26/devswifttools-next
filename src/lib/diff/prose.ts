import { alignUnits, normalize, type Line } from './lines.ts';
import type { Opts } from './types.ts';

const seg = new Intl.Segmenter('en', { granularity: 'sentence' });

/** Sentences in reading order; line breaks inside a paragraph don't count, so rewrapping isn't a change. */
export function sentences(text: string): string[] {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .flatMap((p) => [...seg.segment(p)].map((s) => s.segment.trim()).filter(Boolean));
}

const units = (text: string, o: Opts): Line[] => sentences(text).map((s, i) => ({ text: s, no: i + 1, key: normalize(s, o) }));

export const diffProse = (a: string, b: string, o: Opts) => alignUnits(units(a, o), units(b, o));
