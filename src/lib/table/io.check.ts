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
await assert.rejects(readSheets('book.xlsx', buf([0x50, 0x4b])), /Excel/);

// exports
const text = async (b: Blob) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(await b.arrayBuffer());
assert.equal(await text(await exportTable([['id', 'n'], ['007', 'a,b']], 'csv', { bom: true })), '﻿id,n\n007,"a,b"');
assert.equal(await text(await exportTable([['id', 'n'], ['007', 'a,b']], 'csv')), 'id,n\n007,"a,b"');
assert.equal(await text(await exportTable([['id', 'n'], ['007', 'x']], 'tsv')), 'id\tn\n007\tx');
assert.deepEqual(JSON.parse(await text(await exportTable([['a', 'b'], ['1', '2'], ['3']], 'json'))), [{ a: '1', b: '2' }, { a: '3', b: '' }]);

console.log('table io self-check ok');
