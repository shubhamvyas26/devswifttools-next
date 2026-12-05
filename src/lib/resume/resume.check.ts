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

import { fmtYM, fmtRange, cleanLine, splitBullets, displayUrl, hrefOf, toDoc, fileName } from './format.ts';
assert.equal(fmtYM({ y: 2021, m: 3 }), 'Mar 2021');
assert.equal(fmtRange({ y: 2021, m: 3 }, 'present'), 'Mar 2021 – Present');
assert.equal(fmtRange({ y: 2019, m: 1 }, { y: 2021, m: 12 }), 'Jan 2019 – Dec 2021');
assert.equal(fmtRange(null, { y: 2020, m: 1 }), 'Jan 2020');
assert.equal(fmtRange({ y: 2020, m: 1 }, null), 'Jan 2020');
assert.equal(fmtRange(null, 'present'), 'Present');
assert.equal(fmtRange(null, null), '');
assert.equal(fmtRange(null, { y: 2026, m: 6 }, true), 'Expected Jun 2026');
assert.equal(cleanLine('\t•  Led­ team of​ 5  '), 'Led team of 5');
assert.equal(cleanLine('-5% churn'), '-5% churn');
assert.equal(cleanLine('- Two'), 'Two');
assert.deepEqual(splitBullets('• One\n\n- Two\r\n▪ Three\n* Four\n– Five\n◦ Six'), ['One', 'Two', 'Three', 'Four', 'Five', 'Six']);
assert.equal(displayUrl('https://github.com/alex/'), 'github.com/alex');
assert.equal(hrefOf('linkedin.com/in/a'), 'https://linkedin.com/in/a');
assert.equal(hrefOf('http://a.com'), 'http://a.com');
assert.equal(fileName("José  O'Neil", 'pdf'), 'Jose-ONeil-Resume.pdf');
assert.equal(fileName('', 'docx'), 'Resume.docx');
const dx = toDoc({ ...SAMPLE, template: 'executive' });
assert.deepEqual(dx.sections.map((s) => s.heading).slice(0, 3), ['Executive Summary', 'Core Competencies', 'Leadership Experience']);
assert.equal(toDoc(emptyResume('A4')).sections.length, 0);
assert.ok(!JSON.stringify(toDoc(emptyResume('A4'))).includes('·'));
console.log('resume: ok');
