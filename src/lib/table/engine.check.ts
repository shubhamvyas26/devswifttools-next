// Self-check for engine.ts (the table worker's logic). Run: node --experimental-strip-types src/lib/table/engine.check.ts
import assert from 'node:assert/strict';
import { createEngine, type Req, type Res } from './engine.ts';

const handle = createEngine((m) => import('../tools/registry.ts').then((r) => r.MODULES[m]));
const ask = async (req: Req) => { const out: Res[] = []; await handle(req, (r) => out.push(r)); return out.at(-1)!; };
const file = (name: string, text: string) => ({ name, buf: new TextEncoder().encode(text).buffer as ArrayBuffer });
const opts = { mode: '', args: [] as string[] };

// adding files reports their shape
const added = await ask({ id: 1, type: 'add', files: [file('people.csv', 'a,b\n1,x\n1,x\n2,y\n')] });
assert.equal(added.type, 'files');
if (added.type === 'files') assert.deepEqual(added.files[0], { name: 'people.csv', size: 16, encoding: 'UTF-8', sheets: [{ name: 'people', rows: 3, cols: 2, head: ['a', 'b'], delim: ',' }] });

// a CSV-output tool keeps its result as a table in the worker
const res = await ask({ id: 2, type: 'run', mod: 'core', slug: 'csv-duplicates', source: { kind: 'file', file: 0, sheet: 0 }, opts: { mode: 'Remove duplicates', args: [] }, outTable: true });
assert.equal(res.type, 'result');
if (res.type === 'result') { assert.deepEqual(res.table, { head: ['a', 'b'], rows: 2 }); assert.equal(res.truncated, false); }
const page = await ask({ id: 3, type: 'page', start: 1, count: 5 });
assert.deepEqual(page, { id: 3, type: 'page', rows: [['2', 'y']] });

// text-output tools stay text
const sql = await ask({ id: 4, type: 'run', mod: 'core', slug: 'csv-to-sql', source: { kind: 'text', text: 'id\n1' }, opts: { mode: 'INSERT', args: ['t', 'PostgreSQL', '500'] }, outTable: false });
assert.ok(sql.type === 'result' && sql.text.startsWith('INSERT INTO') && !sql.table);

// export of the last table, Excel-safe
const blob = await ask({ id: 5, type: 'export', format: 'csv', bom: true });
assert.equal(blob.type, 'blob');
if (blob.type === 'blob') assert.deepEqual([...new Uint8Array(await blob.blob.arrayBuffer())].slice(0, 3), [0xef, 0xbb, 0xbf]);

// a tool error comes back as an error, not a crash
const bad = await ask({ id: 6, type: 'run', mod: 'core', slug: 'csv-to-sql', source: { kind: 'text', text: 'id' }, opts: { mode: 'INSERT', args: ['t', 'PostgreSQL', '500'] }, outTable: false });
assert.equal(bad.type, 'error');

// removing a file
const left = await ask({ id: 7, type: 'remove', file: 0 });
assert.ok(left.type === 'files' && left.files.length === 0);

console.log('table engine self-check ok');
