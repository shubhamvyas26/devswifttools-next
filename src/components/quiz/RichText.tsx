import { richParts } from "@/lib/quiz/rich";
import { Code } from "./Code";

/** Renders contributed text as React text nodes only (see richParts). */
export function RichText({ text }: { text: string }) {
  return (
    <div className="qz-rich">
      {richParts(text).map((p, i) => p.kind === "block"
        ? <Code key={i} code={p.text} lang={p.lang} />
        : <p key={i}>{p.parts.map((x, j) => x.kind === "code" ? <code key={j}>{x.text}</code> : x.kind === "bold" ? <b key={j}>{x.text}</b> : x.text)}</p>)}
    </div>
  );
}
