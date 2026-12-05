import type { Resume, SectionId, Timeline, Education, Project, Credential, YM } from './types.ts';
import { SECTION_KIND, sectionOrder, templateById, heading, hasData, blank } from './templates.ts';
import { cleanLine, toDoc } from './format.ts';

export type Issue = { level: 'error' | 'warn'; section: SectionId; text: string };

const ym = (d: YM) => (d ? d.y * 12 + d.m : 0);

// Text fields as printed, labelled "{Heading}: {label}" for the unprintable-character check.
function fields(r: Resume, id: SectionId): [string, string][] {
  const d = r.data[id] as unknown;
  const out: [string, string][] = [];
  const add = (label: string, v: string, bullets?: string[]) => {
    out.push([label, v]);
    for (const b of bullets ?? []) out.push(['bullet', b]);
  };
  switch (SECTION_KIND[id]) {
    case 'paragraph': out.push(['text', (d as string | undefined) ?? '']); break;
    case 'timeline': for (const t of (d as Timeline[] | undefined) ?? []) { add('title', t.title); add('organization', t.org); add('location', t.location, t.bullets); } break;
    case 'education': for (const e of (d as Education[] | undefined) ?? []) { add('degree', e.degree); add('field', e.field); add('school', e.school); add('location', e.location); add('grade', e.grade, e.bullets); } break;
    case 'project': for (const p of (d as Project[] | undefined) ?? []) { add('name', p.name); add('subtitle', p.subtitle); add('link', p.link, p.bullets); } break;
    case 'credential': for (const c of (d as Credential[] | undefined) ?? []) { add('name', c.name); add('issuer', c.issuer); add('ID', c.id); } break;
    case 'skills': for (const g of (d as { label: string; items: string }[] | undefined) ?? []) { add('group name', g.label); add('skills', g.items); } break;
    case 'list': for (const l of (d as string[] | undefined) ?? []) add('line', l); break;
  }
  return out;
}

export function issues(r: Resume, hasGlyph: (cp: number) => boolean): Issue[] {
  const tpl = templateById(r.template);
  const errors: Issue[] = [];
  const warns: Issue[] = [];
  const c = r.contact;
  const printed = new Set(toDoc(r).sections.map((s) => s.id));
  const seen = new Set<string>();

  const scan = (section: SectionId, where: string, text: string) => {
    for (const ch of cleanLine(text)) {
      const cp = ch.codePointAt(0)!;
      if (ch === ' ' || seen.has(ch) || hasGlyph(cp)) continue;
      seen.add(ch);
      errors.push({ level: 'error', section, text: `"${ch}" (U+${cp.toString(16).toUpperCase().padStart(4, '0')}) in ${where} can't be printed in this font. Remove or replace it.` });
    }
  };

  if (!cleanLine(c.name)) errors.push({ level: 'error', section: 'contact', text: 'Add your name.' });
  const h = (s: SectionId) => heading(tpl, s);
  for (const [label, v] of [['name', c.name], ['headline', c.headline], ['email', c.email], ['phone', c.phone], ['location', c.location]] as const) scan('contact', `${h('contact')}: ${label}`, v);
  for (const l of c.links) scan('contact', `${h('contact')}: link`, l.url);

  const email = c.email.trim();
  if (!email && !c.phone.trim()) warns.push({ level: 'warn', section: 'contact', text: 'Add an email or phone number so employers can reach you.' });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) warns.push({ level: 'warn', section: 'contact', text: "This email address doesn't look right." });

  for (const id of sectionOrder(r)) {
    if (id === 'contact') continue;
    if (!printed.has(id)) {
      if (tpl.required.includes(id)) warns.push({ level: 'warn', section: id, text: `${h(id)} is empty and won't be printed.` });
      continue;
    }
    for (const [label, v] of fields(r, id)) scan(id, `${h(id)}: ${label}`, v);
    const kind = SECTION_KIND[id];
    if (kind !== 'timeline' && kind !== 'education') continue;
    for (const e of (r.data[id] as (Timeline | Education)[] | undefined) ?? []) {
      const title = 'degree' in e ? [e.degree, e.field].map(cleanLine).filter(Boolean).join(', ') : cleanLine(e.title);
      if (!title) continue;
      if (!e.start && !e.end) warns.push({ level: 'warn', section: id, text: `"${title}" has no dates.` });
      else if (!e.start && kind === 'timeline') warns.push({ level: 'warn', section: id, text: `"${title}" has no start date.` });
      else if (e.start && e.end && e.end !== 'present' && ym(e.end) < ym(e.start)) warns.push({ level: 'warn', section: id, text: `"${title}" ends before it starts.` });
    }
  }
  return [...errors, ...warns];
}

// Filled sections that won't print; off: in the template but switched off (else the template has no such section).
export function hiddenData(r: Resume): { section: SectionId; heading: string; count: number; off: boolean }[] {
  const tpl = templateById(r.template);
  const shown = new Set(sectionOrder(r));
  return (Object.keys(r.data) as SectionId[]).filter((s) => !shown.has(s) && hasData(r, s)).map((section) => {
    const d: unknown = r.data[section];
    return { section, heading: heading(tpl, section), count: Array.isArray(d) ? d.filter((x) => !blank(x)).length : 1, off: tpl.order.includes(section) };
  });
}
