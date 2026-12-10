/** The player's own quiz history, kept in this browser only. Unreadable data (edited, old, from elsewhere) counts as empty. */
export type Board = {
  v: 1;
  cats: Record<string, { best: number; played: number; last: string }>;
  recent: { cat: string; score: number; at: string }[];
  streak: { days: number; last: string };
};
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const BOARD = 'dst.quiz.v1';
const SEEN = 'dst.quiz.seen.v1';
const RECENT = 20;
export const EMPTY: Board = { v: 1, cats: {}, recent: [], streak: { days: 0, last: '' } };
const ls = (): Store => (typeof localStorage === 'undefined' ? { getItem: () => null, setItem: () => {}, removeItem: () => {} } : localStorage);
const read = (s: Store, k: string): unknown => { try { return JSON.parse(s.getItem(k) ?? 'null'); } catch { return null; } };
// storage can be full or blocked; losing a score is better than breaking the round
const write = (s: Store, k: string, v: unknown) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function readBoard(s: Store = ls()): Board {
  const b = read(s, BOARD);
  return obj(b) && b.v === 1 && obj(b.cats) && Array.isArray(b.recent) && obj(b.streak) ? (b as Board) : structuredClone(EMPTY);
}

export function recordRound(cat: string, score: number, now = new Date(), s: Store = ls()): Board {
  const b = readBoard(s);
  const today = dayOf(now);
  const c = b.cats[cat] ?? { best: 0, played: 0, last: '' };
  b.cats[cat] = { best: Math.max(c.best, score), played: c.played + 1, last: today };
  b.recent = [{ cat, score, at: now.toISOString() }, ...b.recent].slice(0, RECENT);
  const yesterday = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  if (b.streak.last !== today) b.streak = { days: b.streak.last === yesterday ? b.streak.days + 1 : 1, last: today };
  write(s, BOARD, b);
  return b;
}

export function seenIds(cat: string, s: Store = ls()): Set<string> {
  const all = read(s, SEEN);
  const ids = obj(all) ? all[cat] : null;
  return new Set(Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : []);
}

/** Remembers a round's questions; once every question has been seen, the category starts over. */
export function markSeen(cat: string, ids: string[], poolSize: number, s: Store = ls()) {
  const all = read(s, SEEN);
  const merged = new Set([...seenIds(cat, s), ...ids]);
  write(s, SEEN, { ...(obj(all) ? all : {}), [cat]: merged.size >= poolSize ? ids : [...merged] });
}

export function clearBoard(s: Store = ls()) { s.removeItem(BOARD); s.removeItem(SEEN); }
