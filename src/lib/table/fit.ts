/**
 * A table tool's default options are written for its sample (columns like "name, team, salary"). Open a real file and
 * those names don't exist, so the tool would fail before the visitor touched anything. fitArgs adapts each default to
 * the columns actually there: lists keep the names that exist, a single column falls back to the first one, and any
 * other default that names a missing sample column (a rename, a filter) is cleared.
 */
import type { Arg } from '../tools/types.ts';

const has = (cols: string[], ref: string) => {
  const k = ref.trim().toLowerCase();
  return cols.some((c) => c.toLowerCase() === k) || (/^\d+$/.test(k) && +k >= 1 && +k <= cols.length);
};
const mentions = (text: string, name: string) => new RegExp(`(^|[^\\w])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\w]|$)`, 'i').test(text);

/** The defaults of `args`, fitted to `columns`. With no input yet (no columns) the defaults are shown as written. */
export function fitArgs(args: Arg[], sampleHead: string[], columns: string[]): string[] {
  return args.map(([, d, kind]) => {
    if (!columns.length || !d.trim()) return d;
    if (kind === 'columns') return d.split(',').map((x) => x.trim()).filter((x) => x && has(columns, x)).join(', ');
    if (kind === 'column') return has(columns, d) ? d : columns[0];
    const missing = sampleHead.filter((h) => !has(columns, h));
    return missing.some((h) => mentions(d, h)) ? '' : d;
  });
}
