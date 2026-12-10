"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, Trophy } from "lucide-react";
import { addScore, clearScores, readScores, TOP, type Entry } from "@/lib/games/scores";

/** This player's top 10 for one game, from this browser. */
export function useTopTen(key: string, lowerIsBetter = false) {
  const [list, setList] = useState<Entry[] | null>(null);
  const [last, setLast] = useState(-1);
  useEffect(() => { setList(readScores(key)); setLast(-1); }, [key]);
  const add = useCallback((score: number, level?: number) => {
    // a zero isn't a score worth keeping (or calling a "new best")
    if (!lowerIsBetter && score <= 0) { setLast(-1); return -1; }
    const r = addScore(key, score, lowerIsBetter, new Date(), undefined, level);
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
  const best = list?.[0]?.score;
  return (
    <aside className="gm-panel gm-board" aria-labelledby="gm-top">
      <div className="gm-panel-head">
        <h2 id="gm-top">{title}</h2>
        {best !== undefined && <span className="gm-chip gm-chip-acc"><Trophy size={12} aria-hidden /> Best {fmt(best)}</span>}
        {!!list?.length && <button type="button" className="gm-clear" onClick={() => { if (confirm(`Clear your ${title.toLowerCase()} in this browser?`)) onClear(); }}><Trash2 size={14} aria-hidden /> Clear</button>}
      </div>
      {list === null ? null : !list.length ? <p className="gm-empty">Finish a game and your score lands here.</p> : (
        <ol>{list.map((e, i) => (
          <li key={e.at + i} className={i === last ? "gm-new" : undefined}>
            <span className="gm-rank">{i + 1}</span>
            <b>{fmt(e.score)}</b>
            {e.level ? <small>Lvl {e.level}</small> : null}
            {i === last && <em>New</em>}
            <time dateTime={e.at}>{new Date(e.at).toLocaleDateString(undefined, { dateStyle: "medium" })}</time>
          </li>))}
        </ol>
      )}
      <p className="gm-panel-foot"><span>Stored in this browser</span><span>Top {TOP} kept</span></p>
    </aside>
  );
}
