// Parses the subset of Mermaid the Learn diagrams use (flowchart/graph, sequenceDiagram, stateDiagram-v2)
// plus `%% @key: value` directives, which Mermaid treats as comments.
//
// Directives (all optional):
//   %% @title: URL shortener: read and write paths
//   %% @eyebrow: High-level design · Case study
//   %% @focal: R, DB                 node / participant ids drawn in accent (max 2)
//   %% @node: R | sub: code → long URL | tag: HOT PATH | kind: store | name: Redirect service
//   %% @zone: STORAGE: RC, DB, CH    group nodes in a labelled zone (flowchart only)
//   %% @hot: C>E, E>R                accent edges (flowchart/state) or message numbers "3, 5" (sequence)
//   %% @note: italic callout under the diagram
//   %% @legend: off                  @numbers: off (sequence step badges)

const unq = (s) => s.replace(/^"(.*)"$/s, '$1').replace(/#quot;/g, '"').replace(/#lt;/g, '<').replace(/#gt;/g, '>')
  .replace(/<br\s*\/?>/gi, '\n').replace(/&amp;/g, '&')

function directives(lines) {
  const d = { node: {}, zone: [], focal: [], hot: [], legend: true, numbers: true }
  for (const l of lines) {
    const m = l.match(/^\s*%%\s*@(\w+)\s*:?\s*(.*)$/)
    if (!m) continue
    const [, k, v] = m
    if (k === 'node') {
      const [id, ...parts] = v.split(/(?<!\\)\|/).map((s) => s.trim().replace(/\\\|/g, '|')) // \| is a literal pipe
      const o = (d.node[id] ??= {})
      for (const p of parts) { const i = p.indexOf(':'); o[p.slice(0, i).trim()] = p.slice(i + 1).trim() }
    } else if (k === 'zone') {
      const i = v.lastIndexOf(':')
      d.zone.push({ title: v.slice(0, i).trim(), ids: v.slice(i + 1).split(',').map((s) => s.trim()).filter(Boolean) })
    } else if (k === 'focal' || k === 'hot') d[k] = v.split(',').map((s) => s.trim()).filter(Boolean)
    else if (k === 'legend' || k === 'numbers') d[k] = v.trim() !== 'off'
    else d[k] = v.trim()
  }
  return d
}

export function parse(src) {
  const lines = src.replace(/\r/g, '').split('\n')
  const dir = directives(lines)
  const body = lines.filter((l) => l.trim() && !/^\s*%%/.test(l))
  const head = body[0].trim()
  if (/^sequenceDiagram/.test(head)) return { type: 'sequence', dir, ...sequence(body.slice(1)) }
  if (/^stateDiagram/.test(head)) return { type: 'flow', dir, ...state(body.slice(1)) }
  if (/^(flowchart|graph)\b/.test(head)) return { type: 'flow', dir, ...flowchart(body) }
  throw new Error(`unsupported diagram type: ${head.split(/\s/)[0]}`)
}

// ---------------------------------------------------------------- flowchart
const SHAPES = [ // order matters: longest delimiters first
  ['[(', ')]', 'cyl'], ['((', '))', 'circle'], ['[[', ']]', 'sub'], ['([', '])', 'stadium'], ['{{', '}}', 'hex'],
  ['[/', '/]', 'para'], ['[\\', '\\]', 'para'], ['[/', '\\]', 'para'], ['[', ']', 'rect'], ['(', ')', 'round'],
  ['{', '}', 'diamond'], ['>', ']', 'flag'],
]
const EDGE = /^\s*(<)?(?:(-{2,}|={2,}|-\.+-)(>|x|o)?|(--|==|-\.)\s+(.+?)\s+(-{2,}|={2,}|\.-+)(>|x|o)?)\s*(?:\|([^|]*)\|)?\s*/

function readNode(s, nodes, order) {
  const m = s.match(/^\s*([A-Za-z0-9_][\w.-]*)/)
  if (!m) throw new Error(`cannot read node at: ${s}`)
  let id = m[1]; let rest = s.slice(m[0].length); let label = null; let shape = 'rect'
  for (const [open, close, sh] of SHAPES) {
    if (!rest.startsWith(open)) continue
    // a quoted label may contain the closing delimiter, e.g. ["nums[3]: 1012"]
    const q = rest.slice(open.length).match(/^\s*"[^"]*"\s*/)
    const end = rest.indexOf(close, open.length + (q ? q[0].length : 0))
    if (end < 0) continue
    label = unq(rest.slice(open.length, end).trim()); shape = sh; rest = rest.slice(end + close.length)
    break
  }
  rest = rest.replace(/^:::[\w-]+/, '')
  if (!nodes[id]) { nodes[id] = { id, label: id, shape: 'rect' }; order.push(id) }
  if (label !== null) Object.assign(nodes[id], { label, shape })
  return { id, rest }
}

function flowchart(body) {
  const nodes = {}; const order = []; const edges = []; const groups = []; const stack = []
  const dirm = body[0].match(/\b(LR|RL|TD|TB|BT)\b/)
  const direction = dirm ? dirm[1] : 'TD'
  for (const raw of body.slice(1)) {
    const line = raw.trim().replace(/;$/, '')
    if (/^(style|classDef|class|linkStyle|click)\s/.test(line) || /^direction\s/.test(line)) continue
    const sg = line.match(/^subgraph\s+(.*)$/)
    if (sg) {
      const t = sg[1].trim(); const mm = t.match(/^([\w-]+)\s*\[(.*)\]$/)
      const g = { id: mm ? mm[1] : t.replace(/\W+/g, '_'), title: unq(mm ? mm[2] : t), members: [], parent: stack.at(-1)?.id }
      groups.push(g); stack.push(g); continue
    }
    if (line === 'end') { stack.pop(); continue }
    // chain: A[..] & B --> C -->|x| D
    let rest = line; let prev = null
    while (rest.length) {
      const ids = []
      for (;;) {
        const r = readNode(rest, nodes, order); ids.push(r.id); rest = r.rest
        const amp = rest.match(/^\s*&\s*/); if (!amp) break; rest = rest.slice(amp[0].length)
      }
      for (const id of ids) if (stack.length && !groups.some((g) => g.members.includes(id))) stack.at(-1).members.push(id)
      if (prev) for (const a of prev.ids) for (const b of ids) edges.push({ from: a, to: b, ...prev.edge })
      const e = rest.match(EDGE)
      if (!e || !rest.trim()) break
      rest = rest.slice(e[0].length)
      const line2 = e[2] || e[6] || '--'; const head = e[3] || e[7]
      const style = line2.startsWith('=') ? 'thick' : line2.includes('.') ? 'dashed' : 'solid'
      prev = { ids, edge: { label: unq((e[8] ?? e[5] ?? '').trim()), style, head: head === '>' ? 'arrow' : head === 'x' ? 'cross' : head === 'o' ? 'circle' : 'none', both: !!e[1] } }
    }
  }
  // a subgraph id used as an edge endpoint is a group, not a node
  for (const g of groups) { if (nodes[g.id] && nodes[g.id].label === g.id) { delete nodes[g.id]; order.splice(order.indexOf(g.id), 1) } }
  return { direction, nodes: order.map((id) => nodes[id]).filter(Boolean), edges, groups }
}

// ---------------------------------------------------------------- state diagram
function state(body) {
  const nodes = {}; const order = []; const edges = []
  let direction = 'TD'
  const add = (id, label) => { if (!nodes[id]) { nodes[id] = { id, label: label ?? id, shape: 'round' }; order.push(id) } else if (label) nodes[id].label = label }
  for (const raw of body) {
    const l = raw.trim()
    const dm = l.match(/^direction\s+(LR|TB|TD|RL|BT)/); if (dm) { direction = dm[1]; continue }
    const sm = l.match(/^state\s+"(.+)"\s+as\s+(\w+)/); if (sm) { add(sm[2], sm[1]); continue }
    const dsc = l.match(/^(\w+)\s*:\s*(.+)$/); if (dsc && !l.includes('-->')) { add(dsc[1], dsc[2]); continue }
    const t = l.match(/^(\[\*\]|\w+)\s*-->\s*(\[\*\]|\w+)\s*(?::\s*(.+))?$/)
    if (!t) continue
    const from = t[1] === '[*]' ? '__start' : t[1]; const to = t[2] === '[*]' ? '__end' : t[2]
    for (const id of [from, to]) {
      if (id === '__start') { if (!nodes[id]) { nodes[id] = { id, label: '', shape: 'start' }; order.push(id) } } else if (id === '__end') { if (!nodes[id]) { nodes[id] = { id, label: '', shape: 'end' }; order.push(id) } } else add(id)
    }
    edges.push({ from, to, label: t[3] ? unq(t[3]) : '', style: 'solid', head: 'arrow' })
  }
  for (const n of Object.values(nodes)) if (n.shape === 'round') n.label = n.label.replace(/([a-z])([A-Z])/g, '$1 $2')
  return { direction, nodes: order.map((id) => nodes[id]), edges, groups: [], isState: true }
}

// ---------------------------------------------------------------- sequence
function sequence(body) {
  const parts = []; const pmap = {}; const items = []; const stack = []
  const part = (id, label, actor) => { if (!pmap[id]) { pmap[id] = { id, label: label ?? id, actor: !!actor }; parts.push(pmap[id]) } return pmap[id] }
  for (const raw of body) {
    const l = raw.trim()
    let m
    if ((m = l.match(/^(participant|actor)\s+(\S+?)(?:\s+as\s+(.+))?$/))) { part(m[2], m[3] ? unq(m[3]) : m[2], m[1] === 'actor'); continue }
    if (/^(autonumber|activate|deactivate|box|title)\b/.test(l) || l === 'end' && !stack.length) continue
    if ((m = l.match(/^(alt|opt|loop|par|critical|break|rect)\b\s*(.*)$/))) {
      const f = { type: 'frame', op: m[1], branches: [{ guard: m[1] === 'rect' ? '' : m[2].trim(), items: [] }] }
      ;(stack.at(-1)?.branches.at(-1).items ?? items).push(f); stack.push(f); continue
    }
    if ((m = l.match(/^(else|and|option)\b\s*(.*)$/)) && stack.length) { stack.at(-1).branches.push({ guard: m[2].trim(), items: [] }); continue }
    if (l === 'end') { stack.pop(); continue }
    const into = stack.at(-1)?.branches.at(-1).items ?? items
    if ((m = l.match(/^Note\s+(over|left of|right of)\s+([^:]+):\s*(.+)$/i))) {
      const ids = m[2].split(',').map((s) => s.trim()); ids.forEach((id) => part(id))
      into.push({ type: 'note', pos: m[1].toLowerCase(), ids, text: unq(m[3]) }); continue
    }
    if ((m = l.match(/^([^\s\-<>+]+?)\s*(-->>|->>|-->|->|--x|-x|--\)|-\))\s*([+-]?)([^\s:+-][^:]*?)\s*:\s*(.*)$/))) {
      const from = part(m[1].trim()).id; const to = part(m[4].trim()).id
      const op = m[2]
      into.push({ type: 'msg', from, to, text: unq(m[5].trim()), dashed: op.startsWith('--'), async: op.endsWith(')'), cross: op.endsWith('x'), head: op.includes('>>') || op.endsWith(')') || op.endsWith('x') || op === '->' || op === '-->' })
    }
  }
  return { parts, items }
}
