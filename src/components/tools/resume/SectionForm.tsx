'use client';

/** The form for one section, chosen by its kind: contact, paragraph, a list of lines, or a list of entries. */

import { useEffect, useId, useRef, useState } from 'react';
import type { Contact, Credential, Education, End, Project, Resume, SectionId, SkillGroup, Timeline, YM } from '@/lib/resume/types';
import { SECTION_KIND, blank, heading, templateById } from '@/lib/resume/templates';
import { splitBullets } from '@/lib/resume/format';

type Upd = (fn: (r: Resume) => Resume) => void;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Text({ label, value, onChange, type = 'text', auto, wide }: { label: string; value: string; onChange: (v: string) => void; type?: string; auto?: string; wide?: boolean }) {
  return (
    <label className={`field${wide ? ' rb-wide' : ''}`}>
      <span>{label}</span>
      <input className="ctl" type={type} value={value} autoComplete={auto ?? 'off'} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Raw lines while typing (so the preview follows), cleaned bullets on blur. Split/join round-trips, so nothing is lost. */
function Lines({ label, value, onChange, hint = 'One point per line' }: { label: string; value: string[]; onChange: (v: string[]) => void; hint?: string }) {
  const id = useId();
  return (
    <label className="field rb-wide">
      <span>{label}</span>
      <textarea className="ctl" rows={4} value={value.join('\n')} aria-describedby={id}
        onChange={(e) => onChange(e.target.value.split('\n'))} onBlur={(e) => onChange(splitBullets(e.target.value))} />
      <small className="help" id={id}>{hint}</small>
    </label>
  );
}

/** Month and year selects. A half-picked date is kept here until both halves are set. */
function MonthYear({ label, value, onChange, disabled, children }: { label: string; value: YM; onChange: (v: YM) => void; disabled?: boolean; children?: React.ReactNode }) {
  const key = value ? `${value.y}-${value.m}` : '';
  const [part, setPart] = useState({ m: value?.m ?? 0, y: value?.y ?? 0 });
  const [seen, setSeen] = useState(key);
  const partKey = part.m && part.y ? `${part.y}-${part.m}` : '';
  if (key !== seen) { // changed from outside (moved, opened, Present): show it, unless it is just this half-picked date committing
    setSeen(key);
    if (key !== partKey) setPart({ m: value?.m ?? 0, y: value?.y ?? 0 });
  }
  const pick = (p: { m: number; y: number }) => { setPart(p); onChange(p.m && p.y ? { y: p.y, m: p.m } : null); };
  const now = new Date().getFullYear();
  const years = Array.from({ length: now + 6 - 1960 + 1 }, (_, i) => now + 6 - i);
  if (part.y && !years.includes(part.y)) years.push(part.y); // an older saved year still shows
  return (
    <fieldset className="field rb-date">
      <legend>{label}</legend>
      <div className="rb-ym">
        <select className="ctl" aria-label={`${label} month`} value={part.m} disabled={disabled} onChange={(e) => pick({ ...part, m: +e.target.value })}>
          <option value={0}>Month</option>
          {MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
        </select>
        <select className="ctl" aria-label={`${label} year`} value={part.y} disabled={disabled} onChange={(e) => pick({ ...part, y: +e.target.value })}>
          <option value={0}>Year</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      {children}
    </fieldset>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="rb-check"><input type="checkbox" className="chk" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}

function EndDate({ value, onChange, children }: { value: End; onChange: (v: End) => void; children?: React.ReactNode }) {
  const present = value === 'present';
  return (
    <MonthYear label="End" value={present ? null : value} disabled={present} onChange={onChange}>
      <div className="rb-checks"><Check label="Present" checked={present} onChange={(on) => onChange(on ? 'present' : null)} />{children}</div>
    </MonthYear>
  );
}

let seq = 0; // UI-only keys, so per-entry state (a half-picked date) follows its entry when entries move or go

/** A reorderable list of entries. An empty section shows one blank entry to fill. */
function Entries<T extends object>({ items, set, fresh, name, add = 'Add entry', render }: {
  items: T[]; set: (v: T[]) => void; fresh: () => T; name: (t: T) => string; add?: string; render: (t: T, up: (p: Partial<T>) => void) => React.ReactNode;
}) {
  const list = items.length ? items : [fresh()];
  const [ids, setIds] = useState<number[]>(() => list.map(() => ++seq));
  let keys = ids;
  if (keys.length !== list.length) { keys = list.map((_, i) => ids[i] ?? ++seq); setIds(keys); } // replaced from outside (opened file)
  const box = useRef<HTMLDivElement>(null);
  const focusAt = useRef(-1);
  useEffect(() => {
    if (focusAt.current < 0) return;
    const el = box.current?.querySelectorAll('.rb-entry')[focusAt.current]?.querySelector<HTMLElement>('input,select,textarea') ?? box.current?.querySelector<HTMLElement>('.rb-add');
    focusAt.current = -1;
    el?.focus();
  });
  const at = (i: number, t: T) => set(list.map((x, j) => (j === i ? t : x)));
  const swap = <X,>(a: X[], i: number, d: number) => { const n = [...a]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; };
  const move = (i: number, d: number) => { setIds(swap(keys, i, d)); set(swap(list, i, d)); };
  const remove = (i: number) => {
    const rest = keys.filter((_, j) => j !== i);
    setIds(rest.length ? rest : [++seq]); // the last one gone: a fresh blank entry shows in its place
    focusAt.current = i < rest.length ? i : Infinity; // the entry that moved up into its place, else Add
    set(list.filter((_, j) => j !== i));
  };
  return (
    <div className="rb-entries" ref={box}>
      {list.map((t, i) => {
        const title = name(t).trim(), what = title ? `"${title}"` : `entry ${i + 1}`;
        return (
          <section key={keys[i]} className="rb-entry">
            <header>
              <h3>{title || `Entry ${i + 1}`}</h3>
              {items.length > 0 && <>
                <button type="button" className="wb-btn ghost" aria-label={`Move ${what} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="wb-btn ghost" aria-label={`Move ${what} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="wb-btn ghost" aria-label={`Remove ${what}`}
                  onClick={() => { if (blank(t) || confirm(`Remove ${what}? What you typed in it will be lost.`)) remove(i); }}>Remove</button>
              </>}
            </header>
            <div className="fields">{render(t, (p) => at(i, { ...t, ...p }))}</div>
          </section>
        );
      })}
      <button type="button" className="wb-btn rb-add" onClick={() => { setIds([...keys, ++seq]); set([...list, fresh()]); }}>{add}</button>
    </div>
  );
}

const T0 = (): Timeline => ({ title: '', org: '', location: '', start: null, end: null, bullets: [] });
const E0 = (): Education => ({ degree: '', field: '', school: '', location: '', start: null, end: null, expected: false, grade: '', bullets: [] });
const P0 = (): Project => ({ name: '', subtitle: '', link: '', date: null, bullets: [] });
const C0 = (): Credential => ({ name: '', issuer: '', date: null, id: '', expiry: null });
const S0 = (): SkillGroup => ({ label: '', items: '' });

function ContactForm({ c, set }: { c: Contact; set: (c: Contact) => void }) {
  const links = c.links.length ? c.links : [{ label: '', url: '' }];
  const up = (p: Partial<Contact>) => set({ ...c, ...p });
  const link = (i: number, p: Partial<Contact['links'][number]>) => up({ links: links.map((l, j) => (j === i ? { ...l, ...p } : l)) });
  return (
    <>
      <div className="fields">
        <Text label="Full name" value={c.name} onChange={(name) => up({ name })} auto="name" />
        <Text label="Headline" value={c.headline} onChange={(headline) => up({ headline })} auto="organization-title" />
        <Text label="Email" type="email" value={c.email} onChange={(email) => up({ email })} auto="email" />
        <Text label="Phone" type="tel" value={c.phone} onChange={(phone) => up({ phone })} auto="tel" />
        <Text label="Location" value={c.location} onChange={(location) => up({ location })} auto="address-level2" />
      </div>
      <fieldset className="rb-group">
        <legend>Links</legend>
        <p className="rb-help">Up to 4, such as LinkedIn, GitHub or a portfolio. The address is what prints.</p>
        {links.map((l, i) => (
          <div key={i} className="rb-link">
            <Text label={`Link ${i + 1} label`} value={l.label} onChange={(label) => link(i, { label })} />
            <Text label={`Link ${i + 1} URL`} type="url" value={l.url} onChange={(url) => link(i, { url })} />
            {c.links.length > 0 && <button type="button" className="wb-btn ghost" aria-label={`Remove link ${i + 1}`} onClick={() => up({ links: links.filter((_, j) => j !== i) })}>Remove</button>}
          </div>
        ))}
        <button type="button" className="wb-btn rb-add" disabled={links.length >= 4} onClick={() => up({ links: [...links, { label: '', url: '' }] })}>Add link</button>
      </fieldset>
    </>
  );
}

export default function SectionForm({ r, id, set }: { r: Resume; id: SectionId; set: Upd }) {
  const put = (v: unknown) => set((x) => ({ ...x, data: { ...x.data, [id]: v } }));
  const d = r.data as Record<SectionId, unknown>;
  const h = heading(templateById(r.template), id);
  switch (SECTION_KIND[id]) {
    case 'contact':
      return <ContactForm c={r.contact} set={(contact) => set((x) => ({ ...x, contact }))} />;
    case 'paragraph': {
      const v = (d[id] as string | undefined) ?? '';
      return (
        <label className="field">
          <span>{h}</span>
          <textarea className="ctl rb-para" rows={6} value={v} onChange={(e) => put(e.target.value)} aria-describedby="rb-para-help" />
          <small className="help" id="rb-para-help">Two to four sentences. A blank line starts a new paragraph.</small>
        </label>
      );
    }
    case 'list':
      return <Lines label={h} value={(d[id] as string[] | undefined) ?? []} onChange={put} hint="One item per line" />;
    case 'skills':
      return <Entries<SkillGroup> items={(d[id] as SkillGroup[] | undefined) ?? []} set={put} fresh={S0} name={(g) => g.label} add="Add group" render={(g, up) => <>
        <Text label="Group" value={g.label} onChange={(label) => up({ label })} />
        <Text label="Skills, separated by commas" value={g.items} onChange={(items) => up({ items })} wide />
      </>} />;
    case 'timeline':
      return <Entries<Timeline> items={(d[id] as Timeline[] | undefined) ?? []} set={put} fresh={T0} name={(t) => t.title} render={(t, up) => <>
        <Text label="Title" value={t.title} onChange={(title) => up({ title })} />
        <Text label="Organization" value={t.org} onChange={(org) => up({ org })} />
        <Text label="Location" value={t.location} onChange={(location) => up({ location })} />
        <MonthYear label="Start" value={t.start} onChange={(start) => up({ start })} />
        <EndDate value={t.end} onChange={(end) => up({ end })} />
        <Lines label="Highlights" value={t.bullets} onChange={(bullets) => up({ bullets })} />
      </>} />;
    case 'education':
      return <Entries<Education> items={(d[id] as Education[] | undefined) ?? []} set={put} fresh={E0} name={(e) => [e.degree, e.field].filter((x) => x.trim()).join(', ')} render={(e, up) => <>
        <Text label="Degree" value={e.degree} onChange={(degree) => up({ degree })} />
        <Text label="Field of study" value={e.field} onChange={(field) => up({ field })} />
        <Text label="School" value={e.school} onChange={(school) => up({ school })} />
        <Text label="Location" value={e.location} onChange={(location) => up({ location })} />
        <MonthYear label="Start" value={e.start} onChange={(start) => up({ start })} />
        <EndDate value={e.end} onChange={(end) => up({ end })}><Check label="Expected" checked={e.expected} onChange={(expected) => up({ expected })} /></EndDate>
        <Text label="Grade" value={e.grade} onChange={(grade) => up({ grade })} />
        <Lines label="Details" value={e.bullets} onChange={(bullets) => up({ bullets })} />
      </>} />;
    case 'project':
      return <Entries<Project> items={(d[id] as Project[] | undefined) ?? []} set={put} fresh={P0} name={(p) => p.name} render={(p, up) => <>
        <Text label="Name" value={p.name} onChange={(name) => up({ name })} />
        <Text label="Subtitle" value={p.subtitle} onChange={(subtitle) => up({ subtitle })} />
        <Text label="Link" type="url" value={p.link} onChange={(link) => up({ link })} />
        <MonthYear label="Date" value={p.date} onChange={(date) => up({ date })} />
        <Lines label="Highlights" value={p.bullets} onChange={(bullets) => up({ bullets })} />
      </>} />;
    case 'credential':
      return <Entries<Credential> items={(d[id] as Credential[] | undefined) ?? []} set={put} fresh={C0} name={(c) => c.name} render={(c, up) => <>
        <Text label="Name" value={c.name} onChange={(name) => up({ name })} />
        <Text label="Issued by" value={c.issuer} onChange={(issuer) => up({ issuer })} />
        <MonthYear label="Date" value={c.date} onChange={(date) => up({ date })} />
        <MonthYear label="Expires" value={c.expiry} onChange={(expiry) => up({ expiry })} />
        <Text label="ID or number" value={c.id} onChange={(cid) => up({ id: cid })} />
      </>} />;
  }
}
