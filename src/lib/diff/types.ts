export type Mode = 'lines' | 'prose' | 'json' | 'yaml' | 'csv';
export type Opts = { ignoreWhitespace: boolean; ignoreCase: boolean; ignoreEol: boolean; ignoreBlank: boolean; ignoreArrayOrder: boolean; trimCells: boolean };
export const DEFAULT_OPTS: Opts = { ignoreWhitespace: false, ignoreCase: false, ignoreEol: true, ignoreBlank: false, ignoreArrayOrder: false, trimCells: false };
/** One inline piece of a line: unchanged, added or removed text. */
export type Seg = { t: 'eq' | 'add' | 'del'; s: string };
export type Row = { kind: 'same' | 'changed' | 'del' | 'add' | 'moved'; a?: string; b?: string; aNo?: number; bNo?: number; segA?: Seg[]; segB?: Seg[]; moveId?: number };
export type TreeChange = { path: string; kind: 'added' | 'removed' | 'changed' | 'moved' | 'type'; old?: unknown; new?: unknown; segA?: Seg[]; segB?: Seg[]; from?: number; to?: number };
export type CsvRow = { kind: 'same' | 'changed' | 'add' | 'del'; key?: string; a?: string[]; b?: string[]; cells?: (null | { a: Seg[]; b: Seg[] })[] };
export type CsvResult = { columns: { name: string; status: 'same' | 'added' | 'removed' }[]; key: string | null; rows: CsvRow[] };
export type Stats = { changed: number; added: number; removed: number; moved: number };
export type Result = { mode: Mode; detected: Mode; label: string; error?: string; stats: Stats; rows?: Row[]; changes?: TreeChange[]; csv?: CsvResult };
export const noStats = (): Stats => ({ changed: 0, added: 0, removed: 0, moved: 0 });
