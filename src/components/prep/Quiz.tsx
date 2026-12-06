'use client';
import { useRef, useState } from 'react';
import type { Question } from '@/lib/prep/types.ts';
import { useProgress } from './useProgress';

/** One question at a time. A wrong pick explains why and allows another try; the last right answer passes the check. */
export default function Quiz({ pkey, questions }: { pkey: string; questions: Question[] }) {
  const [p, write] = useProgress();
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const [right, setRight] = useState(false);
  const qRef = useRef<HTMLParagraphElement>(null);
  if (!questions.length) return null;
  const q = questions[i];
  const last = i === questions.length - 1;
  const pick = (n: number) => {
    if (right) return;
    if (n !== q.answer) return setWrong(n);
    setWrong(null);
    setRight(true);
    if (last) write((s) => ({ ...s, quiz: { ...s.quiz, [pkey]: true } }));
  };
  const next = () => { setI(i + 1); setRight(false); setWrong(null); setTimeout(() => qRef.current?.focus()); };

  return (
    <section className="prep-quiz" aria-label="Check yourself">
      {p.quiz[pkey] && <p className="pq-pass">Check passed ✓ (you can go through it again)</p>}
      <p className="pq-count">Question {i + 1} of {questions.length}</p>
      <p className="pq-q" ref={qRef} tabIndex={-1}>{q.q}</p>
      <div className="pq-opts">
        {q.options.map((o, n) => (
          <button key={n} type="button" className="wb-btn pq-opt" disabled={right && n !== q.answer}
            data-state={right && n === q.answer ? 'right' : wrong === n ? 'wrong' : undefined} onClick={() => pick(n)}>{o}</button>
        ))}
      </div>
      <div className="pq-fb" role="status" aria-live="polite">
        {wrong !== null && <p>Not quite: “{q.options[wrong]}” is not it. {q.why} Try another option.</p>}
        {right && <p>Right. {q.why}</p>}
      </div>
      {right && !last && <button type="button" className="wb-btn" onClick={next}>Next question</button>}
    </section>
  );
}
