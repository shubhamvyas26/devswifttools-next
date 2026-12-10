import { richParts } from "@/lib/quiz/rich";
import { Code } from "./Code";

/** Renders contributed text as React text nodes only (see richParts). */
const span = (x: { kind: string; text: string }, j: number) => x.kind === "code" ? <code key={j}>{x.text}</code> : x.kind === "bold" ? <b key={j}>{x.text}</b> : x.text;

/** One line of contributed text (a question or an option): code spans and bold, no blocks. */
export function Inline({ text }: { text: string }) {
  return <>{richParts(text).flatMap((p) => p.kind === "block" ? [p.text] : p.parts.map(span))}</>;
}

export function RichText({ text }: { text: string }) {
  return (
    <div className="qz-rich">
      {richParts(text).map((p, i) => p.kind === "block"
        ? <Code key={i} code={p.text} lang={p.lang} />
        : <p key={i}>{p.parts.map(span)}</p>)}
    </div>
  );
}
