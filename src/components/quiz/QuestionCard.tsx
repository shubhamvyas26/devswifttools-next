"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/common/Link";
import type { Question } from "@/lib/quiz/types";
import { wrongAnswerUrl } from "@/lib/quiz/data";
import { Inline, RichText } from "./RichText";
import { Code } from "./Code";

const LETTERS = ["A", "B", "C", "D"];

/** One question: pick an option (click, 1–4 or A–D), H for the hint, Enter for Next once answered. */
export function QuestionCard({ q, n, total, onAnswer, onNext }: {
  q: Question; n: number; total: number;
  onAnswer(r: { correct: boolean; hinted: boolean }): void; onNext(): void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hinted, setHinted] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const after = useRef<HTMLElement>(null);
  const done = picked !== null;

  const pick = (i: number) => {
    if (done) return;
    setPicked(i);
    onAnswer({ correct: i === q.answer, hinted });
  };
  useEffect(() => { if (done) { next.current?.focus({ preventScroll: true }); after.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }, [done]);

  const keys = useRef({ pick, done, onNext, setHinted });
  keys.current = { pick, done, onNext, setHinted };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input,textarea,select")) return;
      const k = e.key.toUpperCase();
      const i = "1234".includes(k) && k ? Number(k) - 1 : LETTERS.indexOf(k);
      if (i >= 0 && i < 4 && !keys.current.done) { e.preventDefault(); keys.current.pick(i); }
      else if (k === "H" && !keys.current.done) keys.current.setHinted(true);
      else if (e.key === "Enter" && keys.current.done && e.target === document.body) { e.preventDefault(); keys.current.onNext(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const state = (i: number) => !done ? undefined : i === q.answer ? "right" : i === picked ? "wrong" : undefined;

  return (
    <article className="qz-card" aria-labelledby={`qz-q-${q.id}`}>
      <header className="qz-meta">
        <span>Question {n} of {total}</span>
        <span className={`qz-level ${q.difficulty}`}>{q.difficulty}</span>
      </header>
      <div className="qz-progress" aria-hidden="true"><i style={{ transform: `scaleX(${(n - (done ? 0 : 1)) / total})` }} /></div>

      <h2 id={`qz-q-${q.id}`} className="qz-question"><Inline text={q.question} /></h2>
      {q.code && <Code code={q.code} lang={q.lang} />}

      <ol className="qz-options" aria-label="Answers">
        {q.options.map((o, i) => (
          <li key={i}>
            <button type="button" disabled={done} data-state={state(i)} onClick={() => pick(i)}>
              <kbd>{LETTERS[i]}</kbd><span><Inline text={o} /></span>
            </button>
          </li>
        ))}
      </ol>

      {!done && (hinted
        ? <p className="qz-hint" role="note"><b>Hint:</b> {q.hint}</p>
        : <button type="button" className="btn btn-quiet qz-hint-btn" onClick={() => setHinted(true)}>Show a hint <kbd>H</kbd></button>)}

      <div aria-live="polite">
        {done && (
          <section ref={after} className="qz-after">
            <p className={`qz-verdict ${picked === q.answer ? "right" : "wrong"}`}>
              {picked === q.answer ? (hinted ? "Correct, with the hint: half a point." : "Correct.") : <>Not quite. The answer is {LETTERS[q.answer]}: <Inline text={q.options[q.answer]} /></>}
            </p>
            <RichText text={q.explanation} />
            <p className="qz-links">
              {q.learn && <Link href={q.learn}>Read more</Link>}
              <span>Added by <a href={`https://github.com/${encodeURIComponent(q.author)}`} target="_blank" rel="noopener noreferrer">@{q.author}</a></span>
              <a href={wrongAnswerUrl(q)} target="_blank" rel="noopener noreferrer">Wrong? Report it</a>
            </p>
            <button ref={next} type="button" className="btn btn-primary" onClick={onNext}>{n === total ? "See results" : "Next question"} <kbd>↵</kbd></button>
          </section>
        )}
      </div>
    </article>
  );
}
