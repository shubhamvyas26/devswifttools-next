import type { Kind, Stop } from './types.ts';

// Deliberately independent of the app-wide useLocalStorage tool-state switch: the reader opted in by playing.
export interface Progress { game: boolean | null; hideSolutions: boolean; done: Record<string, number>; solved: Record<string, number>; quiz: Record<string, boolean> }
export const KEY = 'dst.prep.v1';
export const EMPTY: Progress = { game: null, hideSolutions: false, done: {}, solved: {}, quiz: {} };

const rec = (v: unknown, t: 'number' | 'boolean'): Record<string, any> => {
  const out: Record<string, any> = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, x] of Object.entries(v)) if (typeof x === t) out[k] = x;
  return out;
};

export function parse(raw: string | null): Progress {
  let o: any;
  try { o = JSON.parse(raw ?? ''); } catch { return structuredClone(EMPTY); }
  if (!o || typeof o !== 'object') return structuredClone(EMPTY);
  return {
    game: typeof o.game === 'boolean' ? o.game : null,
    hideSolutions: o.hideSolutions === true,
    done: rec(o.done, 'number'), solved: rec(o.solved, 'number'), quiz: rec(o.quiz, 'boolean'),
  };
}

export function stopStates(stops: Stop[], section: string, p: Progress): ('done' | 'current' | 'locked')[] {
  let seenCurrent = false;
  return stops.map((s) => {
    if (!seenCurrent && s.articles.every((a) => p.done[`${section}/${a}`])) return 'done';
    if (!seenCurrent) { seenCurrent = true; return 'current'; }
    return 'locked';
  });
}

export function canMarkDone(kind: Kind, key: string, p: Progress): boolean {
  return !!p.quiz[key] && (kind !== 'problem' || !!p.solved[key]);
}

let mem: Progress | null = null; // fallback when localStorage throws
let failed = false; // set when setItem fails: storage is stale, trust mem

export function read(): Progress {
  try { if (failed && mem) return mem; return parse(localStorage.getItem(KEY)); } catch { return mem ?? structuredClone(EMPTY); }
}

function save(p: Progress) {
  mem = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); failed = false; } catch { failed = true; }
}

export function write(update: (p: Progress) => Progress): Progress {
  const next = update(read());
  save(next);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('prep:progress'));
  return next;
}

export function reset(): void {
  mem = null; failed = false;
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('prep:progress'));
}
