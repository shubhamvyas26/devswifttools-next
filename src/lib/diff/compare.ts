import { diffCsv } from './csv.ts';
import { detect } from './detect.ts';
import { diffLinesMode } from './lines.ts';
import { diffProse } from './prose.ts';
import { canonical, diffTree, parseTree } from './tree.ts';
import type { Mode, Opts, Result } from './types.ts';

/** One call for the whole tool: picks (or takes) a mode and returns everything the views need. */
export function compare(a: string, b: string, o: Opts, force?: Mode | null, names: [string?, string?] = [], csvKey?: string | null): Result {
  const detected = detect(a, b, names);
  const mode = force ?? detected;
  if (mode === 'json' || mode === 'yaml') {
    const pa = parseTree(a, mode), pb = parseTree(b, mode);
    if (pa.ok && pb.ok) {
      const t = diffTree(pa.value, pb.value, o);
      return { mode, detected, label: mode === 'json' ? 'JSON (meaning)' : 'YAML (meaning)', stats: t.stats, changes: t.changes, rows: diffLinesMode(canonical(pa.value), canonical(pb.value), o).rows };
    }
    const err = !pa.ok ? `Original: ${pa.error}` : `Changed: ${(pb as { error: string }).error}`;
    return { ...diffLinesMode(a, b, o), mode: 'lines', detected, label: 'Lines', error: err };
  }
  if (mode === 'csv') {
    const c = diffCsv(a, b, o, csvKey);
    return { mode, detected, label: c.csv.key ? `CSV (rows by "${c.csv.key}")` : 'CSV (rows in order)', stats: c.stats, csv: c.csv };
  }
  if (mode === 'prose') return { ...diffProse(a, b, o), mode, detected, label: 'Prose (sentences)' };
  return { ...diffLinesMode(a, b, o), mode: 'lines', detected, label: 'Lines' };
}
