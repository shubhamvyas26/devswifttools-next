/** Reading files into text and writing tables out. Runs in the table worker and in Node (self-check); no DOM. */
import { toCsv } from '../tools/micro.ts';

/** Files a table tool opens: CSV/TSV text and Excel/OpenDocument workbooks. */
export const TABLE_ACCEPT = '.csv,.tsv,.tab,.txt,.xlsx,.xlsm,.xls,.ods';

export type Sheet = { name: string; text: string };
export type Encoding = 'UTF-8' | 'UTF-8 (BOM)' | 'UTF-16LE' | 'UTF-16BE' | 'Windows-1252';
export type ExportFormat = 'csv' | 'tsv' | 'xlsx' | 'json';

/** BOM first; then strict UTF-8; anything that isn't valid UTF-8 is read as Windows-1252 (Excel's default on Windows). */
export function decode(buf: ArrayBuffer): { text: string; encoding: Encoding } {
  const b = new Uint8Array(buf);
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return { text: new TextDecoder('utf-8').decode(b.subarray(3)), encoding: 'UTF-8 (BOM)' };
  if (b[0] === 0xff && b[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(b.subarray(2)), encoding: 'UTF-16LE' };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(b.subarray(2)), encoding: 'UTF-16BE' };
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(b), encoding: 'UTF-8' };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(b), encoding: 'Windows-1252' };
  }
}

const EXCEL = /\.(xlsx|xlsm|xls|ods)$/i;

export async function readSheets(fileName: string, buf: ArrayBuffer): Promise<{ sheets: Sheet[]; encoding: string }> {
  if (EXCEL.test(fileName)) {
    // SheetJS loads only when a workbook is opened; it never reaches the page bundle
    const XLSX = await import('xlsx');
    const b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    const zip = b[0] === 0x50 && b[1] === 0x4b, ole = b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;
    if (!zip && !ole) throw new Error(`${fileName}: this doesn't look like a valid Excel file.`);
    let wb;
    try { wb = XLSX.read(buf, { type: 'array', dense: true }); } catch { throw new Error(`${fileName}: this doesn't look like a valid Excel file.`); }
    // cells come out as Excel shows them (formatted text), so 00123 and dates stay as displayed
    const sheets = wb.SheetNames.map((name) => ({ name, text: XLSX.utils.sheet_to_csv(wb.Sheets[name], { blankrows: false }) }));
    if (!sheets.length) throw new Error(`${fileName}: the workbook has no sheets.`);
    return { sheets, encoding: 'Excel' };
  }
  const { text, encoding } = decode(buf);
  return { sheets: [{ name: fileName.replace(/\.[^.]+$/, ''), text }], encoding };
}

export async function exportTable(rows: string[][], format: ExportFormat, o: { bom?: boolean } = {}): Promise<Blob> {
  if (format === 'json') {
    const [head = [], ...body] = rows;
    const json = JSON.stringify(body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))), null, 2);
    return new Blob([json], { type: 'application/json' });
  }
  if (format === 'xlsx') {
    const XLSX = await import('xlsx');
    // every cell is text, so IDs like 00123 and long numbers survive Excel
    const ws = XLSX.utils.aoa_to_sheet(rows.map((r) => r.map((v) => ({ v, t: 's' }))));
    const width = rows[0]?.length ?? 0;
    if (width && rows.length) ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: width - 1 } }) };
    ws['!cols'] = Array.from({ length: width }, (_, c) => ({ wch: Math.min(60, Math.max(6, ...rows.slice(0, 1000).map((r) => (r[c] ?? '').length))) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    return new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx', compression: true }) as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const text = toCsv(rows, format === 'tsv' ? '\t' : ',');
  return new Blob(o.bom ? ['﻿', text] : [text], { type: format === 'tsv' ? 'text/tab-separated-values' : 'text/csv' });
}
