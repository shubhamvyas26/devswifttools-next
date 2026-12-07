// Builds showcase/index.html: current Mermaid SVG (left) vs converter output (right) for every batch file,
// with a light / dark toggle that applies the site's real dark-mode filter.
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const batch = path.join(root, 'batch')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const items = fs.readdirSync(batch).sort().flatMap((topic) => fs.readdirSync(path.join(batch, topic)).filter((f) => f.endsWith('.mmd')).sort().map((f) => ({ topic, name: f.slice(0, -4) })))

const cards = items.map(({ topic, name }) => {
  const src = fs.readFileSync(path.join(batch, topic, `${name}.mmd`), 'utf8')
  const title = (src.match(/@title:\s*(.+)/) ?? [, `${topic}/${name}`])[1]
  const hints = src.split('\n').filter((l) => /^\s*%%\s*@/.test(l)).join('\n')
  return `<section id="${topic}-${name}">
  <header><span class="path">${topic}/${name}</span><h2>${esc(title)}</h2></header>
  <div class="pair">
    <figure><figcaption>Now · Mermaid</figcaption><div class="img"><img src="../../../public/diagrams/${topic}/${name}.svg" alt="old ${name}"></div></figure>
    <figure><figcaption>New · diagram kit</figcaption><div class="img"><img src="../out/${topic}/${name}.svg" alt="new ${name}"></div></figure>
  </div>
  ${hints ? `<details><summary>Extra detail added to the .mmd (${hints.split('\n').length} lines, Mermaid ignores them)</summary><pre>${esc(hints)}</pre></details>` : ''}
</section>`
}).join('\n')

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Diagram kit · old vs new</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--bg:#f5f5f5;--fg:#2d3142;--dim:#5a6580;--line:rgba(45,49,66,.14);--card:#fff}
html.dark{--bg:#14161b;--fg:#e6e8ee;--dim:#9aa3b5;--line:rgba(255,255,255,.12);--card:#1b1e24}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 Geist,system-ui,sans-serif}
.top{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line);padding:14px 32px;display:flex;gap:24px;align-items:center}
.top h1{font:400 26px 'Instrument Serif',serif;margin:0;flex:1}
.top button{font:500 12px 'Geist Mono',monospace;letter-spacing:.08em;padding:8px 14px;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:6px;cursor:pointer}
main{padding:24px 32px 80px;max-width:1800px;margin:0 auto}
.intro{max-width:760px;color:var(--dim);margin:8px 0 28px}
nav{columns:3;font:13px 'Geist Mono',monospace;margin-bottom:32px}nav a{color:var(--dim);display:block;text-decoration:none}nav a:hover{color:var(--fg)}
section{border-top:1px solid var(--line);padding:28px 0}
header .path{font:12px 'Geist Mono',monospace;color:var(--dim);letter-spacing:.06em}
h2{font:400 28px 'Instrument Serif',serif;margin:2px 0 16px}
.pair{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:24px;align-items:start}
figure{margin:0}figcaption{font:500 11px 'Geist Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--dim);margin-bottom:8px}
.img{border:1px solid var(--line);border-radius:12px;padding:12px;overflow:auto;background:transparent}
.img img{display:block;max-width:100%;height:auto}
/* the site's own dark-mode treatment for diagram SVGs (src/app/site.css) */
html.dark .img img{filter:invert(.9) hue-rotate(180deg)}
details{margin-top:14px;color:var(--dim)}summary{cursor:pointer;font-size:13px}pre{font:12px/1.6 'Geist Mono',monospace;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px;overflow:auto}
</style></head><body>
<div class="top"><h1>Diagram kit · old vs new</h1><span style="color:var(--dim);font:12px 'Geist Mono',monospace">${items.length} diagrams · batch 1</span><button onclick="document.documentElement.classList.toggle('dark')">Light / dark</button></div>
<main>
<p class="intro">Left is what lessons show today. Right is the same .mmd run through the converter (tools/diagram-kit), with a few extra detail lines where they help: title, sublabels, zones, the key path, a one-line takeaway. Nothing in public/diagrams has been replaced. The dark toggle applies the site's real dark-mode filter.</p>
<nav>${items.map(({ topic, name }) => `<a href="#${topic}-${name}">${topic}/${name}</a>`).join('')}</nav>
${cards}
</main></body></html>`
fs.mkdirSync(path.join(root, 'showcase'), { recursive: true })
fs.writeFileSync(path.join(root, 'showcase', 'index.html'), html)
console.log(`showcase: ${items.length} pairs → showcase/index.html`)
