export type CodeBlock = { language: string; code: string };

/** Body of a ```code-tabs block: a JSON array (legacy) or nested ```lang fences. */
export function parseTabs(src: string): CodeBlock[] {
  if (src.trimStart().startsWith('[')) return JSON.parse(src);
  return [...src.matchAll(/^```(\w+)\n([\s\S]*?)\n```$/gm)].map((m) => ({ language: m[1], code: m[2] }));
}
