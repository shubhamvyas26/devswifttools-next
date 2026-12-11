import assert from 'node:assert/strict';
import { sidebarModel, toolsByHref, readPref, writePref, defaultOpen } from './shell.ts';

const m = sidebarModel('/tools/json-formatter');
assert.equal(m.length, 8, 'one entry per SECTIONS row');
const code = m.find((s) => s.id === 'code')!;
assert.equal(code.open, true); assert.equal(m.filter((s) => s.open).length, 1);
assert.equal(code.count, 120, 'section count excludes aliases');
const fmt = code.groups.find((g) => g.id === 'formatters')!;
assert.equal(fmt.open, true); assert.equal(fmt.href, '/tools/category/formatters');
assert.ok(fmt.tools.some((t) => t.href === '/tools/json-formatter' && t.current));
assert.ok(!fmt.tools.some((t) => t.href === '/tools/json-validator'), 'aliases left out of lists');
assert.ok(code.groups.filter((g) => !g.open).every((g) => g.tools.length === 0));
// alias page opens its group, nothing marked current in the list
const alias = sidebarModel('/tools/json-validator').find((s) => s.open)!;
assert.equal(alias.groups.find((g) => g.open)!.id, 'formatters');
// unknown routes: nothing open, no throw
assert.equal(sidebarModel('/tools/category/formatters').filter((s) => s.open).length, 0);
assert.equal(sidebarModel('/tools/not-a-tool').filter((s) => s.open).length, 0);

assert.deepEqual(toolsByHref(['/tools/nope', '/tools/json-formatter'], 5).map((t) => t.href), ['/tools/json-formatter']);

const mem = new Map<string, string>();
const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
assert.equal(readPref('sidebar', store), null);
writePref('sidebar', false, store); assert.equal(readPref('sidebar', store), false);
assert.equal(readPref('options-file', store), null, 'prefs are per pane');
const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
assert.equal(readPref('sidebar', broken), null); writePref('sidebar', true, broken); // no throw
mem.set('dst.shell.v1', '{not json'); assert.equal(readPref('sidebar', store), null);

assert.equal(defaultOpen('sidebar', 1440), true); assert.equal(defaultOpen('sidebar', 1100), false);
assert.equal(defaultOpen('options-text', 1920), false); assert.equal(defaultOpen('options-file', 1440), true);
// storage itself blocked: reading localStorage throws (cookies blocked, sandboxed iframe)
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
assert.equal(readPref('sidebar'), null); writePref('sidebar', true); // no throw
console.log('shell.ts: checks passed');
