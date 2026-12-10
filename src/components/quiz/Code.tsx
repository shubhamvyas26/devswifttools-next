"use client";

import dynamic from "next/dynamic";

const LANG: Record<string, string> = { node: "javascript" };
const Plain = ({ code }: { code: string }) => <pre className="qz-code"><code>{code}</code></pre>;
// Prism is large: it loads only when a question has code, and plain text shows until then
const Highlighted = dynamic(() => import("@/components/blog/SyntaxHighliger").then((m) => {
  const H = ({ code, lang }: { code: string; lang: string }) => <div className="qz-code"><m.CustomSyntaxHighlighter language={LANG[lang] ?? lang}>{code}</m.CustomSyntaxHighlighter></div>;
  return H;
}), { ssr: false, loading: () => null });

export function Code({ code, lang = "text" }: { code: string; lang?: string }) {
  return lang === "text" ? <Plain code={code} /> : <Highlighted code={code} lang={lang} />;
}
