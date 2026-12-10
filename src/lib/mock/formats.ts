import { csvHeader, csvRow } from './generate.ts';

export type Format = 'json' | 'ndjson' | 'csv' | 'tsv' | 'xml' | 'sql' | 'xlsx';
export const FORMATS: { id: Format; label: string; ext: string; type: string }[] = [
  { id: 'csv', label: 'CSV', ext: 'csv', type: 'text/csv' },
  { id: 'tsv', label: 'TSV', ext: 'tsv', type: 'text/tab-separated-values' },
  { id: 'xlsx', label: 'Excel', ext: 'xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  { id: 'json', label: 'JSON', ext: 'json', type: 'application/json' },
  { id: 'ndjson', label: 'NDJSON', ext: 'ndjson', type: 'application/x-ndjson' },
  { id: 'xml', label: 'XML', ext: 'xml', type: 'application/xml' },
  { id: 'sql', label: 'SQL', ext: 'sql', type: 'application/sql' },
];
export const FORMAT = Object.fromEntries(FORMATS.map((f) => [f.id, f])) as Record<Format, (typeof FORMATS)[number]>;
/** Excel is built in memory by SheetJS, so it stays at the page's normal limit (Excel itself stops at 1,048,576 rows). */
export const XLSX_MAX = 100_000;
const SQL_BATCH = 1000;

const pick = (r: unknown, path: string): unknown => {
  let v: unknown = r;
  for (const k of path.split('.')) v = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>)[k] : undefined;
  return Array.isArray(v) ? JSON.stringify(v) : v;
};
const csvCell = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const tsvCell = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace(/[\t\r\n]+/g, ' '));
const xmlName = (k: string) => { const n = k.replace(/[^A-Za-z0-9_.-]/g, '_'); return /^[A-Za-z_]/.test(n) && !/^xml/i.test(n) ? n : `_${n}`; };
const xmlText = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
const sqlValue = (v: unknown) =>
  v === null || v === undefined ? 'NULL'
  : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : 'NULL')
  : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE')
  : `'${String(v).replace(/'/g, "''")}'`;
const sqlName = (k: string) => `"${k.replace(/"/g, '""')}"`;

/**
 * Text writers: head, then row(r, i) for i = 0..count-1, then tail.
 * shortcut: columns come from the first records; a key that only appears later is dropped (fine for fixed schemas).
 */
export function writer(format: Exclude<Format, 'xlsx'>, first: unknown[], count: number, table = 'sample_data') {
  const cols = csvHeader(first);
  switch (format) {
    case 'csv': return { head: cols.map(csvCell).join(',') + '\n', row: (r: unknown) => csvRow(r, cols), tail: '' };
    case 'tsv': return { head: cols.map(tsvCell).join('\t') + '\n', row: (r: unknown) => cols.map((c) => tsvCell(pick(r, c))).join('\t') + '\n', tail: '' };
    case 'ndjson': return { head: '', row: (r: unknown) => JSON.stringify(r) + '\n', tail: '' };
    case 'json': return {
      head: count ? '[\n' : '[',
      row: (r: unknown, i: number) => (i ? ',\n' : '') + JSON.stringify(r, null, 2).replace(/^/gm, '  '),
      tail: count ? '\n]\n' : ']\n',
    };
    case 'xml': {
      const tags = cols.map(xmlName);
      return {
        head: '<?xml version="1.0" encoding="UTF-8"?>\n<records>\n',
        row: (r: unknown) => `  <record>${cols.map((c, j) => `<${tags[j]}>${xmlText(pick(r, c))}</${tags[j]}>`).join('')}</record>\n`,
        tail: '</records>\n',
      };
    }
    case 'sql': {
      const insert = `INSERT INTO ${sqlName(table)} (${cols.map(sqlName).join(', ')}) VALUES\n`;
      return {
        head: '',
        // one INSERT per 1,000 rows keeps each statement under every database's size limit
        row: (r: unknown, i: number) => (i % SQL_BATCH ? ',\n' : insert) + `(${cols.map((c) => sqlValue(pick(r, c))).join(', ')})` + ((i + 1) % SQL_BATCH && i + 1 < count ? '' : ';\n'),
        tail: '',
      };
    }
  }
}

/** Rows for SheetJS: header row, then one array of cell values per record. */
export const sheetRows = (records: unknown[], cols = csvHeader(records.slice(0, 100))) =>
  [cols, ...records.map((r) => cols.map((c) => pick(r, c) ?? null))];
