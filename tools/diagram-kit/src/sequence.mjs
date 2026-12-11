// Sequence diagrams: deterministic layout (actors in columns, time flows down), numbered steps,
// italic-serif notes, alt/opt/loop frames with guard tabs.
import { C, KIND, infer, splitLabel } from './theme.mjs'
import { measure, wrap } from './fonts.mjs'
import { Canvas, sizeNode, drawNode, sizeLabel, drawLabel, edgePath, legendBlock, titleBlock, callout, swatch, T } from './svg.mjs'

const LABEL_MAX = 220; const NOTE_MAX = 300

export async function renderSequence(d) {
  const { dir } = d
  const parts = d.parts.map((p) => {
    const o = dir.node[p.id] ?? {}
    const base = splitLabel(p.label); const inf = infer('rect', p.label)
    return { ...p, name: o.name ?? base.name, sub: o.sub ?? base.sub, kind: o.kind ?? (p.actor ? 'input' : inf.kind), tag: o.tag ?? inf.tag, focal: dir.focal.includes(p.id) }
  })
  parts.forEach(sizeNode)
  const H = Math.max(...parts.map((p) => p.h)); parts.forEach((p) => { p.h = H })
  const idx = Object.fromEntries(parts.map((p, i) => [p.id, i]))

  // ---- flatten messages, size labels, number them
  const msgs = []; let num = 0
  const visit = (items) => { for (const it of items) { if (it.type === 'msg') { it.n = ++num; it.L = sizeLabel(it.text, LABEL_MAX); msgs.push(it) } else if (it.type === 'frame') it.branches.forEach((b) => visit(b.items)) } }
  visit(d.items)
  const hot = new Set(dir.hot.map(Number))
  const upper = msgs.every((m) => /^[A-Za-z ,'-]{1,30}$/.test(m.text.trim()))
  msgs.forEach((m) => { m.L = sizeLabel(m.text, LABEL_MAX, upper) })

  // ---- horizontal positions: satisfy every label's span
  const gaps = parts.slice(1).map((p, i) => (parts[i].w + p.w) / 2 + 40)
  const need = []
  for (const m of msgs) {
    const a = idx[m.from]; const b = idx[m.to]
    if (a === b) { if (a < parts.length - 1) need.push([a, a + 1, m.L.w + 64]) } else need.push([Math.min(a, b), Math.max(a, b), m.L.w + 64])
  }
  need.sort((p, q) => (p[1] - p[0]) - (q[1] - q[0]))
  for (const [a, b, w] of need) {
    const have = gaps.slice(a, b).reduce((s, g) => s + g, 0)
    if (have < w) for (let i = a; i < b; i++) gaps[i] += (w - have) / (b - a)
  }
  const cx = [parts[0].w / 2]
  gaps.forEach((g, i) => cx.push(Math.round(cx[i] + g)))

  const cv = new Canvas()
  parts.forEach((p, i) => Object.assign(p, { x: Math.round(cx[i] - p.w / 2), y: 0 }))
  let y = H + 30
  const frames = []

  const involved = (items, acc = new Set()) => {
    for (const it of items) {
      if (it.type === 'msg') { acc.add(idx[it.from]); acc.add(idx[it.to]) } else if (it.type === 'note') { it.ids.forEach((id) => acc.add(idx[id])) } else { it.branches.forEach((b) => involved(b.items, acc)) }
    }
    return acc
  }

  const draw = (items, depth) => {
    for (const it of items) {
      if (it.type === 'msg') {
        const a = idx[it.from]; const b = idx[it.to]
        const style = hot.has(it.n) ? 'hot' : it.dashed || it.async ? 'dashed' : 'solid'
        const head = it.cross ? 'cross' : it.async ? 'open' : it.head ? 'arrow' : 'none'
        const col = style === 'hot' ? C.accent : C.soft
        if (a === b) {
          y += 6
          const x = cx[a]
          edgePath(cv, `M${x + (dir.numbers ? 8 : 0)},${y} H${x + 34} Q${x + 42},${y} ${x + 42},${y + 8} V${y + 14} Q${x + 42},${y + 22} ${x + 34},${y + 22} H${x + 3}`, style, { head, layer: style === 'hot' ? 'hot' : 'edges' })
          drawLabel(cv, x + 52, y + 11 - it.L.h / 2, it.L, col)
          badge(cv, x, y, it.n, style === 'hot', dir.numbers)
          y += Math.max(36, it.L.h + 18)
        } else {
          y += it.L.h + 8
          const dirn = b > a ? 1 : -1
          const x1 = cx[a] + (dir.numbers ? dirn * 8 : 0); const x2 = cx[b] - dirn * 2
          edgePath(cv, `M${x1},${y} H${x2}`, style, { head, layer: style === 'hot' ? 'hot' : 'edges' })
          const mid = (cx[a] + cx[b]) / 2
          drawLabel(cv, mid - it.L.w / 2, y - 7 - it.L.h, it.L, col)
          badge(cv, cx[a], y, it.n, style === 'hot', dir.numbers)
          y += 22
        }
      } else if (it.type === 'note') {
        const ids = it.ids.map((id) => idx[id]); const lo = Math.min(...ids); const hi = Math.max(...ids)
        let x0; let x1
        if (it.pos === 'over') { x0 = cx[lo] - (lo === hi ? 0 : 56); x1 = cx[hi] + (lo === hi ? 0 : 56) } else if (it.pos === 'right of') { x0 = cx[lo] + 16; x1 = x0 } else { x1 = cx[lo] - 16; x0 = x1 }
        const span = Math.max(x1 - x0, Math.min(NOTE_MAX, measure(it.text, 'sans400', 13.5) + 32))
        const lines = wrap(it.text, 'sans400', 13.5, span - 30) // 2px slack: a note sized to its own width must not wrap
        const w = Math.max(...lines.map((l) => measure(l, 'sans400', 13.5))) + 32
        const W = Math.max(w, x1 - x0)
        const left = it.pos === 'right of' ? x0 : it.pos === 'left of' ? x1 - W : (x0 + x1) / 2 - W / 2
        y += 8
        const h = lines.length * 19 + 16
        cv.add('nodes', `<rect x="${left}" y="${y}" width="${W}" height="${h}" rx="4" fill="${C.paper}"/><rect x="${left}" y="${y}" width="${W}" height="${h}" rx="4" fill="rgba(79,93,117,0.07)" stroke="rgba(45,49,66,0.16)" stroke-width="0.8"/><rect x="${left}" y="${y}" width="3" height="${h}" fill="${C.muted}" opacity="0.5"/>`)
        lines.forEach((l, i) => cv.text('nodes', left + W / 2, y + 22 + i * 19, l, { face: 'sans400', size: 13.5, fill: C.muted, anchor: 'middle' }))
        cv.grow(left, y, W, h)
        y += h + 14
      } else {
        const ids = [...involved([it])]
        const pad = 64 - depth * 12
        const fx = Math.min(...ids.map((i) => cx[i])) - pad; const fx2 = Math.max(...ids.map((i) => cx[i])) + pad
        y += 6
        const top = y; const divs = []
        it.branches.forEach((br, bi) => {
          if (bi > 0) { y += 4; divs.push({ y, guard: br.guard }); y += 6 }
          y += 26
          draw(br.items, depth + 1)
        })
        y += 6
        frames.push({ op: it.op, x: fx, w: fx2 - fx, top, bottom: y, guard: it.branches[0].guard, divs })
        y += 12
      }
    }
  }
  draw(d.items, 0)

  // frames behind everything
  for (const f of frames) {
    cv.add('zones', `<rect x="${f.x}" y="${f.top}" width="${f.w}" height="${f.bottom - f.top}" rx="4" fill="rgba(45,49,66,0.025)" stroke="rgba(45,49,66,0.22)" stroke-width="1"/>`)
    const op = f.op.toUpperCase(); const tw = measure(op, 'mono500', T.zone, 1) + 16
    cv.add('zones', `<rect x="${f.x}" y="${f.top}" width="${tw}" height="18" rx="2" fill="${C.paper}" stroke="rgba(45,49,66,0.22)" stroke-width="1"/>`)
    cv.text('zones', f.x + tw / 2, f.top + 12.8, op, { face: 'mono500', size: T.zone, fill: C.muted, anchor: 'middle', spacing: 1 })
    if (f.guard) cv.text('zones', f.x + tw + 10, f.top + 12, `[${f.guard}]`, { face: 'sans400', size: T.label, fill: C.muted })
    for (const dv of f.divs) {
      cv.add('zones', `<line x1="${f.x + 8}" y1="${dv.y}" x2="${f.x + f.w - 8}" y2="${dv.y}" stroke="rgba(45,49,66,0.22)" stroke-width="1" stroke-dasharray="4,3"/>`)
      cv.text('zones', f.x + 12, dv.y + 14, `[${dv.guard || 'else'}]`, { face: 'sans400', size: T.label, fill: C.muted })
    }
    cv.grow(f.x, f.top, f.w, f.bottom - f.top)
  }
  // lifelines
  const end = y + 8
  parts.forEach((p, i) => cv.add('zones', `<line x1="${cx[i]}" y1="${H}" x2="${cx[i]}" y2="${end}" stroke="rgba(45,49,66,0.28)" stroke-width="1" stroke-dasharray="3,4"/><line x1="${cx[i] - 6}" y1="${end}" x2="${cx[i] + 6}" y2="${end}" stroke="rgba(45,49,66,0.35)" stroke-width="1"/>`))
  cv.grow(0, end)
  parts.forEach((p) => drawNode(cv, p))

  const [bx0, by0, bx1, by1] = cv.box
  const width = Math.max(bx1 - bx0, 560)
  if (dir.title || dir.eyebrow) titleBlock(cv, bx0, by0 - (dir.eyebrow ? 22 : 0) - (dir.title ? 40 : 0) - 20, dir.eyebrow, dir.title)
  let yy = by1 + 20
  if (dir.note) yy = callout(cv, bx0, yy, dir.note, Math.min(width, 640)) + 8
  if (dir.legend) {
    const items = []
    if (parts.some((p) => p.focal)) items.push([swatch.kind('focal'), 'FOCUS'])
    for (const k of ['input', 'external', 'backend', 'store', 'queue']) if (parts.some((p) => !p.focal && p.kind === k)) items.push([swatch.kind(k), KIND[k].label])
    if (msgs.some((m) => !m.dashed && !m.async && !hot.has(m.n))) items.push([swatch.line('solid'), 'CALL'])
    if (msgs.some((m) => m.dashed || m.async)) items.push([swatch.line('dashed'), 'REPLY / ASYNC'])
    if (msgs.some((m) => hot.has(m.n))) items.push([swatch.line('hot'), 'KEY MESSAGE'])
    if (items.length > 2) legendBlock(cv, items, bx0, yy + 8, width)
  }
  return cv
}

function badge(cv, x, y, n, hot, on) {
  if (!on) return
  const col = hot ? C.accent : C.muted
  cv.add('labels', `<circle cx="${x}" cy="${y}" r="8.5" fill="${C.paper}" stroke="${col}" stroke-width="1"/>`)
  cv.text('labels', x, y + 3, String(n), { face: 'mono500', size: T.tag, fill: col, anchor: 'middle' })
}
export { T }
