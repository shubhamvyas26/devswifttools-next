import type { Contact, Resume, SectionId, Style, YM } from './types.ts';
import { SECTION_KIND, TEMPLATES, emptyResume } from './templates.ts';

export const KEY = 'dst.resume.v1';

type O = Record<string, unknown>;
const isObj = (v: unknown): v is O => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = (o: O, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const objs = (v: unknown): O[] => (Array.isArray(v) ? v.filter(isObj) : []);
const ym = (v: unknown): YM => {
  if (!isObj(v)) return null;
  const y = own(v, 'y'), m = own(v, 'm');
  return Number.isInteger(y) && (y as number) >= 1950 && (y as number) <= 2100 && Number.isInteger(m) && (m as number) >= 1 && (m as number) <= 12
    ? { y: y as number, m: m as number } : null;
};
const end = (v: unknown) => (v === 'present' ? 'present' as const : ym(v));
const S = (o: O, ...ks: string[]) => Object.fromEntries(ks.map((k) => [k, str(own(o, k))]));

// One coercer per Kind; each takes the raw section value and returns it, or undefined to omit.
const COERCE: Partial<Record<string, (v: unknown) => unknown>> = {
  paragraph: (v) => (typeof v === 'string' ? v : undefined),
  list: (v) => (Array.isArray(v) ? strs(v) : undefined),
  timeline: (v) => Array.isArray(v) ? objs(v).map((o) => ({ ...S(o, 'title', 'org', 'location'), start: ym(own(o, 'start')), end: end(own(o, 'end')), bullets: strs(own(o, 'bullets')) })) : undefined,
  education: (v) => Array.isArray(v) ? objs(v).map((o) => ({ ...S(o, 'degree', 'field', 'school', 'location'), start: ym(own(o, 'start')), end: end(own(o, 'end')), expected: own(o, 'expected') === true, ...S(o, 'grade'), bullets: strs(own(o, 'bullets')) })) : undefined,
  project: (v) => Array.isArray(v) ? objs(v).map((o) => ({ ...S(o, 'name', 'subtitle', 'link'), date: ym(own(o, 'date')), bullets: strs(own(o, 'bullets')) })) : undefined,
  credential: (v) => Array.isArray(v) ? objs(v).map((o) => ({ ...S(o, 'name', 'issuer'), date: ym(own(o, 'date')), ...S(o, 'id'), expiry: ym(own(o, 'expiry')) })) : undefined,
  skills: (v) => Array.isArray(v) ? objs(v).map((o) => S(o, 'label', 'items')) : undefined,
};

export function parseResume(json: unknown): Resume | null {
  try {
    if (!isObj(json) || own(json, 'v') !== 1) return null;
    const tpl = TEMPLATES.find((t) => t.id === own(json, 'template'));
    if (!tpl) return null;
    const r = emptyResume('A4');
    r.template = tpl.id;
    const st = own(json, 'style'), s = isObj(st) ? st : {};
    const pick = <T extends string>(k: string, ok: T[], d: T): T => ok.find((x) => x === own(s, k)) ?? d;
    r.style = { font: pick<Style['font']>('font', ['sans', 'serif'], 'sans'), size: pick<Style['size']>('size', ['compact', 'normal'], 'normal'), paper: pick<Style['paper']>('paper', ['A4', 'Letter'], 'A4') };
    const en = own(json, 'enabled');
    const ids = Object.keys(SECTION_KIND) as SectionId[];
    r.enabled = Array.isArray(en) ? [...new Set(ids.filter((i) => en.includes(i)))] : [];
    const c = own(json, 'contact'), co = isObj(c) ? c : {};
    const links = Array.isArray(own(co, 'links')) ? objs(own(co, 'links')).slice(0, 4).map((l) => S(l, 'label', 'url')) : [];
    r.contact = { ...S(co, 'name', 'headline', 'email', 'phone', 'location'), links } as Contact;
    const d = own(json, 'data');
    if (isObj(d)) for (const id of ids) {
      const f = COERCE[SECTION_KIND[id]]; const val = f && Object.hasOwn(d, id) ? f(d[id]) : undefined;
      if (val !== undefined) Object.defineProperty(r.data, id, { value: val, enumerable: true, writable: true, configurable: true });
    }
    return r;
  } catch { return null; }
}

export function loadDraft(s: Pick<Storage, 'getItem' | 'setItem'>): { resume: Resume | null; error?: string } {
  let raw: string | null = null;
  try { raw = s.getItem(KEY); } catch { /* unreadable storage is treated like a bad draft */ }
  if (raw == null) return { resume: null };
  try { const r = parseResume(JSON.parse(raw)); if (r) return { resume: r }; } catch { /* fall through */ }
  try { s.setItem(`${KEY}.unreadable`, raw); } catch { /* keep going: the notice still shows */ } // kept, so autosave can't destroy it
  return { resume: null, error: 'Your saved draft could not be read, so a new one was started.' };
}

export function saveDraft(s: Pick<Storage, 'setItem'>, r: Resume): string | undefined {
  try { s.setItem(KEY, JSON.stringify(r)); } catch { return 'Your browser is not saving drafts. Save it as a file to keep it.'; }
}

export const clearDraft = (s: Pick<Storage, 'removeItem'>): void => { try { s.removeItem(KEY); } catch { /* nothing to clear */ } };
