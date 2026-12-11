'use client';

/**
 * Visual PDF editor: add text, freehand ink, lines, arrows, boxes, ellipses, highlights, white-out and images
 * (such as a signature) on the page, and reorder, rotate or delete pages. Edits are drawn by pdf.js previews in the
 * page's own coordinates (points from the top left of the page as shown) and written into the PDF with pdf-lib when
 * you save. A Style panel sets color, stroke, fill and type for the selected edit, or for the next one.
 * Shared by pdf-editor and pdf-annotate.
 */

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { FileDrop, saveBlob } from '@/components/tools/ToolBits';
import { PageCanvas, openJs } from './PdfViewer';
import { lib, open, assemble, frame, safe } from '@/lib/tools/pdf';

type Kind = 'text' | 'ink' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'highlight' | 'whiteout' | 'image';
type Mode = 'select' | Kind;
type Font = 'sans' | 'serif' | 'mono';
type Pt = [number, number];
interface Ann {
  id: number; pg: number; kind: Kind; x: number; y: number; w: number; h: number; color: string;
  text?: string; size?: number; font?: Font; bold?: boolean; img?: string;
  /** ink, line, arrow: points relative to x, y */
  pts?: Pt[]; sw?: number; fill?: boolean;
}
interface Pg { id: number; src: number; rot: number }
interface Style { color: Partial<Record<Kind, string>>; sw: number; size: number; font: Font; bold: boolean; fill: boolean }

const COLOR: Record<Kind, string> = { text: '#111111', ink: '#1d4ed8', line: '#111111', arrow: '#d32f2f', rect: '#d32f2f', ellipse: '#d32f2f', highlight: '#ffe14d', whiteout: '#ffffff', image: '' };
const TOOLS: [Mode, string][] = [['select', 'Select'], ['text', 'Text'], ['ink', 'Draw'], ['line', 'Line'], ['arrow', 'Arrow'], ['rect', 'Box'], ['ellipse', 'Ellipse'], ['highlight', 'Highlight'], ['whiteout', 'White-out']];
const NAME: Record<Kind, string> = { text: 'Text', ink: 'Drawing', line: 'Line', arrow: 'Arrow', rect: 'Box', ellipse: 'Ellipse', highlight: 'Highlight', whiteout: 'White-out', image: 'Image' };
const STROKED: Kind[] = ['ink', 'line', 'arrow', 'rect', 'ellipse'];
const PATHS: Kind[] = ['ink', 'line', 'arrow'];
const FACE: Record<Font, string> = { sans: 'Helvetica, Arial, sans-serif', serif: '"Times New Roman", Times, serif', mono: '"Courier New", Courier, monospace' };
const PT = 96 / 72;
let uid = 1;

/** Follow a pointer drag in page points until release. */
function track(e: React.PointerEvent, scale: number, move: (dx: number, dy: number) => void, up?: () => void) {
  e.preventDefault();
  const x0 = e.clientX, y0 = e.clientY;
  const mv = (ev: PointerEvent) => move((ev.clientX - x0) / scale, (ev.clientY - y0) / scale);
  const done = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', done); up?.(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', done);
}
const pngBytes = (dataUrl: string) => Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));

/** The two short strokes of an arrow head at b, pointing away from a. */
function head(a: Pt, b: Pt, sw: number): [Pt, Pt] {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), L = Math.max(9, sw * 4.5), s = Math.PI / 7;
  return [[b[0] - L * Math.cos(t - s), b[1] - L * Math.sin(t - s)], [b[0] - L * Math.cos(t + s), b[1] - L * Math.sin(t + s)]];
}

/** Move a path's origin to its top-left corner so it selects and moves like a box. */
function normalize(a: Ann): Ann {
  if (!a.pts?.length) return a;
  const xs = a.pts.map((p) => p[0]), ys = a.pts.map((p) => p[1]), mx = Math.min(...xs), my = Math.min(...ys);
  return { ...a, x: a.x + mx, y: a.y + my, w: Math.max(1, Math.max(...xs) - mx), h: Math.max(1, Math.max(...ys) - my), pts: a.pts.map(([x, y]) => [x - mx, y - my]) };
}

export default function PdfEditor({ start = 'select' }: { start?: Mode }) {
  const [files, setFiles] = useState<File[]>([]);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [err, setErr] = useState('');
  const [pages, setPages] = useState<Pg[]>([]);
  const [anns, setAnns] = useState<Ann[]>([]);
  const [mode, setMode] = useState<Mode>(start);
  const [sel, setSel] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [stamp, setStamp] = useState<{ src: string; w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [style, setStyle] = useState<Style>({ color: {}, sw: 2, size: 14, font: 'sans', bold: false, fill: false });
  const past = useRef<Ann[][]>([]), future = useRef<Ann[][]>([]);
  const annsRef = useRef(anns); annsRef.current = anns;
  const [, bump] = useState(0); // re-render so Undo/Redo enable as the stacks change
  const scale = zoom * PT;

  useEffect(() => {
    const f = files[0];
    setDoc(null); setErr(''); setAnns([]); setSel(null); past.current = []; future.current = [];
    if (!f) return;
    let d: PDFDocumentProxy | null = null, dead = false;
    openJs(f).then((x) => { d = x; if (dead) return; setDoc(x); setPages(Array.from({ length: x.numPages }, (_, i) => ({ id: uid++, src: i, rot: 0 }))); }, (e: Error) => !dead && setErr(e.message));
    return () => { dead = true; d?.loadingTask.destroy(); };
  }, [files]);

  /** Remember the edits as they are now, before a change the visitor may want to undo. */
  const checkpoint = () => { past.current = [...past.current.slice(-99), annsRef.current]; future.current = []; bump((n) => n + 1); };
  const undo = () => { const p = past.current.pop(); if (!p) return; future.current.push(annsRef.current); setAnns(p); setSel(null); bump((n) => n + 1); };
  const redo = () => { const f = future.current.pop(); if (!f) return; past.current.push(annsRef.current); setAnns(f); setSel(null); bump((n) => n + 1); };

  const patch = (id: number, p: Partial<Ann>) => setAnns((a) => a.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const remove = (id: number) => { checkpoint(); setAnns((a) => a.filter((x) => x.id !== id)); setSel(null); };
  const duplicate = (id: number) => {
    const a = annsRef.current.find((x) => x.id === id); if (!a) return;
    checkpoint(); const b = { ...a, id: uid++, x: a.x + 12, y: a.y + 12 }; setAnns((l) => [...l, b]); setSel(b.id);
  };
  const toFront = (id: number) => { checkpoint(); setAnns((l) => [...l.filter((x) => x.id !== id), ...l.filter((x) => x.id === id)]); };
  const selected = anns.find((a) => a.id === sel);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (sel === null) return;
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(sel); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(sel); }
      else if (e.key === 'Escape') setSel(null);
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1, a = annsRef.current.find((x) => x.id === sel); if (!a) return;
        patch(sel, { x: a.x + (e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0), y: a.y + (e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0) });
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }); // re-bound each render so the handlers see current state

  const colorFor = (k: Kind) => style.color[k] ?? COLOR[k];

  /** Pointer down on a page's empty area: start the current tool there. */
  const onPage = (e: React.PointerEvent<HTMLDivElement>, pg: number) => {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
    if (mode === 'select') { setSel(null); return; }
    if (mode === 'image') {
      if (!stamp) return;
      checkpoint();
      const a: Ann = { id: uid++, pg, kind: 'image', x: x - stamp.w / 2, y: y - stamp.h / 2, w: stamp.w, h: stamp.h, img: stamp.src, color: '' };
      setAnns((l) => [...l, a]); setSel(a.id); setMode('select');
      return;
    }
    checkpoint();
    if (mode === 'text') {
      const a: Ann = { id: uid++, pg, kind: 'text', x, y: y - 8, w: 220, h: 20, text: '', size: style.size, font: style.font, bold: style.bold, color: colorFor('text') };
      setAnns((l) => [...l, a]); setSel(a.id); setMode('select');
      return;
    }
    if (PATHS.includes(mode)) {
      const a: Ann = { id: uid++, pg, kind: mode, x, y, w: 0, h: 0, pts: [[0, 0], [0, 0]], sw: style.sw, color: colorFor(mode) };
      const pts: Pt[] = [[0, 0]];
      setAnns((l) => [...l, a]); setSel(a.id);
      track(e, scale,
        (dx, dy) => { if (mode === 'ink') pts.push([dx, dy]); patch(a.id, { pts: mode === 'ink' ? [...pts] : [[0, 0], [dx, dy]] }); },
        () => setAnns((l) => l.flatMap((b) => {
          if (b.id !== a.id) return [b];
          const n = normalize(b);
          return n.w < 3 && n.h < 3 ? [] : [n]; // a click without a drag draws nothing
        })));
      return;
    }
    const a: Ann = { id: uid++, pg, kind: mode, x, y, w: 0, h: 0, color: colorFor(mode), sw: style.sw, fill: style.fill };
    setAnns((l) => [...l, a]); setSel(a.id);
    track(e, scale, (dx, dy) => patch(a.id, { x: dx < 0 ? x + dx : x, y: dy < 0 ? y + dy : y, w: Math.abs(dx), h: Math.abs(dy) }),
      () => setAnns((l) => l.map((b) => (b.id === a.id && b.w < 4 && b.h < 4 ? { ...b, w: mode === 'highlight' ? 140 : 120, h: mode === 'highlight' ? 16 : 60 } : b))));
  };

  const pickImage = async (f: File | undefined) => {
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f), c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height; c.getContext('2d')!.drawImage(bmp, 0, 0); bmp.close();
      const w = 160;
      setStamp({ src: c.toDataURL('image/png'), w, h: (w * c.height) / c.width }); setMode('image');
    } catch { setErr(`This browser can't open ${f.name} as an image.`); }
  };

  /** Turn a page a quarter clockwise, moving its edits with it. */
  const rotate = async (pg: Pg) => {
    if (!doc) return;
    const p = await doc.getPage(pg.src + 1), H = p.getViewport({ scale: 1, rotation: (p.rotate + pg.rot) % 360 }).height;
    setPages((l) => l.map((x) => (x.id === pg.id ? { ...x, rot: (x.rot + 90) % 360 } : x)));
    setAnns((l) => l.map((a) => (a.pg !== pg.id ? a
      : a.kind === 'text' ? { ...a, x: H - a.y - a.h, y: a.x }
      : { ...a, x: H - a.y - a.h, y: a.x, w: a.h, h: a.w, pts: a.pts?.map(([px, py]) => [a.h - py, px] as Pt) })));
  };
  const move = (i: number, d: number) => setPages((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const dropPage = (pg: Pg) => { setPages((l) => l.filter((x) => x.id !== pg.id)); setAnns((l) => l.filter((a) => a.pg !== pg.id)); };

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const L = await lib(), src = await open(files[0]);
      const out = await assemble(pages.map((p) => ({ doc: src, page: p.src, rot: p.rot })), src);
      const S = L.StandardFonts;
      const faces: Record<string, keyof typeof S> = { sans: 'Helvetica', 'sans-b': 'HelveticaBold', serif: 'TimesRoman', 'serif-b': 'TimesRomanBold', mono: 'Courier', 'mono-b': 'CourierBold' };
      const fonts = new Map<string, Awaited<ReturnType<typeof out.embedFont>>>();
      const fontFor = async (a: Ann) => {
        const k = `${a.font ?? 'sans'}${a.bold ? '-b' : ''}`;
        if (!fonts.has(k)) fonts.set(k, await out.embedFont(S[faces[k]]));
        return fonts.get(k)!;
      };
      const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return L.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
      for (const a of anns) {
        const k = pages.findIndex((p) => p.id === a.pg);
        if (k < 0) continue;
        const page = out.getPage(k), f = frame(page.getCropBox(), page.getRotation().angle), rotate = L.degrees(f.r);
        const at = (X: number, Ytop: number) => f.at(X, f.H - Ytop); // edits are measured from the top left of the page as shown
        const [x, y] = at(a.x, a.y + a.h);
        const sw = a.sw ?? 2;
        if (a.kind === 'text') {
          const size = a.size ?? 14, font = await fontFor(a);
          (a.text ?? '').split('\n').forEach((ln, i) => { const [tx, ty] = at(a.x, a.y + i * size * 1.2 + size * 0.93); if (ln.trim()) page.drawText(safe(font, ln), { x: tx, y: ty, size, font, color: rgb(a.color), rotate }); });
        } else if (a.kind === 'image') page.drawImage(await out.embedPng(pngBytes(a.img!)), { x, y, width: a.w, height: a.h, rotate });
        else if (PATHS.includes(a.kind) && a.pts) {
          const segs: [Pt, Pt][] = a.pts.slice(1).map((p, i) => [a.pts![i], p]);
          if (a.kind === 'arrow' && a.pts.length > 1) { const [p, q] = [a.pts[0], a.pts[a.pts.length - 1]]; for (const h of head(p, q, sw)) segs.push([q, h]); }
          for (const [p, q] of segs) {
            const [x1, y1] = at(a.x + p[0], a.y + p[1]), [x2, y2] = at(a.x + q[0], a.y + q[1]);
            page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: sw, color: rgb(a.color), lineCap: L.LineCapStyle.Round });
          }
        } else if (a.kind === 'ellipse') {
          const [cx, cy] = at(a.x + a.w / 2, a.y + a.h / 2);
          page.drawEllipse({ x: cx, y: cy, xScale: a.w / 2, yScale: a.h / 2, rotate, borderColor: rgb(a.color), borderWidth: sw, ...(a.fill ? { color: rgb(a.color), opacity: 0.25 } : {}) });
        } else if (a.kind === 'rect') page.drawRectangle({ x, y, width: a.w, height: a.h, rotate, borderColor: rgb(a.color), borderWidth: sw, ...(a.fill ? { color: rgb(a.color), opacity: 0.25 } : {}) });
        else page.drawRectangle({ x, y, width: a.w, height: a.h, rotate, color: rgb(a.color), ...(a.kind === 'highlight' ? { opacity: 0.45, blendMode: L.BlendMode.Multiply } : {}) });
      }
      saveBlob(new Blob([await out.save({ useObjectStreams: true }) as BlobPart], { type: 'application/pdf' }), `${files[0].name.replace(/\.pdf$/i, '')}-edited.pdf`);
    } catch (e) { setErr((e as Error).message || String(e)); } finally { setBusy(false); }
  };

  const zoomTo = (z: number) => setZoom(Math.min(3, Math.max(0.4, Math.round(z * 10) / 10)));

  // the Style panel edits the selected edit, or the defaults for the next one drawn with the current tool
  const kind: Kind | null = selected?.kind ?? (mode === 'select' ? null : mode);
  const set = (p: Partial<Ann>) => {
    if (selected) { checkpoint(); patch(selected.id, p); }
    setStyle((s) => ({
      ...s, ...(p.sw !== undefined ? { sw: p.sw } : {}), ...(p.size !== undefined ? { size: p.size } : {}),
      ...(p.font ? { font: p.font } : {}), ...(p.bold !== undefined ? { bold: p.bold } : {}), ...(p.fill !== undefined ? { fill: p.fill } : {}),
      ...(p.color && kind ? { color: { ...s.color, [kind]: p.color } } : {}),
    }));
  };
  const cur: Partial<Ann> | null = selected ?? (kind ? { color: colorFor(kind), sw: style.sw, size: style.size, font: style.font, bold: style.bold, fill: style.fill } : null);
  const panel = doc && (
    <div className="pdfe-style">
      <p className="pdfe-style-h">{selected ? `Selected: ${NAME[selected.kind]}` : kind ? `New ${NAME[kind].toLowerCase()}` : 'Pick a tool or select an edit to style it.'}</p>
      {kind && cur && <div className="fields">
        {kind !== 'image' && kind !== 'whiteout' && (
          <label className="field"><span>Color</span><input type="color" className="ctl color" value={cur.color} onChange={(e) => set({ color: e.target.value })} /></label>
        )}
        {STROKED.includes(kind) && (
          <label className="field"><span>Stroke {cur.sw ?? 2} pt</span><input type="range" min={1} max={12} value={cur.sw ?? 2} onChange={(e) => set({ sw: +e.target.value })} /></label>
        )}
        {(kind === 'rect' || kind === 'ellipse') && (
          <label className="pdfe-check"><input type="checkbox" checked={!!cur.fill} onChange={(e) => set({ fill: e.target.checked })} /> Fill with a light tint</label>
        )}
        {kind === 'text' && <>
          <label className="field"><span>Size</span><input type="number" className="ctl num" min={6} max={96} value={cur.size ?? 14} onChange={(e) => set({ size: Math.max(6, Math.min(96, +e.target.value || 14)) })} /></label>
          <label className="field"><span>Font</span>
            <select className="ctl" value={cur.font ?? 'sans'} onChange={(e) => set({ font: e.target.value as Font })}>
              <option value="sans">Sans (Helvetica)</option><option value="serif">Serif (Times)</option><option value="mono">Mono (Courier)</option>
            </select>
          </label>
          <label className="pdfe-check"><input type="checkbox" checked={!!cur.bold} onChange={(e) => set({ bold: e.target.checked })} /> Bold</label>
        </>}
      </div>}
      {selected && (
        <div className="pdfe-style-acts">
          <button type="button" className="wb-btn" onClick={() => duplicate(selected.id)}>Duplicate</button>
          <button type="button" className="wb-btn" onClick={() => toFront(selected.id)}>Bring to front</button>
          <button type="button" className="wb-btn ghost" onClick={() => remove(selected.id)}>Delete</button>
        </div>
      )}
      <p className="pdfe-style-keys"><kbd>⌘Z</kbd> undo, <kbd>⇧⌘Z</kbd> redo, <kbd>⌘D</kbd> duplicate, arrow keys nudge (<kbd>⇧</kbd> for 10 pt).</p>
    </div>
  );

  const hint = !doc ? 'Ready' : mode === 'select' ? 'Click an edit to select it; drag to move; Delete removes it'
    : mode === 'text' ? 'Click where the text should go' : mode === 'image' ? 'Click where the image should go'
    : mode === 'ink' ? 'Draw on the page' : PATHS.includes(mode) ? 'Drag from start to end' : 'Drag on the page to draw';

  return (
    <>
      <ToolHeader title="PDF Editor" description="" />
      <Workbench
        layout="free"
        options={panel || undefined}
        optionsKind="file"
        bar={<>
          <StateChip state={err ? 'error' : doc ? 'ready' : 'empty'} label={err || (doc ? `${pages.length} page${pages.length === 1 ? '' : 's'} · ${anns.length} edit${anns.length === 1 ? '' : 's'}` : 'Waiting for a PDF')} />
          {doc && <>
            <span className="seg" role="radiogroup" aria-label="Tool">
              {TOOLS.map(([m, label]) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>{label}</button>)}
              <label className="seg-file" data-on={mode === 'image' || undefined}>Image…<input type="file" accept="image/*" hidden onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ''; }} /></label>
            </span>
            <button type="button" className="wb-btn ghost" disabled={!past.current.length} onClick={undo} title="Undo (⌘Z)">Undo</button>
            <button type="button" className="wb-btn ghost" disabled={!future.current.length} onClick={redo} title="Redo (⇧⌘Z)">Redo</button>
            <button type="button" className="wb-btn ghost" aria-label="Zoom out" onClick={() => zoomTo(zoom - 0.1)}>−</button>
            <span className="wb-label">{Math.round(zoom * 100)}%</span>
            <button type="button" className="wb-btn ghost" aria-label="Zoom in" onClick={() => zoomTo(zoom + 0.1)}>+</button>
            <button type="button" className="wb-btn primary" disabled={busy || !pages.length} onClick={save}>{busy ? 'Saving…' : 'Save PDF'}</button>
            <button type="button" className="wb-btn ghost" onClick={() => setFiles([])}>Close</button>
          </>}
        </>}
        status={hint}
      >
        {!doc ? (
          <div className="pdfv-drop"><FileDrop files={files} setFiles={setFiles} accept=".pdf,application/pdf" hint="A PDF file" /></div>
        ) : (
          <div className="pdfe">
            <ol className="pdfe-pages" aria-label="Pages">
              {pages.map((pg, i) => (
                <li key={pg.id}>
                  <button type="button" className="pdfe-thumb" onClick={() => document.getElementById(`pg-${pg.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} aria-label={`Go to page ${i + 1}`}>
                    <PageCanvas doc={doc} i={pg.src} rot={pg.rot} scale={0.16} />
                  </button>
                  <span className="pdfe-ctl">
                    <b>{i + 1}</b>
                    <button type="button" className="wb-btn ghost" disabled={!i} aria-label={`Move page ${i + 1} up`} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className="wb-btn ghost" disabled={i === pages.length - 1} aria-label={`Move page ${i + 1} down`} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="wb-btn ghost" aria-label={`Rotate page ${i + 1}`} onClick={() => rotate(pg)}>⟳</button>
                    <button type="button" className="wb-btn ghost" disabled={pages.length === 1} aria-label={`Delete page ${i + 1}`} onClick={() => dropPage(pg)}>✕</button>
                  </span>
                </li>
              ))}
            </ol>
            <div className="pdfe-canvas" data-mode={mode}>
              {pages.map((pg) => (
                <div key={pg.id} id={`pg-${pg.id}`}>
                  <PageCanvas doc={doc} i={pg.src} rot={pg.rot} scale={scale}>
                    <div className="pdfe-layer" onPointerDown={(e) => onPage(e, pg.id)}>
                      {anns.filter((a) => a.pg === pg.id).map((a) => {
                        const path = PATHS.includes(a.kind) && !!a.pts;
                        const sw = (a.sw ?? 2) * scale;
                        return (
                          <div
                            key={a.id}
                            className={`pdfe-ann k-${a.kind}${a.id === sel ? ' sel' : ''}`}
                            style={{
                              left: a.x * scale, top: a.y * scale, width: a.w * scale, height: a.kind === 'text' ? undefined : a.h * scale,
                              ...(a.kind === 'rect' || a.kind === 'ellipse' ? { borderColor: a.color, borderWidth: sw, background: a.fill ? `color-mix(in srgb, ${a.color} 25%, transparent)` : undefined }
                                : a.kind === 'highlight' || a.kind === 'whiteout' ? { background: a.color } : {}),
                            }}
                            onPointerDown={(e) => {
                              e.stopPropagation(); setSel(a.id);
                              if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
                              checkpoint();
                              const x0 = a.x, y0 = a.y;
                              track(e, scale, (dx, dy) => patch(a.id, { x: x0 + dx, y: y0 + dy }));
                            }}
                          >
                            {path && (
                              <svg className="pdfe-svg" width={Math.max(1, a.w * scale)} height={Math.max(1, a.h * scale)} aria-hidden="true">
                                <polyline points={a.pts!.map(([px, py]) => `${px * scale},${py * scale}`).join(' ')} fill="none" stroke={a.color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
                                {a.kind === 'arrow' && a.pts!.length > 1 && head(a.pts![0], a.pts![a.pts!.length - 1], a.sw ?? 2).map((h, i) => {
                                  const q = a.pts![a.pts!.length - 1];
                                  return <line key={i} x1={q[0] * scale} y1={q[1] * scale} x2={h[0] * scale} y2={h[1] * scale} stroke={a.color} strokeWidth={sw} strokeLinecap="round" />;
                                })}
                              </svg>
                            )}
                            {/* a local data URL: next/image has nothing to optimize */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {a.kind === 'image' && <img src={a.img} alt="" draggable={false} />}
                            {a.kind === 'text' && (
                              <textarea
                                autoFocus={a.id === sel && !a.text}
                                value={a.text}
                                rows={Math.max(1, (a.text ?? '').split('\n').length)}
                                placeholder="Type here"
                                spellCheck={false}
                                aria-label="Text on the page"
                                style={{ fontSize: (a.size ?? 14) * scale, color: a.color, fontFamily: FACE[a.font ?? 'sans'], fontWeight: a.bold ? 700 : 400 }}
                                onChange={(e) => patch(a.id, { text: e.target.value, h: Math.max(1, e.target.value.split('\n').length) * (a.size ?? 14) * 1.2 })}
                              />
                            )}
                            {a.id === sel && a.kind !== 'text' && !path && (
                              <span className="pdfe-grip" onPointerDown={(e) => { e.stopPropagation(); checkpoint(); const w0 = a.w, h0 = a.h, ratio = a.h / a.w; track(e, scale, (dx, dy) => patch(a.id, a.kind === 'image' ? { w: Math.max(10, w0 + dx), h: Math.max(10, w0 + dx) * ratio } : { w: Math.max(4, w0 + dx), h: Math.max(4, h0 + dy) })); }} />
                            )}
                            {a.id === sel && a.kind === 'text' && <span className="pdfe-grip move" title="Drag to move" onPointerDown={(e) => { e.stopPropagation(); checkpoint(); const x0 = a.x, y0 = a.y; track(e, scale, (dx, dy) => patch(a.id, { x: x0 + dx, y: y0 + dy })); }} />}
                          </div>
                        );
                      })}
                    </div>
                  </PageCanvas>
                </div>
              ))}
            </div>
          </div>
        )}
      </Workbench>
    </>
  );
}
