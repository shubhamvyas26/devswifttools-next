import type { Resume, YM, End, Doc, DocSection, Item, Timeline, Education, Project, Credential } from './types.ts';
import { SECTION_KIND, sectionOrder, templateById, heading } from './templates.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HIDDEN = /[\u00AD\u200B-\u200F\u2060\u202A-\u202E\uFEFF]/g; // soft hyphen, zero-widths, direction marks, BOM

export const fmtYM = (d: YM): string => (d ? `${MONTHS[d.m - 1]} ${d.y}` : '');

export const fmtRange = (start: YM, end: End, expected = false): string => {
  const e = end === 'present' ? 'Present' : fmtYM(end);
  const e2 = expected && e && end !== 'present' ? `Expected ${e}` : e;
  return [fmtYM(start), e2].filter(Boolean).join(' – ');
};

export const cleanLine = (s: string): string =>
  s.replace(HIDDEN, '').replace(/\s/g, ' ').trim().replace(/^(?:[•◦▪]|[-*–](?=\s))\s*/, '').replace(/ {2,}/g, ' ').trim();

export const splitBullets = (pasted: string): string[] => pasted.split(/\r?\n/).map(cleanLine).filter(Boolean);

export const displayUrl = (u: string): string => u.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/\/+$/, '');
export const hrefOf = (u: string): string => (/^[a-z][a-z0-9+.-]*:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`);

export const fileName = (name: string, ext: 'pdf' | 'docx'): string => {
  const n = name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return n ? `${n}-Resume.${ext}` : `Resume.${ext}`;
};

const bullets = (b: string[]) => b.map(cleanLine).filter(Boolean);
const join = (...p: string[]) => p.map(cleanLine).filter(Boolean).join(' · ');

function entry(title: string, org: string, right: string, sub: string, b: string[], link?: string): Item | null {
  const it = { k: 'entry' as const, title: cleanLine(title), org: cleanLine(org), right: cleanLine(right), sub: cleanLine(sub), bullets: bullets(b), ...(link ? { link } : {}) };
  return it.title || it.org || it.right || it.sub || it.bullets.length || it.link ? it : null;
}

const timeline = (t: Timeline) => entry(t.title, t.org, fmtRange(t.start, t.end), t.location, t.bullets);
const education = (e: Education) => {
  const title = [e.degree, e.field].map(cleanLine).filter(Boolean).join(', ');
  const grade = cleanLine(e.grade);
  return entry(title, e.school, fmtRange(e.start, e.end, e.expected), e.location, grade ? [`Grade: ${grade}`, ...e.bullets] : e.bullets);
};
const project = (p: Project) => {
  const u = cleanLine(p.link);
  return entry(p.name, '', fmtYM(p.date), join(p.subtitle, u ? displayUrl(u) : ''), p.bullets, u ? hrefOf(u) : undefined);
};
const credential = (c: Credential) =>
  entry(c.name, c.issuer, fmtYM(c.date), join(c.id.trim() ? `ID ${c.id}` : '', c.expiry ? `Expires ${fmtYM(c.expiry)}` : ''), []);

// Pure: same Resume in, same Doc out, so PDF and Word print identical words.
export function toDoc(r: Resume): Doc {
  const c = r.contact;
  const contact = [c.email, c.phone, c.location].map(cleanLine).filter(Boolean).map((text) => ({ text }) as { text: string; url?: string });
  for (const l of c.links) { const u = cleanLine(l.url); if (u) contact.push({ text: displayUrl(u), url: hrefOf(u) }); }
  const tpl = templateById(r.template);
  const sections: DocSection[] = [];
  for (const id of sectionOrder(r)) {
    if (id === 'contact') continue;
    const d = r.data[id] as unknown;
    let items: Item[] = [];
    switch (SECTION_KIND[id]) {
      case 'paragraph':
        items = ((d as string | undefined) ?? '').split(/\n\s*\n/).map((p) => p.replace(HIDDEN, '').replace(/\s+/g, ' ').trim()).filter(Boolean).map((text) => ({ k: 'para', text }));
        break;
      case 'timeline': items = ((d as Timeline[] | undefined) ?? []).map(timeline).filter((x) => x !== null); break;
      case 'education': items = ((d as Education[] | undefined) ?? []).map(education).filter((x) => x !== null); break;
      case 'project': items = ((d as Project[] | undefined) ?? []).map(project).filter((x) => x !== null); break;
      case 'credential': items = ((d as Credential[] | undefined) ?? []).map(credential).filter((x) => x !== null); break;
      case 'skills':
        items = ((d as { label: string; items: string }[] | undefined) ?? [])
          .map((g) => ({ k: 'skill' as const, label: cleanLine(g.label), text: cleanLine(g.items) })).filter((g) => g.text);
        break;
      case 'list': items = bullets((d as string[] | undefined) ?? []).map((text) => ({ k: 'line', text })); break;
    }
    if (items.length) sections.push({ id, heading: heading(tpl, id), items });
  }
  return { name: cleanLine(c.name), headline: cleanLine(c.headline), contact, sections };
}
