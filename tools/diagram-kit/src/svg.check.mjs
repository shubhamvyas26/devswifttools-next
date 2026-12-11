// Self-check: node src/svg.check.mjs  (new renders are legible: no tiny text, sans sublabels, watermark)
import assert from 'node:assert/strict'
import { convert } from './cli.mjs'

const flow = await convert(`%% @title: Check\nflowchart LR\n  C[Browser: sends GET] -->|request| E[CDN edge: caches pages]\n  subgraph S[Storage]\n    D[(Postgres: rows)]\n  end\n  E --> D`, 'check-flow')
const seq = await convert(`sequenceDiagram\n  A->>B: hello\n  alt ok\n    B-->>A: 200\n  else fail\n    B-->>A: 500\n  end`, 'check-seq')
for (const svg of [flow, seq]) {
  assert.match(svg, />devswifttools\.com</, 'watermark')
  const sizes = [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => +m[1])
  assert.ok(Math.min(...sizes) >= 9, `smallest text ${Math.min(...sizes)}px`)
}
assert.match(flow, /font-family="'Geist', system-ui, sans-serif" font-weight="400">caches pages</, 'sublabel in sans')
assert.match(flow, /sans-serif" font-weight="400"[^>]*>REQUEST</, 'edge label present')
assert.doesNotMatch(flow, /Geist Mono'[^>]*>REQUEST</, 'edge label not mono')
console.log('svg.check ok')
