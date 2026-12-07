// Self-check: node --experimental-strip-types src/lib/diff/csv.check.ts
import assert from 'node:assert';
import { diffCsv, parseCsv, sniffDelimiter } from './csv.ts';
import { DEFAULT_OPTS as O } from './types.ts';

assert.equal(parseCsv('a,b\n"x, y\nz",2', ',')[1][0], 'x, y\nz'); // quotedNewline
assert.deepEqual(parseCsv('a,"say ""hi"""\r\n1,2', ','), [['a', 'say "hi"'], ['1', '2']]);
assert.equal(sniffDelimiter('a;b;c\n1;2;3'), ';');
assert.equal(sniffDelimiter('hello there\nhow are you'), null);
{ // columnsReordered
  const r = diffCsv('id,name,age\n1,Ann,30', 'id,age,name\n1,30,Ann', O);
  assert.ok(r.csv.rows.every((x) => x.kind === 'same'));
  assert.deepEqual(r.stats, { changed: 0, added: 0, removed: 0, moved: 0 });
}
{ // keyedRows
  const r = diffCsv('id,name\n1,Ann\n2,Bob', 'id,name\n2,Rob\n1,Ann', O);
  assert.equal(r.csv.key, 'id');
  const ch = r.csv.rows.filter((x) => x.kind === 'changed');
  assert.equal(ch.length, 1);
  assert.equal(ch[0].key, '2');
}
{ // addedColumn
  const r = diffCsv('id,name\n1,Ann', 'id,name,email\n1,Ann,a@x.io', O);
  assert.equal(r.csv.columns.find((c) => c.name === 'email')?.status, 'added');
}
{ // no key: row order, added row
  const r = diffCsv('a,b\n1,1\n1,1', 'a,b\n1,1\n1,1\n2,2', O);
  assert.equal(r.csv.key, null);
  assert.equal(r.stats.added, 1);
}
console.log('csv ok');
