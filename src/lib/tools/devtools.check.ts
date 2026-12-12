// Self-check for devtools.ts. Run: node --experimental-strip-types src/lib/tools/devtools.check.ts
import assert from 'node:assert/strict';
import { decodeJwt, convertTimestamp, urlEncode, urlDecode, runRegex, parseCron, nextRuns, describeCron, parseColor, describeColor, toHex, contrast, jsonToTs, convertCases, words } from './devtools.ts';

// JWT: the jwt.io sample token
const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
const j = decodeJwt('Bearer ' + jwt);
assert.deepEqual(j.header, { alg: 'HS256', typ: 'JWT' });
assert.equal((j.payload as { name: string }).name, 'John Doe');
assert.match(j.claims[0], /^Issued: 2018-01-18T01:30:22\.000Z/);
assert.throws(() => decodeJwt('a.b'), /3 parts/);

// Timestamps: seconds, millis and ISO strings land on the same instant
assert.match(convertTimestamp('1700000000'), /UTC +2023-11-14T22:13:20\.000Z/);
assert.match(convertTimestamp('1700000000000'), /Seconds +1700000000\n/);
assert.match(convertTimestamp('2023-11-14T22:13:20Z'), /Millis +1700000000000/);
assert.match(convertTimestamp('not a date'), /Not a timestamp/);

// URL
assert.equal(urlEncode('a b&c=d/é'), 'a%20b%26c%3Dd%2F%C3%A9');
assert.equal(urlDecode('a%20b+c'), 'a b c');
assert.match(urlDecode('https://x.dev/p?q=hello%20world&n=2'), /Query parameters\n {2}q = hello world\n {2}n = 2/);

// Regex
const r = runRegex('(?<y>\\d{4})-(\\d{2})', '', 'on 2024-05 and 2025-12');
assert.equal(r.length, 2);
assert.equal(r[1].text, '2025-12');
assert.equal(r[0].named?.y, '2024');
assert.deepEqual(r[0].groups, ['2024', '05']);

// Cron
const from = new Date(2026, 0, 5, 8, 0); // Monday 5 Jan 2026, 08:00 local
const weekdays = parseCron('30 9 * * 1-5');
assert.equal(describeCron(weekdays), 'At 09:30, on Monday through Friday.');
const runs = nextRuns(weekdays, from, 6);
assert.equal(runs[0].getDate(), 5); assert.equal(runs[0].getHours(), 9); assert.equal(runs[0].getMinutes(), 30);
assert.equal(runs[5].getDate(), 12); // skips the weekend
assert.equal(describeCron(parseCron('*/15 * * * *')), 'Every 15 minutes.');
assert.equal(describeCron(parseCron('@daily')), 'At 00:00.');
assert.equal(describeCron(parseCron('0 0 1 jan *')), 'At 00:00, on day 1 of the month, in January.');
assert.equal(nextRuns(parseCron('0 12 * * 7'), from, 1)[0].getDay(), 0); // 7 is Sunday too
assert.equal(nextRuns(parseCron('0 0 29 2 *'), from, 1)[0].getFullYear(), 2028); // next leap day
assert.throws(() => parseCron('61 * * * *'), /outside 0–59/);
assert.throws(() => parseCron('* * *'), /5 fields/);

// Color
const c = parseColor('rgb(204, 124, 94)');
assert.equal(toHex(c), '#CC7C5E');
assert.deepEqual(parseColor('#cc7c5e'), c);
assert.equal(toHex(parseColor('hsl(16, 52%, 58%)')), '#CC7A5C'); // hsl is the rounded form of #CC7C5E
assert.equal(toHex(parseColor('#fff')), '#FFFFFF');
assert.equal(+contrast(parseColor('#000'), parseColor('#fff')).toFixed(1), 21);
assert.match(describeColor(c), /on black {2}6\.\d\d:1 {2}AA/);
assert.throws(() => parseColor('blue-ish'), /HEX/);

// JSON to TypeScript
const ts = jsonToTs('{"id":1,"tags":["a"],"user":{"name":"x"},"items":[{"sku":"a","qty":1},{"sku":"b"}],"meta":null}');
assert.match(ts, /export interface Root \{\n {2}id: number;\n {2}tags: string\[\];\n {2}user: User;\n {2}items: Item\[\];\n {2}meta: null;\n\}/);
assert.match(ts, /export interface Item \{\n {2}sku: string;\n {2}qty\?: number;\n\}/);
assert.equal(jsonToTs('[1,"a"]'), 'export type Root = (number | string)[];');
assert.match(jsonToTs('{"first-name":"a"}'), /"first-name": string;/);

// Case
assert.deepEqual(words('parseHTTPResponse_code'), ['parse', 'http', 'response', 'code']);
const cases = convertCases('user id');
assert.match(cases, /camelCase\n {2}userId/);
assert.match(cases, /CONSTANT_CASE\n {2}USER_ID/);
assert.match(cases, /kebab-case\n {2}user-id/);
assert.equal(convertCases('   '), '');

console.log('devtools self-check ok');

// Time zones
import { zoneOffset, wallTimeToUtc, convertZone, formatInZone } from './devtools.ts';
assert.equal(zoneOffset('Asia/Kolkata', Date.UTC(2026, 0, 1)), 330);
assert.equal(zoneOffset('America/New_York', Date.UTC(2026, 0, 15)), -300);
assert.equal(zoneOffset('America/New_York', Date.UTC(2026, 6, 1)), -240);
assert.equal(wallTimeToUtc('America/New_York', 2026, 1, 15, 9, 0).ms, Date.UTC(2026, 0, 15, 14, 0));
assert.equal(wallTimeToUtc('Asia/Kolkata', 2026, 7, 1, 0, 15).ms, Date.UTC(2026, 5, 30, 18, 45));
assert.match(wallTimeToUtc('America/New_York', 2026, 3, 8, 2, 30).note ?? '', /does not exist/);
assert.match(wallTimeToUtc('America/New_York', 2026, 11, 1, 1, 30).note ?? '', /happens twice/);
assert.equal(wallTimeToUtc('America/New_York', 2026, 11, 1, 1, 30).ms, Date.UTC(2026, 10, 1, 5, 30)); // first (EDT) 01:30
assert.match(convertZone('2026-07-01 12:00', 'UTC', 'America/New_York'), /America\/New_York {2}2026-07-01 08:00:00 Wed {2}UTC−04:00/);
assert.match(convertZone('2026-01-15 09:00', 'America/New_York', 'UTC'), /UTC {15}2026-01-15 14:00:00 Thu {2}UTC\+00:00/);
assert.match(convertZone('2026-07-01T12:00:00Z', 'Asia/Tokyo', 'Asia/Kolkata'), /2026-07-01 17:30:00/); // explicit Z ignores "from"
assert.match(convertZone('25:00', 'UTC', 'UTC'), /Not a valid/);
assert.equal(formatInZone('UTC', 0), '1970-01-01 00:00:00 Thu  UTC+00:00');
console.log('time zone self-check ok');
// offsets, a "UTC" word, a zone note and ISO's basic form all land on the same instant
for (const t of ['2026-12-11 07:11:18.134 UTC', '2026-12-11T12:41:18.134+0530', '2026-12-10 23:11:18.134 -08:00', '2026-12-11T12:41:18.134+05:30[Asia/Kolkata]'])
  assert.match(convertTimestamp(t), /UTC +2026-12-11T07:11:18\.134Z/, t);
assert.match(convertTimestamp('20261211T124118+0530'), /UTC +2026-12-11T07:11:18\.000Z/);
