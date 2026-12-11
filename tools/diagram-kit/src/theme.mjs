// Design tokens and node-kind inference. Mirrors the approved samples (diagram-design editorial skin).
export const C = {
  paper: '#f5f5f5', ink: '#2d3142', muted: '#4f5d75', soft: '#46506a', accent: '#bf4520',
  link: '#2e5aa8', tint: 'rgba(191,69,32,0.08)', rule: 'rgba(45,49,66,0.12)', white: '#ffffff',
}
export const F = {
  sans: "'Geist', system-ui, sans-serif",
  mono: "'Geist Mono', ui-monospace, monospace",
  serif: "'Instrument Serif', Georgia, serif",
}

// fill, stroke, dash, legend label
export const KIND = {
  focal: { fill: C.tint, stroke: C.accent, label: 'FOCUS' },
  backend: { fill: C.white, stroke: C.ink, label: 'SERVICE' },
  store: { fill: 'rgba(45,49,66,0.05)', stroke: C.muted, label: 'DATA STORE' },
  queue: { fill: 'rgba(45,49,66,0.02)', stroke: 'rgba(45,49,66,0.45)', dash: '4,3', label: 'QUEUE / STREAM' },
  external: { fill: 'rgba(45,49,66,0.03)', stroke: 'rgba(45,49,66,0.30)', label: 'EDGE / EXTERNAL' },
  input: { fill: 'rgba(79,93,117,0.10)', stroke: C.soft, label: 'CLIENT' },
  decision: { fill: C.white, stroke: C.ink, label: 'QUESTION' },
  outcome: { fill: 'rgba(45,49,66,0.04)', stroke: 'rgba(45,49,66,0.40)', label: 'OUTCOME' },
}

// [regex, tag, kind when the shape is a plain box]
const RULES = [
  [/\b(redis|memcache\w*)\b/i, 'CACHE', 'store'],
  [/\bcache\b/i, 'CACHE', 'store'],
  [/\b(postgres\w*|mysql|cassandra|dynamo\w*|mongo\w*|spanner|ledger|database|db|sqlite)\b/i, 'DB', 'store'],
  [/\b(clickhouse|warehouse|bigquery|snowflake|olap)\b/i, 'OLAP', 'store'],
  [/\b(s3|blob|object store|bucket)\b/i, 'OBJECT', 'store'],
  [/\b(kafka|kinesis|pulsar)\b/i, 'STREAM', 'queue'],
  [/\b(queue|sqs|rabbit\w*|outbox)\b/i, 'QUEUE', 'queue'],
  // "Users service" or "One app: users, orders" are not clients: user(s) only counts as the first word
  [/^(?!.*\b(service|server|module|store|db|database)\b)(users?\b|.*\b(browser|client|clients|phone|laptop|merchant|mobile)\b)/i, 'CLIENT', 'input'],
  [/\b(cdn|edge|pop)\b/i, 'EDGE', 'external'],
  [/\b(dns|anycast|geodns)\b/i, 'DNS', 'backend'],
  [/\b(load balancer|lb)\b/i, 'LB', 'backend'],
  [/\bgateway\b/i, 'GATEWAY', 'backend'],
  [/\bapi\b/i, 'API', 'backend'],
  [/\b(producer|publisher)s?\b/i, 'PRODUCER', 'backend'],
  [/\b(consumer|subscriber)s?\b/i, 'CONSUMER', 'backend'],
  [/\bpartition\b/i, 'PARTITION', 'backend'],
  [/\b(leader|follower|replica|broker|primary)\b/i, 'NODE', 'backend'],
  [/\bworkers?\b/i, 'WORKER', 'backend'],
  [/\b(service|orchestrator|adapter|server|proxy|proxies)\b/i, 'SERVICE', 'backend'],
]

/** Infer {kind, tag} from the mermaid shape and label text. */
export function infer(shape, text) {
  const hit = RULES.find(([re]) => re.test(text))
  const tag = hit ? hit[1] : ''
  if (shape === 'cyl') return { kind: 'store', tag: hit && hit[2] === 'store' ? tag : 'STORE' }
  if (shape === 'sub') return { kind: 'queue', tag: hit && hit[2] === 'queue' ? tag : 'QUEUE' }
  if (shape === 'diamond') return { kind: 'decision', tag: '' }
  if (shape === 'stadium') return { kind: 'input', tag }
  return { kind: hit ? hit[2] : 'backend', tag }
}

/** Split a label into a bold name and a mono sublabel, the way the samples read. */
export function splitLabel(raw) {
  const t = raw.replace(/[ \t]+/g, ' ').trim()
  if (t.includes('\n')) { const [a, ...b] = t.split('\n'); return { name: a.trim().replace(/:$/, ''), sub: b.map((x) => x.trim()).filter(Boolean).join(' · ') } }
  let m = t.match(/^([^:]{2,32}):\s+(.+)$/)
  if (m) return { name: m[1], sub: m[2] }
  m = t.match(/^(.{2,40}?)\s+\(([^()]+)\)$/)
  if (m) return { name: m[1], sub: m[2] }
  m = t.match(/^([^;]{2,40});\s+(.+)$/)
  if (m) return { name: m[1], sub: m[2] }
  m = t.match(/^([^,]{2,40}),\s+(.+)$/)
  if (m && (m[1].split(' ').length <= 3 || (t.length > 40 && m[1].split(' ').length <= 6))) return { name: m[1], sub: m[2] }
  return { name: t, sub: '' }
}
