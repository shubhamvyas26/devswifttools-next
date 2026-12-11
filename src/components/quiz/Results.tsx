"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "@/components/common/Link";
import type { Category, Question } from "@/lib/quiz/types";
import { scoreOf, tierOf } from "@/lib/quiz/pick";
import { QUIZ_REPO } from "@/lib/quiz/data";
import { Inline, RichText } from "./RichText";
import { Code } from "./Code";
import { Steps } from "./QuestionCard";
import { sfx } from "@/components/games/sfx";

const LETTERS = ["A", "B", "C", "D"];
const WIN = 8;
const longest = (a: { correct: boolean }[]) => a.reduce(([best, run], x) => { const r = x.correct ? run + 1 : 0; return [Math.max(best, r), r]; }, [0, 0])[0];
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The end of a round: the score, an animation for won / close / lost, and the questions you missed. */
export function Results({ cat, questions, answers, onAgain, onPick }: {
  cat: Category; questions: Question[]; answers: { correct: boolean; hinted: boolean }[]; onAgain(): void; onPick(): void;
}) {
  const score = scoreOf(answers);
  const tier = tierOf(score);
  const hints = answers.filter((a) => a.hinted).length;
  const missed = questions.filter((_, i) => !answers[i]?.correct);
  const best = longest(answers);
  const [shown, setShown] = useState(0);
  const [still, setStill] = useState(true);
  const again = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    scrollTo({ top: 0 }); // the last question left the page scrolled; the score is the moment
    again.current?.focus({ preventScroll: true });
    if (tier === "won") sfx.best(); else if (tier === "lost") sfx.over(); else sfx.level();
    if (reduced()) { setShown(score); return; }
    setStill(false);
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 800); setShown(Math.round(score * p * 2) / 2); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score, tier]);

  const confetti = useMemo(() => Array.from({ length: 80 }, (_, i) => ({
    "--x": `${Math.random() * 100}%`, "--dx": `${(Math.random() - 0.5) * 40}vw`, "--r": `${Math.random() * 720 - 360}deg`,
    "--d": `${Math.random() * 0.6}s`, "--t": `${1.8 + Math.random() * 1.4}s`, "--c": `var(--q${i % 4})`,
  }) as CSSProperties), []);

  const head = score === questions.length ? "Flawless. Not one wrong."
    : tier === "won" ? "Brilliant."
    : tier === "close" ? "Good job, you were close."
    : "Tough round.";
  const sub = tier === "won" ? `You know your ${cat.name}.`
    : tier === "close" ? `${WIN - Math.floor(score)} more right and that's a win.`
    : "Try an easier category, or play again: the questions change every round.";

  return (
    <div className={`qz-results qz-${tier}`}>
      {tier === "won" && !still && <div className="qz-confetti" aria-hidden="true">{confetti.map((s, i) => <i key={i} style={s} />)}</div>}
      <section className="qz-score" aria-live="polite">
        <p className="qz-cat">{cat.name}</p>
        <p className="qz-num"><b>{shown}</b><span>/ {questions.length}</span></p>
        <Steps answers={answers} total={questions.length} />
        {best >= 3 && <p className="qz-best-run">Longest streak: {best} in a row</p>}
        <h2>{head}</h2>
        <p>{sub}{hints > 0 && ` You used ${hints} hint${hints > 1 ? "s" : ""}.`}</p>
        <div className="qz-actions">
          <button ref={again} type="button" className="btn btn-primary" onClick={onAgain}>Play again</button>
          <button type="button" className="btn btn-quiet" onClick={onPick}>Another category</button>
        </div>
      </section>

      {missed.length > 0 && (
        <section className="qz-missed" aria-labelledby="qz-missed">
          <h3 id="qz-missed">What you missed</h3>
          <ol>
            {missed.map((q) => (
              <li key={q.id}>
                <p className="qz-mq"><Inline text={q.question} /></p>
                {q.code && <Code code={q.code} lang={q.lang} />}
                <p className="qz-ma">Answer: <b>{LETTERS[q.answer]}. <Inline text={q.options[q.answer]} /></b></p>
                <RichText text={q.explanation} />
              </li>
            ))}
          </ol>
        </section>
      )}

      <p className="qz-contrib">Know a good question? <a href={QUIZ_REPO} target="_blank" rel="noopener noreferrer">Add it on GitHub</a> · <Link href="/contribute">How to contribute</Link></p>
    </div>
  );
}
