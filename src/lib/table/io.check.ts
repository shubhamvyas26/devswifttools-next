// Self-check for io.ts. Run: node --experimental-strip-types src/lib/table/io.check.ts
import assert from 'node:assert/strict';
import { decode, readSheets, exportTable } from './io.ts';

const buf = (bytes: number[]) => new Uint8Array(bytes).buffer;

// encodings
assert.deepEqual(decode(buf([0xef, 0xbb, 0xbf, 0x61])), { text: 'a', encoding: 'UTF-8 (BOM)' });
assert.deepEqual(decode(buf([0x61, 0xc3, 0xa9])), { text: 'aé', encoding: 'UTF-8' });
assert.deepEqual(decode(buf([0x63, 0x61, 0x66, 0xe9])), { text: 'café', encoding: 'Windows-1252' });
assert.deepEqual(decode(buf([0xff, 0xfe, 0x61, 0x00])), { text: 'a', encoding: 'UTF-16LE' });
assert.deepEqual(decode(buf([0xfe, 0xff, 0x00, 0x61])), { text: 'a', encoding: 'UTF-16BE' });

// text files are one sheet named after the file
assert.deepEqual(await readSheets('orders.csv', buf([0x69, 0x64, 0x0a, 0x31])), { sheets: [{ name: 'orders', text: 'id\n1' }], encoding: 'UTF-8' });
await assert.rejects(readSheets('book.xlsx', buf([0x69, 0x64, 0x0a, 0x31])), /book\.xlsx: this doesn't look like a valid Excel file/);

// Excel: export keeps IDs as text, and a workbook reads back sheet by sheet
{
  const XLSX = await import('xlsx');
  const blob = await exportTable([['id', 'note'], ['00123', 'a,b']], 'xlsx');
  const back = XLSX.read(await blob.arrayBuffer(), { type: 'array' });
  const ws = back.Sheets[back.SheetNames[0]];
  assert.equal(ws.A2.v, '00123'); assert.equal(ws.A2.t, 's');
  assert.ok(ws['!autofilter']);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['id', 'n'], ['007', 1]]), 'Orders');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['k'], ['x']]), 'Keys');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  assert.deepEqual(await readSheets('book.xlsx', bytes), { sheets: [{ name: 'Orders', text: 'id,n\n007,1' }, { name: 'Keys', text: 'k\nx' }], encoding: 'Excel' });
}

// exports
const text = async (b: Blob) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(await b.arrayBuffer());
assert.equal(await text(await exportTable([['id', 'n'], ['007', 'a,b']], 'csv', { bom: true })), '﻿id,n\n007,"a,b"');
assert.equal(await text(await exportTable([['id', 'n'], ['007', 'a,b']], 'csv')), 'id,n\n007,"a,b"');
assert.equal(await text(await exportTable([['id', 'n'], ['007', 'x']], 'tsv')), 'id\tn\n007\tx');
assert.deepEqual(JSON.parse(await text(await exportTable([['a', 'b'], ['1', '2'], ['3']], 'json'))), [{ a: '1', b: '2' }, { a: '3', b: '' }]);

console.log('table io self-check ok');
