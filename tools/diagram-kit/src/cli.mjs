#!/usr/bin/env node
// Usage: node src/cli.mjs <file.mmd | dir>... [--out out | --in-place]
// Writes <out>/<topic>/<name>.svg for each input (topic = the .mmd's parent folder), or <name>.svg beside it with --in-place.
import fs from 'node:fs'
import path from 'node:path'
import { parse } from './parse.mjs'
import { renderFlow } from './flow.mjs'
import { renderSequence } from './sequence.mjs'
import { toSvg } from './svg.mjs'

export async function convert(src, slug) {
  const d = parse(src)
  const cv = d.type === 'sequence' ? await renderSequence(d) : await renderFlow(d)
  const title = d.dir.title || slug.replace(/[-_]/g, ' ')
  return toSvg(cv, { slug, title, desc: d.dir.desc || d.dir.note || title })
}

const files = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap((f) => files(path.join(p, f))) : p.endsWith('.mmd') ? [p] : [])

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const oi = args.indexOf('--out')
  const out = oi >= 0 ? args.splice(oi, 2)[1] : 'out'
  const ip = args.indexOf('--in-place'); const inPlace = ip >= 0; if (inPlace) args.splice(ip, 1)
  let ok = 0; let fail = 0
  for (const f of args.flatMap(files)) {
    const topic = path.basename(path.dirname(f)); const name = path.basename(f, '.mmd')
    try {
      const svg = await convert(fs.readFileSync(f, 'utf8'), `${topic}-${name}`.replace(/[^\w-]/g, '-'))
      const dest = inPlace ? f.replace(/\.mmd$/, '.svg') : path.join(out, topic, `${name}.svg`)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, svg); ok++
    } catch (e) { console.error(`FAIL ${f}: ${e.message}`); fail++ }
  }
  console.log(`converted ${ok}, failed ${fail}`)
  process.exitCode = fail ? 1 : 0
}
