// Shared SVG primitives in the approved editorial style: node boxes with tag + mono sublabel,
// masked arrow labels, zones, legend strip, title block. A Canvas tracks layers, bbox and fonts.
import { C, F, KIND } from './theme.mjs'
import { FontUse, measure, wrap } from './fonts.mjs'

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const g4 = (n) => Math.ceil(n / 4) * 4

// type ramp (px)
export const T = { name: 14, sub: 11.5, tag: 9, label: 11, zone: 9.5, legend: 11, title: 28, eyebrow: 10.5, callout: 14, glyph: 17, small: 10 }
const LH = { name: 18, sub: 15, label: 14, callout: 21 }

export class Canvas {
  constructor() { this.layers = { zones: [], edges: [], hot: [], nodes: [], labels: [], top: [] }; this.fonts = new FontUse(); this.box = [Infinity, Infinity, -Infinity, -Infinity]; this.markers = new Set(['arrow']) }
  grow(x, y, w = 0, h = 0) { const b = this.box; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + w); b[3] = Math.max(b[3], y + h) }
  add(layer, s) { this.layers[layer].push(s) }
  text(layer, x, y, str, { face = 'sans600', size = T.name, fill = C.ink, anchor = 'start', spacing = 0 } = {}) {
    const italic = face === 'serifItalic'
    this.fonts.use(face, str)
    const fam = face.startsWith('mono') ? F.mono : face.startsWith('serif') ? F.serif : F.sans
    const weight = face === 'sans600' ? 600 : face.endsWith('500') ? 500 : 400
    const w = measure(str, face, size, spacing)
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x
    this.grow(x0, y - size, w, size * 1.3)
    this.add(layer, `<text x="${r(x)}" y="${r(y)}" fill="${fill}" font-size="${size}" font-family="${fam}" font-weight="${weight}"${italic ? ' font-style="italic"' : ''}${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(str)}</text>`)
  }
}
const r = (n) => Math.round(n * 10) / 10

// ---------------------------------------------------------------- node box
const NAME_MAX = 220; const SUB_MAX = 240

/** Measure a node's content so layout knows its size. */
export function sizeNode(n) {
  if (n.shape === 'start' || n.shape === 'end') return Object.assign(n, { w: 20, h: 20 })
  const k = n.kind
  if (k === 'decision') {
    n.lines = wrap(n.name + (n.sub ? ` ${n.sub}` : ''), 'sans500', 14, 220)
    const w = Math.max(...n.lines.map((l) => measure(l, 'sans500', 14)))
    return Object.assign(n, { w: g4(Math.max(140, w + 44)), h: g4(n.lines.length * LH.callout + 26) })
  }
  n.nameLines = wrap(n.name, 'sans600', T.name, NAME_MAX)
  n.subLines = n.sub ? wrap(n.sub, 'sans400', T.sub, SUB_MAX) : []
  const tagW = n.tag ? measure(n.tag, 'mono400', T.tag, 0.7) + 10 : 0
  const nameW = Math.max(...n.nameLines.map((l) => measure(l, 'sans600', T.name)))
  const subW = Math.max(0, ...n.subLines.map((l) => measure(l, 'sans400', T.sub)))
  let w = Math.max(nameW + (tagW ? tagW + 14 : 0), subW, tagW) + 24
  if (n.shape === 'circle') {
    const d = g4(Math.max(64, Math.max(nameW, subW) + 28))
    return Object.assign(n, { w: d, h: d, tagW: 0 })
  }
  w = g4(Math.max(n.tag ? 132 : 112, w))
  const h = g4(14 + n.nameLines.length * LH.name + (n.subLines.length ? 3 + n.subLines.length * LH.sub : 0) + 12)
  return Object.assign(n, { w, h: Math.max(n.subLines.length ? 56 : 44, h), tagW })
}

/** Draw a measured node at n.x, n.y. */
export function drawNode(cv, n) {
  const { x, y, w, h } = n
  cv.grow(x, y, w, h)
  if (n.shape === 'start') { cv.add('nodes', `<circle cx="${x + 10}" cy="${y + 10}" r="7" fill="${C.ink}"/>`); return }
  if (n.shape === 'end') { cv.add('nodes', `<circle cx="${x + 10}" cy="${y + 10}" r="9" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.2"/><circle cx="${x + 10}" cy="${y + 10}" r="5" fill="${C.ink}"/>`); return }
  const st = KIND[n.focal ? 'focal' : n.kind]
  const dash = st.dash ? ` stroke-dasharray="${st.dash}"` : ''
  const sw = n.focal ? 1.5 : 1.2
  if (n.shape === 'circle') {
    const cx = x + w / 2; const cy = y + h / 2
    cv.add('nodes', `<circle cx="${cx}" cy="${cy}" r="${w / 2}" fill="${C.paper}"/><circle cx="${cx}" cy="${cy}" r="${w / 2}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${sw}"${dash}/>`)
    const total = n.nameLines.length * LH.name + n.subLines.length * LH.sub
    let ty = cy - total / 2 + 11
    for (const l of n.nameLines) { cv.text('nodes', cx, ty, l, { fill: n.focal ? C.accent : C.ink, anchor: 'middle' }); ty += LH.name }
    for (const l of n.subLines) { cv.text('nodes', cx, ty - 2, l, { face: 'sans400', size: T.sub, fill: C.soft, anchor: 'middle' }); ty += LH.sub }
    return
  }
  const rx = n.shape === 'stadium' ? Math.min(h / 2, 22) : n.kind === 'decision' ? 10 : 6
  cv.add('nodes', `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${C.paper}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${sw}"${dash}/>`)
  if (n.kind === 'decision') {
    // "?" badge riding the top-left corner marks a question
    cv.add('nodes', `<circle cx="${x + 14}" cy="${y}" r="8" fill="${C.paper}" stroke="${n.focal ? C.accent : C.ink}" stroke-width="1"/>`)
    cv.text('nodes', x + 14, y + 3.5, '?', { face: 'mono500', size: 9.5, fill: n.focal ? C.accent : C.ink, anchor: 'middle' })
    let ty = y + 14 + 15
    for (const l of n.lines) { cv.text('nodes', x + w / 2, ty, l, { face: 'sans500', size: 14, fill: n.focal ? C.accent : C.ink, anchor: 'middle' }); ty += LH.callout }
    return
  }
  if (n.tag) {
    const tc = n.focal ? C.accent : C.soft
    cv.add('nodes', `<rect x="${r(x + w - n.tagW - 8)}" y="${y + 8}" width="${r(n.tagW)}" height="14" rx="2" fill="none" stroke="${tc}" stroke-width="0.6"/>`)
    cv.text('nodes', x + w - 8 - n.tagW / 2, y + 18.2, n.tag, { face: 'mono400', size: T.tag, fill: tc, anchor: 'middle', spacing: 0.7 })
  }
  let ty = y + 26
  for (const l of n.nameLines) { cv.text('nodes', x + 12, ty, l, { fill: n.kind === 'outcome' ? C.ink : C.ink }); ty += LH.name }
  ty += 2
  for (const l of n.subLines) { cv.text('nodes', x + 12, ty, l, { face: 'sans400', size: T.sub, fill: C.soft }); ty += LH.sub }
}

// ---------------------------------------------------------------- edge labels
/** Plain-word labels go uppercase like the samples; callers decide per diagram so case never mixes. */
export function sizeLabel(text, max = 168, upper = false) {
  const t = upper ? text.trim().toUpperCase() : text.trim()
  const caps = t === t.toUpperCase() && /[A-Z]/.test(t)
  const sp = caps ? 0.6 : 0
  const lines = wrap(t, 'sans400', T.label, max, sp)
  const w = Math.max(...lines.map((l) => measure(l, 'sans400', T.label, sp)))
  return { lines, sp, w: Math.ceil(w + 8), h: lines.length * LH.label + 3 }
}
/** Label block on an opaque paper mask; (x, y) is the top-left of the mask. */
export function drawLabel(cv, x, y, L, color = C.soft) {
  cv.add('labels', `<rect x="${r(x)}" y="${r(y)}" width="${L.w}" height="${L.h}" rx="2" fill="${C.paper}"/>`)
  L.lines.forEach((l, i) => cv.text('labels', x + L.w / 2, y + 11 + i * LH.label, l, { face: 'sans400', size: T.label, fill: color, anchor: 'middle', spacing: L.sp }))
}

// ---------------------------------------------------------------- connectors
/** Orthogonal polyline → path with rounded r<=8 corners. */
export function roundedPath(pts, radius = 8) {
  let d = `M${r(pts[0].x)},${r(pts[0].y)}`
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]; const b = pts[i]; const c = pts[i + 1]
    const l1 = Math.hypot(b.x - a.x, b.y - a.y); const l2 = Math.hypot(c.x - b.x, c.y - b.y)
    const rr = Math.min(radius, l1 / 2, l2 / 2)
    if (rr < 1) { d += ` L${r(b.x)},${r(b.y)}`; continue }
    const p1 = { x: b.x - ((b.x - a.x) / l1) * rr, y: b.y - ((b.y - a.y) / l1) * rr }
    const p2 = { x: b.x + ((c.x - b.x) / l2) * rr, y: b.y + ((c.y - b.y) / l2) * rr }
    d += ` L${r(p1.x)},${r(p1.y)} Q${r(b.x)},${r(b.y)} ${r(p2.x)},${r(p2.y)}`
  }
  const z = pts.at(-1)
  return `${d} L${r(z.x)},${r(z.y)}`
}

export const EDGE_STYLE = {
  solid: { stroke: C.muted, width: 1.2, marker: 'arrow' },
  dashed: { stroke: C.muted, width: 1.2, dash: '5,4', marker: 'arrow' },
  hot: { stroke: C.accent, width: 1.6, marker: 'arrow-accent' },
  link: { stroke: C.link, width: 1.2, marker: 'arrow-link' },
  quiet: { stroke: 'rgba(45,49,66,0.35)', width: 1.1, dash: '5,4', marker: 'arrow-quiet' },
}

export function edgePath(cv, d, style, { head = 'arrow', both = false, layer = 'edges' } = {}) {
  const s = EDGE_STYLE[style]
  const mk = head === 'none' ? '' : head === 'cross' ? 'cross' : head === 'open' ? 'arrow-open' : s.marker
  if (mk) cv.markers.add(mk)
  const end = mk ? ` marker-end="url(#${mk})"` : ''
  const start = both && mk ? ` marker-start="url(#${mk})"` : ''
  cv.add(layer, `<path d="${d}" fill="none" stroke="${s.stroke}" stroke-width="${s.width}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}${end}${start}/>`)
}

// ---------------------------------------------------------------- zone
export function drawZone(cv, x, y, w, h, title) {
  const t = title.toUpperCase()
  const lw = measure(t, 'mono500', T.zone, 1.1) + 14
  cv.grow(x, y, w, h)
  cv.add('zones', `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="rgba(45,49,66,0.025)" stroke="rgba(45,49,66,0.14)" stroke-width="0.8"/><rect x="${x + 12}" y="${y + 6}" width="${r(lw)}" height="16" rx="2" fill="${C.paper}"/>`)
  cv.text('zones', x + 12 + lw / 2, y + 17.5, t, { face: 'mono500', size: T.zone, fill: C.soft, anchor: 'middle', spacing: 1.1 })
}

// ---------------------------------------------------------------- legend, title, document
const swatch = {
  kind: (k) => (x, y) => { const s = KIND[k]; return `<rect x="${x}" y="${y - 7}" width="22" height="14" rx="${k === 'decision' ? 4 : 3}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="1"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>` },
  line: (style) => (x, y) => { const s = EDGE_STYLE[style]; return `<line x1="${x}" y1="${y}" x2="${x + 22}" y2="${y}" stroke="${s.stroke}" stroke-width="1.5"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>` },
}
export { swatch }

/** items: [[swatchFn, label]]; drawn as a bottom strip under a hairline, wrapping rows. */
export function legendBlock(cv, items, x0, y0, maxW) {
  let x = x0; let y = y0 + 22
  const out = [`<line x1="${x0}" y1="${y0}" x2="${x0 + maxW}" y2="${y0}" stroke="${C.rule}" stroke-width="0.8"/>`]
  for (const [sw, text] of items) {
    const w = 30 + measure(text, 'sans400', T.legend, 0) + 28
    if (x + w > x0 + maxW + 20 && x > x0) { x = x0; y += 24 }
    out.push(sw(x, y))
    cv.text('top', x + 30, y + 3.2, text, { face: 'sans400', size: T.legend, fill: C.soft })
    x += w
  }
  cv.add('top', out.join(''))
  return y + 14
}

export function titleBlock(cv, x, y, eyebrow, title) {
  let yy = y
  if (eyebrow) { cv.text('top', x, yy + 10, eyebrow.toUpperCase(), { face: 'mono500', size: T.eyebrow, fill: C.muted, spacing: 1.6 }); yy += 22 }
  if (title) { cv.text('top', x, yy + 24, title, { face: 'serif', size: T.title, fill: C.ink, spacing: -0.4 }); yy += 40 }
  return yy
}

export function callout(cv, x, y, text, maxW) {
  const lines = wrap(text, 'sans400', T.callout, maxW)
  lines.forEach((l, i) => cv.text('top', x, y + 14 + i * LH.callout, l, { face: 'sans400', size: T.callout, fill: C.muted }))
  return y + lines.length * LH.callout + 6
}

const MARKERS = {
  arrow: `<marker id="arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto-start-reverse"><polygon points="0 0, 8 3, 0 6" fill="${C.muted}"/></marker>`,
  'arrow-accent': `<marker id="arrow-accent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto-start-reverse"><polygon points="0 0, 8 3, 0 6" fill="${C.accent}"/></marker>`,
  'arrow-link': `<marker id="arrow-link" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto-start-reverse"><polygon points="0 0, 8 3, 0 6" fill="${C.link}"/></marker>`,
  'arrow-quiet': `<marker id="arrow-quiet" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto-start-reverse"><polygon points="0 0, 8 3, 0 6" fill="rgba(45,49,66,0.45)"/></marker>`,
  'arrow-open': `<marker id="arrow-open" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polyline points="0 0, 8 3, 0 6" fill="none" stroke="${C.muted}" stroke-width="1.2"/></marker>`,
  cross: `<marker id="cross" markerWidth="10" markerHeight="10" refX="5" refY="5" orient="auto"><path d="M1,1 L9,9 M9,1 L1,9" stroke="${C.accent}" stroke-width="1.5"/></marker>`,
}

/** Serialize: viewBox from the tracked bbox plus padding, fonts embedded. */
export async function toSvg(cv, { slug, title, desc, pad = 24 }) {
  // site watermark under the drawing, bottom-right; the bbox grows so it never overlaps
  cv.text('top', cv.box[2], cv.box[3] + 22, 'devswifttools.com', { face: 'sans500', size: T.small, fill: 'rgba(45,49,66,0.5)', anchor: 'end' })
  const [x0, y0, x1, y1] = cv.box
  const vx = Math.floor(x0 - pad); const vy = Math.floor(y0 - pad)
  const w = Math.ceil(x1 - x0 + pad * 2); const h = Math.ceil(y1 - y0 + pad * 2)
  const css = await cv.fonts.css()
  const L = cv.layers
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="${slug}-title ${slug}-desc">
<title id="${slug}-title">${esc(title)}</title>
<desc id="${slug}-desc">${esc(desc)}</desc>
<defs><style>${css}</style>${[...cv.markers].map((m) => MARKERS[m]).join('')}</defs>
<rect x="${vx}" y="${vy}" width="${w}" height="${h}" fill="${C.paper}"/>
${L.zones.join('\n')}
${L.edges.join('\n')}
${L.hot.join('\n')}
${L.nodes.join('\n')}
${L.labels.join('\n')}
${L.top.join('\n')}
</svg>
`
}
