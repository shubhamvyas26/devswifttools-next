"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/common/Link";
import type { Question } from "@/lib/quiz/types";
import { wrongAnswerUrl } from "@/lib/quiz/data";
import { Inline, RichText } from "./RichText";
import { Code } from "./Code";
import { sfx, soundOn, setSound } from "@/components/games/sfx";

const LETTERS = ["A", "B", "C", "D"];
type Answer = { correct: boolean; hinted: boolean };

/** how many answers in a row were right, counting back from the last */
export const streakOf = (a: Answer[]) => { let n = 0; for (let i = a.length - 1; i >= 0 && a[i].correct; i--) n++; return n; };

/** One pip per question: green right, half-green with a hint, red wrong, the current one pulsing. */
export function Steps({ answers, total, now }: { answers: Answer[]; total: number; now?: number }) {
  return (
    <ol className="qz-steps" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const a = answers[i];
        return <li key={i} style={{ "--k": i } as React.CSSProperties} data-s={a ? (a.correct ? (a.hinted ? "half" : "right") : "wrong") : i === now ? "now" : undefined} />;
      })}
    </ol>
  );
}

// sparks that fly out of a right answer; fixed angles so every burst looks even
const SPARKS = Array.from({ length: 10 }, (_, i) => ({ "--a": `${i * 36 + 8}deg`, "--d": `${38 + (i % 3) * 14}px` }) as React.CSSProperties);

/** One question: pick an option (click, 1–4 or A–D), H for the hint, M for sound, Enter for Next once answered. */
export function QuestionCard({ q, n, total, answers, onAnswer, onNext }: {
  q: Question; n: number; total: number; answers: Answer[];
  onAnswer(r: Answer): void; onNext(): void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hinted, setHinted] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const after = useRef<HTMLElement>(null);
  const [sound, setSnd] = useState(false);
  useEffect(() => setSnd(soundOn()), []);
  const toggleSound = () => setSnd((on) => { setSound(!on); return !on; });
  const done = picked !== null;
  const right = done && picked === q.answer;
  // answers already holds this one once it's picked
  const streak = streakOf(answers);

  const pick = (i: number) => {
    if (done) return;
    setPicked(i);
    const correct = i === q.answer;
    if (correct) sfx.right(streakOf(answers) + 1); else sfx.wrong();
    onAnswer({ correct, hinted });
  };
  useEffect(() => { if (done) { next.current?.focus({ preventScroll: true }); after.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }, [done]);

  const keys = useRef({ pick, done, onNext, setHinted, toggleSound });
  keys.current = { pick, done, onNext, setHinted, toggleSound };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input,textarea,select")) return;
      const k = e.key.toUpperCase();
      const i = "1234".includes(k) && k ? Number(k) - 1 : LETTERS.indexOf(k);
      if (i >= 0 && i < 4 && !keys.current.done) { e.preventDefault(); keys.current.pick(i); }
      else if (k === "H" && !keys.current.done) keys.current.setHinted(true);
      else if (k === "M") keys.current.toggleSound();
      else if (e.key === "Enter" && keys.current.done && e.target === document.body) { e.preventDefault(); keys.current.onNext(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const state = (i: number) => !done ? undefined : i === q.answer ? "right" : i === picked ? "wrong" : undefined;

  return (
    <article className="qz-card" aria-labelledby={`qz-q-${q.id}`}>
      <div className="qz-hud">
      <header className="qz-meta">
        <span>Question {n} of {total}</span>
        <span className={`qz-level ${q.difficulty}`}>{q.difficulty}</span>
        {streak >= 2 && <span key={streak} className="qz-streak-chip" data-hot={streak >= 5 ? "" : undefined}>{streak} in a row</span>}
        <button type="button" className="qz-sound" aria-pressed={sound} onClick={toggleSound} title="Sound (M)">Sound {sound ? "on" : "off"}</button>
      </header>
      <Steps answers={answers} total={total} now={n - 1} />
      </div>

      <h2 id={`qz-q-${q.id}`} className="qz-question"><Inline text={q.question} /></h2>
      {q.code && <Code code={q.code} lang={q.lang} />}

      <ol className="qz-options" aria-label="Answers">
        {q.options.map((o, i) => (
          <li key={i}>
            <button type="button" disabled={done} data-state={state(i)} onClick={() => pick(i)}>
              <kbd>{LETTERS[i]}</kbd><span><Inline text={o} /></span>
              {right && i === picked && <>
                <b className="qz-plus" aria-hidden="true">{hinted ? "+½" : "+1"}</b>
                <i className="qz-burst" aria-hidden="true">{SPARKS.map((st, k) => <i key={k} style={st} />)}</i>
              </>}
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
              {right ? (hinted ? "Correct, with the hint: half a point." : streak >= 3 ? `Correct. ${streak} in a row.` : "Correct.") : <>Not quite. The answer is {LETTERS[q.answer]}: <Inline text={q.options[q.answer]} /></>}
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
