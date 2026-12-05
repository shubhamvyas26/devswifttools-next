// Self-check for the resume builder core. Run: node --experimental-strip-types src/lib/resume/resume.check.ts
import assert from 'node:assert/strict';
import { KEY, parseResume, loadDraft, saveDraft, clearDraft } from './store.ts';
import type { Resume } from './types.ts';
import { TEMPLATES, SECTION_KIND, DEFAULT_HEADING, sectionOrder, switchTemplate, emptyResume, SAMPLE, optionalOf, templateById, defaultPaper, hasData } from './templates.ts';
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

// toDoc mapping on a hand-built resume
const hb: Resume = {
  ...emptyResume('A4'),
  template: 'tech', enabled: ['projects', 'certifications'],
  contact: { name: ' Sam ', headline: '', email: 'a@b.co', phone: '555-0100', location: 'Oslo', links: [{ label: 'x', url: '' }, { label: 'gh', url: 'https://github.com/sam/' }] },
  data: {
    summary: 'One​ line.\n\n  \nSecond para.',
    experience: [
      { title: 'Dev', org: 'Acme', location: '', start: null, end: { y: 2020, m: 5 }, bullets: ['• Did x', '  ', ''] },
      { title: 'Ops', org: '', location: '', start: null, end: 'present', bullets: [] },
      { title: '', org: '', location: '', start: null, end: null, bullets: ['', ' '] },
    ],
    education: [
      { degree: '', field: 'Physics', school: 'MIT', location: '', start: { y: 2015, m: 9 }, end: { y: 2019, m: 6 }, expected: false, grade: '3.9', bullets: ['Thesis'] },
      { degree: 'BSc', field: 'Math', school: 'U', location: '', start: null, end: null, expected: false, grade: '', bullets: [] },
    ],
    projects: [{ name: 'P', subtitle: 'Tool', link: 'example.com/p/', date: { y: 2022, m: 2 }, bullets: [] }],
    certifications: [{ name: 'AWS', issuer: 'Amazon', date: null, id: 'X1', expiry: { y: 2027, m: 1 } }, { name: ' ', issuer: '', date: null, id: '', expiry: null }],
    skills: [{ label: 'Langs', items: 'TS, Go' }, { label: 'Empty', items: ' ' }],
  },
};
const hd = toDoc(hb);
assert.deepEqual(hd.contact, [{ text: 'a@b.co' }, { text: '555-0100' }, { text: 'Oslo' }, { text: 'github.com/sam', url: 'https://github.com/sam/' }]);
assert.equal(hd.name, 'Sam');
assert.deepEqual(toDoc({ ...hb, contact: { ...hb.contact, email: ' ', phone: '', links: [] } }).contact, [{ text: 'Oslo' }]);
const sec = (id: string) => hd.sections.find((s) => s.id === id)!.items;
assert.deepEqual(sec('summary'), [{ k: 'para', text: 'One line.' }, { k: 'para', text: 'Second para.' }]);
assert.deepEqual(sec('experience'), [
  { k: 'entry', title: 'Dev', org: 'Acme', right: 'May 2020', sub: '', bullets: ['Did x'] },
  { k: 'entry', title: 'Ops', org: '', right: 'Present', sub: '', bullets: [] },
]);
assert.deepEqual(sec('education'), [
  { k: 'entry', title: 'Physics', org: 'MIT', right: 'Sep 2015 – Jun 2019', sub: '', bullets: ['Grade: 3.9', 'Thesis'] },
  { k: 'entry', title: 'BSc, Math', org: 'U', right: '', sub: '', bullets: [] },
]);
assert.deepEqual(sec('projects'), [{ k: 'entry', title: 'P', org: '', right: 'Feb 2022', sub: 'Tool · example.com/p', bullets: [], link: 'https://example.com/p/' }]);
assert.deepEqual(sec('certifications'), [{ k: 'entry', title: 'AWS', org: 'Amazon', right: '', sub: 'ID X1 · Expires Jan 2027', bullets: [] }]);
assert.deepEqual(sec('skills'), [{ k: 'skill', label: 'Langs', text: 'TS, Go' }]);
{ // final #3: a zero-width space pasted into a link is gone from both the text and the href
  const z = toDoc({ ...hb, contact: { ...hb.contact, links: [{ label: 'gh', url: ' github.com/\u200Bsam ' }] }, data: { ...hb.data, projects: [{ name: 'P', subtitle: '', link: 'example.com/\u200Bp', date: null, bullets: [] }] } });
  assert.deepEqual(z.contact.at(-1), { text: 'github.com/sam', url: 'https://github.com/sam' });
  const zp = z.sections.find((x) => x.id === 'projects')!.items[0];
  assert.ok(zp.k === 'entry' && zp.link === 'https://example.com/p' && zp.sub === 'example.com/p', JSON.stringify(zp));
}
import { issues, hiddenData } from './validate.ts';
{
  const all = () => true;
  const e0 = issues(emptyResume('A4'), all);
  assert.deepEqual(e0.filter((i) => i.level === 'error').map((i) => i.text), ['Add your name.']);
  assert.equal(e0.filter((i) => i.text.endsWith("is empty and won't be printed.")).length, 4);
  assert.equal(issues(SAMPLE, all).filter((i) => i.level === 'error').length, 0);
  const dev = issues({ ...SAMPLE, contact: { ...SAMPLE.contact, name: 'अजय' } }, (cp) => cp < 0x0900);
  assert.equal(dev.filter((i) => i.level === 'error').length, 3);
  assert.ok(dev[0].text.startsWith('"अ" (U+0905) in Contact: name'), dev[0].text); // final #2: code point shown
  // final #2: non-space whitespace prints as a space, invisible marks are stripped, neither is flagged
  assert.equal(cleanLine('a\u2002b\u3000c\u2028d\ve\u00A0f'), 'a b c d e f');
  assert.equal(cleanLine('\u200Ea\u200F\u2060b\u202A\u202Ec'), 'abc');
  assert.deepEqual(toDoc({ ...SAMPLE, data: { ...SAMPLE.data, summary: 'x\u2002y\u200Ez' } }).sections.find((s) => s.id === 'summary')!.items, [{ k: 'para', text: 'x yz' }]);
  const ascii = (cp: number) => cp < 0x80;
  assert.deepEqual(issues({ ...SAMPLE, contact: { ...SAMPLE.contact, name: 'Al\u2002ex\u200E M\u3000organ' } }, ascii).filter((i) => i.level === 'error'), []);
  // final #9: a dated-but-unstarted job is flagged; education with only an end date is not
  const nostart = { ...SAMPLE, data: { ...SAMPLE.data, experience: [{ ...SAMPLE.data.experience![0], start: null }], education: [{ ...SAMPLE.data.education![0], start: null }] } };
  assert.deepEqual(issues(nostart, all).filter((i) => i.text.includes('start date')).map((i) => i.text), ['"Senior Software Engineer" has no start date.']);
  // final #10: switched-off sections are told apart from ones the template lacks; blank entries aren't counted
  const offd = hiddenData({ ...emptyResume('A4'), data: { languages: ['English', ' ', ''], residency: [{ title: 'R', org: '', location: '', start: null, end: null, bullets: [] }] } });
  assert.deepEqual(offd, [{ section: 'languages', heading: 'Languages', count: 1, off: true }, { section: 'residency', heading: DEFAULT_HEADING.residency, count: 1, off: false }]);
  const back = { ...SAMPLE, data: { ...SAMPLE.data, experience: [{ ...SAMPLE.data.experience![0], start: { y: 2022, m: 5 }, end: { y: 2021, m: 1 } as { y: number; m: number } }] } };
  assert.ok(issues(back, all).some((i) => i.text.endsWith('ends before it starts.')));
  assert.ok(hiddenData(switchTemplate({ ...SAMPLE, template: 'medical' }, 'sales')).some((h) => h.section === 'residency'));
  const bad = { ...SAMPLE, contact: { ...SAMPLE.contact, email: 'nope' }, data: { ...SAMPLE.data, experience: [{ ...SAMPLE.data.experience![0], start: null, end: null }] } };
  assert.deepEqual(issues(bad, all).map((i) => i.text), ["This email address doesn't look right.", '"Senior Software Engineer" has no dates.']);
}
// Task 4: fonts + layout
assert.deepEqual(toDoc({ ...SAMPLE, data: { ...SAMPLE.data, summary: 'a\nb\t c\n\n d  e' } }).sections.find((s) => s.id === 'summary')!.items,
  [{ k: 'para', text: 'a b c' }, { k: 'para', text: 'd e' }], 'para whitespace collapses');
import { readFileSync } from 'node:fs';
import { metricsOf, FONT_FILES, type FontBytes } from './fonts.ts';
import { layout, wrap, PAPER } from './layout.ts';
{
  const nodeFonts = (f: 'sans' | 'serif'): FontBytes => Object.fromEntries(Object.entries(FONT_FILES[f]).map(([k, p]) => [k, new Uint8Array(readFileSync(`public${p}`))])) as FontBytes;
  const m = await metricsOf(nodeFonts('sans'));
  const style = { font: 'sans', size: 'normal', paper: 'A4' } as const;
  const right = PAPER.A4[0] - 54;
  const fits = (pp: ReturnType<typeof layout>) => pp.every((p) => p.runs.every((r) => r.x + m.width(r.face, r.text, r.size, r.spacing) <= right + 0.01));
  const pages = layout(toDoc(SAMPLE), style, m);
  assert.deepEqual(layout(toDoc(SAMPLE), style, m), pages, 'deterministic');
  const x0 = SAMPLE.data.experience![0];
  const long = { ...SAMPLE, data: { ...SAMPLE.data, experience: Array.from({ length: 20 }, (_, i) => ({ ...x0, title: `Role ${i}` })) } };
  const lp = layout(toDoc(long), style, m);
  assert.ok(lp.length >= 3 && fits(lp));
  for (const p of lp) {
    assert.ok(p.runs.length > 0, 'no empty page');
    const lastY = Math.max(...p.runs.map((r) => r.y));
    assert.ok(!p.runs.some((r) => r.y === lastY && (r.role === 'heading' || r.role === 'title')), 'page ends on a heading or entry title');
  }
  // final #11: a width narrower than one character still wraps every word, with no empty lines
  const narrow = wrap(m, [{ face: 'regular', text: 'Wm a' }], 1, 10);
  assert.ok(narrow.length >= 3 && narrow.every((l) => l.length > 0 && l.every((q) => q.text)), JSON.stringify(narrow));
  const giant = { ...SAMPLE, data: { ...SAMPLE.data, experience: [{ ...x0, bullets: Array(40).fill('A bullet long enough to wrap onto a second line of the resume page, really quite long.') }] } };
  assert.ok(layout(toDoc(giant), style, m).length >= 2);
  const url = { ...SAMPLE, data: { ...SAMPLE.data, summary: 'https://example.com/' + 'ab/'.repeat(40) + ' Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetzrindfleisch' } };
  assert.ok(fits(layout(toDoc(url), style, m)), 'long strings wrap inside the margin');
  // A 6-line bullet straddling a page break leaves ≥ 2 lines on each page; an entry with no bullets ends its chain.
  let straddled = false;
  for (let k = 30; k < 70; k++) {
    const six = { ...SAMPLE, data: { ...SAMPLE.data, experience: [{ ...x0, bullets: [...Array(k).fill('Short.'), 'zeta '.repeat(128).trim()] }] } };
    const per = layout(toDoc(six), style, m).map((p) => p.runs.filter((r) => r.text.includes('zeta')).length);
    assert.equal(per.reduce((a, b) => a + b, 0), 6, 'fixture bullet is 6 lines');
    assert.ok(per.every((c) => c === 0 || c >= 2), `bullet split ${per}`);
    if (per.filter((c) => c > 0).length > 1) straddled = true;
  }
  assert.ok(straddled, 'some 6-line bullet split across pages');
  const { toPdf } = await import('./pdf.ts');
  const { toDocx } = await import('./docx.ts');
  const { unzipSync, strFromU8 } = await import('fflate');
  const pdf = await toPdf(pages, nodeFonts('sans'), { name: 'Alex Morgan', lang: 'en' });
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pd = await pdfjs.getDocument({ data: pdf.slice() }).promise;
  let text = '';
  for (let i = 1; i <= pd.numPages; i++) text += (await (await pd.getPage(i)).getTextContent()).items.map((it: any) => it.str + (it.hasEOL ? '\n' : ' ')).join('');
  let at = -1;
  for (const s of toDoc(SAMPLE).sections) { const i = text.indexOf(s.heading.toUpperCase()); assert.ok(i > at, `PDF order: ${s.heading}`); at = i; }
  assert.ok(text.indexOf(x0.title) < text.indexOf('Present', text.indexOf(x0.title) - 1), 'title read before its dates');
  assert.equal(((await pd.getMetadata()).info as any).Title, 'Alex Morgan – Resume');
  { // measure == draw: layout widths must equal what pdf-lib draws
    const { PDFDocument } = await import('@cantoo/pdf-lib'); const fk = await import('@pdf-lib/fontkit');
    const d = await PDFDocument.create(); d.registerFontkit((fk as any).default ?? fk);
    const bytes = nodeFonts('sans'); const F: any = {};
    for (const k of ['regular', 'semibold', 'bold'] as const) F[k] = await d.embedFont(bytes[k]);
    for (const p of pages) for (const r of p.runs) {
      const dw = F[r.face].widthOfTextAtSize(r.text, r.size) + (r.spacing ?? 0) * Math.max(0, [...r.text].length - 1);
      assert.ok(Math.abs(dw - m.width(r.face, r.text, r.size, r.spacing)) < 0.01, `measure==draw: ${r.text}`);
    }
  }
  const dx = await toDocx(toDoc(SAMPLE), style);
  const xml = strFromU8(unzipSync(dx)['word/document.xml']);
  at = -1;
  for (const s of toDoc(SAMPLE).sections) { const i = xml.indexOf(s.heading.replace(/&/g, '&amp;')); assert.ok(i > at, `DOCX order: ${s.heading}`); at = i; }
  assert.ok(!xml.includes('<w:tbl>'), 'no tables');
  const { writeFileSync } = await import('node:fs');
  const out = process.env.RESUME_OUT;
  // final #1/#4/#7/#8: Word file matches the PDF's spacing, indent and wording, with the person as author
  const files = unzipSync(dx);
  const sty = strFromU8(files['word/styles.xml']), core = strFromU8(files['docProps/core.xml']), num = strFromU8(files['word/numbering.xml']);
  assert.ok(/w:line="300"/.test(sty), 'default line spacing 1.25');
  assert.ok(xml.includes('w:after="160"') && xml.includes('w:after="80"'), 'header and entry spacing');
  assert.ok(num.includes('w:left="240"') && num.includes('w:hanging="240"'), 'bullet indent');
  assert.ok(core.includes('<dc:creator>Alex Morgan</dc:creator>') && core.includes('<cp:lastModifiedBy>Alex Morgan</cp:lastModifiedBy>') && !core.includes('DevSwiftTools'), core);
  const para2 = { ...SAMPLE, data: { ...SAMPLE.data, summary: 'One.\n\nTwo.' } };
  assert.ok(strFromU8(unzipSync(await toDocx(toDoc(para2), style))['word/document.xml']).includes('w:after="60"'), 'gap between summary paragraphs');
  const school = { ...emptyResume('A4'), contact: { ...emptyResume('A4').contact, name: 'Sam' }, data: { education: [{ degree: '', field: '', school: 'Lincoln High School', location: '', start: null, end: { y: 2024, m: 6 }, expected: false, grade: '', bullets: [] }] } };
  const sdx = await toDocx(toDoc(school), style);
  const sxml = strFromU8(unzipSync(sdx)['word/document.xml']);
  assert.ok(sxml.includes('>Lincoln High School<') && !sxml.includes(', Lincoln'), 'no comma before a school with no degree');
  if (out) { writeFileSync(`${out}/Alex-Morgan-Resume.pdf`, pdf); writeFileSync(`${out}/Alex-Morgan-Resume.docx`, dx); writeFileSync(`${out}/School-Only.docx`, sdx); }
  const t = performance.now(); layout(toDoc(long), style, m); console.log(`layout ${(performance.now() - t).toFixed(1)} ms; ₹ in font: ${m.hasGlyph(0x20b9)}`);
}
{
  const mem = new Map<string, string>();
  const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  saveDraft(st, SAMPLE); assert.deepEqual(loadDraft(st).resume, SAMPLE);
  assert.deepEqual(loadDraft({ getItem: () => null, setItem: () => undefined }), { resume: null });
  mem.set(KEY, '{not json'); assert.equal(loadDraft(st).resume, null); assert.ok(loadDraft(st).error);
  assert.equal(mem.get(`${KEY}.unreadable`), '{not json', 'an unreadable draft is copied aside before autosave overwrites it');
  clearDraft(st); assert.equal(mem.has(KEY), false);
  assert.equal(parseResume({ v: 2 }), null);
  assert.equal(parseResume({ ...SAMPLE, template: 'nope' }), null);
  const pr = parseResume({ v: 1, template: 'tech', contact: { name: 'A', links: [1, { label: 'a', url: 'b' }, { label: 'c' }] }, enabled: ['awards', 'bogus'], data: { experience: [{ title: 'X', start: { y: 3000, m: 1 }, end: 'present', bullets: ['a', 2] }, 7], bogus: [1], skills: 'x', education: [{ expected: 'yes' }] } })!;
  assert.equal(pr.data.experience!.length, 1); assert.equal(pr.data.experience![0].start, null);
  assert.equal(pr.data.experience![0].end, 'present'); assert.deepEqual(pr.data.experience![0].bullets, ['a']);
  assert.equal(pr.contact.email, ''); assert.equal(pr.contact.links.length, 2); assert.equal(pr.contact.links[1].url, '');
  assert.deepEqual(pr.enabled, ['awards']); assert.ok(!('bogus' in pr.data)); assert.ok(!('skills' in pr.data));
  assert.equal(pr.data.education![0].expected, false);
  for (const bad of [null, 42, [], 'x', { v: 1, template: 'tech', data: null, contact: 5, style: 'x', enabled: 'x' }]) assert.doesNotThrow(() => parseResume(bad));
  const pp = parseResume(JSON.parse('{"__proto__":{"x":1},"v":1,"template":"tech","contact":{"__proto__":{"y":1},"name":"Z"},"data":{"__proto__":[1],"experience":[{"__proto__":{"title":"p"}}]}}'))!;
  assert.equal(pp.contact.name, 'Z'); assert.equal(pp.data.experience![0].title, ''); assert.equal(({} as Record<string, unknown>).x, undefined);
  assert.equal(saveDraft({ setItem: () => { throw new Error('quota'); } }, SAMPLE), 'Your browser is not saving drafts. Save it as a file to keep it.');
}
{
  const e = { ...emptyResume('A4'), data: { education: [{ degree: '', field: '', school: '', location: '', start: null, end: 'present' as const, expected: true, grade: '', bullets: [] }] } };
  assert.equal(hasData(e, 'education'), false, 'booleans and end "present" alone are not data');
}
console.log('resume: ok');
