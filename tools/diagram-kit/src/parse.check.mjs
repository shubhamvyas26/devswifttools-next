// Self-check: node src/parse.check.mjs  (asserts on parser + label splitting; exits non-zero on failure)
import assert from 'node:assert/strict'
import { parse } from './parse.mjs'
import { splitLabel } from './theme.mjs'

const f = parse(`%% @focal: R\n%% @node: R | sub: hot | tag: X\nflowchart LR\n  C[Browser] -->|GET /x| E[CDN edge]\n  E -.-> R[(Redis: cache)]\n  A & B --> C\n  subgraph S[Storage]\n    D[(DB)]\n  end`)
assert.equal(f.type, 'flow'); assert.equal(f.direction, 'LR')
assert.deepEqual(f.dir.focal, ['R']); assert.equal(f.dir.node.R.sub, 'hot')
assert.equal(f.edges[0].label, 'GET /x'); assert.equal(f.edges[1].style, 'dashed')
assert.equal(f.nodes.find((n) => n.id === 'R').shape, 'cyl')
assert.equal(f.edges.filter((e) => e.to === 'C').length, 2, '& fans out')
assert.deepEqual(f.groups[0].members, ['D'])

const s = parse(`sequenceDiagram\n  participant A as Phone (iOS)\n  A->>B: hi\n  alt ok\n    B-->>A: 200\n  else fail\n    B-)A: retry later\n  end\n  Note over A,B: done`)
assert.equal(s.parts.length, 2); assert.equal(s.items[1].branches.length, 2)
assert.equal(s.items[1].branches[1].items[0].async, true); assert.equal(s.items[2].type, 'note')

const st = parse(`stateDiagram-v2\n  [*] --> SlowStart: new\n  SlowStart --> [*]`)
assert.equal(st.nodes[0].shape, 'start'); assert.equal(st.nodes.at(-1).shape, 'end'); assert.equal(st.nodes[1].label, 'Slow Start')

assert.deepEqual(splitLabel('Redis: code to URL'), { name: 'Redis', sub: 'code to URL' })
assert.deepEqual(splitLabel('Presence (Redis)'), { name: 'Presence', sub: 'Redis' })
assert.deepEqual(splitLabel('PostgreSQL, sharded by code'), { name: 'PostgreSQL', sub: 'sharded by code' })
assert.deepEqual(splitLabel('Gateway 1'), { name: 'Gateway 1', sub: '' })
{ const d = parse('flowchart TB\n  q["nums[3]: 1012"] --> b[x]'); assert.equal(d.nodes[0].label, 'nums[3]: 1012') }
console.log('parse.check: ok')
