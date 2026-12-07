// Apply enrich/*.txt to public/diagrams: each "## path/to/file.mmd" block's lines replace that file's "%% @" directives.
// Usage: node enrich/apply.mjs enrich/system-design.txt   (paths are relative to public/diagrams)
import fs from 'node:fs'
import path from 'node:path'
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../public/diagrams')
let n = 0
for (const file of process.argv.slice(2)) {
  for (const block of fs.readFileSync(file, 'utf8').split(/^## /m).slice(1)) {
    const [head, ...lines] = block.trim().split('\n')
    const p = path.join(root, head.trim())
    const body = fs.readFileSync(p, 'utf8').split('\n').filter((l) => !/^\s*%%\s*@/.test(l)).join('\n')
    const dirs = lines.map((l) => l.trim()).filter(Boolean).map((l) => `%% @${l}`)
    fs.writeFileSync(p, `${dirs.join('\n')}\n${body}`); n++
  }
}
console.log(`enriched ${n} files`)
