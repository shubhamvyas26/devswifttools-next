import { diffChars, diffWordsWithSpace } from 'diff';
import type { Seg } from './types.ts';

/** Words and single punctuation marks; whitespace is not a token. */
export const tokens = (s: string): string[] => s.match(/[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];

function lcs(a: string[], b: string[]): number {
  if (a.length * b.length > 4e6) {
    // shortcut: multiset overlap instead of LCS for very long lines; fine for a similarity score
    const m = new Map<string, number>();
    for (const t of a) m.set(t, (m.get(t) ?? 0) + 1);
    let n = 0;
    for (const t of b) { const c = m.get(t); if (c) { n++; m.set(t, c - 1); } }
    return n;
  }
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = [0];
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[b.length];
}

/** 0..1: how much of two lines is the same, by shared tokens in order. */
export function similarity(a: string, b: string): number {
  const ta = tokens(a), tb = tokens(b);
  if (!ta.length && !tb.length) return 1;
  return (2 * lcs(ta, tb)) / (ta.length + tb.length);
}

/** 0..1: 1 minus the edit distance over the longer length. */
export function editRatio(a: string, b: string): number {
  if (a === b) return 1;
  const max = Math.max(a.length, b.length);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[b.length] / max;
}

const near = (x: string, y: string) => x.length <= 40 && y.length <= 40 && !/\s/.test(x.trim() + y.trim()) && editRatio(x, y) >= 0.6;

/** Word-level highlights for two versions of one line; a near-identical word swap becomes a character diff. */
export function inline(a: string, b: string): { a: Seg[]; b: Seg[] } {
  const A: Seg[] = [], B: Seg[] = [];
  const parts = diffWordsWithSpace(a, b);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], q = parts[i + 1];
    if (q && ((p.removed && q.added) || (p.added && q.removed))) {
      const del = p.removed ? p.value : q.value, add = p.added ? p.value : q.value;
      if (near(del, add)) {
        for (const c of diffChars(del, add)) {
          if (c.added) B.push({ t: 'add', s: c.value });
          else if (c.removed) A.push({ t: 'del', s: c.value });
          else { A.push({ t: 'eq', s: c.value }); B.push({ t: 'eq', s: c.value }); }
        }
        i++;
        continue;
      }
    }
    if (p.added) B.push({ t: 'add', s: p.value });
    else if (p.removed) A.push({ t: 'del', s: p.value });
    else { A.push({ t: 'eq', s: p.value }); B.push({ t: 'eq', s: p.value }); }
  }
  return { a: A, b: B };
}
