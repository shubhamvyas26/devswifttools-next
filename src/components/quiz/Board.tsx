"use client";

import type { Category } from "@/lib/quiz/types";
import { clearBoard, type Board as BoardData } from "@/lib/quiz/store";

/** Your own scoreboard. It lives in this browser only. */
export function Board({ board, cats, onClear }: { board: BoardData; cats: Category[]; onClear(): void }) {
  const name = (id: string) => cats.find((c) => c.id === id)?.name ?? id;
  const best = Object.entries(board.cats).sort((a, b) => b[1].best - a[1].best);
  if (!best.length) return <aside className="qz-board"><h2>Your scoreboard</h2><p>Play a round and your best scores show up here. They stay in this browser.</p></aside>;
  return (
    <aside className="qz-board" aria-labelledby="qz-board">
      <h2 id="qz-board">Your scoreboard</h2>
      <p className="qz-streak">{board.streak.days} day streak · {board.recent.length} recent round{board.recent.length === 1 ? "" : "s"}</p>
      <h3>Best</h3>
      <ul>{best.map(([id, c]) => <li key={id}><span>{name(id)}</span><b>{c.best}/10</b><small>{c.played} played</small></li>)}</ul>
      {board.recent.length > 1 && <><h3>Recent</h3>
      <ul>{board.recent.slice(0, 5).map((r) => <li key={r.at}><span>{name(r.cat)}</span><b>{r.score}/10</b><small>{new Date(r.at).toLocaleDateString(undefined, { dateStyle: "medium" })}</small></li>)}</ul></>}
      <button type="button" className="btn btn-quiet" onClick={() => { if (confirm("Clear your quiz scores and history in this browser?")) { clearBoard(); onClear(); } }}>Clear my quiz history</button>
    </aside>
  );
}
