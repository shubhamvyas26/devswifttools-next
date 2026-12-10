/**
 * The table worker's logic, kept free of `self` so the self-check can run it in Node.
 * Files and the last result stay here; the page asks for one window of rows at a time.
 */
import { parseCsv, detectDelimiter } from '../tools/micro.ts';
import type { AnyTool, Micro, Opts } from '../tools/types.ts';
import { readSheets, exportTable, type ExportFormat } from './io.ts';

export type Source = { kind: 'text'; text: string } | { kind: 'file'; file: number; sheet: number };
export type SheetMeta = { name: string; rows: number; cols: number; head: string[]; delim: string };
export type FileMeta = { name: string; size: number; encoding: string; sheets: SheetMeta[] };
export type Req =
  | { id: number; type: 'add'; files: { name: string; buf: ArrayBuffer }[] }
  | { id: number; type: 'remove'; file: number }
  | { id: number; type: 'run'; mod: string; slug: string; source: Source; sources?: Source[]; opts: Opts; outTable: boolean }
  | { id: number; type: 'page'; start: number; count: number }
  | { id: number; type: 'export'; format: ExportFormat; bom: boolean }
  | { id: number; type: 'full'; mime: string };
export type Res =
  | { id: number; type: 'files'; files: FileMeta[] }
  | { id: number; type: 'result'; text: string; truncated: boolean; table?: { head: string[]; rows: number } }
  | { id: number; type: 'page'; rows: string[][] }
  | { id: number; type: 'blob'; blob: Blob }
  | { id: number; type: 'error'; message: string };

/**
 * Size limits. Every file is kept in memory as text and parsed again on each run, so a tab runs out of memory long
 * before disk size matters. Workbooks are zipped XML and grow several times once read, so their limit is lower.
 */
export const LIMITS = { file: 50 * 2 ** 20, workbook: 15 * 2 ** 20, total: 200 * 2 ** 20 };
const WORKBOOK = /\.(xlsx|xlsm|xls|ods)$/i;
const mb = (n: number) => `${(n / 2 ** 20).toFixed(1)} MB`;
/** Why these files can't be added on top of `loaded` bytes, or undefined when they can. */
export function sizeError(adding: { name: string; size: number }[], loaded: number): string | undefined {
  for (const f of adding) {
    const max = WORKBOOK.test(f.name) ? LIMITS.workbook : LIMITS.file;
    if (f.size > max) return `${f.name} is ${mb(f.size)}, over the ${mb(max).replace('.0', '')} limit for ${WORKBOOK.test(f.name) ? 'an Excel file' : 'a file'}. Split it into smaller files, or save only the sheet you need, and add those.`;
  }
  const total = loaded + adding.reduce((a, f) => a + f.size, 0);
  if (total > LIMITS.total) return `All files together would be ${mb(total)}, over the 200 MB limit. Remove some files first.`;
}

/** Text output shown in the page is capped; the full output is in the export. */
export const TEXT_CAP = 1_000_000;

export function createEngine(load: (mod: string) => Promise<Record<string, AnyTool>>) {
  const files: (FileMeta & { texts: string[] })[] = [];
  let table: string[][] | null = null;
  let lastText = '';
  const meta = (): FileMeta[] => files.map(({ texts: _, ...m }) => m);

  return async function handle(req: Req, post: (r: Res) => void): Promise<void> {
    const { id } = req;
    try {
      switch (req.type) {
        case 'add': {
          const tooBig = sizeError(req.files.map((f) => ({ name: f.name, size: f.buf.byteLength })), files.reduce((a, f) => a + f.size, 0));
          if (tooBig) throw new Error(tooBig);
          for (const f of req.files) {
            const { sheets, encoding } = await readSheets(f.name, f.buf);
            files.push({
              name: f.name, size: f.buf.byteLength, encoding, texts: sheets.map((s) => s.text),
              sheets: sheets.map((s) => {
                const delim = detectDelimiter(s.text);
                const rows = parseCsv(s.text, delim);
                return { name: s.name, rows: Math.max(0, rows.length - 1), cols: rows[0]?.length ?? 0, head: rows[0] ?? [], delim };
              }),
            });
          }
          return post({ id, type: 'files', files: meta() });
        }
        case 'remove':
          files.splice(req.file, 1);
          return post({ id, type: 'files', files: meta() });
        case 'run': {
          const read = (s: Source, i: number) => {
            if (s.kind === 'text') return { name: `Table ${i + 1}`, text: s.text };
            const f = files[s.file], text = f?.texts[s.sheet];
            if (text === undefined) throw new Error('That file is no longer loaded.');
            const name = f.name.replace(/\.[^.]+$/, '');
            return { name: f.sheets.length > 1 ? `${name} (${f.sheets[s.sheet].name})` : name, text };
          };
          const tables = req.sources?.map(read);
          const input = tables?.[0]?.text ?? read(req.source, 0).text;
          const tool = (await load(req.mod))[req.slug] as Micro;
          const out = await tool.run(input, { ...req.opts, input, tables });
          lastText = out;
          table = null;
          if (req.outTable && out) {
            // parseCsv detects the delimiter, so TSV output is a table too
            try { table = parseCsv(out); } catch { /* not CSV after all: keep it as text */ }
          }
          return post({ id, type: 'result', text: out.slice(0, TEXT_CAP), truncated: out.length > TEXT_CAP, table: table ? { head: table[0] ?? [], rows: Math.max(0, table.length - 1) } : undefined });
        }
        case 'page':
          return post({ id, type: 'page', rows: table ? table.slice(1 + req.start, 1 + req.start + req.count) : [] });
        case 'full':
          return post({ id, type: 'blob', blob: new Blob([lastText], { type: req.mime }) });
        case 'export': {
          const rows = table ?? (lastText ? parseCsv(lastText) : []);
          return post({ id, type: 'blob', blob: await exportTable(rows, req.format, { bom: req.bom }) });
        }
      }
    } catch (e) {
      post({ id, type: 'error', message: (e as Error).message || String(e) });
    }
  };
}
