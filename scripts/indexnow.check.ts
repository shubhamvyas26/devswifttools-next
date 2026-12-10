import assert from 'node:assert/strict';
import { pickUrls } from './indexnow.ts';

const xml = `<urlset>
<url><loc>https://www.devswifttools.com/</loc></url>
<url><loc>https://www.devswifttools.com/learn/go/a</loc><lastmod>2026-12-09</lastmod></url>
<url><loc>https://www.devswifttools.com/learn/go/b</loc><lastmod>2026-11-01</lastmod></url>
<url><loc>https://devswifttools.com/old</loc><lastmod>2026-12-09</lastmod></url>
</urlset>`;
const now = Date.parse('2026-12-10');
assert.deepEqual(pickUrls(xml, [], now), ['https://www.devswifttools.com/learn/go/a'], 'only fresh lastmod, only www');
assert.equal(pickUrls(xml, ['--all'], now).length, 3, '--all takes every www URL, still skips other hosts');
assert.deepEqual(pickUrls(xml, ['/tools/x'], now), ['https://www.devswifttools.com/tools/x'], 'explicit paths win');
console.log('indexnow self-check ok');
