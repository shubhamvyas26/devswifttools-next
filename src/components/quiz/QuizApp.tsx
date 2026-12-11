"use client";

import { useCallback, useEffect, useState } from "react";
import type { Category, Question } from "@/lib/quiz/types";
import { loadCategory, loadIndex } from "@/lib/quiz/data";
import { pickRound, scoreOf, shuffleOptions } from "@/lib/quiz/pick";
import { markSeen, readBoard, recordRound, seenIds, type Board as BoardData } from "@/lib/quiz/store";
import { QuestionCard } from "./QuestionCard";
import { Results } from "./Results";
import { Board } from "./Board";

type Answer = { correct: boolean; hinted: boolean };
type Round = { cat: Category; questions: Question[]; answers: Answer[]; i: number };
const SECTIONS = [["tech", "Tech"], ["everyday", "Everyday"]] as const;
const hashId = () => decodeURIComponent(location.hash.slice(1));

/** Ten pips, one per question in a round, filled up to your best score (a hinted answer counts half). */
function Pips({ best }: { best?: number }) {
  return (
    <i className="qz-pips" aria-hidden="true">
      {Array.from({ length: 10 }, (_, k) => <i key={k} data-on={best === undefined ? undefined : best >= k + 1 ? "1" : best > k ? "half" : undefined} />)}
    </i>
  );
}

/** Pick a category → play ten questions → results. The category sits in the URL hash, so /quiz#go can be shared. */
export default function QuizApp() {
  const [cats, setCats] = useState<Category[] | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [round, setRound] = useState<Round | null>(null);
  const [loading, setLoading] = useState("");
  const [board, setBoard] = useState<BoardData | null>(null);

  const load = useCallback(() => {
    setError("");
    loadIndex().then(setCats).catch((e) => setError(`Couldn't load the quiz (${e.message}). Check your connection and try again.`));
  }, []);
  useEffect(() => { load(); setBoard(readBoard()); }, [load]);

  const start = useCallback(async (cat: Category) => {
    setNote("");
    setLoading(cat.id);
    try {
      const pool = await loadCategory(cat.id);
      const questions = pickRound(pool, seenIds(cat.id)).map((q) => shuffleOptions(q));
      markSeen(cat.id, questions.map((q) => q.id), pool.length);
      setRound({ cat, questions, answers: [], i: 0 });
      if (hashId() !== cat.id) history.replaceState(null, "", `#${cat.id}`);
      scrollTo({ top: 0 });
    } catch (e) {
      setError(`Couldn't load ${cat.name} (${(e as Error).message}). Try again.`);
    } finally { setLoading(""); }
  }, []);

  // a link to /quiz#go starts a Go round; an unknown or not-yet-playable category shows the picker with a note
  useEffect(() => {
    if (!cats) return;
    const fromHash = () => {
      const id = hashId();
      if (!id) return setRound(null);
      const cat = cats.find((c) => c.id === id);
      if (cat) start(cat);
      else { setRound(null); setNote("That category isn't available yet. Pick another one below."); }
    };
    fromHash();
    addEventListener("hashchange", fromHash);
    return () => removeEventListener("hashchange", fromHash);
  }, [cats, start]);

  const leave = () => { history.replaceState(null, "", location.pathname); setRound(null); };

  if (error) return <div className="problem qz-problem" role="alert"><b>No quiz right now.</b><p>{error}</p><button type="button" className="btn btn-quiet" onClick={load}>Try again</button></div>;
  if (!cats) return <p className="qz-loading" role="status">Loading categories…</p>;

  if (round && round.i < round.questions.length) {
    const q = round.questions[round.i];
    return (
      <div className="qz-play">
        <p className="qz-crumb"><button type="button" onClick={leave}>← All categories</button><b>{round.cat.name}</b></p>
        <QuestionCard key={`${q.id}-${round.i}`} q={q} n={round.i + 1} total={round.questions.length} answers={round.answers}
          onAnswer={(a) => setRound((r) => r && { ...r, answers: [...r.answers, a] })}
          onNext={() => {
            if (round.i + 1 === round.questions.length) setBoard(recordRound(round.cat.id, scoreOf(round.answers)));
            setRound({ ...round, i: round.i + 1 });
          }} />
      </div>
    );
  }

  if (round) return (
    <Results cat={round.cat} questions={round.questions} answers={round.answers}
      onAgain={() => start(round.cat)} onPick={leave} />
  );

  return (
    <div className="qz-pick">
      {note && <p className="qz-note" role="status">{note}</p>}
      <div className="qz-sections">
        {SECTIONS.filter(([id]) => cats.some((c) => c.section === id)).map(([id, label]) => (
          <section key={id} aria-labelledby={`qz-sec-${id}`}>
            <h2 id={`qz-sec-${id}`} className="qz-sec">{label} <small>{cats.filter((c) => c.section === id).length} categories</small></h2>
            <ul className="qz-cats">
              {cats.filter((c) => c.section === id).map((c) => {
                const best = board?.cats[c.id]?.best;
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => start(c)} disabled={!!loading} aria-busy={loading === c.id}>
                      <b>{c.name}</b>
                      <span>{c.blurb}</span>
                      <Pips best={best} />
                      <small>{best === undefined ? `${c.counts.total} questions` : `Best ${best}/10`}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {board && <Board board={board} cats={cats} onClear={() => setBoard(readBoard())} />}
    </div>
  );
}
