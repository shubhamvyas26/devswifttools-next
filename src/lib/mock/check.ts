import { generators } from './tokens.ts';

const TOKEN = /\{\{\s*([a-z0-9_]+)(\|unique)?\s*\}\}/g;
export type Scan = { ok: true; placeholders: number } | { ok: false; error: string };

/** Cheap check run on every keystroke in the Schema Generator: valid JSON, known placeholders, how many. */
export function scanSchema(text: string): Scan {
  if (!text.trim()) return { ok: false, error: 'Write a JSON record to generate from.' };
  let value: unknown;
  try { value = JSON.parse(text); } catch (e) {
    const msg = (e as Error).message;
    // Browsers word this differently: take "line L column C" if given, else work it out from "position N".
    const lc = msg.match(/line (\d+) column (\d+)/);
    const pos = msg.match(/position (\d+)/);
    const before = pos ? text.slice(0, Number(pos[1])).split('\n') : null;
    const where = lc ? `line ${lc[1]}, column ${lc[2]}` : before ? `line ${before.length}, column ${before[before.length - 1].length + 1}` : '';
    return { ok: false, error: `Invalid JSON${where ? ` at ${where}` : ''}: ${msg.replace(/ in JSON.*$| at line.*$/, '')}` };
  }
  const unknown = new Set<string>();
  let placeholders = 0;
  const walk = (v: unknown) => {
    if (typeof v === 'string') for (const m of v.matchAll(TOKEN)) { placeholders++; if (!generators[m[1]]) unknown.add(`{{${m[1]}}}`); }
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(value);
  if (unknown.size) return { ok: false, error: `Unknown placeholders: ${[...unknown].join(', ')}` };
  return { ok: true, placeholders };
}
