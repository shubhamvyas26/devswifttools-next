// Self-check for engine.ts (the table worker's logic). Run: node --experimental-strip-types src/lib/table/engine.check.ts
import assert from 'node:assert/strict';
import { createEngine, type Req, type Res } from './engine.ts';

const handle = createEngine((m) => import('../tools/registry.ts').then((r) => r.MODULES[m]));
const ask = async (req: Req) => { const out: Res[] = []; await handle(req, (r) => out.push(r)); return out.at(-1)!; };
const file = (name: string, text: string) => ({ name, buf: new TextEncoder().encode(text).buffer as ArrayBuffer });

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
// the full text output, beyond the 1 MB shown in the page
const full = await ask({ id: 41, type: 'full', mime: 'application/sql' });
assert.ok(full.type === 'blob' && full.blob.type === 'application/sql' && (await full.blob.text()).startsWith('INSERT INTO'));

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

// every table tool is a CSV/TSV tool, and only table tools show a grid
{
  const { MODULES } = await import('../tools/registry.ts');
  const all = Object.values(MODULES).flatMap((m) => Object.entries(m)) as [string, { table?: boolean; multi?: boolean; outTable?: unknown }][];
  const table = all.filter(([, t]) => t.table).map(([s]) => s);
  assert.equal(table.length, 36, table.join(' '));
  // multi-file tools are named for what people search ("vlookup two files"), the rest for the format
  assert.ok(all.filter(([, t]) => t.table && !t.multi).every(([s]) => /csv|tsv|excel|pivot/.test(s)));
  assert.ok(all.filter(([, t]) => t.outTable).every(([, t]) => t.table));
}

// options tuned to a tool's sample are fitted to the real file's columns, so a real file never fails on them
{
  const { fitArgs } = await import('./fit.ts');
  const studio = { args: [['Columns (blank = all)', 'name, team, salary', 'columns'], ['Rename (old=new)', 'salary=annual_salary'], ['Rows (e.g. 1-100)', ''], ['Output', 'CSV', 'select:CSV|TSV|JSON|Markdown table|HTML table']] as [string, string, string?][] };
  const sampleHead = ['name', 'team', 'salary', 'age'];
  const real = ['column_1', 'First Name', 'Last Name', 'Gender', 'Age'];
  assert.deepEqual(fitArgs(studio.args, sampleHead, sampleHead), studio.args.map((a) => a[1]), 'the sample keeps its defaults');
  assert.deepEqual(fitArgs(studio.args, sampleHead, real), ['', '', '', 'CSV'], 'missing columns and renames are dropped');
  assert.deepEqual(fitArgs([['Columns', 'name, Age, 2', 'columns']], sampleHead, real), ['Age, 2'], 'existing names and numbers stay');
  assert.deepEqual(fitArgs([['Column', 'full_name', 'column'], ['Sep', ' ']], ['id', 'full_name'], real), ['column_1', ' '], 'a single column falls back to the first');
  assert.deepEqual(fitArgs([['Filter', 'team = Platform and age > 30'], ['Sort by', 'salary', 'column']], sampleHead, ['team', 'x']), ['', 'team']);
  assert.deepEqual(fitArgs([['Label', '', 'column']], sampleHead, real), [''], 'blank stays blank');
  assert.deepEqual(fitArgs(studio.args, sampleHead, []), studio.args.map((a) => a[1]), 'no input yet: defaults shown');
}

// a multi tool gets every file in the order sent: the first is filled, then sources by priority
{
  const h = createEngine((m) => import('../tools/registry.ts').then((r) => r.MODULES[m]));
  const go = async (req: Req) => { const out: Res[] = []; await h(req, (r) => out.push(r)); return out.at(-1)!; };
  await go({ id: 1, type: 'add', files: [file('old.csv', 'api,owner\nA,Old\nB,Bee\n'), file('r12.csv', 'api,epic,owner\nA,E1,\nB,E2,\nC,E1,\n'), file('r11.csv', 'API,Owner\na ,New\n')] });
  const fill = (order: number[], args: string[]) => go({ id: 2, type: 'run', mod: 'data', slug: 'fill-from-other-sheets', source: { kind: 'file', file: order[0], sheet: 0 }, sources: order.map((f) => ({ kind: 'file', file: f, sheet: 0 })), opts: { mode: '', args }, outTable: true });
  const text = async (order: number[], args: string[]) => { const r = await fill(order, args); assert.equal(r.type, 'result', JSON.stringify(r)); return r.type === 'result' ? r.text : ''; };
  assert.equal(await text([1, 2, 0], ['api', '', '', '', 'Keep unchanged', '', '1']), 'api,epic,owner,filled_from\nA,E1,New,r11\nB,E2,Bee,old\nC,E1,,', 'keys match in any case and trimmed; the higher file wins');
  assert.equal(await text([1, 0, 2], ['api', 'owner', 'epic', 'E2', 'Leave out', '', '']), 'api,epic,owner\nB,E2,Bee', 'only the chosen rows');
  const bad = await fill([1, 0], ['nope', '', '', '', 'Keep unchanged', '', '']);
  assert.ok(bad.type === 'error' && /no column "nope"/i.test(bad.message));
  const { MODULES } = await import('../tools/registry.ts');
  const run = (slug: string, s: string, args: string[]) => (MODULES.data[slug] as { run: (s: string, o: object) => string }).run(s, { mode: '', args });
  assert.equal(run('join-csv-files', 'id,a\n1,x\n2,\n---\nid,a,b\n2,y,z\n3,w,v', ['id', '', 'Keys in the first file']), 'id,a,b\n1,x,\n2,y,z');
  assert.equal(run('join-csv-files', 'id,a\n1,x\n2,\n---\nid,a,b\n2,y,z\n3,w,v', ['id', 'b', 'Keys in every file']), 'id,b\n2,z');
  assert.equal(run('search-csv-files', 'k,v\n1,a\n2,b\n---\nv,x\nB,9', ['v', 'b\nzz', 'Same value (any case)', '1']), 'k,v,x,source_file\n2,b,,Table 1\n,B,9,Table 2');
  assert.equal(run('merge-csv-files', 'a,b\n1,2\n---\nB,c\n3,4', ['']), 'a,b,c\n1,2,\n,3,4');
}

// phase 2: compare, update, find and replace, group by, formulas
{
  const { MODULES } = await import('../tools/registry.ts');
  const run = (slug: string, s: string, args: string[], mode = '') => (MODULES.data[slug] as { run: (s: string, o: object) => string }).run(s, { mode, args });
  const two = 'id,amt,st\n1,500,ok\n2,1000,ok\n3,7,ok\n5,1,ok\n5,1,ok\n---\nid,amt,st\n1,500.00,OK\n2,999.995,ok\n4,3,ok\n5,1,ok';
  assert.equal(run('compare-csv-files', two, ['id', '', 'All', '0', '1'], 'Rows'), 'id,status,amt (Table 1),amt (Table 2),st (Table 1),st (Table 2)\n1,match,500,500.00,ok,OK\n2,mismatch: amt,1000,999.995,ok,ok\n3,only in Table 1,7,,ok,\n5,duplicate key: Table 1 ×2,1,1,ok,ok\n4,only in Table 2,,3,,ok');
  assert.match(run('compare-csv-files', two, ['id', 'amt', 'Mismatches', '0.01', '1'], 'Rows'), /^id,status,amt \(Table 1\),amt \(Table 2\)$/, 'tolerance: 1000 ≈ 999.995');
  assert.equal(run('compare-csv-files', two, ['id', 'st', 'Mismatches', '0', ''], 'Rows'), 'id,status,st (Table 1),st (Table 2)\n1,mismatch: st,ok,OK', 'case counts when asked');
  assert.equal(run('compare-csv-files', 'a,b\n---\nb,c', [], 'Columns'), 'column,position in Table 1,position in Table 2,status\na,1,,only in Table 1\nb,2,1,moved\nc,,2,only in Table 2');
  assert.equal(run('update-csv-from-another-csv', 'k,v,w\n1,a,x\n2,b,\n---\nk,v,w\n2,B,\n3,c,z', ['k', '', '', '', 'Keep unchanged', '1', '', '1']), 'k,v,w\n1,a,x\n2,B,\n3,c,z', 'overwrite, keep blanks, add new keys');
  assert.equal(run('csv-find-replace', 'a,b\nx.y,\nX,z', ['x', 'q', 'a', 'Part of cell', '']), 'a,b\nq.y,\nq,z', 'literal, any case, one column');
  assert.equal(run('csv-find-replace', 'a,b\nx,\n,z', ['', 'N/A', '', 'Whole cell', '']), 'a,b\nx,N/A\nN/A,z', 'empty cells');
  assert.equal(run('csv-find-replace', 'a\n2024-03-01', ['(\\d+)-(\\d+)-(\\d+)', '$3/$2/$1', '', 'Regex', '']), 'a\n01/03/2024');
  const sales = 'm,p,s\nJan,Laptop,100\nJan,Mobile,200\nFeb,Laptop,150\nFeb,Mobile,250\nFeb,Mobile,';
  assert.equal(run('csv-group-by', sales, ['p', 's', 'Sum', ''], 'Group by'), 'p,sum_s,rows\nLaptop,250,2\nMobile,450,3');
  assert.equal(run('csv-group-by', sales, ['p', 's', 'Sum', 'm'], 'Pivot'), 'p,Jan,Feb\nLaptop,100,150\nMobile,200,250');
  assert.equal(run('csv-group-by', sales, ['m', '', '', ''], 'Count values'), 'm,count,percent\nFeb,3,60\nJan,2,40');
  assert.equal(run('csv-group-by', 'id,a,b\n1,x,y', ['id', '', '', ''], 'Unpivot'), 'id,column,value\n1,a,x\n1,b,y');
  const f = (src: string, csv = 'amount,tax,first name,d1,d2\n1200,200,Ada,2024-03-10,2024-03-01\n,5,Bo,x,2024-01-01') => run('csv-formula', csv, ['out', src]).split('\n').slice(1).map((l) => l.split(',').pop());
  assert.deepEqual(f('amount - tax'), ['1000', '-5'], 'blank is 0');
  assert.deepEqual(f('IF(amount > 1000, "HIGH", "LOW")'), ['HIGH', 'LOW']);
  assert.deepEqual(f('[first name] & "!"'), ['Ada!', 'Bo!']);
  assert.deepEqual(f('ROUND(amount * 1.18, 1)'), ['1416', '0']);
  assert.deepEqual(f('DATE_DIFF(d1, d2)'), ['9', '"#ERROR ""x"" is not a date"'], 'CSV-quoted message');
  assert.deepEqual(f('IF(amount = 0, 0, tax / amount)'), ['0.1666666667', '0'], 'only the branch taken runs');
  assert.throws(() => run('csv-formula', 'a\n1', ['o', 'nope + 1']), /No column "nope"/);
  assert.throws(() => run('csv-formula', 'a\n1', ['o', 'EVAL(a)']), /Unknown function EVAL/);
  assert.throws(() => run('csv-formula', 'a\n1', ['o', 'a +']), /ends too early/);
}

// size limits: over-limit files are refused with a reason, before anything is read
{
  const { sizeError, LIMITS } = await import('./engine.ts');
  const MB = 2 ** 20;
  assert.equal(sizeError([{ name: 'a.csv', size: 50 * MB }], 0), undefined, 'exactly the limit is fine');
  assert.match(sizeError([{ name: 'a.csv', size: 50 * MB + 1 }], 0)!, /^a\.csv is 50\.0 MB, over the 50 MB limit for a file\./);
  assert.match(sizeError([{ name: 'b.XLSX', size: 16 * MB }], 0)!, /over the 15 MB limit for an Excel file/);
  assert.match(sizeError([{ name: 'c.csv', size: 40 * MB }], LIMITS.total - 30 * MB)!, /over the 200 MB limit/);
  const h = createEngine(async () => ({}));
  const r: Res[] = [];
  await h({ id: 9, type: 'add', files: [{ name: 'big.xls', buf: new ArrayBuffer(LIMITS.workbook + 1) }] }, (x) => r.push(x));
  assert.ok(r[0].type === 'error' && /15 MB limit/.test(r[0].message), 'the worker refuses it too');
}

console.log('table engine self-check ok');
