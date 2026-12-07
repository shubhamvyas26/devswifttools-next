// Self-check for the "more tools" batch. Run: node --experimental-strip-types src/lib/tools/more.check.ts
import assert from 'node:assert/strict';
import { MODULES } from './registry.ts';
import { dueDate, ovulation, waterMl, navyBodyFat } from './everyday.ts';

// health calculators
assert.equal(dueDate('2026-01-01', 28), '2026-10-08'); // Naegele: LMP + 280 days
assert.equal(dueDate('2026-01-01', 30), '2026-10-10'); // + (cycle − 28) days
assert.deepEqual(ovulation('2026-01-01', 28), { day: '2026-01-15', from: '2026-01-10', to: '2026-01-15' });
assert.equal(waterMl(70, 0), 2450);
assert.equal(waterMl(70, 30), 2800);
assert.equal(navyBodyFat('Male', 180, 38, 85).toFixed(1), '16.1');
assert.equal(navyBodyFat('Female', 165, 34, 75, 100).toFixed(1), '28.9');
const ev = MODULES.everyday as unknown as Record<string, { args: string[][] }>;
assert.equal(ev['team-generator'].args[1][1], 'Make teams');

console.log('more.check: ok');
