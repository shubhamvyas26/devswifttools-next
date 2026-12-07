import { sniffDelimiter } from './csv.ts';
import { parseTree } from './tree.ts';
import type { Mode } from './types.ts';

/** Share of lines that look like code: ending in { } ; ) or indented. */
function codeShare(text: string): number {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  return lines.length ? lines.filter((l) => /[{};)]\s*$/.test(l) || /^( {2,}|\t)/.test(l)).length / lines.length : 0;
}

function isProse(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return false;
  const lens = lines.map((l) => l.length).sort((p, q) => p - q);
  const median = lens[Math.floor(lens.length / 2)];
  const sentenceEnds = lines.filter((l) => /[.!?:]["')\]]?\s*$/.test(l)).length / lines.length;
  const code = codeShare(text);
  return code < 0.3 && (median >= 120 || sentenceEnds >= 0.6);
}

const ext = (name?: string) => name?.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];

/** The comparison mode one input calls for; a file extension wins over sniffing. */
export function detectOne(text: string, filename?: string): Mode {
  const e = ext(filename);
  if (e === 'json') return 'json';
  if (e === 'yaml' || e === 'yml') return 'yaml';
  if (e === 'csv' || e === 'tsv') return 'csv';
  if (e === 'docx' || e === 'pdf') return 'prose';
  if (e === 'txt' || e === 'md') return isProse(text) ? 'prose' : 'lines';
  const t = text.trim();
  if (!t) return 'lines';
  if (/^[[{]/.test(t)) { const j = parseTree(t, 'json'); if (j.ok && typeof j.value === 'object' && j.value !== null) return 'json'; }
  if (/^[\w"'-][^\n]*:(\s|$)|^- /m.test(t)) { const y = parseTree(t, 'yaml'); if (y.ok && typeof y.value === 'object' && y.value !== null) return 'yaml'; }
  // Prose before CSV: sentences often carry one comma per line, which would sniff as a delimiter.
  if (isProse(t)) return 'prose';
  // Code where most lines end in ; or ) would otherwise sniff as semicolon CSV.
  return sniffDelimiter(t) && codeShare(t) < 0.5 ? 'csv' : 'lines';
}

/** One mode for both sides: agreement wins; otherwise the more general of the two. */
export function detect(a: string, b: string, names: [string?, string?] = []): Mode {
  const ma = detectOne(a, names[0]), mb = detectOne(b, names[1]);
  if (!a.trim() && !names[0]) return mb;
  if (!b.trim() && !names[1]) return ma;
  if (ma === mb) return ma;
  return ma === 'prose' || mb === 'prose' ? 'prose' : 'lines';
}
