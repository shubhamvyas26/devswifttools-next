/**
 * PDF tools. @cantoo/pdf-lib (a pdf-lib fork that adds AES-256 encryption) edits documents; pdf.js renders pages and
 * reads text. Both load on first use inside run(), so this file stays importable in Node, where the self-check runs
 * the pdf-lib tools for real. Nothing is uploaded.
 *
 * Pages are never removed in place: pdf-lib keeps a removed page's objects and writes them out, so a "deleted" page
 * would still be inside the file. Anything that drops pages copies the kept ones into a fresh document instead.
 */
import type * as PL from '@cantoo/pdf-lib';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { Arg, FileOut, FileTool, Opts } from './types.ts';
import { fmtBytes } from './pixels.ts';
import { png } from './files.ts';

export { png };

type L = typeof PL;
let libP: Promise<L> | undefined;
export const lib = () => (libP ??= import('@cantoo/pdf-lib'));
let jsP: Promise<typeof import('pdfjs-dist')> | undefined;
export const pdfjs = () => (jsP ??= import('pdfjs-dist').then((m) => {
  m.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  return m;
}));

const PDF = '.pdf,application/pdf';
const HINT = 'PDF files · add as many as you like';
const num = (s: string | undefined, d: number) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : d; };
const base = (n: string) => n.replace(/\.[^.]+$/, '') || 'document';
const plural = (n: number, w: string) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const MM = 72 / 25.4;
const bytesOf = async (f: Blob) => new Uint8Array(await f.arrayBuffer());
const latin = (b: Uint8Array) => new TextDecoder('latin1').decode(b);

// ---------- pure helpers (exported for the self-check) ----------

/** "1-3, 5, 8-end" → 0-based page indexes in that order. Also: all, odd, even, last/end, and backwards ranges (5-1). */
export function pageList(spec: string, n: number): number[] {
  const s = spec.trim().toLowerCase().replace(/\s*-\s*/g, '-');
  if (!s || s === 'all') return [...Array(n).keys()];
  const out: number[] = [];
  for (const part of s.split(/[,;\s]+/).filter(Boolean)) {
    if (part === 'all' || part === 'odd' || part === 'even') { for (let i = part === 'even' ? 1 : 0; i < n; i += part === 'all' ? 1 : 2) out.push(i); continue; }
    const m = part.match(/^(\d+|last|end)(?:-(\d+|last|end))?$/);
    if (!m) throw new Error(`"${part}" is not a page or a range. Write pages like 1-3, 5, 8-end.`);
    const at = (t: string) => (t === 'last' || t === 'end' ? n : parseInt(t, 10));
    const a = at(m[1]), b = m[2] ? at(m[2]) : a;
    for (const p of [a, b]) if (p < 1 || p > n) throw new Error(`There is no page ${p}: this PDF has ${plural(n, 'page')}.`);
    for (let i = a; ; i += a <= b ? 1 : -1) { out.push(i - 1); if (i === b) break; }
  }
  return out;
}

/** Page organizer program: "1-3, blank, 5@90, 4" → pages (-1 = blank) with an added clockwise rotation. */
export function program(spec: string, n: number): { page: number; rot: number }[] {
  const items = spec.split(/[,;\n]+/).map((t) => t.trim().toLowerCase()).filter(Boolean).flatMap((t) => {
    if (t === 'blank') return [{ page: -1, rot: 0 }];
    const [range, r = '0'] = t.split('@');
    const rot = ((parseInt(r, 10) % 360) + 360) % 360;
    if (!/^-?\d+$/.test(r.trim()) || rot % 90) throw new Error(`"${t}": rotation must be 90, 180 or 270, as in 5@90.`);
    return pageList(range, n).map((page) => ({ page, rot }));
  });
  if (!items.length) throw new Error('Write the pages to keep, in order, such as 1-3, blank, 5@90, 4.');
  return items;
}

export interface Box { x: number; y: number; width: number; height: number }
/** Map a point on the page as you see it (after /Rotate) to PDF user space, so stamps read upright on rotated pages. */
export function frame(b: Box, rotate: number) {
  const r = ((Math.round(rotate / 90) * 90 % 360) + 360) % 360, side = r % 180 !== 0;
  const at = (X: number, Y: number): [number, number] =>
    r === 90 ? [b.x + b.width - Y, b.y + X] : r === 180 ? [b.x + b.width - X, b.y + b.height - Y] : r === 270 ? [b.x + Y, b.y + b.height - X] : [b.x + X, b.y + Y];
  return { W: side ? b.height : b.width, H: side ? b.width : b.height, r, at };
}
/** Margins as seen [top, right, bottom, left] → the same margins in the unrotated page's terms. */
export const unrotate = (d: number[], r: number) => d.map((_, i) => d[(i + r / 90) % 4]);

/** Saddle-stitch order: each sheet side holds [left, right] (null = blank), for printing double-sided and folding. */
export function bookletOrder(n: number): [number | null, number | null][] {
  const N = Math.max(4, Math.ceil(n / 4) * 4), at = (i: number) => (i < n ? i : null), s: [number | null, number | null][] = [];
  for (let i = 0; i < N / 2; i += 2) s.push([at(N - 1 - i), at(i)], [at(i + 1), at(N - 2 - i)]);
  return s;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const fmtDate = (d: Date, f: string) => f.replace(/YYYY|MMMM|MM|DD|D/g, (t) =>
  t === 'YYYY' ? String(d.getFullYear()) : t === 'MMMM' ? MONTHS[d.getMonth()] : t === 'MM' ? String(d.getMonth() + 1).padStart(2, '0') : t === 'DD' ? String(d.getDate()).padStart(2, '0') : String(d.getDate()));
export const bates = (prefix: string, n: number, digits: number, suffix = '') => `${prefix}${String(n).padStart(digits, '0')}${suffix}`;

/** PNG predictor (DecodeParms /Predictor >= 10) undone: each row starts with a filter byte. */
export function unpredict(d: Uint8Array, cols: number, colors: number, bpc: number): Uint8Array {
  const bpp = Math.max(1, (colors * bpc) >> 3), row = Math.ceil((cols * colors * bpc) / 8), rows = Math.floor(d.length / (row + 1)), out = new Uint8Array(row * rows);
  for (let y = 0; y < rows; y++) {
    const t = d[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= bpp ? out[o + x - bpp] : 0, b = y ? out[o - row + x] : 0, c = x >= bpp && y ? out[o - row + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = t === 1 ? a : t === 2 ? b : t === 3 ? (a + b) >> 1 : t === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      out[o + x] = (d[s + x] + pred) & 255;
    }
  }
  return out;
}

/** Named paper sizes in mm (portrait), for the dimension report. */
const PAPER: [string, number, number][] = [['A0', 841, 1189], ['A1', 594, 841], ['A2', 420, 594], ['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['A6', 105, 148], ['B4', 250, 353], ['B5', 176, 250], ['Letter', 215.9, 279.4], ['Legal', 215.9, 355.6], ['Tabloid', 279.4, 431.8], ['Executive', 184.15, 266.7]];
export function paperName(wPt: number, hPt: number): string {
  const w = wPt / MM, h = hPt / MM, [a, b] = w < h ? [w, h] : [h, w];
  return PAPER.find(([, pw, ph]) => Math.abs(a - pw) < 2 && Math.abs(b - ph) < 2)?.[0] ?? 'Custom';
}

const table = (rows: string[][]) => {
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => (r[i] ?? '').length)));
  return rows.map((r) => r.map((c, i) => (i === r.length - 1 ? c : c.padEnd(w[i]))).join('  ').trimEnd()).join('\n');
};

// ---------- pdf-lib glue ----------

export async function open(f: File, password = '', ignoreEncryption = false): Promise<PL.PDFDocument> {
  const { PDFDocument, PDFDict, PDFName } = await lib();
  const b = await bytesOf(f);
  if (!latin(b.subarray(0, 1024)).includes('%PDF-')) throw new Error(`${f.name} is not a PDF file.`);
  let doc: PL.PDFDocument;
  try {
    // ignoreEncryption: read the structure without decrypting (inspectors); otherwise try the password, '' opening owner-only restricted files
    doc = await PDFDocument.load(b, { password: ignoreEncryption ? undefined : password, ignoreEncryption, updateMetadata: false, throwOnInvalidObject: false });
  } catch (e) {
    const m = (e as Error).message || String(e);
    if (/password|encrypted/i.test(m)) throw new Error(password ? `Wrong password for ${f.name}.` : `${f.name} needs a password to open. Remove it with Unlock PDF first.`);
    throw new Error(`${f.name} could not be read as a PDF: ${m}`);
  }
  // Decrypting leaves the old /Encrypt dictionary behind as an orphan; written out, it would mark plain bytes as encrypted.
  if ((doc.context as { isDecrypted?: boolean }).isDecrypted) {
    for (const [ref, o] of doc.context.enumerateIndirectObjects()) if (o instanceof PDFDict && o.get(PDFName.of('Filter')) === PDFName.of('Standard') && o.has(PDFName.of('O'))) doc.context.delete(ref);
  }
  return doc;
}
const wasEncrypted = (d: PL.PDFDocument) => !!(d.context as { isDecrypted?: boolean }).isDecrypted;

async function save(doc: PL.PDFDocument, name: string, note = ''): Promise<FileOut> {
  const b = await doc.save({ useObjectStreams: true });
  return { name: `${name}.pdf`, blob: new Blob([b as BlobPart], { type: 'application/pdf' }), note: [plural(doc.getPageCount(), 'page'), note].filter(Boolean).join(' · ') };
}

async function fresh(src?: PL.PDFDocument): Promise<PL.PDFDocument> {
  const out = await (await lib()).PDFDocument.create({ updateMetadata: false });
  if (src) for (const [get, set] of [['getTitle', 'setTitle'], ['getAuthor', 'setAuthor'], ['getSubject', 'setSubject'], ['getCreator', 'setCreator']] as const) {
    const v = (() => { try { return src[get](); } catch { return undefined; } })();
    if (v) out[set](v);
  }
  return out;
}

/** Copy pages (index, or -1 for a blank) into a new document, adding a rotation to each. Only kept pages are copied. */
export async function assemble(parts: { doc: PL.PDFDocument | null; page: number; rot: number }[], meta?: PL.PDFDocument): Promise<PL.PDFDocument> {
  const { degrees } = await lib();
  const out = await fresh(meta);
  const bySrc = new Map<PL.PDFDocument, number[]>();
  for (const p of parts) if (p.doc && p.page >= 0) bySrc.set(p.doc, [...(bySrc.get(p.doc) ?? []), p.page]);
  const copies = new Map<PL.PDFDocument, PL.PDFPage[]>();
  for (const [d, idx] of bySrc) copies.set(d, await out.copyPages(d, idx)); // each occurrence is its own copy, so duplicates are valid pages
  const used = new Map<PL.PDFDocument, number>();
  let last: [number, number] = [595.28, 841.89];
  for (const p of parts) {
    if (!p.doc || p.page < 0) { out.addPage(last); continue; }
    const k = used.get(p.doc) ?? 0; used.set(p.doc, k + 1);
    const page = out.addPage(copies.get(p.doc)![k]);
    const { width, height } = page.getSize(); last = [width, height];
    if (p.rot) page.setRotation(degrees((page.getRotation().angle + p.rot) % 360));
  }
  return out;
}
const keep = async (doc: PL.PDFDocument, idx: number[]) => assemble(idx.map((page) => ({ doc, page, rot: 0 })), doc);

const rgbOf = (l: L, hex: string) => { const n = parseInt((hex || '#000').replace('#', '').padEnd(6, '0').slice(0, 6), 16) || 0; return l.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const charsets = new WeakMap<PL.PDFFont, Set<number>>();
/** Standard PDF fonts cover Latin text (WinAnsi). Other characters become "?". */
// shortcut: no embedded Unicode font, so Cyrillic, CJK, Arabic… print as "?"; upgrade by embedding a Noto font with @pdf-lib/fontkit when asked
export function safe(font: PL.PDFFont, s: string): string {
  let cs = charsets.get(font);
  if (!cs) charsets.set(font, (cs = new Set(font.getCharacterSet())));
  return [...s.replace(/\t/g, '    ')].map((c) => (cs!.has(c.codePointAt(0)!) ? c : c === '\u00a0' ? ' ' : '?')).join('');
}
const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

const POS = 'Bottom center|Bottom right|Bottom left|Top center|Top right|Top left|Center';
/** Draw one line of text at a named position on the page as displayed. */
function stamp(l: L, page: PL.PDFPage, text: string, font: PL.PDFFont, size: number, pos: string, margin: number, color: PL.Color, opacity = 1) {
  const f = frame(page.getCropBox(), page.getRotation().angle), t = safe(font, text), w = font.widthOfTextAtSize(t, size);
  const X = /left/i.test(pos) ? margin : /right/i.test(pos) ? f.W - margin - w : (f.W - w) / 2;
  const Y = /top/i.test(pos) ? f.H - margin - size * 0.72 : /bottom/i.test(pos) ? margin : (f.H - size * 0.72) / 2;
  const [x, y] = f.at(X, Y);
  page.drawText(t, { x, y, size, font, color, opacity, rotate: l.degrees(f.r) });
}

/** Fit an embedded page (with its own /Rotate) into a box, centred. pdf-lib rotates counter-clockwise about (x, y). */
function drawFit(l: L, page: PL.PDFPage, e: PL.PDFEmbeddedPage, rot: number, x: number, y: number, w: number, h: number, border = false) {
  const r = ((rot % 360) + 360) % 360, side = r % 180 !== 0, ew = side ? e.height : e.width, eh = side ? e.width : e.height;
  const s = Math.min(w / ew, h / eh), dw = ew * s, dh = eh * s, X = x + (w - dw) / 2, Y = y + (h - dh) / 2;
  const [ox, oy] = r === 90 ? [0, dh] : r === 180 ? [dw, dh] : r === 270 ? [dw, 0] : [0, 0];
  page.drawPage(e, { x: X + ox, y: Y + oy, xScale: s, yScale: s, rotate: l.degrees(-r) });
  if (border) page.drawRectangle({ x: X, y: Y, width: dw, height: dh, borderColor: l.rgb(0.6, 0.6, 0.6), borderWidth: 0.5 });
}
const bbox = (p: PL.PDFPage) => { const b = p.getCropBox(); return { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height }; };
const shown = (p: PL.PDFPage) => frame(p.getCropBox(), p.getRotation().angle);

const SHEETS: Record<string, [number, number]> = { A4: [595.28, 841.89], Letter: [612, 792], A3: [841.89, 1190.55], Legal: [612, 1008], A5: [419.53, 595.28], B5: [498.9, 708.66], Tabloid: [792, 1224] };
const SHEET_LIST = Object.keys(SHEETS).join('|');

/** Each PDF in, one PDF out. edit returns an optional note. */
const each = (tag: string, args: Arg[], edit: (doc: PL.PDFDocument, o: Opts, l: L, f: File) => unknown, more: Partial<FileTool> = {}): FileTool => ({
  accept: PDF, multiple: true, hint: HINT, args,
  run: async (files, o) => {
    const l = await lib(), out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f);
      const r = await edit(doc, o, l, f);
      const d = r && typeof r === 'object' && 'doc' in r ? (r as { doc: PL.PDFDocument; note?: string }) : { doc, note: typeof r === 'string' ? r : '' };
      out.push(await save(d.doc, `${base(f.name)}${tag}`, [d.note, wasEncrypted(doc) ? 'the original\'s restrictions were removed' : ''].filter(Boolean).join(' · ')));
    }
    return { files: out };
  },
  ...more,
});

// ---------- pages ----------
const PAGES: Arg = ['Pages', 'all', 'text'];

const merge: FileTool = {
  accept: PDF, multiple: true, min: 2, hint: 'Two or more PDFs · use ↑ to set the order',
  run: async (files) => {
    const docs: PL.PDFDocument[] = []; for (const f of files) docs.push(await open(f));
    const out = await assemble(docs.flatMap((doc) => doc.getPageIndices().map((page) => ({ doc, page, rot: 0 }))), docs[0]);
    return { files: [await save(out, 'merged', `from ${plural(files.length, 'file')}`)] };
  },
};

const split: FileTool = {
  accept: PDF, multiple: true, hint: HINT,
  args: [['Split', 'Every page', 'select:Every page|Every N pages|Custom ranges'], ['N, or ranges (1-3; 4-6; 7-end)', '2', 'text']],
  run: async (files, o) => {
    const out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f), n = doc.getPageCount();
      let groups: number[][];
      if (o.args[0] === 'Custom ranges') groups = o.args[1].split(';').map((g) => g.trim()).filter(Boolean).map((g) => pageList(g, n));
      else { const k = o.args[0] === 'Every page' ? 1 : Math.max(1, Math.round(num(o.args[1], 1))); groups = []; for (let i = 0; i < n; i += k) groups.push(doc.getPageIndices().slice(i, i + k)); }
      if (!groups.length) throw new Error('Write the ranges to split into, separated by semicolons: 1-3; 4-6; 7-end.');
      for (const g of groups) {
        const tag = g.length === 1 ? `p${g[0] + 1}` : `p${g[0] + 1}-${g[g.length - 1] + 1}`;
        out.push(await save(await keep(doc, g), `${base(f.name)}-${tag}`));
      }
    }
    return { files: out };
  },
};

const extract = each('-extract', [['Pages to keep', '1-3', 'text'], ['One file per page', '', 'check']], async (doc, o) => {
  const idx = pageList(o.args[0], doc.getPageCount());
  return { doc: await keep(doc, idx) };
}, {
  run: async (files, o) => {
    const out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f), idx = pageList(o.args[0], doc.getPageCount());
      if (o.args[1] === '1') for (const i of idx) out.push(await save(await keep(doc, [i]), `${base(f.name)}-p${i + 1}`));
      else out.push(await save(await keep(doc, idx), `${base(f.name)}-extract`));
    }
    return { files: out };
  },
});

const del = each('-edited', [['Pages to delete', '2', 'text']], async (doc, o) => {
  const n = doc.getPageCount(), drop = new Set(pageList(o.args[0], n));
  if (drop.size >= n) throw new Error('That would delete every page. Leave at least one.');
  return { doc: await keep(doc, doc.getPageIndices().filter((i) => !drop.has(i))), note: `removed ${plural(drop.size, 'page')}` };
});

const reorder = each('-reordered', [['New order', '2, 1, 3-end', 'text'], ['Pages I leave out', 'Add at the end', 'select:Add at the end|Drop them']], async (doc, o) => {
  const n = doc.getPageCount(), order = pageList(o.args[0], n), seen = new Set(order);
  const rest = o.args[1] === 'Drop them' ? [] : doc.getPageIndices().filter((i) => !seen.has(i));
  return { doc: await keep(doc, [...order, ...rest]) };
});

const organizer = each('-organized', [['Pages, in order', '1-3, blank, 5@90, 4, 6-end', 'textarea']], async (doc, o) =>
  ({ doc: await assemble(program(o.args[0], doc.getPageCount()).map((p) => ({ doc: p.page < 0 ? null : doc, ...p })), doc) }));

const ROT: Record<string, number> = { '90° clockwise': 90, '180°': 180, '90° counter-clockwise': 270 };
const rotate = each('-rotated', [['Rotate', '90° clockwise', `select:${Object.keys(ROT).join('|')}`], PAGES], (doc, o, l) => {
  const idx = new Set(pageList(o.args[1], doc.getPageCount()));
  doc.getPages().forEach((p, i) => idx.has(i) && p.setRotation(l.degrees((p.getRotation().angle + (ROT[o.args[0]] ?? 90)) % 360)));
  return `rotated ${plural(idx.size, 'page')}`;
});

const duplicate = each('-duplicated', [['Pages to duplicate', '1', 'text'], ['Copies', '1', 'number'], ['Put copies', 'Right after each page', 'select:Right after each page|At the end']], async (doc, o) => {
  const pick = new Set(pageList(o.args[0], doc.getPageCount())), k = Math.min(50, Math.max(1, Math.round(num(o.args[1], 1))));
  const all = doc.getPageIndices(), extra = (i: number) => Array<number>(k).fill(i);
  const order = o.args[2] === 'At the end' ? [...all, ...all.filter((i) => pick.has(i)).flatMap(extra)] : all.flatMap((i) => (pick.has(i) ? [i, ...extra(i)] : [i]));
  return { doc: await keep(doc, order) };
});

const reverse = each('-reversed', [], async (doc) => ({ doc: await keep(doc, doc.getPageIndices().reverse()) }));
const oddEven = each('-pages', [['Keep', 'Odd pages', 'select:Odd pages|Even pages']], async (doc, o) => {
  const idx = doc.getPageIndices().filter((i) => (o.args[0] === 'Even pages' ? i % 2 === 1 : i % 2 === 0));
  if (!idx.length) throw new Error('This PDF has only one page, so there are no even pages.');
  return { doc: await keep(doc, idx) };
});

const interleave: FileTool = {
  accept: PDF, multiple: true, min: 2, hint: 'Two PDFs: the fronts first, then the backs',
  args: [['The backs were scanned in reverse order', '1', 'check']],
  run: async (files, o) => {
    const [a, b] = [await open(files[0]), await open(files[1])];
    const fronts = a.getPageIndices(), backs = b.getPageIndices();
    if (o.args[0] === '1') backs.reverse();
    const parts: { doc: PL.PDFDocument; page: number; rot: number }[] = [];
    for (let i = 0; i < Math.max(fronts.length, backs.length); i++) {
      if (i < fronts.length) parts.push({ doc: a, page: fronts[i], rot: 0 });
      if (i < backs.length) parts.push({ doc: b, page: backs[i], rot: 0 });
    }
    const note = fronts.length === backs.length ? '' : `${fronts.length} fronts and ${backs.length} backs: the extra pages are at the end`;
    return { files: [await save(await assemble(parts, a), `${base(files[0].name)}-combined`, note)] };
  },
};

const GRID: Record<string, [number, number]> = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2], 9: [3, 3], 16: [4, 4] };
const nUp = each('-nup', [['Pages per sheet', '2', 'select:2|4|6|8|9|16'], ['Sheet', 'A4', `select:${SHEET_LIST}`], ['Margin mm', '8', 'number'], ['Gap mm', '4', 'number'], ['Border around pages', '', 'check']], async (doc, o, l) => {
  const pages = doc.getPages(), first = shown(pages[0]);
  let [c, r] = GRID[o.args[0]] ?? [2, 1];
  if (first.W > first.H) [c, r] = [r, c];
  const [sw, sh] = SHEETS[o.args[1]] ?? SHEETS.A4, landscape = c * first.W > r * first.H;
  const [W, H] = landscape ? [Math.max(sw, sh), Math.min(sw, sh)] : [Math.min(sw, sh), Math.max(sw, sh)];
  const m = num(o.args[2], 8) * MM, g = num(o.args[3], 4) * MM, cw = (W - 2 * m - (c - 1) * g) / c, ch = (H - 2 * m - (r - 1) * g) / r;
  if (cw <= 0 || ch <= 0) throw new Error('The margins and gaps leave no room for the pages. Make them smaller.');
  const out = await fresh(doc), emb = await out.embedPages(pages, pages.map(bbox));
  for (let i = 0; i < pages.length; i += c * r) {
    const sheet = out.addPage([W, H]);
    for (let k = 0; k < c * r && i + k < pages.length; k++) {
      const col = k % c, row = Math.floor(k / c);
      drawFit(l, sheet, emb[i + k], pages[i + k].getRotation().angle, m + col * (cw + g), H - m - (row + 1) * ch - row * g, cw, ch, o.args[4] === '1');
    }
  }
  return { doc: out, note: `${c} × ${r} on ${o.args[1]}` };
});

const booklet = each('-booklet', [['Sheet', 'Twice the page width', `select:Twice the page width|${SHEET_LIST}`], ['Binding', 'Left (left-to-right text)', 'select:Left (left-to-right text)|Right (right-to-left text)']], async (doc, o, l) => {
  const pages = doc.getPages(), first = shown(pages[0]);
  const [W, H] = o.args[0] in SHEETS ? [Math.max(...SHEETS[o.args[0]]), Math.min(...SHEETS[o.args[0]])] : [first.W * 2, first.H];
  const out = await fresh(doc), emb = await out.embedPages(pages, pages.map(bbox)), rtl = o.args[1].startsWith('Right');
  for (const pair of bookletOrder(pages.length)) {
    const sheet = out.addPage([W, H]), [left, right] = rtl ? [pair[1], pair[0]] : pair;
    if (left !== null) drawFit(l, sheet, emb[left], pages[left].getRotation().angle, 0, 0, W / 2, H);
    if (right !== null) drawFit(l, sheet, emb[right], pages[right].getRotation().angle, W / 2, 0, W / 2, H);
  }
  return { doc: out, note: 'print double-sided, flip on the short edge, fold in half' };
});

const UNITS = 'select:mm|pt|in|% of page';
const toPt = (v: number, unit: string, side: number) => (unit === 'pt' ? v : unit === 'in' ? v * 72 : unit.startsWith('%') ? (v / 100) * side : v * MM);
/** "10" or "10, 20" or "10, 20, 10, 20" (top, right, bottom, left, like CSS) → [t, r, b, l] in points on the page as seen. */
function sides(spec: string, unit: string, W: number, H: number): number[] {
  const v = spec.split(/[,\s]+/).filter(Boolean).map((s) => num(s, 0));
  const [t, r = t, b = t, l = r] = v.length ? v : [0];
  return [toPt(t, unit, H), toPt(r, unit, W), toPt(b, unit, H), toPt(l, unit, W)];
}

const crop = each('-cropped', [['Trim (top, right, bottom, left)', '10', 'text'], ['Unit', 'mm', UNITS], PAGES], (doc, o) => {
  const idx = new Set(pageList(o.args[2], doc.getPageCount()));
  doc.getPages().forEach((p, i) => {
    if (!idx.has(i)) return;
    const f = shown(p), [t, r, b, l] = unrotate(sides(o.args[0], o.args[1], f.W, f.H), f.r), c = p.getCropBox();
    if (c.width - l - r < 10 || c.height - t - b < 10) throw new Error(`Page ${i + 1} is too small to trim that much.`);
    p.setCropBox(c.x + l, c.y + b, c.width - l - r, c.height - t - b);
  });
  return `trimmed ${plural(idx.size, 'page')}`;
});

const margins = each('-margins', [['Add (top, right, bottom, left)', '15', 'text'], ['Unit', 'mm', UNITS], PAGES], (doc, o) => {
  const idx = new Set(pageList(o.args[2], doc.getPageCount()));
  doc.getPages().forEach((p, i) => {
    if (!idx.has(i)) return;
    const f = shown(p), [t, r, b, l] = unrotate(sides(o.args[0], o.args[1], f.W, f.H), f.r), m = p.getMediaBox(), c = p.getCropBox();
    // shortcut: content already outside the crop box (print bleed) shows in the new margin; clip it if anyone reports it
    p.setMediaBox(m.x - l, m.y - b, m.width + l + r, m.height + t + b);
    p.setCropBox(c.x - l, c.y - b, c.width + l + r, c.height + t + b);
  });
});

const resize = each('-resized', [['Size', 'A4', `select:${SHEET_LIST}|Custom`], ['Custom size mm (width × height)', '210 × 297', 'text'], ['Orientation', 'Match each page', 'select:Match each page|Portrait|Landscape'], PAGES], (doc, o, l) => {
  let [sw, sh] = SHEETS[o.args[0]] ?? [0, 0];
  if (o.args[0] === 'Custom') { const [a, b] = (o.args[1].match(/[\d.]+/g) ?? []).map(Number); if (!a || !b) throw new Error('Enter the custom size as width × height in mm, such as 210 × 297.'); [sw, sh] = [a * MM, b * MM]; }
  const idx = new Set(pageList(o.args[3], doc.getPageCount()));
  doc.getPages().forEach((p, i) => {
    if (!idx.has(i)) return;
    const f = shown(p), land = o.args[2] === 'Landscape' || (o.args[2] === 'Match each page' && f.W > f.H);
    let [W, H] = land ? [Math.max(sw, sh), Math.min(sw, sh)] : [Math.min(sw, sh), Math.max(sw, sh)];
    if (f.r % 180) [W, H] = [H, W]; // sizes are set in unrotated terms
    const c = p.getCropBox(), s = Math.min(W / c.width, H / c.height), dx = (W - c.width * s) / 2, dy = (H - c.height * s) / 2;
    p.translateContent(-c.x, -c.y); p.scaleContent(s, s); p.translateContent(dx, dy); // later calls wrap earlier ones, so this reads inside out
    const annots = p.node.Annots();
    for (let k = 0; annots && k < annots.size(); k++) {
      const a = annots.lookup(k, l.PDFDict), rect = a.lookup(l.PDFName.of('Rect'), l.PDFArray);
      const v = rect.asArray().map((n) => (n as PL.PDFNumber).asNumber());
      a.set(l.PDFName.of('Rect'), doc.context.obj([(v[0] - c.x) * s + dx, (v[1] - c.y) * s + dy, (v[2] - c.x) * s + dx, (v[3] - c.y) * s + dy]));
    }
    p.setMediaBox(0, 0, W, H); p.setCropBox(0, 0, W, H); p.setTrimBox(0, 0, W, H); p.setBleedBox(0, 0, W, H);
  });
  return o.args[0] === 'Custom' ? 'custom size' : o.args[0];
});

// ---------- stamps ----------
const FONTS: Record<string, keyof typeof PL.StandardFonts> = { Helvetica: 'Helvetica', 'Helvetica bold': 'HelveticaBold', Times: 'TimesRoman', 'Times bold': 'TimesRomanBold', Courier: 'Courier' };
const fontOf = (doc: PL.PDFDocument, l: L, name: string) => doc.embedFont(l.StandardFonts[FONTS[name] ?? 'Helvetica']);

const watermark = each('-watermarked', [['Text', 'CONFIDENTIAL', 'text'], ['Size', '60', 'range:8:200'], ['Opacity %', '20', 'range:5:100'], ['Angle', '45', 'range:-90:90'], ['Color', '#d32f2f', 'color'], ['Layout', 'Center', 'select:Center|Tiled|Top|Bottom'], ['Font', 'Helvetica bold', `select:${Object.keys(FONTS).join('|')}`], PAGES], async (doc, o, l) => {
  const font = await fontOf(doc, l, o.args[6]), size = num(o.args[1], 60), text = safe(font, o.args[0] || 'CONFIDENTIAL'), color = rgbOf(l, o.args[4]), opacity = num(o.args[2], 20) / 100;
  const a = (num(o.args[3], 45) * Math.PI) / 180, w = font.widthOfTextAtSize(text, size), cap = size * 0.7;
  const idx = new Set(pageList(o.args[7], doc.getPageCount()));
  doc.getPages().forEach((p, i) => {
    if (!idx.has(i)) return;
    const f = shown(p);
    // start point so the text's centre lands on (cx, cy) at angle a
    const draw = (cx: number, cy: number) => {
      const X = cx - (w / 2) * Math.cos(a) + (cap / 2) * Math.sin(a), Y = cy - (w / 2) * Math.sin(a) - (cap / 2) * Math.cos(a), [x, y] = f.at(X, Y);
      p.drawText(text, { x, y, size, font, color, opacity, rotate: l.degrees(f.r + (a * 180) / Math.PI) });
    };
    if (o.args[5] === 'Tiled') { const step = w * 0.9 + size * 2; for (let y = step / 3; y < f.H + step; y += step * 0.6) for (let x = ((y / step) % 2) * step * 0.5; x < f.W + step; x += step) draw(x, y); }
    else draw(f.W / 2, o.args[5] === 'Top' ? f.H - size * 1.5 : o.args[5] === 'Bottom' ? size * 1.5 : f.H / 2);
  });
});

const NUMFMT = 'select:{n}|Page {n}|Page {n} of {total}|{n} / {total}|- {n} -';
const pageNumbers = each('-numbered', [['Position', 'Bottom center', `select:${POS}|Outside corner (books)`], ['Format', 'Page {n} of {total}', NUMFMT], ['First number', '1', 'number'], ['Skip the first pages', '0', 'number'], ['Size', '10', 'range:6:36'], ['Margin mm', '10', 'number'], ['Color', '#333333', 'color'], ['Font', 'Helvetica', `select:${Object.keys(FONTS).join('|')}`]], async (doc, o, l) => {
  const font = await fontOf(doc, l, o.args[7]), skip = Math.max(0, Math.round(num(o.args[3], 0))), start = Math.round(num(o.args[2], 1)), n = doc.getPageCount();
  doc.getPages().forEach((p, i) => {
    if (i < skip) return;
    const k = start + i - skip, pos = o.args[0].startsWith('Outside') ? (i % 2 ? 'Bottom left' : 'Bottom right') : o.args[0];
    stamp(l, p, fill(o.args[1], { n: k, total: start + n - 1 - skip }), font, num(o.args[4], 10), pos, num(o.args[5], 10) * MM, rgbOf(l, o.args[6]));
  });
  return `numbered ${plural(n - Math.min(skip, n), 'page')}`;
});

const headerFooter = each('-header-footer', [['Header', '{file}', 'text'], ['Footer', 'Page {n} of {total}', 'text'], ['Align', 'Center', 'select:Left|Center|Right'], ['Size', '9', 'range:6:24'], ['Margin mm', '10', 'number'], ['Color', '#555555', 'color'], ['Font', 'Helvetica', `select:${Object.keys(FONTS).join('|')}`], PAGES], async (doc, o, l, f) => {
  const font = await fontOf(doc, l, o.args[6]), n = doc.getPageCount(), idx = new Set(pageList(o.args[7], n)), date = fmtDate(new Date(), 'YYYY-MM-DD');
  const al = o.args[2] === 'Center' ? 'center' : o.args[2].toLowerCase();
  doc.getPages().forEach((p, i) => {
    if (!idx.has(i)) return;
    const v = { n: i + 1, total: n, date, file: f.name };
    if (o.args[0]) stamp(l, p, fill(o.args[0], v), font, num(o.args[3], 9), `Top ${al}`, num(o.args[4], 10) * MM, rgbOf(l, o.args[5]));
    if (o.args[1]) stamp(l, p, fill(o.args[1], v), font, num(o.args[3], 9), `Bottom ${al}`, num(o.args[4], 10) * MM, rgbOf(l, o.args[5]));
  });
});

const DATES = 'YYYY-MM-DD|DD/MM/YYYY|MM/DD/YYYY|D MMMM YYYY|MMMM D, YYYY|DD.MM.YYYY';
const addDate = each('-dated', [['Label', 'Date: ', 'text'], ['Date (empty = today)', '', 'text'], ['Format', 'D MMMM YYYY', `select:${DATES}`], ['Position', 'Top right', `select:${POS}`], ['Size', '10', 'range:6:36'], ['Margin mm', '10', 'number'], ['Color', '#333333', 'color'], ['Pages', '1', 'text']], async (doc, o, l) => {
  let d = new Date();
  if (o.args[1].trim()) { d = new Date(o.args[1].trim()); if (isNaN(+d)) throw new Error('Write the date as YYYY-MM-DD, such as 2026-12-05, or leave it empty for today.'); }
  const font = await fontOf(doc, l, 'Helvetica'), text = o.args[0] + fmtDate(d, o.args[2]), idx = new Set(pageList(o.args[7], doc.getPageCount()));
  doc.getPages().forEach((p, i) => idx.has(i) && stamp(l, p, text, font, num(o.args[4], 10), o.args[3], num(o.args[5], 10) * MM, rgbOf(l, o.args[6])));
  return text;
});

const batesTool: FileTool = {
  accept: PDF, multiple: true, hint: 'One or more PDFs · numbering continues from file to file in this order',
  args: [['Prefix', 'ABC', 'text'], ['First number', '1', 'number'], ['Digits', '6', 'range:1:10'], ['Suffix', '', 'text'], ['Position', 'Bottom right', `select:${POS}`], ['Size', '10', 'range:6:24'], ['Margin mm', '8', 'number'], ['Color', '#000000', 'color']],
  run: async (files, o) => {
    const l = await lib(), out: FileOut[] = [], digits = Math.round(num(o.args[2], 6));
    let k = Math.round(num(o.args[1], 1));
    for (const f of files) {
      const doc = await open(f), font = await doc.embedFont(l.StandardFonts.HelveticaBold), first = k;
      for (const p of doc.getPages()) stamp(l, p, bates(o.args[0], k++, digits, o.args[3]), font, num(o.args[5], 10), o.args[4], num(o.args[6], 8) * MM, rgbOf(l, o.args[7]));
      out.push(await save(doc, `${base(f.name)}-bates`, `${bates(o.args[0], first, digits, o.args[3])} to ${bates(o.args[0], k - 1, digits, o.args[3])}`));
    }
    return { files: out };
  },
};

const sign: FileTool = {
  accept: `${PDF},image/*`, multiple: true, hint: 'The PDF, plus an image of your signature (PNG with a transparent or white background)',
  args: [['Signature', 'Image file', 'select:Image file|Typed name'], ['Typed name', '', 'text'], ['Page', 'last', 'text'], ['Position', 'Bottom right', `select:${POS}`], ['Width % of the page', '30', 'range:5:80'], ['Make white transparent', '1', 'check'], ['Add today\'s date under it', '', 'check'], ['Ink color (typed)', '#1a237e', 'color']],
  run: async (files, o) => {
    const l = await lib(), pdfs = files.filter((f) => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name)), imgs = files.filter((f) => !pdfs.includes(f));
    if (!pdfs.length) throw new Error('Add the PDF to sign.');
    const typed = o.args[0] === 'Typed name';
    if (typed && !o.args[1].trim()) throw new Error('Type your name, or switch Signature to Image file.');
    if (!typed && !imgs.length) throw new Error('Add an image of your signature, or switch Signature to Typed name.');
    const out: FileOut[] = [];
    for (const f of pdfs) {
      const doc = await open(f), n = doc.getPageCount(), idx = pageList(o.args[2], n), m = 12 * MM;
      const sig = typed ? null : await embedImage(doc, imgs[0], o.args[5] === '1');
      const font = await doc.embedFont(l.StandardFonts.TimesRomanBoldItalic), small = await doc.embedFont(l.StandardFonts.Helvetica);
      for (const i of idx) {
        const p = doc.getPage(i), f2 = shown(p), w = (f2.W * num(o.args[4], 30)) / 100;
        let h: number, draw: (X: number, Y: number) => void;
        if (sig) {
          h = (w * sig.height) / sig.width;
          draw = (X, Y) => { const [x, y] = f2.at(X, Y); p.drawImage(sig, { x, y, width: w, height: h, rotate: l.degrees(f2.r) }); };
        } else {
          const t = safe(font, o.args[1].trim()), size = Math.min(48, (w / font.widthOfTextAtSize(t, 10)) * 10); h = size;
          draw = (X, Y) => { const [x, y] = f2.at(X, Y + size * 0.25); p.drawText(t, { x, y, size, font, color: rgbOf(l, o.args[7]), rotate: l.degrees(f2.r) }); };
        }
        const pos = o.args[3], X = /left/i.test(pos) ? m : /right/i.test(pos) ? f2.W - m - w : (f2.W - w) / 2, Y = /top/i.test(pos) ? f2.H - m - h : /bottom/i.test(pos) ? m + (o.args[6] === '1' ? 14 : 0) : (f2.H - h) / 2;
        draw(X, Y);
        if (o.args[6] === '1') { const [x, y] = f2.at(X, Y - 12); p.drawText(fmtDate(new Date(), 'D MMMM YYYY'), { x, y, size: 9, font: small, color: l.rgb(0.25, 0.25, 0.25), rotate: l.degrees(f2.r) }); }
      }
      out.push(await save(doc, `${base(f.name)}-signed`, `signed ${plural(idx.length, 'page')}`));
    }
    return { files: out };
  },
};

// ---------- convert: images → PDF ----------
async function embedImage(doc: PL.PDFDocument, f: File, whiteToClear = false): Promise<PL.PDFImage> {
  const b = await bytesOf(f), isPng = b[0] === 0x89 && b[1] === 0x50, isJpg = b[0] === 0xff && b[1] === 0xd8;
  if (!whiteToClear && isPng) return doc.embedPng(b);
  if (!whiteToClear && isJpg) {
    const { orientation } = await import('exifr');
    if (((await orientation(b).catch(() => 1)) ?? 1) <= 1) return doc.embedJpg(b); // kept byte for byte
  }
  // Anything else (WebP, GIF, AVIF, rotated phone photos): the browser decodes it and applies the EXIF rotation.
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(new Blob([b as BlobPart], { type: f.type })); } catch { throw new Error(`${f.name}: this browser can't open ${f.type || 'this file'} as an image.`); }
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(bmp, 0, 0); bmp.close();
  if (whiteToClear) {
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { const lum = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2]; if (lum > 225) d.data[i + 3] = 0; else if (lum > 180) d.data[i + 3] = Math.min(d.data[i + 3], Math.round(((225 - lum) / 45) * 255)); }
    x.putImageData(d, 0, 0);
  }
  const keepAlpha = whiteToClear || !isJpg;
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, keepAlpha ? 'image/png' : 'image/jpeg', 0.92));
  if (!blob) throw new Error(`${f.name}: the browser could not re-encode this image.`);
  const nb = await bytesOf(blob);
  return keepAlpha ? doc.embedPng(nb) : doc.embedJpg(nb);
}

const imagesToPdf: FileTool = {
  accept: 'image/*,.heic,.avif,.webp', multiple: true, hint: 'Images in page order · use ↑ to reorder',
  args: [['Page size', 'Fit each image', `select:Fit each image|${SHEET_LIST}`], ['Orientation', 'Auto', 'select:Auto|Portrait|Landscape'], ['Margin mm', '0', 'number'], ['File name', 'images', 'text']],
  run: async (files, o) => {
    const doc = await fresh(), m = num(o.args[2], 0) * MM;
    for (const f of files) {
      const img = await embedImage(doc, f), iw = img.width * 0.75, ih = img.height * 0.75; // 96 px per inch → points
      let W: number, H: number;
      if (!(o.args[0] in SHEETS)) [W, H] = [iw + 2 * m, ih + 2 * m];
      else { const [a, b] = SHEETS[o.args[0]], land = o.args[1] === 'Landscape' || (o.args[1] === 'Auto' && iw > ih); [W, H] = land ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)]; }
      const s = Math.min((W - 2 * m) / iw, (H - 2 * m) / ih, o.args[0] in SHEETS ? Infinity : 1), w = iw * s, h = ih * s;
      doc.addPage([W, H]).drawImage(img, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
    }
    return { files: [await save(doc, (o.args[3] || 'images').replace(/[\\/:*?"<>|]/g, '-'), `from ${plural(files.length, 'image')}`)] };
  },
};

// ---------- pdf.js: render and read ----------
async function jsDoc(f: File): Promise<PDFDocumentProxy> {
  const J = await pdfjs();
  try { return await J.getDocument({ data: await bytesOf(f), enableXfa: false }).promise; }
  catch (e) { throw new Error((e as Error).name === 'PasswordException' ? `${f.name} needs a password to open. Remove it with Unlock PDF first.` : `${f.name} could not be opened: ${(e as Error).message}`); }
}
const MAX_PX = 40e6;
async function render(page: PDFPageProxy, scale: number): Promise<HTMLCanvasElement> {
  let vp = page.getViewport({ scale });
  if (vp.width * vp.height > MAX_PX) vp = page.getViewport({ scale: scale * Math.sqrt(MAX_PX / (vp.width * vp.height)) });
  const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  await page.render({ canvas: c, viewport: vp }).promise;
  return c;
}
const toBlob = async (c: HTMLCanvasElement, mime: string, q: number) => {
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, mime, q));
  if (!b) throw new Error('The browser could not encode the page image. Try a lower resolution.');
  return b;
};
const IMG_FMT: Record<string, [string, string]> = { PNG: ['image/png', 'png'], JPEG: ['image/jpeg', 'jpg'], WebP: ['image/webp', 'webp'] };

const toImages: FileTool = {
  accept: PDF, multiple: true, hint: HINT,
  args: [['Format', 'PNG', 'select:PNG|JPEG|WebP'], ['Resolution', '150 DPI', 'select:72 DPI|96 DPI|150 DPI|200 DPI|300 DPI|600 DPI'], PAGES, ['Quality %', '90', 'range:10:100']],
  run: async (files, o) => {
    const [mime] = IMG_FMT[o.args[0]] ?? IMG_FMT.PNG, dpi = num(o.args[1], 150), out: FileOut[] = [];
    for (const f of files) {
      const doc = await jsDoc(f);
      try {
        for (const i of pageList(o.args[2], doc.numPages)) {
          const c = await render(await doc.getPage(i + 1), dpi / 72), blob = await toBlob(c, mime, num(o.args[3], 90) / 100);
          const real = blob.type || mime, e = Object.values(IMG_FMT).find(([m]) => m === real)?.[1] ?? 'png';
          out.push({ name: `${base(f.name)}-p${i + 1}.${e}`, blob, note: `${c.width} × ${c.height}${real !== mime ? ` · this browser can't write ${o.args[0]}, so it saved PNG` : ''}` });
        }
      } finally { await doc.loadingTask.destroy(); }
    }
    return { files: out };
  },
};

const blank: FileTool = {
  accept: PDF, multiple: true, hint: HINT,
  args: [['Sensitivity', 'Normal', 'select:Strict (truly empty only)|Normal|Loose (allows scanner specks)']],
  run: async (files, o) => {
    const limit = o.args[0].startsWith('Strict') ? 0 : o.args[0].startsWith('Loose') ? 0.004 : 0.0008, out: FileOut[] = [];
    for (const f of files) {
      const js = await jsDoc(f), empty: number[] = [];
      try {
        for (let i = 0; i < js.numPages; i++) {
          const c = await render(await js.getPage(i + 1), 0.4), d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
          let ink = 0; for (let k = 0; k < d.length; k += 4) if (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2] < 235) ink++;
          if (ink / (d.length / 4) <= limit) empty.push(i);
        }
      } finally { await js.loadingTask.destroy(); }
      const doc = await open(f), n = doc.getPageCount();
      if (empty.length === n) throw new Error(`Every page of ${f.name} looks blank, so nothing was removed.`);
      const drop = new Set(empty);
      out.push(await save(await keep(doc, doc.getPageIndices().filter((i) => !drop.has(i))), `${base(f.name)}-no-blanks`, empty.length ? `removed ${plural(empty.length, 'blank page')}: ${empty.map((i) => i + 1).join(', ')}` : 'no blank pages found'));
    }
    return { files: out };
  },
};

type Item = { str: string; hasEOL: boolean; transform: number[]; width: number; height: number; fontName: string };
async function texts(f: File, spec = 'all'): Promise<{ pages: number[]; text: string[]; items: Item[][]; total: number }> {
  const doc = await jsDoc(f);
  try {
    const pages = pageList(spec, doc.numPages), text: string[] = [], items: Item[][] = [];
    for (const i of pages) {
      const its = (await (await doc.getPage(i + 1)).getTextContent()).items.filter((t): t is Item & typeof t => 'str' in t) as Item[];
      items.push(its);
      text.push(its.map((t) => t.str + (t.hasEOL ? '\n' : '')).join('').replace(/[ \t]+\n/g, '\n').trim());
    }
    return { pages, text, items, total: doc.numPages };
  } finally { await doc.loadingTask.destroy(); }
}
const NO_TEXT = 'has no text layer: it looks like a scanned image. Text can only be read from PDFs with real text.';

const toText: FileTool = {
  accept: PDF, multiple: true, hint: HINT, args: [PAGES, ['Mark where each page starts', '1', 'check']],
  run: async (files, o) => {
    const out: FileOut[] = [], all: string[] = [];
    for (const f of files) {
      const { pages, text } = await texts(f, o.args[0]);
      const body = pages.map((p, k) => (o.args[1] === '1' ? `--- Page ${p + 1} ---\n` : '') + text[k]).join('\n\n');
      if (!text.some(Boolean)) throw new Error(`${f.name} ${NO_TEXT}`);
      out.push({ name: `${base(f.name)}.txt`, blob: new Blob([body], { type: 'text/plain' }), note: plural(body.split(/\s+/).filter(Boolean).length, 'word') });
      all.push(files.length > 1 ? `=== ${f.name} ===\n${body}` : body);
    }
    return { files: out, text: all.join('\n\n') };
  },
};

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
const wordCount: FileTool = {
  accept: PDF, multiple: true, hint: HINT, args: [['Per-page table', '1', 'check']],
  run: async (files, o) => {
    const report: string[] = [];
    for (const f of files) {
      const { text, total } = await texts(f), all = text.join('\n'), words = all.match(WORD)?.length ?? 0;
      const rows = [['Pages', String(total)], ['Words', words.toLocaleString('en-US')], ['Characters', [...all.replace(/\n/g, '')].length.toLocaleString('en-US')], ['Characters, no spaces', [...all.replace(/\s/g, '')].length.toLocaleString('en-US')],
        ['Sentences', String(all.split(/[.!?]+(?:\s|$)/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length)], ['Average words per page', total ? (words / total).toFixed(0) : '0'],
        ['Reading time', `${Math.max(1, Math.round(words / 238))} min`], ['Speaking time', `${Math.max(1, Math.round(words / 130))} min`], ['Pages without text', String(text.filter((t) => !t).length)]];
      let r = `${f.name}\n${table(rows)}`;
      if (o.args[0] === '1' && total > 1) r += `\n\n${table([['Page', 'Words'], ...text.map((t, i) => [String(i + 1), String(t.match(WORD)?.length ?? 0)])])}`;
      if (!words) r += `\n\nThis PDF ${NO_TEXT}`;
      report.push(r);
    }
    return { text: report.join('\n\n') };
  },
};

const escHtml = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const toHtml: FileTool = {
  accept: PDF, multiple: true, hint: HINT, args: [PAGES],
  run: async (files, o) => {
    const out: FileOut[] = [];
    let first = '';
    for (const f of files) {
      const { pages, items } = await texts(f, o.args[0]);
      const sizes = items.flat().filter((t) => t.str.trim()).map((t) => Math.round(t.height)).sort((a, b) => a - b), body = sizes[Math.floor(sizes.length / 2)] || 12;
      const sections = items.map((its, k) => {
        const lines: { text: string; size: number; y: number }[] = [];
        let cur = { text: '', size: 0, y: 0 };
        for (const t of its) { cur.text += t.str; cur.size = Math.max(cur.size, t.height); cur.y = t.transform[5]; if (t.hasEOL) { lines.push(cur); cur = { text: '', size: 0, y: 0 }; } }
        if (cur.text.trim()) lines.push(cur);
        const html: string[] = [];
        let para: string[] = [], prevY = NaN;
        const flush = () => { if (para.length) html.push(`<p>${escHtml(para.join(' '))}</p>`); para = []; };
        for (const ln of lines) {
          const t = ln.text.trim();
          if (!t) { flush(); continue; }
          if (ln.size >= body * 1.7) { flush(); html.push(`<h1>${escHtml(t)}</h1>`); }
          else if (ln.size >= body * 1.25) { flush(); html.push(`<h2>${escHtml(t)}</h2>`); }
          else { if (!isNaN(prevY) && Math.abs(prevY - ln.y) > ln.size * 1.9) flush(); para.push(t); }
          prevY = ln.y;
        }
        flush();
        return `<section id="page-${pages[k] + 1}">\n${html.join('\n')}\n</section>`;
      });
      const doc = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${escHtml(base(f.name))}</title>\n<style>body{font:16px/1.6 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#222}section+section{border-top:1px solid #ddd;margin-top:2rem;padding-top:1rem}</style>\n</head>\n<body>\n${sections.join('\n')}\n</body>\n</html>\n`;
      if (!items.flat().some((t) => t.str.trim())) throw new Error(`${f.name} ${NO_TEXT}`);
      out.push({ name: `${base(f.name)}.html`, blob: new Blob([doc], { type: 'text/html' }), note: plural(pages.length, 'page') });
      first ||= doc;
    }
    return { files: out, text: first };
  },
};

const compare: FileTool = {
  accept: PDF, multiple: true, min: 2, hint: 'Two PDFs: the original first, then the changed one',
  args: [['Ignore spacing differences', '1', 'check']],
  run: async (files, o) => {
    const [a, b] = [await texts(files[0]), await texts(files[1])], { diffLines } = await import('diff');
    const norm = (s: string) => (o.args[0] === '1' ? s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n') : s);
    const changed: number[] = [], lines: string[] = [];
    for (let i = 0; i < Math.max(a.total, b.total); i++) {
      const x = norm(a.text[i] ?? ''), y = norm(b.text[i] ?? '');
      if (x === y) continue;
      changed.push(i + 1);
      lines.push(`@@ Page ${i + 1} @@`);
      for (const part of diffLines(x + '\n', y + '\n')) if (part.added || part.removed) for (const ln of part.value.replace(/\n$/, '').split('\n')) if (ln.trim()) lines.push(`${part.added ? '+' : '-'} ${ln}`);
    }
    const [sa, sb] = [files[0].size, files[1].size];
    const head = table([['', files[0].name, files[1].name], ['Pages', String(a.total), String(b.total)], ['Size', fmtBytes(sa), fmtBytes(sb)], ['Words', String(a.text.join(' ').match(WORD)?.length ?? 0), String(b.text.join(' ').match(WORD)?.length ?? 0)]]);
    const verdict = changed.length ? `Text differs on ${plural(changed.length, 'page')}: ${changed.join(', ')}. Lines starting with - are only in the first file, + only in the second.` : 'The text of every page is the same. (Images, layout and formatting are not compared.)';
    const capped = lines.length > 3000 ? [...lines.slice(0, 3000), `… ${lines.length - 3000} more lines`] : lines;
    return { text: [head, verdict, capped.join('\n')].filter(Boolean).join('\n\n') };
  },
};

// ---------- secure redaction ----------
let mctx: CanvasRenderingContext2D | null = null;
const measure = (t: string, fam: string) => { mctx ??= document.createElement('canvas').getContext('2d'); mctx!.font = `100px ${fam}`; return mctx!.measureText(t).width; };
const redact: FileTool = {
  accept: PDF, multiple: true, manual: true, hint: HINT,
  args: [['Words or phrases to redact (one per line)', '', 'textarea'], ['Also find', 'Nothing else', 'select:Nothing else|Email addresses|Phone numbers|Emails and phone numbers'], ['Match case', '', 'check'], ['Whole words only', '1', 'check'], ['Resolution', '200 DPI', 'select:150 DPI|200 DPI|300 DPI']],
  run: async (files, o) => {
    const terms = o.args[0].split('\n').map((s) => s.trim()).filter(Boolean);
    const extra = o.args[1];
    if (!terms.length && extra === 'Nothing else') throw new Error('Enter the words to redact, one per line, or choose what else to find.');
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), wb = o.args[3] === '1';
    const src = [...terms.map((t) => (wb ? `(?<![\\p{L}\\p{N}])${esc(t)}(?![\\p{L}\\p{N}])` : esc(t)))];
    if (/Email/.test(extra)) src.push('[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+');
    if (/[Pp]hone/.test(extra)) src.push('(?<![\\w])\\+?\\d[\\d ().-]{7,}\\d(?![\\w])');
    const re = new RegExp(src.join('|'), `gu${o.args[2] === '1' ? '' : 'i'}`), scale = num(o.args[4], 200) / 72;
    const out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f), js = await jsDoc(f), result = await fresh();
      let hits = 0;
      const touched: number[] = [];
      try {
        for (let i = 0; i < js.numPages; i++) {
          const page = await js.getPage(i + 1), tc = await page.getTextContent(), its = tc.items.filter((t) => 'str' in t) as Item[];
          // one string per page, remembering where each item starts
          let s = ''; const at: number[] = [];
          for (const t of its) { at.push(s.length); s += t.str + (t.hasEOL ? '\n' : ''); }
          const boxes: number[][] = [];
          for (const m of s.matchAll(re)) {
            if (!m[0].trim()) continue;
            hits++;
            const a = m.index!, b = a + m[0].length;
            its.forEach((t, k) => {
              const s0 = at[k], s1 = s0 + t.str.length;
              if (s1 <= a || s0 >= b || !t.str.length) return;
              const [ta, tb] = [Math.max(a, s0) - s0, Math.min(b, s1) - s0], n = t.str.length;
              // pdf.js gives a width per text run, not per glyph: place the match by measuring the text in the run's font family, then pad by most of a character
              const fam = tc.styles[t.fontName]?.fontFamily ?? 'sans-serif', full = measure(t.str, fam) || 1, pad = 0.8 / n;
              const u0 = Math.max(0, measure(t.str.slice(0, ta), fam) / full - pad), u1 = Math.min(1, measure(t.str.slice(0, tb), fam) / full + pad), [A, B, C, D, E, F] = t.transform;
              const len = Math.hypot(A, B) || 1, up = Math.hypot(C, D) || 1, dx = A / len, dy = B / len, ux = C / up, uy = D / up, h = t.height || up;
              const pts = [[u0, -0.3], [u1, -0.3], [u0, 1.05], [u1, 1.05]].map(([u, v]) => [E + dx * u * t.width + ux * v * h, F + dy * u * t.width + uy * v * h]);
              boxes.push([Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]);
            });
          }
          if (!boxes.length) { const [cp] = await result.copyPages(doc, [i]); result.addPage(cp); continue; }
          touched.push(i + 1);
          // The page becomes a picture with black boxes, so the hidden text is gone, not covered.
          const c = await render(page, scale), x = c.getContext('2d')!, vp = page.getViewport({ scale: c.width / page.getViewport({ scale: 1 }).width });
          x.fillStyle = '#000';
          for (const bx of boxes) { const [x1, y1] = vp.convertToViewportPoint(bx[0], bx[1]), [x2, y2] = vp.convertToViewportPoint(bx[2], bx[3]); x.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); }
          const img = await result.embedJpg(await bytesOf(await toBlob(c, 'image/jpeg', 0.9))), base1 = page.getViewport({ scale: 1 });
          result.addPage([base1.width, base1.height]).drawImage(img, { x: 0, y: 0, width: base1.width, height: base1.height });
        }
      } finally { await js.loadingTask.destroy(); }
      if (!hits) throw new Error(`Nothing matched in ${f.name}, so nothing was redacted. Check the spelling, or turn off Whole words only.`);
      out.push(await save(result, `${base(f.name)}-redacted`, `${hits} match${hits === 1 ? '' : 'es'} on page${touched.length > 1 ? 's' : ''} ${touched.join(', ')}`));
    }
    return { files: out };
  },
};

// ---------- protect ----------
const PERMS: Arg[] = [['Allow printing', '1', 'check'], ['Allow copying text', '1', 'check'], ['Allow editing', '', 'check'], ['Allow comments and form filling', '1', 'check']];
const perms = (a: string[]) => ({ printing: a[0] === '1' ? 'highResolution' as const : false, copying: a[1] === '1', modifying: a[2] === '1', documentAssembly: a[2] === '1', annotating: a[3] === '1', fillingForms: a[3] === '1', contentAccessibility: true });

const protect = each('-protected', [['Password to open', '', 'text'], ['Owner password (to change restrictions)', '', 'text'], ...PERMS], (doc, o) => {
  const pw = o.args[0];
  if (!pw) throw new Error('Enter a password to open the PDF with.');
  const owner = o.args[1] || pw;
  doc.encrypt({ userPassword: pw, ownerPassword: owner, permissions: o.args[1] ? perms(o.args.slice(2)) : undefined });
  return `AES-256${pw.length < 8 ? ' · a password under 8 characters is easy to guess' : ''}${o.args[1] ? '' : ' · no owner password, so restrictions are off'}`;
}, { manual: true });

const unlock: FileTool = {
  accept: PDF, multiple: true, manual: true, hint: HINT, args: [['Password', '', 'text']],
  run: async (files, o) => {
    const out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f, o.args[0]);
      out.push(await save(doc, `${base(f.name)}-unlocked`, wasEncrypted(doc) ? 'password and restrictions removed' : 'this PDF had no password'));
    }
    return { files: out };
  },
};

const changePassword: FileTool = {
  accept: PDF, multiple: true, manual: true, hint: HINT, args: [['Current password', '', 'text'], ['New password', '', 'text']],
  run: async (files, o) => {
    if (!o.args[1]) throw new Error('Enter the new password.');
    const out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f, o.args[0]);
      doc.encrypt({ userPassword: o.args[1], ownerPassword: o.args[1] });
      out.push(await save(doc, `${base(f.name)}-protected`, 'AES-256 · new password set'));
    }
    return { files: out };
  },
};

const restrict = each('-restricted', [['Owner password (needed to lift the restrictions)', '', 'text'], ...PERMS], (doc, o) => {
  if (!o.args[0]) throw new Error('Enter an owner password. Without one, anyone could lift the restrictions.');
  doc.encrypt({ userPassword: '', ownerPassword: o.args[0], permissions: perms(o.args.slice(1)) });
  return 'opens without a password · AES-256';
}, { manual: true });

// ---------- clean up ----------
const flatten = each('-flattened', [], (doc) => {
  const form = doc.getForm(), n = form.getFields().length;
  if (!n) return 'no form fields to flatten';
  form.flatten();
  return `${plural(n, 'field')} flattened`;
});

function infoOf(l: L, doc: PL.PDFDocument): [string, string][] {
  const info = doc.context.lookup(doc.context.trailerInfo.Info);
  if (!(info instanceof l.PDFDict)) return [];
  return info.entries().map(([k, v]) => {
    const o = doc.context.lookup(v);
    const s = o instanceof l.PDFString || o instanceof l.PDFHexString ? o.decodeText() : String(o);
    return [k.decodeText(), /^D:\d{4}/.test(s) ? dateOf(s) : s] as [string, string];
  });
}
const dateOf = (s: string) => { const m = s.match(/^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?(\d\d)?/); return m ? `${m[1]}-${m[2] ?? '01'}-${m[3] ?? '01'} ${m[4] ?? '00'}:${m[5] ?? '00'}${m[6] ? ':' + m[6] : ''}` : s; };
function xmp(l: L, doc: PL.PDFDocument): string {
  const m = doc.catalog.lookup(l.PDFName.of('Metadata'));
  if (!(m instanceof l.PDFRawStream)) return '';
  try { return new TextDecoder().decode(l.decodePDFRawStream(m).decode()); } catch { return ''; }
}

const removeMeta = each('-clean', [], (doc, _o, l) => {
  const ctx = doc.context, found = infoOf(l, doc).filter(([, v]) => v).map(([k]) => k), N = l.PDFName.of;
  const drop = (ref: unknown) => { if (ref instanceof l.PDFRef) ctx.delete(ref); };
  drop(ctx.trailerInfo.Info); ctx.trailerInfo.Info = undefined;
  const hadXmp = !!xmp(l, doc);
  for (const d of [doc.catalog, ...doc.getPages().map((p) => p.node)]) for (const k of ['Metadata', 'PieceInfo']) { drop(d.get(N(k))); d.delete(N(k)); }
  return [found.length ? `removed ${found.join(', ')}` : 'no document info', hadXmp ? 'XMP removed' : ''].filter(Boolean).join(' · ');
});

const INFO_FIELDS = ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer'] as const;
const inspector: FileTool = {
  accept: PDF, multiple: true, hint: HINT,
  args: [...INFO_FIELDS.map((k): Arg => [`New ${k.toLowerCase()} (empty = keep)`, '', 'text'])],
  run: async (files, o) => {
    const l = await lib(), report: string[] = [], out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f, '', true), info = infoOf(l, doc), x = xmp(l, doc);
      const rows: string[][] = [['Field', 'Value'], ...(info.length ? info : [['(none)', 'This PDF has no document info.']])];
      let r = `${f.name} · ${plural(doc.getPageCount(), 'page')} · ${fmtBytes(f.size)}${doc.isEncrypted ? ' · encrypted: values may be unreadable' : ''}\n${table(rows)}`;
      if (x) r += `\n\nXMP metadata (${fmtBytes(x.length)}):\n${x.replace(/<\?xpacket[^>]*>/g, '').trim().slice(0, 4000)}`;
      report.push(r);
      if (o.args.some((v) => v.trim()) && !doc.isEncrypted) {
        INFO_FIELDS.forEach((k, i) => {
          const v = o.args[i].trim();
          if (!v) return;
          if (k === 'Keywords') doc.setKeywords(v.split(/\s*[,;]\s*/)); else doc[`set${k}`](v);
        });
        out.push(await save(doc, `${base(f.name)}-metadata`, 'updated'));
      }
    }
    return { files: out, text: report.join('\n\n') };
  },
};

// ---------- inspect ----------
const peek = (f: File) => open(f, '', true);

const pageCounter: FileTool = {
  accept: PDF, multiple: true, hint: 'One or more PDFs', run: async (files) => {
    const rows = [['File', 'Pages', 'Size']];
    let total = 0;
    for (const f of files) { const n = (await peek(f)).getPageCount(); total += n; rows.push([f.name, String(n), fmtBytes(f.size)]); }
    if (files.length > 1) rows.push(['Total', String(total), fmtBytes(files.reduce((s, f) => s + f.size, 0))]);
    return { text: table(rows) };
  },
};

const dims: FileTool = {
  accept: PDF, multiple: true, hint: HINT, run: async (files) => {
    const report: string[] = [];
    for (const f of files) {
      const doc = await peek(f), rows = [['Pages', 'Size', 'mm', 'inches', 'Points', 'Orientation']];
      let run: { from: number; to: number; key: string; row: string[] } | null = null;
      const push = () => run && rows.push([run.from === run.to ? String(run.from) : `${run.from}–${run.to}`, ...run.row]);
      doc.getPages().forEach((p, i) => {
        const s = shown(p), name = paperName(s.W, s.H), mm = `${(s.W / MM).toFixed(1)} × ${(s.H / MM).toFixed(1)}`;
        const row = [name, mm, `${(s.W / 72).toFixed(2)} × ${(s.H / 72).toFixed(2)}`, `${Math.round(s.W)} × ${Math.round(s.H)}`, `${s.W > s.H ? 'Landscape' : s.W < s.H ? 'Portrait' : 'Square'}${s.r ? ` (rotated ${s.r}°)` : ''}`];
        const key = row.join('|');
        if (run && run.key === key) run.to = i + 1; else { push(); run = { from: i + 1, to: i + 1, key, row }; }
      });
      push();
      report.push(`${f.name} · ${plural(doc.getPageCount(), 'page')}\n${table(rows)}`);
    }
    return { text: report.join('\n\n') };
  },
};

function encInfo(l: L, doc: PL.PDFDocument, raw: Uint8Array): string {
  const tail = latin(raw.subarray(Math.max(0, raw.length - 4096)));
  const ref = tail.match(/\/Encrypt\s+(\d+)\s+(\d+)\s+R/) ?? latin(raw).match(/\/Encrypt\s+(\d+)\s+(\d+)\s+R/);
  if (!doc.isEncrypted && !ref) return 'No';
  const d = ref ? doc.context.lookup(l.PDFRef.of(+ref[1], +ref[2])) : undefined;
  if (!(d instanceof l.PDFDict)) return 'Yes';
  const n = (k: string) => (d.lookup(l.PDFName.of(k)) as PL.PDFNumber | undefined)?.asNumber?.();
  const V = n('V') ?? 0, R = n('R') ?? 0, len = n('Length') ?? 40;
  const cf = String(d.lookup(l.PDFName.of('CF')) ?? '');
  const alg = V >= 5 ? 'AES-256' : V === 4 ? (/AESV2/.test(cf) ? 'AES-128' : 'RC4 128-bit') : `RC4 ${len}-bit`;
  return `Yes · ${alg} (V${V}, R${R})${V < 4 ? ' · weak by today\'s standards' : ''}`;
}

const version: FileTool = {
  accept: PDF, multiple: true, hint: HINT, run: async (files) => {
    const l = await lib(), report: string[] = [];
    for (const f of files) {
      const raw = await bytesOf(f), head = latin(raw.subarray(0, 1024)), doc = await peek(f);
      const hv = head.match(/%PDF-(\d\.\d)/)?.[1] ?? '?', cv = doc.catalog.lookup(l.PDFName.of('Version'))?.toString().replace('/', '');
      const eff = cv && parseFloat(cv) > parseFloat(hv) ? cv : hv, x = xmp(l, doc), info = Object.fromEntries(infoOf(l, doc));
      const pdfa = x.match(/pdfaid:part(?:="|>)(\d)/)?.[1], conf = x.match(/pdfaid:conformance(?:="|>)(\w)/)?.[1];
      const pdfx = String(info.GTS_PDFXVersion ?? x.match(/pdfxid:GTS_PDFXVersion(?:="|>)([^"<]+)/)?.[1] ?? ''), pdfua = x.match(/pdfuaid:part(?:="|>)(\d)/)?.[1];
      const rows = [['PDF version', `${eff}${cv && cv !== hv ? ` (header says ${hv}, the catalog raises it to ${cv})` : ''}`],
        ['Standards', [pdfa && `PDF/A-${pdfa}${(conf ?? '').toLowerCase()}`, pdfx && pdfx, pdfua && `PDF/UA-${pdfua}`].filter(Boolean).join(', ') || 'None declared'],
        ['Linearized (fast web view)', /\/Linearized/.test(head) ? 'Yes' : 'No'],
        ['Encrypted', encInfo(l, doc, raw)],
        ['Object streams (1.5+)', /\/ObjStm/.test(latin(raw)) ? 'Yes' : 'No'],
        ['Incremental updates', String(Math.max(0, (latin(raw).match(/%%EOF/g)?.length ?? 1) - 1))],
        ['Created with', String(info.Creator ?? '—')], ['Produced by', String(info.Producer ?? '—')]];
      report.push(`${f.name}\n${table(rows)}`);
    }
    return { text: report.join('\n\n') };
  },
};

/** Walk every font dictionary; note which pages use it directly. */
const fonts: FileTool = {
  accept: PDF, multiple: true, hint: HINT, run: async (files) => {
    const l = await lib(), N = l.PDFName.of, report: string[] = [];
    for (const f of files) {
      const doc = await peek(f), pagesOf = new Map<string, number[]>();
      doc.getPages().forEach((p, i) => {
        const fd = p.node.Resources()?.lookup(N('Font'));
        if (fd instanceof l.PDFDict) for (const [, v] of fd.entries()) if (v instanceof l.PDFRef) pagesOf.set(v.toString(), [...(pagesOf.get(v.toString()) ?? []), i + 1]);
      });
      const rows = [['Font', 'Type', 'Embedded', 'Subset', 'Encoding', 'Pages']], seen = new Set<string>();
      for (const [ref, o] of doc.context.enumerateIndirectObjects()) {
        if (!(o instanceof l.PDFDict) || o.get(N('Type')) !== N('Font') || o.get(N('Subtype')) === N('CIDFontType0') || o.get(N('Subtype')) === N('CIDFontType2')) continue;
        const name = (o.lookup(N('BaseFont')) as PL.PDFName | undefined)?.decodeText() ?? '(unnamed)', sub = (o.lookup(N('Subtype')) as PL.PDFName | undefined)?.decodeText() ?? '?';
        const desc = o.get(N('Subtype')) === N('Type0') ? (o.lookup(N('DescendantFonts'), l.PDFArray).lookup(0, l.PDFDict)) : o;
        const fdsc = desc.lookup(N('FontDescriptor'));
        const emb = sub === 'Type3' || (fdsc instanceof l.PDFDict && ['FontFile', 'FontFile2', 'FontFile3'].some((k) => fdsc.has(N(k))));
        const enc = o.lookup(N('Encoding')), encS = enc instanceof l.PDFName ? enc.decodeText() : enc instanceof l.PDFDict ? 'Custom' : 'Built-in';
        const pg = pagesOf.get(ref.toString()) ?? [], key = `${name}|${sub}|${emb}`;
        if (seen.has(key) && !pg.length) continue;
        seen.add(key);
        rows.push([name.replace(/^[A-Z]{6}\+/, ''), sub, emb ? 'Yes' : 'No', /^[A-Z]{6}\+/.test(name) ? 'Yes' : 'No', encS, pg.length ? compact(pg) : 'in forms or patterns']);
      }
      const missing = rows.slice(1).filter((r) => r[2] === 'No').length;
      report.push(`${f.name} · ${plural(rows.length - 1, 'font')}${missing ? ` · ${missing} not embedded: they will look different where the font isn't installed, and print shops usually reject them` : ''}\n${rows.length > 1 ? table(rows) : 'No fonts: this PDF has no text (it may be scanned).'}`);
    }
    return { text: report.join('\n\n') };
  },
};
/** [1,2,3,5] → "1–3, 5" */
const compact = (p: number[]) => {
  const out: string[] = [];
  for (let i = 0; i < p.length; i++) { let j = i; while (j + 1 < p.length && p[j + 1] === p[j] + 1) j++; out.push(i === j ? `${p[i]}` : `${p[i]}–${p[j]}`); i = j; }
  return out.join(', ');
};

const attachments: FileTool = {
  accept: PDF, multiple: true, hint: HINT, run: async (files) => {
    const l = await lib(), N = l.PDFName.of, out: FileOut[] = [], notes: string[] = [];
    for (const f of files) {
      const doc = await open(f), specs: [string, PL.PDFDict][] = [];
      const walk = (node: PL.PDFDict | undefined) => {
        if (!node) return;
        const names = node.lookup(N('Names'));
        if (names instanceof l.PDFArray) for (let i = 0; i + 1 < names.size(); i += 2) { const s = names.lookup(i + 1); if (s instanceof l.PDFDict) specs.push([(names.lookup(i) as PL.PDFString).decodeText(), s]); }
        const kids = node.lookup(N('Kids'));
        if (kids instanceof l.PDFArray) for (let i = 0; i < kids.size(); i++) walk(kids.lookup(i, l.PDFDict));
      };
      const nm = doc.catalog.lookup(N('Names'));
      if (nm instanceof l.PDFDict) walk(nm.lookup(N('EmbeddedFiles')) as PL.PDFDict | undefined);
      for (const p of doc.getPages()) {
        const an = p.node.Annots();
        for (let i = 0; an && i < an.size(); i++) { const a = an.lookup(i); if (a instanceof l.PDFDict && a.get(N('Subtype')) === N('FileAttachment')) { const fs = a.lookup(N('FS')); if (fs instanceof l.PDFDict) specs.push(['', fs]); } }
      }
      for (const [key, s] of specs) {
        const ef = s.lookup(N('EF')), stream = ef instanceof l.PDFDict ? ef.lookup(N('UF')) ?? ef.lookup(N('F')) : undefined;
        if (!(stream instanceof l.PDFRawStream)) continue;
        const nameObj = s.lookup(N('UF')) ?? s.lookup(N('F'));
        const name = (nameObj instanceof l.PDFString || nameObj instanceof l.PDFHexString ? nameObj.decodeText() : key) || 'attachment.bin';
        const data = stream.dict.has(N('Filter')) ? l.decodePDFRawStream(stream).decode() : stream.getContents();
        out.push({ name: name.split(/[\\/]/).pop()!, blob: new Blob([data as BlobPart], { type: 'application/octet-stream' }), note: `from ${f.name}` });
      }
      notes.push(`${f.name}: ${specs.length ? plural(specs.length, 'attachment') : 'no attachments'}`);
    }
    return { files: out, text: notes.join('\n') };
  },
};

const contentOf = (l: L, p: PL.PDFPage): string => {
  const c = p.node.Contents(), list = c instanceof l.PDFArray ? c.asArray().map((r) => p.doc.context.lookup(r)) : [c];
  return list.map((s) => { try { return s instanceof l.PDFRawStream ? latin(l.decodePDFRawStream(s).decode()) : s instanceof l.PDFStream ? latin(s.getContents()) : ''; } catch { return ''; } }).join('\n');
};
function csName(l: L, doc: PL.PDFDocument, v: unknown): string {
  const o = v instanceof l.PDFRef ? doc.context.lookup(v) : v;
  if (o instanceof l.PDFName) return o.decodeText().replace(/^Device/, '');
  if (o instanceof l.PDFArray) {
    const k = (o.lookup(0) as PL.PDFName).decodeText();
    if (k === 'ICCBased') { const n = (o.lookup(1, l.PDFRawStream).dict.lookup(l.PDFName.of('N')) as PL.PDFNumber | undefined)?.asNumber(); return n === 4 ? 'CMYK (ICC)' : n === 1 ? 'Gray (ICC)' : 'RGB (ICC)'; }
    if (k === 'Separation') return `Spot: ${(o.lookup(1) as PL.PDFName).decodeText()}`;
    if (k === 'DeviceN') return `DeviceN: ${(o.lookup(1, l.PDFArray)).asArray().map((x) => (x as PL.PDFName).decodeText()).join(' + ')}`;
    if (k === 'Indexed') return `Indexed ${csName(l, doc, o.get(1))}`;
    return k;
  }
  return '?';
}
const colorSpaces: FileTool = {
  accept: PDF, multiple: true, hint: HINT, run: async (files) => {
    const l = await lib(), N = l.PDFName.of, report: string[] = [];
    for (const f of files) {
      const doc = await open(f), rows = [['Page', 'Color spaces used']], all = new Set<string>();
      doc.getPages().forEach((p, i) => {
        const used = new Set<string>(), src = contentOf(l, p), res = p.node.Resources();
        if (/(?:^|\s)(?:rg|RG)(?=\s|$)/.test(src)) used.add('RGB');
        if (/(?:^|\s)(?:k|K)(?=\s|$)/.test(src)) used.add('CMYK');
        if (/(?:^|\s)(?:g|G)(?=\s|$)/.test(src)) used.add('Gray');
        const named = res?.lookup(N('ColorSpace'));
        for (const m of src.matchAll(/\/([^\s/[\]()<>]+)\s+(?:cs|CS)(?=\s|$)/g)) {
          const v = named instanceof l.PDFDict ? named.get(N(m[1])) : undefined;
          used.add(v ? csName(l, doc, v) : m[1].replace(/^Device/, ''));
        }
        const xo = res?.lookup(N('XObject'));
        if (xo instanceof l.PDFDict) for (const [, v] of xo.entries()) { const s = doc.context.lookup(v); if (s instanceof l.PDFRawStream && s.dict.get(N('Subtype')) === N('Image')) used.add(`${csName(l, doc, s.dict.get(N('ColorSpace')) ?? N('DeviceGray'))} image`); }
        used.forEach((u) => all.add(u));
        rows.push([String(i + 1), [...used].join(', ') || 'none found']);
      });
      const spot = [...all].filter((s) => /Spot|DeviceN/.test(s)), cmyk = [...all].some((s) => /CMYK/.test(s)), rgb = [...all].some((s) => /RGB/.test(s));
      const verdict = [cmyk && rgb ? 'Mixed RGB and CMYK.' : cmyk ? 'CMYK only: ready for print color.' : rgb ? 'RGB: fine for screens; a print shop may convert it to CMYK.' : 'Gray or no color operators found.', spot.length ? `Spot colors: ${spot.join(', ')}.` : ''].filter(Boolean).join(' ');
      report.push(`${f.name}\n${verdict}\n\n${table(rows)}`);
    }
    return { text: report.join('\n\n') };
  },
};

const structure: FileTool = {
  accept: PDF, multiple: true, hint: HINT, run: async (files) => {
    const l = await lib(), N = l.PDFName.of, report: string[] = [];
    for (const f of files) {
      const raw = await bytesOf(f), s = latin(raw), doc = await peek(f), cat = doc.catalog, objs = doc.context.enumerateIndirectObjects();
      const count = (pred: (o: unknown) => boolean) => objs.filter(([, o]) => pred(o)).length;
      const isStream = (o: unknown) => o instanceof l.PDFStream, sub = (k: string) => (o: unknown) => o instanceof l.PDFRawStream && o.dict.get(N('Subtype')) === N(k);
      const annots = new Map<string, number>();
      for (const p of doc.getPages()) { const a = p.node.Annots(); for (let i = 0; a && i < a.size(); i++) { const d = a.lookup(i); if (d instanceof l.PDFDict) { const k = (d.lookup(N('Subtype')) as PL.PDFName | undefined)?.decodeText() ?? '?'; annots.set(k, (annots.get(k) ?? 0) + 1); } } }
      let fields = 0; try { fields = doc.isEncrypted ? 0 : doc.getForm().getFields().length; } catch { /* broken AcroForm */ }
      const outl = cat.lookup(N('Outlines')), names = cat.lookup(N('Names'));
      const has = (d: unknown, k: string) => d instanceof l.PDFDict && d.has(N(k));
      const rows = [['Pages', String(doc.getPageCount())], ['Objects', `${objs.length} (${count(isStream)} streams)`],
        ['Images', String(count(sub('Image')))], ['Form XObjects', String(count(sub('Form')))], ['Fonts', String(count((o) => o instanceof l.PDFDict && o.get(N('Type')) === N('Font')))],
        ['Cross-reference', /startxref\s+\d+\s+%%EOF\s*$/.test(s.slice(-64)) && /\/Type\s*\/XRef/.test(s) ? 'Stream (PDF 1.5+)' : 'Table'],
        ['Linearized', /\/Linearized/.test(s.slice(0, 1024)) ? 'Yes' : 'No'], ['Saved', `${(s.match(/%%EOF/g)?.length ?? 1)} time${(s.match(/%%EOF/g)?.length ?? 1) > 1 ? 's (incremental updates)' : ''}`],
        ['Encrypted', encInfo(l, doc, raw)], ['Tagged (accessible)', (cat.lookup(N('MarkInfo')) as PL.PDFDict | undefined)?.lookup(N('Marked'))?.toString() === 'true' ? 'Yes' : 'No'],
        ['Language', (cat.lookup(N('Lang')) as PL.PDFString | undefined)?.decodeText?.() ?? '—'],
        ['Bookmarks', outl instanceof l.PDFDict ? String(Math.abs((outl.lookup(N('Count')) as PL.PDFNumber | undefined)?.asNumber() ?? 0)) || 'Yes' : 'None'],
        ['Form fields', String(fields)], ['Annotations', annots.size ? [...annots].map(([k, v]) => `${v} ${k}`).join(', ') : 'None'],
        ['Attachments', has(names, 'EmbeddedFiles') ? 'Yes' : 'None'], ['JavaScript', has(names, 'JavaScript') || /\/JS\s*[(<\d]/.test(s) || has(cat, 'OpenAction') && /\/S\s*\/JavaScript/.test(s) ? 'Yes: be careful opening it in full readers' : 'None'],
        ['Layers (optional content)', has(cat, 'OCProperties') ? 'Yes' : 'None'], ['Page labels', has(cat, 'PageLabels') ? 'Yes' : 'None'], ['XMP metadata', xmp(l, doc) ? 'Yes' : 'None']];
      report.push(`${f.name} · ${fmtBytes(f.size)}\n${table(rows)}\n\nCatalog keys: ${cat.keys().map((k) => k.decodeText()).join(', ')}`);
    }
    return { text: report.join('\n\n') };
  },
};

const sizes: FileTool = {
  accept: PDF, multiple: true, hint: HINT, run: async (files) => {
    const l = await lib(), N = l.PDFName.of, report: string[] = [];
    for (const f of files) {
      const doc = await peek(f), fontFiles = new Set<string>(), contents = new Set<string>(), icc = new Set<string>();
      const objs = doc.context.enumerateIndirectObjects();
      for (const [, o] of objs) if (o instanceof l.PDFDict && o.get(N('Type')) === N('FontDescriptor')) for (const k of ['FontFile', 'FontFile2', 'FontFile3']) { const r = o.get(N(k)); if (r) fontFiles.add(r.toString()); }
      for (const p of doc.getPages()) { const c = p.node.get(N('Contents')); if (c instanceof l.PDFRef) contents.add(c.toString()); else if (c instanceof l.PDFArray) c.asArray().forEach((r) => contents.add(r.toString())); }
      for (const [, o] of objs) if (o instanceof l.PDFArray && o.get(0) === N('ICCBased')) icc.add(String(o.get(1)));
      const cat: Record<string, number> = {}, big: [string, number, string][] = [];
      for (const [ref, o] of objs) {
        const r = ref.toString(), size = o.sizeInBytes(), d = o instanceof l.PDFStream ? o.dict : null;
        const k = !d ? 'Structure (dictionaries, page tree)' : d.get(N('Subtype')) === N('Image') ? 'Images' : fontFiles.has(r) ? 'Fonts' : contents.has(r) ? 'Page content' : d.get(N('Subtype')) === N('Form') ? 'Form XObjects' : icc.has(r) ? 'Color profiles (ICC)' : d.get(N('Type')) === N('Metadata') ? 'XMP metadata' : d.get(N('Type')) === N('EmbeddedFile') ? 'Attachments' : d.get(N('Type')) === N('ObjStm') || d.get(N('Type')) === N('XRef') ? 'Structure (dictionaries, page tree)' : 'Other streams';
        cat[k] = (cat[k] ?? 0) + size;
        if (k === 'Images' && d) big.push([r, size, `${d.lookup(N('Width'))} × ${d.lookup(N('Height'))} ${String(d.lookup(N('Filter')) ?? 'raw').replace(/[/[\]]/g, '').trim()}`]);
      }
      const sum = Object.values(cat).reduce((a, b) => a + b, 0) || 1;
      const rows = [['Part', 'Size', 'Share'], ...Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, fmtBytes(v), `${((v / sum) * 100).toFixed(1)}%`])];
      const tips: string[] = [];
      if ((cat.Images ?? 0) / sum > 0.5) tips.push('Images are most of the file: Compress PDF can shrink them.');
      if ((cat.Fonts ?? 0) / sum > 0.3) tips.push('Fonts are a large share: the fonts may be embedded in full rather than as subsets.');
      if ((cat.Attachments ?? 0) / sum > 0.3) tips.push('Attached files take a large share: see PDF Attachment Extractor.');
      big.sort((a, b) => b[1] - a[1]);
      report.push(`${f.name} · ${fmtBytes(f.size)} on disk\n${table(rows)}${big.length ? `\n\nLargest images:\n${table(big.slice(0, 10).map(([r, s, d]) => [r, fmtBytes(s), d]))}` : ''}${tips.length ? `\n\n${tips.join('\n')}` : ''}`);
    }
    return { text: report.join('\n\n') };
  },
};

// ---------- images inside the PDF ----------
type Decoded = { w: number; h: number; rgba: Uint8Array };
/** Turn a PDF image stream into RGBA, for the common cases: 1–8 bit Gray, RGB, CMYK and Indexed, with an optional SMask. */
function decodeImage(l: L, doc: PL.PDFDocument, s: PL.PDFRawStream): Decoded | null {
  const N = l.PDFName.of, d = s.dict, n = (k: string) => (d.lookup(N(k)) as PL.PDFNumber | undefined)?.asNumber?.();
  const w = n('Width') ?? 0, h = n('Height') ?? 0, mask = d.lookup(N('ImageMask'))?.toString() === 'true', bpc = mask ? 1 : n('BitsPerComponent') ?? 8;
  if (!w || !h || ![1, 2, 4, 8, 16].includes(bpc)) return null;
  let data: Uint8Array;
  try { data = l.decodePDFRawStream(s).decode(); } catch { return null; }
  const parms = d.lookup(N('DecodeParms')), pd = parms instanceof l.PDFArray ? parms.lookup(0) : parms;
  const csv = d.lookup(N('ColorSpace'));
  let pal: Uint8Array | undefined, comps = 1, cmyk = false;
  const resolve = (v: unknown): number | null => {
    const o = v instanceof l.PDFRef ? doc.context.lookup(v) : v;
    if (o instanceof l.PDFName) { const k = o.decodeText(); return /RGB/.test(k) ? 3 : /CMYK/.test(k) ? ((cmyk = true), 4) : /Gray/.test(k) ? 1 : null; }
    if (o instanceof l.PDFArray) {
      const k = (o.lookup(0) as PL.PDFName).decodeText();
      if (k === 'ICCBased') { const c = (o.lookup(1, l.PDFRawStream).dict.lookup(N('N')) as PL.PDFNumber).asNumber(); if (c === 4) cmyk = true; return c; }
      if (k === 'CalRGB') return 3;
      if (k === 'CalGray') return 1;
      if (k === 'Indexed') {
        const bc = resolve(o.get(1)), lk = o.lookup(3);
        if (!bc) return null;
        pal = lk instanceof l.PDFString || lk instanceof l.PDFHexString ? lk.asBytes() : lk instanceof l.PDFRawStream ? l.decodePDFRawStream(lk).decode() : undefined;
        if (!pal) return null;
        if (bc === 4) { const p = new Uint8Array((pal.length / 4) * 3); for (let i = 0, j = 0; i < pal.length; i += 4, j += 3) { const K = 255 - pal[i + 3]; p[j] = ((255 - pal[i]) * K) / 255; p[j + 1] = ((255 - pal[i + 1]) * K) / 255; p[j + 2] = ((255 - pal[i + 2]) * K) / 255; } pal = p; cmyk = false; }
        else if (bc === 1) { const p = new Uint8Array(pal.length * 3); pal.forEach((v, i) => p.set([v, v, v], i * 3)); pal = p; }
        return 1;
      }
    }
    return null;
  };
  if (!mask) { const c = resolve(csv ?? N('DeviceGray')); if (!c) return null; comps = c; }
  if (pd instanceof l.PDFDict && ((pd.lookup(N('Predictor')) as PL.PDFNumber | undefined)?.asNumber() ?? 1) >= 10) data = unpredict(data, w, comps, bpc);
  const row = Math.ceil((w * comps * bpc) / 8), rgba = new Uint8Array(w * h * 4), max = (1 << Math.min(bpc, 8)) - 1;
  const dec = d.lookup(N('Decode')), inv = dec instanceof l.PDFArray && (dec.lookup(0) as PL.PDFNumber).asNumber() === 1;
  const sample = (y: number, i: number) => {
    if (bpc === 8) return data[y * row + i];
    if (bpc === 16) return data[y * row + i * 2];
    const bit = i * bpc, v = (data[y * row + (bit >> 3)] >> (8 - bpc - (bit & 7))) & max;
    return pal ? v : Math.round((v * 255) / max);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (mask) { const v = sample(y, x) ? 1 : 0, on = inv ? v === 1 : v === 0; rgba.set(on ? [0, 0, 0, 255] : [0, 0, 0, 0], o); continue; }
    if (pal) { const k = sample(y, x) * 3; rgba.set([pal[k] ?? 0, pal[k + 1] ?? 0, pal[k + 2] ?? 0, 255], o); continue; }
    const v = (i: number) => { const s0 = sample(y, x * comps + i); return inv ? 255 - s0 : s0; };
    if (comps === 1) { const g = v(0); rgba.set([g, g, g, 255], o); }
    else if (comps === 3) rgba.set([v(0), v(1), v(2), 255], o);
    else if (cmyk && comps === 4) { const K = 255 - v(3); rgba.set([((255 - v(0)) * K) / 255, ((255 - v(1)) * K) / 255, ((255 - v(2)) * K) / 255, 255], o); }
    else return null;
  }
  const sm = d.lookup(N('SMask'));
  if (sm instanceof l.PDFRawStream) { const a = decodeImage(l, doc, sm); if (a && a.w === w && a.h === h) for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = a.rgba[i * 4]; }
  return { w, h, rgba };
}

/** Every image stream that isn't someone's mask: [ref, stream, filter of the last stage]. */
function imageStreams(l: L, doc: PL.PDFDocument) {
  const N = l.PDFName.of, masks = new Set<string>(), list: [PL.PDFRef, PL.PDFRawStream, string][] = [];
  for (const [, o] of doc.context.enumerateIndirectObjects()) if (o instanceof l.PDFRawStream) for (const k of ['SMask', 'Mask']) { const r = o.dict.get(N(k)); if (r instanceof l.PDFRef) masks.add(r.toString()); }
  for (const [ref, o] of doc.context.enumerateIndirectObjects()) {
    if (!(o instanceof l.PDFRawStream) || o.dict.get(N('Subtype')) !== N('Image') || masks.has(ref.toString())) continue;
    const fl = o.dict.lookup(N('Filter')), last = fl instanceof l.PDFArray ? fl.lookup(fl.size() - 1) : fl;
    list.push([ref, o, last instanceof l.PDFName ? last.decodeText() : '']);
  }
  return list;
}

const extractImages: FileTool = {
  accept: PDF, multiple: true, hint: HINT, args: [['Skip images smaller than (px)', '32', 'number']],
  run: async (files, o) => {
    const l = await lib(), N = l.PDFName.of, out: FileOut[] = [], notes: string[] = [], min = num(o.args[0], 32);
    for (const f of files) {
      const doc = await open(f), skipped = new Map<string, number>();
      let k = 0, small = 0;
      for (const [, s, filter] of imageStreams(l, doc)) {
        const w = (s.dict.lookup(N('Width')) as PL.PDFNumber).asNumber(), h = (s.dict.lookup(N('Height')) as PL.PDFNumber).asNumber();
        if (w < min && h < min) { small++; continue; }
        const single = !(s.dict.lookup(N('Filter')) instanceof l.PDFArray);
        const name = `${base(f.name)}-image-${String(++k).padStart(3, '0')}`;
        if (filter === 'DCTDecode' && single) { out.push({ name: `${name}.jpg`, blob: new Blob([s.getContents() as BlobPart], { type: 'image/jpeg' }), note: `${w} × ${h} · original JPEG` }); continue; }
        if (filter === 'JPXDecode' && single) { out.push({ name: `${name}.jp2`, blob: new Blob([s.getContents() as BlobPart], { type: 'image/jp2' }), note: `${w} × ${h} · JPEG 2000 (open it in an image editor)` }); continue; }
        const px = ['FlateDecode', 'LZWDecode', 'RunLengthDecode', 'ASCIIHexDecode', 'ASCII85Decode', ''].includes(filter) ? decodeImage(l, doc, s) : null;
        if (!px) { k--; skipped.set(filter || 'unusual color', (skipped.get(filter || 'unusual color') ?? 0) + 1); continue; }
        out.push({ name: `${name}.png`, blob: new Blob([await png(px.w, px.h, px.rgba) as BlobPart], { type: 'image/png' }), note: `${w} × ${h}` });
      }
      notes.push(`${f.name}: ${plural(k, 'image')} extracted${small ? ` · ${small} tiny skipped` : ''}${skipped.size ? ` · not decoded: ${[...skipped].map(([fl, c]) => `${c} ${fl}`).join(', ')}` : ''}`);
    }
    return { files: out, text: notes.join('\n') };
  },
};

const compress: FileTool = {
  accept: PDF, multiple: true, manual: true, hint: HINT,
  args: [['Images', 'Medium (JPEG 70%)', 'select:High quality (JPEG 85%)|Medium (JPEG 70%)|Small (JPEG 50%)|Leave images alone'], ['Max image size', '1600 px', 'select:Keep|2400 px|1600 px|1200 px|800 px']],
  run: async (files, o) => {
    const l = await lib(), N = l.PDFName.of, q = num(o.args[0].match(/(\d+)%/)?.[1], 0) / 100, cap = num(o.args[1], 0), out: FileOut[] = [];
    for (const f of files) {
      const doc = await open(f);
      let done = 0;
      if (q) for (const [ref, s, filter] of imageStreams(l, doc)) {
        const d = s.dict, single = !(d.lookup(N('Filter')) instanceof l.PDFArray);
        if (d.lookup(N('ImageMask'))?.toString() === 'true' || d.has(N('Decode'))) continue;
        let bmp: ImageBitmap | null = null;
        try {
          const cs = String(d.lookup(N('ColorSpace')) ?? '');
          if (filter === 'DCTDecode' && single && !/CMYK|ICCBased/.test(cs)) bmp = await createImageBitmap(new Blob([s.getContents() as BlobPart], { type: 'image/jpeg' }));
          else if (filter !== 'DCTDecode' && filter !== 'JPXDecode') { const px = decodeImage(l, doc, s); if (px) bmp = await createImageBitmap(new ImageData(new Uint8ClampedArray(px.rgba), px.w, px.h)); }
        } catch { bmp = null; }
        if (!bmp) continue;
        const k = cap ? Math.min(1, cap / Math.max(bmp.width, bmp.height)) : 1, c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
        const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
        const jpg = await bytesOf(await toBlob(c, 'image/jpeg', q));
        if (jpg.length >= s.getContents().length) continue; // only replace when it is really smaller
        const nd: Record<string, unknown> = { Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' };
        for (const key of ['SMask', 'Intent', 'Interpolate']) { const v = d.get(N(key)); if (v) nd[key] = v; }
        doc.context.assign(ref, doc.context.stream(jpg, nd as Parameters<typeof doc.context.stream>[1]));
        done++;
      }
      const res = await save(doc, `${base(f.name)}-compressed`);
      const saved = 1 - res.blob.size / f.size;
      out.push(saved > 0.005
        ? { ...res, note: `${fmtBytes(f.size)} → ${fmtBytes(res.blob.size)} (−${(saved * 100).toFixed(0)}%) · ${plural(done, 'image')} re-encoded` }
        : { name: f.name, blob: f, note: 'already as small as these settings allow: the original is unchanged' });
    }
    return { files: out };
  },
};

// ---------- text → PDF ----------
type Run = { t: string; b?: boolean; i?: boolean; m?: boolean; u?: string };
type Block = { runs: Run[]; size: number; indent?: number; before?: number; after?: number; bullet?: string; pre?: boolean; quote?: boolean; rule?: boolean; keep?: boolean };
const FAMILY: Record<string, [string, string, string, string]> = {
  Helvetica: ['Helvetica', 'HelveticaBold', 'HelveticaOblique', 'HelveticaBoldOblique'],
  Times: ['TimesRoman', 'TimesRomanBold', 'TimesRomanItalic', 'TimesRomanBoldItalic'],
  Courier: ['Courier', 'CourierBold', 'CourierOblique', 'CourierBoldOblique'],
};
/** Lay out blocks of styled runs on pages: word wrap, page breaks, bullets, quotes, code blocks and rules. */
async function typeset(blocks: Block[], o: { size: [number, number]; margin: number; family: string; lh: number }): Promise<PL.PDFDocument> {
  const l = await lib(), doc = await fresh(), fam = FAMILY[o.family] ?? FAMILY.Helvetica;
  const F = await Promise.all([...fam, ...FAMILY.Courier.slice(0, 2)].map((k) => doc.embedFont(l.StandardFonts[k as keyof typeof l.StandardFonts])));
  const fontOfRun = (r: Run) => (r.m ? F[r.b ? 5 : 4] : F[(r.b ? 1 : 0) + (r.i ? 2 : 0)]);
  const [W, H] = o.size, m = o.margin, ink = l.rgb(0.1, 0.1, 0.12), gray = l.rgb(0.4, 0.4, 0.45), link = l.rgb(0.05, 0.3, 0.75), shade = l.rgb(0.95, 0.95, 0.96);
  let page = doc.addPage([W, H]), y = H - m;
  const need = (h: number) => { if (y - h < m) { page = doc.addPage([W, H]); y = H - m; } };
  for (const b of blocks) {
    y -= b.before ?? 0;
    if (b.rule) { need(8); page.drawLine({ start: { x: m, y: y - 4 }, end: { x: W - m, y: y - 4 }, thickness: 0.75, color: l.rgb(0.8, 0.8, 0.8) }); y -= 8 + (b.after ?? 6); continue; }
    const x0 = m + (b.indent ?? 0), maxW = W - m - x0, lh = b.size * o.lh;
    // break runs into words (keeping spaces) and wrap them into lines
    const lines: [string, PL.PDFFont, Run][][] = [[]];
    let lw = 0;
    const pieces = b.runs.flatMap((r) => (b.pre ? r.t.split(/(\n)/) : r.t.split(/(\s+)/)).filter((t) => t !== '').map((t) => [t, r] as const));
    for (const [raw, r] of pieces) {
      if (raw === '\n') { lines.push([]); lw = 0; continue; }
      const font = fontOfRun(r), sp = /^\s+$/.test(raw);
      let t = safe(font, sp && !b.pre && !b.keep ? ' ' : raw);
      if (sp && !lines[lines.length - 1].length && !b.keep) continue;
      let w = font.widthOfTextAtSize(t, b.size);
      if (lw + w > maxW && lines[lines.length - 1].length && !sp) { lines.push([]); lw = 0; }
      while (w > maxW) { // a word longer than the line: break it by characters
        let k = t.length; while (k > 1 && font.widthOfTextAtSize(t.slice(0, k), b.size) > maxW - lw) k--;
        lines[lines.length - 1].push([t.slice(0, k), font, r]); lines.push([]); lw = 0; t = t.slice(k); w = font.widthOfTextAtSize(t, b.size);
      }
      if (sp && lw + w > maxW) { lines.push([]); lw = 0; continue; }
      lines[lines.length - 1].push([t, font, r]); lw += w;
    }
    if (b.pre) { need(lh * Math.min(lines.length, 3) + 8); y -= 4; }
    lines.forEach((ln, k) => {
      need(lh);
      if (b.pre) page.drawRectangle({ x: x0 - 6, y: y - lh - 1, width: maxW + 12, height: lh + 2, color: shade });
      if (b.quote) page.drawRectangle({ x: x0 - 10, y: y - lh, width: 2.5, height: lh, color: l.rgb(0.8, 0.8, 0.82) });
      if (k === 0 && b.bullet) page.drawText(safe(F[0], b.bullet), { x: x0 - F[0].widthOfTextAtSize(b.bullet, b.size) - 5, y: y - b.size, size: b.size, font: F[0], color: ink });
      let x = x0;
      // one drawText per run of same-style words: smaller content, and copied text keeps its spaces
      const merged: [string, PL.PDFFont, Run][] = [];
      for (const seg of ln) { const prev = merged[merged.length - 1]; if (prev && prev[1] === seg[1] && prev[2] === seg[2]) prev[0] += seg[0]; else merged.push([...seg]); }
      for (const [t, font, r] of merged) {
        const w = font.widthOfTextAtSize(t, b.size);
        if (t.trim()) page.drawText(t, { x, y: y - b.size, size: b.size, font, color: r.u ? link : b.quote ? gray : ink });
        if (r.u && t.trim()) page.drawLine({ start: { x, y: y - b.size - 1.5 }, end: { x: x + w, y: y - b.size - 1.5 }, thickness: 0.5, color: link });
        x += w;
      }
      y -= lh;
    });
    if (b.pre) y -= 4;
    y -= b.after ?? b.size * 0.5;
  }
  return doc;
}

const PAGE_ARGS: Arg[] = [['Page', 'A4', `select:${SHEET_LIST}`], ['Margin mm', '20', 'number']];
const layoutOf = (o: Opts, at: number, family: string, lh = 1.45) => ({ size: SHEETS[o.args[at]] ?? SHEETS.A4, margin: num(o.args[at + 1], 20) * MM, family, lh });
async function readText(f: File) { return new TextDecoder().decode(await bytesOf(f)); }

const textToPdf: FileTool = {
  accept: '.txt,.text,.log,.csv,.md,text/plain', multiple: true, hint: 'Text files, or type in the box above',
  paste: { label: 'Text', placeholder: 'Type or paste text here, or drop .txt files below.', ext: 'txt', sample: 'Meeting notes\n\nAgenda:\n  1. Budget review\n  2. Launch date\n\nDecisions are recorded below, one per line.' },
  args: [['Font', 'Helvetica', 'select:Helvetica|Times|Courier'], ['Size', '11', 'range:6:24'], ...PAGE_ARGS],
  run: async (files, o) => {
    const out: FileOut[] = [];
    for (const f of files) {
      const size = num(o.args[1], 11), text = (await readText(f)).replace(/\r\n?/g, '\n');
      const blocks: Block[] = text.split('\n').map((ln) => ({ runs: [{ t: ln || ' ' }], size, keep: true, after: 0 }));
      out.push(await save(await typeset(blocks, layoutOf(o, 2, o.args[0], 1.35)), base(f.name)));
    }
    return { files: out };
  },
};

const BLOCK_TAGS = /^(P|DIV|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|NAV|H[1-6]|UL|OL|LI|PRE|BLOCKQUOTE|TABLE|THEAD|TBODY|TFOOT|TR|HR|FIGURE|FIGCAPTION|DL|DT|DD|BODY|FORM|ADDRESS|DETAILS|SUMMARY|CENTER)$/;
const HEAD: Record<string, number> = { H1: 1.9, H2: 1.5, H3: 1.25, H4: 1.1, H5: 1, H6: 0.95 };
/** HTML → blocks. Structure only: CSS is not applied. */
// shortcut: no CSS, images or table grid; upgrade to a rendered layout if people ask for pixel-faithful HTML
function htmlBlocks(html: string, size: number): Block[] {
  const dom = new DOMParser().parseFromString(html, 'text/html');
  dom.querySelectorAll('script,style,noscript,template,head,iframe,svg,canvas,img,video,audio').forEach((e) => e.remove());
  const out: Block[] = [];
  const inline = (n: Node, st: Omit<Run, 't'>, runs: Run[]) => {
    if (n.nodeType === 3) { runs.push({ ...st, t: (n.textContent ?? '').replace(/\s+/g, ' ') }); return; }
    if (n.nodeType !== 1) return;
    const e = n as Element, t = e.tagName;
    if (t === 'BR') { runs.push({ ...st, t: '\n' }); return; }
    const s2 = { ...st, b: st.b || /^(B|STRONG|TH)$/.test(t), i: st.i || /^(I|EM|CITE|VAR)$/.test(t), m: st.m || /^(CODE|KBD|SAMP|TT)$/.test(t), u: t === 'A' ? e.getAttribute('href') ?? st.u : st.u };
    e.childNodes.forEach((c) => inline(c, s2, runs));
  };
  const walk = (el: Element, ind: number, quote: boolean) => {
    let runs: Run[] = [];
    const flush = () => { if (runs.some((r) => r.t.trim())) out.push(...splitBr(runs, { size, indent: ind, quote })); runs = []; };
    el.childNodes.forEach((c) => {
      if (c.nodeType === 1 && BLOCK_TAGS.test((c as Element).tagName)) { flush(); block(c as Element, ind, quote); }
      else inline(c, {}, runs);
    });
    flush();
  };
  const block = (e: Element, ind: number, quote: boolean) => {
    const t = e.tagName;
    if (t in HEAD) { const runs: Run[] = []; inline(e, { b: true }, runs); out.push({ runs, size: size * HEAD[t], indent: ind, before: size * (t === 'H1' ? 0.6 : 0.8), after: size * 0.35 }); return; }
    if (t === 'HR') { out.push({ runs: [], size, rule: true }); return; }
    if (t === 'PRE') { out.push({ runs: [{ t: (e.textContent ?? '').replace(/\n$/, ''), m: true }], size: size * 0.88, indent: ind + 6, pre: true, after: size * 0.6 }); return; }
    if (t === 'UL' || t === 'OL') {
      let k = parseInt(e.getAttribute('start') ?? '1', 10) || 1;
      for (const li of Array.from(e.children).filter((c) => c.tagName === 'LI')) {
        const at = out.length; walk(li, ind + 18, quote);
        if (out[at]) out[at].bullet = t === 'OL' ? `${k}.` : '•';
        out.slice(at).forEach((b) => (b.after = size * 0.2));
        k++;
      }
      if (out.length) out[out.length - 1].after = size * 0.6;
      return;
    }
    if (t === 'BLOCKQUOTE') { walk(e, ind + 14, true); return; }
    if (t === 'TR') { const runs: Run[] = []; Array.from(e.children).forEach((c, i) => { if (i) runs.push({ t: '  |  ' }); inline(c, { b: c.tagName === 'TH' }, runs); }); out.push({ runs, size: size * 0.95, indent: ind, after: size * 0.25 }); return; }
    walk(e, ind, quote);
  };
  walk(dom.body, 0, false);
  return out;
}
const splitBr = (runs: Run[], b: Omit<Block, 'runs'>): Block[] => {
  const res: Block[] = [{ ...b, runs: [] }];
  for (const r of runs) r.t.split('\n').forEach((t, i) => { if (i) res.push({ ...b, runs: [] }); if (t) res[res.length - 1].runs.push({ ...r, t }); });
  return res.filter((x) => x.runs.some((r) => r.t.trim())).map((x, i, a) => ({ ...x, after: i < a.length - 1 ? 0 : b.size * 0.6 }));
};

const htmlToPdf: FileTool = {
  accept: '.html,.htm,text/html', multiple: true, hint: 'HTML files, or paste HTML in the box above',
  paste: { label: 'HTML', placeholder: 'Paste HTML here, or drop .html files below.', ext: 'html', sample: '<h1>Release notes</h1>\n<p>Version <strong>2.4</strong> is out. <a href="https://example.com">Read more</a>.</p>\n<h2>Changes</h2>\n<ul><li>Faster search</li><li>New <code>--dry-run</code> flag</li></ul>\n<blockquote>Thanks to everyone who reported bugs.</blockquote>' },
  args: [['Font', 'Helvetica', 'select:Helvetica|Times'], ['Size', '11', 'range:7:18'], ...PAGE_ARGS],
  run: async (files, o) => {
    const out: FileOut[] = [];
    for (const f of files) {
      const blocks = htmlBlocks(await readText(f), num(o.args[1], 11));
      if (!blocks.length) throw new Error(`${f.name} has no visible text to lay out.`);
      out.push(await save(await typeset(blocks, layoutOf(o, 2, o.args[0])), base(f.name)));
    }
    return { files: out };
  },
};

const mdToPdf: FileTool = {
  ...htmlToPdf,
  accept: '.md,.markdown,.txt,text/markdown,text/plain', hint: 'Markdown files, or type in the box above',
  paste: { label: 'Markdown', placeholder: 'Type or paste Markdown here, or drop .md files below.', ext: 'md', sample: '# Project plan\n\nShip the **beta** by *March*. See [the board](https://example.com).\n\n## Steps\n\n1. Freeze features\n2. Fix the top bugs\n3. Write the `CHANGELOG`\n\n> Small releases, often.\n\n```\nnpm run build\nnpm run release\n```\n\n- [x] Design\n- [ ] Docs' },
  run: async (files, o) => {
    const [{ micromark }, { gfm, gfmHtml }] = await Promise.all([import('micromark'), import('micromark-extension-gfm')]);
    const out: FileOut[] = [];
    for (const f of files) {
      const html = micromark(await readText(f), { extensions: [gfm()], htmlExtensions: [gfmHtml()] }).replace(/<input[^>]*checked[^>]*>/g, '[x] ').replace(/<input[^>]*>/g, '[ ] ');
      const blocks = htmlBlocks(html, num(o.args[1], 11));
      if (!blocks.length) throw new Error(`${f.name} has no text to lay out.`);
      out.push(await save(await typeset(blocks, layoutOf(o, 2, o.args[0])), base(f.name)));
    }
    return { files: out };
  },
};

const preset = (t: FileTool, defs: Record<number, string>): FileTool => ({ ...t, args: t.args?.map((a, i) => (i in defs ? [a[0], defs[i], a[2]] as Arg : a)) });

export const TOOLS: Record<string, FileTool> = {
  'pdf-merge': merge,
  'pdf-split': split,
  'pdf-extract': extract,
  'pdf-delete-pages': del,
  'pdf-delete-blank': blank,
  'pdf-reorder': reorder,
  'pdf-organizer': organizer,
  'pdf-rotate': rotate,
  'pdf-duplicate': duplicate,
  'pdf-reverse': reverse,
  'pdf-extract-odd-even': oddEven,
  'pdf-interleave': interleave,
  'pdf-n-up': nUp,
  'pdf-booklet': booklet,
  'pdf-crop': crop,
  'pdf-resize': resize,
  'pdf-margins': margins,
  'pdf-watermark': watermark,
  'pdf-page-numbers': pageNumbers,
  'pdf-header-footer': headerFooter,
  'pdf-add-date': addDate,
  'pdf-bates': batesTool,
  'pdf-sign': sign,
  'images-to-pdf': imagesToPdf,
  'pdf-to-images': toImages,
  'pdf-to-png': toImages,
  'pdf-to-jpg': preset(toImages, { 0: 'JPEG' }),
  'pdf-to-webp': preset(toImages, { 0: 'WebP' }),
  'pdf-screenshot': preset(toImages, { 1: '300 DPI', 2: '1' }),
  'pdf-to-text': toText,
  'pdf-word-counter': wordCount,
  'pdf-to-html': toHtml,
  'pdf-compare': compare,
  'pdf-redact': redact,
  'pdf-protect': protect,
  'pdf-unlock': unlock,
  'pdf-change-password': changePassword,
  'pdf-restrict': restrict,
  'pdf-flatten': flatten,
  'pdf-remove-metadata': removeMeta,
  'pdf-inspector': inspector,
  'pdf-page-counter': pageCounter,
  'pdf-page-dimensions': dims,
  'pdf-version': version,
  'pdf-fonts': fonts,
  'pdf-attachments': attachments,
  'pdf-color-space': colorSpaces,
  'pdf-structure': structure,
  'pdf-size-analyzer': sizes,
  'pdf-images': extractImages,
  'pdf-compress': compress,
  'text-to-pdf': textToPdf,
  'html-to-pdf': htmlToPdf,
  'markdown-to-pdf': mdToPdf,
};
