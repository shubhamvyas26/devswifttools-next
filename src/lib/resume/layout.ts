import type { Doc, Face, Page, Run, SectionId, Style } from './types.ts';
import type { Metrics } from './fonts.ts';

export const PAPER: Record<Style['paper'], [number, number]> = { A4: [595.28, 841.89], Letter: [612, 792] };

type Piece = { face: Face; text: string; link?: string };
type LRun = Omit<Run, 'y' | 'size' | 'sec'>;
type Line = { size: number; runs: LRun[]; sec?: SectionId; rule?: boolean; keep: boolean; gapAfter: number };

const same = (a: Piece, b: Piece) => a.face === b.face && a.link === b.link;

// Wraps styled text greedily on spaces into lines of positioned runs (x relative to the line start).
export function wrap(m: Metrics, pieces: Piece[], avail: number, size: number, spacing?: number): LRun[][] {
  const words: Piece[][] = [];
  let open = false; // whether the last word may still grow (no space seen since)
  for (const p of pieces) {
    p.text.split(' ').forEach((t, i) => {
      if (i > 0) open = false;
      if (!t) return;
      if (open) words[words.length - 1].push({ ...p, text: t });
      else { words.push([{ ...p, text: t }]); open = true; }
    });
  }
  const runsOf = (ws: Piece[][]): LRun[] => {
    const flat: Piece[] = [];
    ws.forEach((w, i) => {
      if (i > 0) {
        const a = flat[flat.length - 1], b = w[0];
        flat.push({ face: a.face, text: ' ', ...(a.link && a.link === b.link ? { link: a.link } : {}) });
      }
      flat.push(...w);
    });
    const merged: Piece[] = [];
    for (const p of flat) {
      const last = merged[merged.length - 1];
      if (last && same(last, p)) last.text += p.text; else merged.push({ ...p });
    }
    let x = 0;
    return merged.map((p) => {
      const r: LRun = { x, text: p.text, face: p.face, ...(spacing ? { spacing } : {}), ...(p.link ? { link: p.link } : {}) };
      x += m.width(p.face, p.text, size, spacing);
      return r;
    });
  };
  const widthOf = (ws: Piece[][]) => { const r = runsOf(ws); const l = r[r.length - 1]; return l ? l.x + m.width(l.face, l.text, size, spacing) : 0; };
  const fits = (ws: Piece[][]) => widthOf(ws) <= avail + 1e-6;
  // A word too wide for a whole line breaks after its last fitting "/" or "-", else at the last fitting character.
  const split = (w: Piece[]): [Piece[], Piece[]] => {
    const chars = w.flatMap((p) => [...p.text].map((c) => ({ ...p, text: c })));
    const join = (cs: Piece[]) => cs.reduce<Piece[]>((acc, c) => { const l = acc[acc.length - 1]; if (l && same(l, c)) l.text += c.text; else acc.push({ ...c }); return acc; }, []);
    let k = 1;
    while (k < chars.length && fits([join(chars.slice(0, k + 1))])) k++;
    for (let i = k - 1; i > 0; i--) if (chars[i].text === '/' || chars[i].text === '-') { k = i + 1; break; }
    return [join(chars.slice(0, k)), join(chars.slice(k))];
  };
  const lines: Piece[][][] = [];
  let cur: Piece[][] = [];
  for (let w of words) {
    if (fits([...cur, w])) { cur.push(w); continue; }
    if (cur.length) lines.push(cur);
    // A lone character wider than avail can't split further; it overflows rather than leaving an empty word.
    while (!fits([w])) { const [head, rest] = split(w); if (!rest.length) break; lines.push([head]); w = rest; }
    cur = [w];
  }
  if (cur.length) lines.push(cur);
  return lines.map(runsOf);
}

export function layout(doc: Doc, style: Style, m: Metrics): Page[] {
  const [w, h] = PAPER[style.paper];
  const margin = style.size === 'compact' ? 36 : 54;
  const body = style.size === 'compact' ? 10 : 10.5;
  const width = w - 2 * margin;
  const lines: Line[] = [];
  const add = (runs: LRun[][], size: number, x: number, extra: Partial<Line> & { sec?: SectionId }, role?: Run['role']) => {
    for (const r of runs) lines.push({ size, keep: false, gapAfter: 0, ...extra, runs: r.map((q) => ({ ...q, x: q.x + x, ...(role ? { role } : {}) })) });
  };
  const keepAll = (from: number) => { for (let i = from; i < lines.length; i++) lines[i].keep = true; };

  // Header
  const head = lines.length;
  if (doc.name) add(wrap(m, [{ face: 'bold', text: doc.name }], width, 20), 20, margin, { sec: 'contact' });
  if (doc.headline) add(wrap(m, [{ face: 'regular', text: doc.headline }], width, 11), 11, margin, { sec: 'contact' });
  // Contact items wrap only at item boundaries; a single item too wide wraps on its own.
  const sep: Piece = { face: 'regular', text: ' · ' };
  let row: Piece[] = [];
  const flush = () => { if (row.length) add(wrap(m, row, width, body), body, margin, { sec: 'contact' }); row = []; };
  for (const c of doc.contact) {
    const it: Piece = { face: 'regular', text: c.text, ...(c.url ? { link: c.url } : {}) };
    if (row.length && wrap(m, [...row, sep, it], width, body).length === 1) { row.push(sep, it); continue; }
    flush();
    row = [it];
  }
  flush();
  if (lines.length > head) { keepAll(head); lines[lines.length - 1].keep = false; lines[lines.length - 1].gapAfter = 8; }

  for (const s of doc.sections) {
    if (lines.length) lines[lines.length - 1].gapAfter += 10;
    const sec = s.id;
    const hd = wrap(m, [{ face: 'bold', text: s.heading.toUpperCase() }], width, 11, 0.5);
    add(hd.length ? hd : [[]], 11, margin, { sec, keep: true }, 'heading');
    lines[lines.length - 1].rule = true;
    lines[lines.length - 1].gapAfter = 4;
    s.items.forEach((it, idx) => {
      const bullet = (text: string) => {
        const from = lines.length;
        add(wrap(m, [{ face: 'regular', text }], width - 12, body), body, margin + 12, { sec });
        if (lines.length === from) return;
        lines[from].runs.unshift({ x: margin, text: '•', face: 'regular' });
        const n = lines.length - from;
        // Only internal lines keep: a bullet splits only when it leaves ≥ 2 lines on each side.
        for (let i = 0; i < n - 1; i++) lines[from + i].keep = i === 0 || i === n - 2;
      };
      if (it.k === 'entry') {
        const from = lines.length;
        const left: Piece[] = [];
        if (it.title) left.push({ face: 'semibold', text: it.title, ...(it.link ? { link: it.link } : {}) });
        if (it.org) left.push({ face: 'regular', text: (it.title ? ', ' : '') + it.org });
        const rw = it.right ? m.width('regular', it.right, body) : 0;
        const tl = left.length ? wrap(m, left, it.right ? width - rw - 12 : width, body) : [[]];
        if (it.right) tl[0].push({ x: width - rw, text: it.right, face: 'regular' });
        if (tl[0].length) add(tl, body, margin, { sec }, 'title');
        if (it.sub) add(wrap(m, [{ face: 'regular', text: it.sub }], width, body), body, margin, { sec });
        keepAll(from);
        it.bullets.forEach(bullet);
        if (lines.length > from) { lines[lines.length - 1].gapAfter = 4; if (!it.bullets.length) lines[lines.length - 1].keep = false; }
      } else if (it.k === 'para') {
        add(wrap(m, [{ face: 'regular', text: it.text }], width, body), body, margin, { sec });
        if (s.items[idx + 1]?.k === 'para') lines[lines.length - 1].gapAfter = 3;
      } else if (it.k === 'skill') {
        const lbl: Piece[] = it.label ? [{ face: 'bold', text: `${it.label}: ` }] : [];
        add(wrap(m, [...lbl, { face: 'regular', text: it.text }], width, body), body, margin, { sec });
      } else bullet(it.text);
    });
  }
  return paginate(lines, w, h, margin, m);
}

// Chains are maximal runs of keep-linked lines; each is placed whole, or line by line when taller than a page.
function paginate(lines: Line[], w: number, h: number, margin: number, m: Metrics): Page[] {
  const pages: Page[] = [{ w, h, runs: [], rules: [] }];
  const bottom = h - margin;
  let y = margin, gap = 0;
  const page = () => pages[pages.length - 1];
  const place = (l: Line) => {
    const base = y + m.ascent * l.size;
    for (const r of l.runs) page().runs.push({ ...r, y: base, size: l.size, ...(l.sec ? { sec: l.sec } : {}) });
    if (l.rule) page().rules.push({ x1: margin, x2: w - margin, y: base + 2 });
    y += 1.25 * l.size;
    gap = l.gapAfter;
  };
  const newPage = () => { pages.push({ w, h, runs: [], rules: [] }); y = margin; gap = 0; };
  for (let i = 0; i < lines.length;) {
    let j = i;
    while (lines[j].keep && j + 1 < lines.length) j++;
    const chain = lines.slice(i, j + 1);
    const tall = chain.reduce((t, l, k) => t + 1.25 * l.size + (k < chain.length - 1 ? l.gapAfter : 0), 0);
    if (y + gap + tall > bottom + 1e-6 && page().runs.length) newPage();
    for (const l of chain) {
      if (y + gap + 1.25 * l.size > bottom + 1e-6 && page().runs.length) newPage();
      y += gap;
      place(l);
    }
    i = j + 1;
  }
  return pages;
}
