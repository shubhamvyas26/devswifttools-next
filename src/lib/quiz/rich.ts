/** A tiny, safe Markdown subset for contributed explanations: paragraphs (one per line), **bold**, `code`, fenced blocks.
 *  It returns plain parts, never HTML, so nothing a contributor writes can run in the page. */
export type Inline = { kind: 'text' | 'bold' | 'code'; text: string };
export type Part = { kind: 'para'; parts: Inline[] } | { kind: 'block'; lang: string; text: string };

const INLINE = /\*\*([^*]+)\*\*|`([^`]+)`/g;

const inline = (line: string): Inline[] => {
  const out: Inline[] = [];
  let at = 0;
  for (const m of line.matchAll(INLINE)) {
    if (m.index > at) out.push({ kind: 'text', text: line.slice(at, m.index) });
    out.push(m[1] !== undefined ? { kind: 'bold', text: m[1] } : { kind: 'code', text: m[2] });
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ kind: 'text', text: line.slice(at) });
  return out;
};

export function richParts(text: string): Part[] {
  const parts: Part[] = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const fence = lines[i].match(/^```\s*([\w+-]*)\s*$/);
    if (fence) {
      const end = lines.indexOf('```', i + 1);
      if (end > i) { parts.push({ kind: 'block', lang: fence[1] || 'text', text: lines.slice(i + 1, end).join('\n') }); i = end; continue; }
    }
    if (lines[i].trim()) parts.push({ kind: 'para', parts: inline(lines[i].trim()) });
  }
  return parts;
}
