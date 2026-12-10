/** Each game's top 10 for this player, kept in this browser only. Unreadable data counts as empty. */
export type Entry = { score: number; at: string; level?: number };
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'dst.games.v1';
export const TOP = 10;
const ls = (): Store => (typeof localStorage === 'undefined' ? { getItem: () => null, setItem: () => {} } : localStorage);
const entry = (e: unknown): e is Entry => !!e && typeof e === 'object' && typeof (e as Entry).score === 'number' && typeof (e as Entry).at === 'string';

function readAll(s: Store): Record<string, Entry[]> {
  try {
    const v = JSON.parse(s.getItem(KEY) ?? 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

export function readScores(game: string, s: Store = ls()): Entry[] {
  const list = readAll(s)[game];
  return Array.isArray(list) ? list.filter(entry).slice(0, TOP) : [];
}

/** Adds a finished game; returns the new list and the entry's place in it (-1 when it didn't make the top 10). */
export function addScore(game: string, score: number, lowerIsBetter = false, now = new Date(), s: Store = ls(), level?: number) {
  const all = readAll(s);
  const e: Entry = level ? { score, at: now.toISOString(), level } : { score, at: now.toISOString() };
  // stable sort: on a tie the earlier score keeps the higher place
  const list = [...readScores(game, s), e].sort((a, b) => (lowerIsBetter ? a.score - b.score : b.score - a.score)).slice(0, TOP);
  // storage can be full or blocked; losing a score is better than breaking the game
  try { s.setItem(KEY, JSON.stringify({ ...all, [game]: list })); } catch { /* ignore */ }
  return { list, rank: list.indexOf(e) };
}

export function clearScores(game: string, s: Store = ls()) {
  const all = readAll(s);
  delete all[game];
  try { s.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ }
}
