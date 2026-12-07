// Flowchart / graph / state diagrams: ELK layered layout with orthogonal routing, drawn with svg.mjs primitives.
import ELK from 'elkjs/lib/elk.bundled.js'
import { C, KIND, infer, splitLabel } from './theme.mjs'
import { Canvas, sizeNode, drawNode, sizeLabel, drawLabel, roundedPath, edgePath, drawZone, legendBlock, titleBlock, callout, swatch } from './svg.mjs'

const elk = new ELK()
// keep the author's node order (root only: ELK rejects these on nested groups under INCLUDE_CHILDREN)
const ORDER = { 'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.layered.crossingMinimization.forceNodeModelOrder': 'true', 'elk.layered.considerModelOrder.components': 'MODEL_ORDER' }
const DIR = { LR: 'RIGHT', RL: 'LEFT', TD: 'DOWN', TB: 'DOWN', BT: 'UP' }

export async function renderFlow(d) {
  const { dir } = d
  // ---- nodes: label split, kind/tag inference, directive overrides
  const treeMode = d.nodes.some((n) => n.shape === 'diamond')
  if (dir.direction) d.direction = dir.direction
  const nodes = d.nodes.map((n) => {
    const o = dir.node[n.id] ?? {}
    const base = n.shape === 'diamond' ? { name: n.label, sub: '' } : splitLabel(n.label)
    // decision trees: boxes are answers, not infrastructure, so skip keyword kinds
    const inf = d.isState || (treeMode && n.shape !== 'cyl' && n.shape !== 'sub') ? { kind: n.shape === 'diamond' ? 'decision' : 'backend', tag: '' } : infer(n.shape, n.label)
    return { ...n, name: o.name ?? base.name, sub: o.sub ?? base.sub, kind: o.kind ?? inf.kind, tag: o.tag ?? inf.tag, focal: false }
  })
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const hasDecision = nodes.some((n) => n.kind === 'decision')
  if (hasDecision) {
    const outs = new Set(d.edges.map((e) => e.from))
    for (const n of nodes) if (!outs.has(n.id) && n.kind === 'backend' && !n.tag && !(dir.node[n.id]?.kind)) n.kind = 'outcome'
  }
  const focal = dir.focal
  for (const id of focal.slice(0, 2)) if (byId[id]) byId[id].focal = true
  nodes.forEach(sizeNode)

  // ---- edges
  const hot = new Set(dir.hot.map((h) => h.replace(/\s/g, '')))
  const upper = d.edges.every((e) => !e.label || /^[A-Za-z ,'-]{1,30}$/.test(e.label.trim()))
  const edges = d.edges.map((e, i) => {
    let style = e.style === 'thick' ? 'hot' : e.style === 'dashed' ? 'dashed' : 'solid'
    if (hot.has(`${e.from}>${e.to}`)) style = 'hot'
    else if (style === 'solid' && !treeMode && !d.isState && byId[e.from]?.kind === 'input') style = 'link'
    return { ...e, id: `e${i}`, style, L: e.label ? sizeLabel(e.label, 168, upper) : null }
  })

  // ---- groups: subgraphs + @zone directives
  const groups = [...d.groups, ...dir.zone.map((z, i) => ({ id: `zone${i}`, title: z.title, members: z.ids }))]
  const parentOf = {}
  for (const g of groups) for (const m of g.members) parentOf[m] = g.id
  for (const g of groups) if (g.parent) parentOf[g.id] = g.parent
  // %% @col: C=0, E=1, R=2  pins nodes to layers when the automatic layering reads badly
  const cols = Object.fromEntries((dir.col ?? '').split(',').map((s) => s.split('=').map((x) => x.trim())).filter((a) => a.length === 2).map(([k, v]) => [k, Number(v)]))
  const ports = {}
  edges.forEach((e) => { (ports[e.from] ??= []).push(`${e.id}_s`); (ports[e.to] ??= []).push(`${e.id}_t`) })
  const elkNode = (n) => ({
    id: n.id, width: n.w, height: n.h,
    layoutOptions: { ...(cols[n.id] !== undefined ? { 'elk.partitioning.partition': String(cols[n.id]) } : {}), 'elk.portConstraints': 'FREE', 'elk.nodeSize.constraints': 'PORTS MINIMUM_SIZE', 'elk.nodeSize.minimum': `(${n.w},${n.h})`, 'elk.portAlignment.default': 'CENTER' },
    ports: (ports[n.id] ?? []).map((id) => ({ id, width: 0, height: 0 })),
  })
  const elkEdge = (e) => ({ id: e.id, sources: [byId[e.from] ? `${e.id}_s` : e.from], targets: [byId[e.to] ? `${e.id}_t` : e.to], labels: e.L ? [{ text: e.label, width: e.L.w, height: e.L.h }] : [] })
  // INCLUDE_CHILDREN ignores source order inside groups (siblings come out shuffled), so lay each group out
  // on its own whenever no edge crosses a group boundary; only then can every level keep the author's order.
  const separate = groups.length > 0 && edges.every((e) => (parentOf[e.from] ?? null) === (parentOf[e.to] ?? null))
  const base = (direction) => ({
    'elk.algorithm': 'layered',
    'elk.direction': direction,
    'elk.edgeRouting': 'ORTHOGONAL',
    'elk.spacing.nodeNode': '40',
    'elk.layered.spacing.nodeNodeBetweenLayers': '64',
    'elk.spacing.edgeNode': '24',
    'elk.spacing.edgeEdge': '16',
    'elk.layered.spacing.edgeNodeBetweenLayers': '24',
    'elk.layered.spacing.edgeEdgeBetweenLayers': '16',
    'elk.spacing.edgeLabel': '6',
    'elk.spacing.labelNode': '10',
    'elk.edgeLabels.placement': 'CENTER',
    'elk.layered.edgeLabels.sideSelection': 'SMART_UP',
    'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
    'elk.layered.thoroughness': '30',
    'elk.spacing.portPort': '16',
    ...ORDER,
    ...(Object.keys(cols).length ? { 'elk.partitioning.activate': 'true' } : {}),
  })
  const childrenOf = (pid, direction) => [
    ...nodes.filter((n) => (parentOf[n.id] ?? null) === pid).map(elkNode),
    ...groups.filter((g) => (parentOf[g.id] ?? null) === pid).map((g) => ({
      id: g.id,
      layoutOptions: { ...(separate ? base(direction) : {}), 'elk.padding': '[top=40,left=20,bottom=20,right=20]', 'elk.spacing.portPort': '16' },
      children: childrenOf(g.id, direction),
      edges: separate ? edges.filter((e) => (parentOf[e.from] ?? null) === g.id).map(elkEdge) : [],
    })),
  ]
  const build = (direction) => ({
    id: 'root',
    layoutOptions: { ...base(direction), 'elk.hierarchyHandling': separate ? 'SEPARATE_CHILDREN' : 'INCLUDE_CHILDREN', 'elk.json.edgeCoords': 'ROOT', 'elk.json.shapeCoords': 'ROOT' },
    children: childrenOf(null, direction),
    edges: (separate ? edges.filter((e) => !parentOf[e.from]) : edges).map(elkEdge),
  })
  // Lessons show diagrams in a ~820px column (src/app/site.css .read .prose .figure-img): unless @direction pins it, also try the other axis and keep
  // whichever stays most legible (least scaled down) without becoming a very tall strip.
  const first = DIR[d.direction] ?? 'DOWN'
  let out = await elk.layout(build(first))
  if (!dir.direction && (out.width > 1100 || out.height > 1300)) {
    const alt = await elk.layout(build(first === 'RIGHT' || first === 'LEFT' ? 'DOWN' : 'RIGHT'))
    const score = (o) => Math.min(1, 820 / o.width) - (o.height * Math.min(1, 820 / o.width) > 1100 ? 0.3 : 0)
    if (score(alt) > score(out) + 0.05) out = alt
  }

  // ---- draw
  const cv = new Canvas()
  const walk = (n) => {
    for (const c of n.children ?? []) {
      if (byId[c.id]) Object.assign(byId[c.id], { x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.width), h: Math.round(c.height) })
      else { const g = groups.find((gg) => gg.id === c.id); drawZone(cv, Math.round(c.x), Math.round(c.y), Math.round(c.width), Math.round(c.height), g.title) }
      walk(c)
    }
  }
  walk(out)
  const laid = {}
  const collect = (n) => { for (const e of n.edges ?? []) laid[e.id] = e; (n.children ?? []).forEach(collect) }
  collect(out)
  for (const e of edges) {
    const le = laid[e.id]
    for (const s of le.sections ?? []) {
      const pts = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint]
      edgePath(cv, roundedPath(pts), e.style, { head: e.head, both: e.both, layer: e.style === 'hot' ? 'hot' : 'edges' })
      pts.forEach((p) => cv.grow(p.x, p.y))
    }
    const lab = le.labels?.[0]
    if (e.L && lab) drawLabel(cv, lab.x, lab.y, e.L, e.style === 'hot' ? C.accent : e.style === 'link' ? C.link : C.soft)
  }
  nodes.forEach((n) => drawNode(cv, n))

  // ---- title, note, legend
  const [bx0, by0, bx1, by1] = cv.box
  const width = Math.max(bx1 - bx0, 560)
  if (dir.title || dir.eyebrow) {
    const hgt = (dir.eyebrow ? 22 : 0) + (dir.title ? 40 : 0)
    titleBlock(cv, bx0, by0 - hgt - 20, dir.eyebrow, dir.title)
  }
  let y = by1 + 20
  if (dir.note) y = callout(cv, bx0, y, dir.note, Math.min(width, 640)) + 8
  if (dir.legend) {
    const items = legendItems(nodes, edges, d.isState, treeMode)
    if (items.length >= 2) legendBlock(cv, items, bx0, y + 8, width)
  }
  return cv
}

function legendItems(nodes, edges, isState, treeMode) {
  const items = []
  if (nodes.some((n) => n.focal)) items.push([swatch.kind('focal'), 'FOCUS'])
  const order = ['input', 'external', 'backend', 'store', 'queue', 'decision', 'outcome']
  for (const k of order) if (nodes.some((n) => !n.focal && n.kind === k)) items.push([swatch.kind(k), isState && k === 'backend' ? 'STATE' : treeMode && k === 'input' ? 'START' : treeMode && k === 'backend' ? 'STEP' : KIND[k].label])
  if (edges.some((e) => e.style === 'hot')) items.push([swatch.line('hot'), 'KEY PATH'])
  if (edges.some((e) => e.style === 'link')) items.push([swatch.line('link'), 'REQUEST'])
  if (edges.some((e) => e.style === 'dashed')) items.push([swatch.line('dashed'), 'ASYNC / OPTIONAL'])
  return items.length > 2 ? items : []
}
