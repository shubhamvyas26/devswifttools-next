// Real font metrics for wrapping, and per-diagram subset fonts embedded in the SVG
// (an SVG shown through <img> cannot load web fonts from the page).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import * as fontkit from 'fontkit'
import subsetFont from 'subset-font'

const require = createRequire(import.meta.url)
const file = (pkg, name) => path.join(path.dirname(require.resolve(`${pkg}/package.json`)), 'files', name)

const FACES = {
  sans400: { family: 'Geist', weight: 400, style: 'normal', src: file('@fontsource/geist-sans', 'geist-sans-latin-400-normal.woff2') },
  sans500: { family: 'Geist', weight: 500, style: 'normal', src: file('@fontsource/geist-sans', 'geist-sans-latin-500-normal.woff2') },
  sans600: { family: 'Geist', weight: 600, style: 'normal', src: file('@fontsource/geist-sans', 'geist-sans-latin-600-normal.woff2') },
  mono400: { family: 'Geist Mono', weight: 400, style: 'normal', src: file('@fontsource/geist-mono', 'geist-mono-latin-400-normal.woff2') },
  mono500: { family: 'Geist Mono', weight: 500, style: 'normal', src: file('@fontsource/geist-mono', 'geist-mono-latin-500-normal.woff2') },
  serif: { family: 'Instrument Serif', weight: 400, style: 'normal', src: file('@fontsource/instrument-serif', 'instrument-serif-latin-400-normal.woff2') },
  serifItalic: { family: 'Instrument Serif', weight: 400, style: 'italic', src: file('@fontsource/instrument-serif', 'instrument-serif-latin-400-italic.woff2') },
}
const opened = {}
const font = (face) => (opened[face] ??= fontkit.openSync(FACES[face].src))

/** Width in px of text set in a face at a size, plus letter-spacing in px. */
export function measure(text, face, size, spacing = 0) {
  if (!text) return 0
  const f = font(face)
  return (f.layout(text).advanceWidth / f.unitsPerEm) * size + spacing * Math.max(0, text.length - 1)
}

/** Greedy word wrap to maxWidth; long single words stay whole. */
export function wrap(text, face, size, maxWidth, spacing = 0) {
  const lines = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const word of para.split(' ').filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && measure(next, face, size, spacing) > maxWidth) { lines.push(line); line = word } else line = next
    }
    if (line) lines.push(line)
  }
  return lines.length ? lines : ['']
}

/** Collects the characters each face uses, then emits @font-face rules with subset woff2 data URIs. */
export class FontUse {
  constructor() { this.chars = {} }
  use(face, text) { (this.chars[face] ??= new Set()); for (const ch of String(text)) this.chars[face].add(ch) }
  async css() {
    const rules = []
    for (const [face, set] of Object.entries(this.chars)) {
      const f = FACES[face]
      const buf = await subsetFont(fs.readFileSync(f.src), [...set].join('') + ' ', { targetFormat: 'woff2' })
      rules.push(`@font-face{font-family:'${f.family}';font-weight:${f.weight};font-style:${f.style};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`)
    }
    return rules.join('')
  }
}
