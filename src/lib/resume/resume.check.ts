// Self-check for the resume builder core. Run: node --experimental-strip-types src/lib/resume/resume.check.ts
import assert from 'node:assert/strict';
import { TEMPLATES, SECTION_KIND, DEFAULT_HEADING, sectionOrder, switchTemplate, emptyResume, SAMPLE, optionalOf, templateById, defaultPaper } from './templates.ts';
assert.equal(TEMPLATES.length, 7);
for (const t of TEMPLATES) {
  assert.equal(new Set(t.order).size, t.order.length, `${t.id} duplicates`);
  assert.ok(t.required.every((s) => t.order.includes(s)), `${t.id} required ⊆ order`);
  assert.equal(t.order[0], 'contact');
  for (const s of t.order) assert.ok(SECTION_KIND[s] && DEFAULT_HEADING[s]);
}
const r0 = emptyResume('A4');
assert.deepEqual(sectionOrder(r0), ['contact', 'summary', 'experience', 'skills', 'education']);
assert.deepEqual(sectionOrder({ ...r0, enabled: ['languages', 'certifications'] }), ['contact', 'summary', 'experience', 'skills', 'education', 'certifications', 'languages']);
const s1 = switchTemplate({ ...SAMPLE, template: 'tech', enabled: [] }, 'experienced');
assert.ok(sectionOrder(s1).includes('certifications') && sectionOrder(s1).includes('awards'), 'filled optional sections switch on');
assert.deepEqual(switchTemplate(switchTemplate(SAMPLE, 'medical'), SAMPLE.template).data, SAMPLE.data);
assert.ok(optionalOf(templateById('medical')).includes('residency'));
assert.equal(defaultPaper('en-US'), 'Letter'); assert.equal(defaultPaper('en-GB'), 'A4'); assert.equal(defaultPaper('fr-CA'), 'Letter');
assert.equal(defaultPaper('es-MX'), 'A4'); assert.equal(defaultPaper('en_us'), 'Letter'); assert.equal(defaultPaper('es-CA'), 'A4'); assert.equal(defaultPaper('en-PH'), 'A4');
console.log('resume: ok');
