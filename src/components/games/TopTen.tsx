"use client";

import { useCallback, useEffect, useState } from "react";
import { addScore, clearScores, readScores, TOP, type Entry } from "@/lib/games/scores";

/** This player's top 10 for one game (or one Mines level), from this browser. */
export function useTopTen(key: string, lowerIsBetter = false) {
  const [list, setList] = useState<Entry[] | null>(null);
  const [last, setLast] = useState(-1);
  useEffect(() => { setList(readScores(key)); setLast(-1); }, [key]);
  const add = useCallback((score: number) => {
    // a zero isn't a score worth keeping (or calling a "new best")
    if (!lowerIsBetter && score <= 0) { setLast(-1); return -1; }
    const r = addScore(key, score, lowerIsBetter);
    setList(r.list); setLast(r.rank);
    return r.rank;
  }, [key, lowerIsBetter]);
  const clear = useCallback(() => { clearScores(key); setList([]); setLast(-1); }, [key]);
  return { list, last, add, clear };
}

/** "New best!" / "#4 in your top 10." / "", for the game-over line. */
export const placeText = (rank: number) => (rank === 0 ? "New best!" : rank > 0 ? `#${rank + 1} in your top ${TOP}.` : "");

export function TopTen({ title, list, last, unit, onClear }: { title: string; list: Entry[] | null; last: number; unit?: (n: number) => string; onClear(): void }) {
  const fmt = unit ?? String;
  return (
    <aside className="qz-board gm-board" aria-labelledby="gm-top">
      <h2 id="gm-top">{title}</h2>
      {list === null ? null : !list.length ? <p>Finish a game and your score lands here. Your top {TOP} stay in this browser.</p> : <>
        <ol>{list.map((e, i) => (
          <li key={e.at + i} className={i === last ? "gm-new" : undefined}>
            <span>{i + 1}</span><b>{fmt(e.score)}</b><small>{new Date(e.at).toLocaleDateString(undefined, { dateStyle: "medium" })}</small>
          </li>))}
        </ol>
        <button type="button" className="btn btn-quiet" onClick={() => { if (confirm(`Clear your ${title.toLowerCase()} in this browser?`)) onClear(); }}>Clear scores</button>
      </>}
    </aside>
  );
}
