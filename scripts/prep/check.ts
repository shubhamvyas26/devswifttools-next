// Validates content/interview and writes redirects.json. Run: npm run prep:check
import fs from 'node:fs';
import path from 'node:path';
import { loadPrep } from '../../src/lib/prep/load.ts';

const root = path.join(process.cwd(), 'content/interview');
const prep = loadPrep(root, path.join(process.cwd(), 'data/blogs'));
if (prep.errors.length) {
  console.error(prep.errors.join('\n'));
  process.exit(1);
}
fs.writeFileSync(path.join(root, 'redirects.json'), JSON.stringify(prep.redirects, null, 2) + '\n');
console.log(`prep: ${prep.sections.reduce((n, s) => n + Object.keys(s.articles).length, 0)} articles ok`);
