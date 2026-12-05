'use client';

/**
 * Visual PDF editor: add text, boxes, highlights, white-out and images (such as a signature) on the page, and reorder,
 * rotate or delete pages. Edits are drawn by pdf.js previews in the page's own coordinates (points from the top left
 * of the page as shown) and written into the PDF with pdf-lib when you save. Shared by pdf-editor, pdf-annotate and
 * pdf-studio.
 */

import { useEffect, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { FileDrop, saveBlob } from '@/components/tools/ToolBits';
import { PageCanvas, openJs } from './PdfViewer';
import { lib, open, assemble, frame, safe } from '@/lib/tools/pdf';

type Kind = 'text' | 'rect' | 'highlight' | 'whiteout' | 'image';
type Mode = 'select' | Kind;
interface Ann { id: number; pg: number; kind: Kind; x: number; y: number; w: number; h: number; text?: string; color: string; size?: number; img?: string }
interface Pg { id: number; src: number; rot: number }
const COLOR: Record<Kind, string> = { text: '#111111', rect: '#d32f2f', highlight: '#ffe14d', whiteout: '#ffffff', image: '' };
const TOOLS: [Mode, string][] = [['select', 'Select'], ['text', 'Text'], ['rect', 'Box'], ['highlight', 'Highlight'], ['whiteout', 'White-out']];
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
  const scale = zoom * PT;

  useEffect(() => {
    const f = files[0];
    setDoc(null); setErr(''); setAnns([]); setSel(null);
    if (!f) return;
    let d: PDFDocumentProxy | null = null, dead = false;
    openJs(f).then((x) => { d = x; if (dead) return; setDoc(x); setPages(Array.from({ length: x.numPages }, (_, i) => ({ id: uid++, src: i, rot: 0 }))); }, (e: Error) => !dead && setErr(e.message));
    return () => { dead = true; d?.loadingTask.destroy(); };
  }, [files]);

  const patch = (id: number, p: Partial<Ann>) => setAnns((a) => a.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const remove = (id: number) => { setAnns((a) => a.filter((x) => x.id !== id)); setSel(null); };
  const selected = anns.find((a) => a.id === sel);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (sel === null || (e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(sel); }
      if (e.key === 'Escape') setSel(null);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [sel]);

  /** Pointer down on a page's empty area: start the current tool there. */
  const onPage = (e: React.PointerEvent<HTMLDivElement>, pg: number) => {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
    if (mode === 'select') { setSel(null); return; }
    if (mode === 'image') {
      if (!stamp) return;
      const a: Ann = { id: uid++, pg, kind: 'image', x: x - stamp.w / 2, y: y - stamp.h / 2, w: stamp.w, h: stamp.h, img: stamp.src, color: '' };
      setAnns((l) => [...l, a]); setSel(a.id); setMode('select');
      return;
    }
    if (mode === 'text') {
      const a: Ann = { id: uid++, pg, kind: 'text', x, y: y - 8, w: 220, h: 20, text: '', size: 14, color: COLOR.text };
      setAnns((l) => [...l, a]); setSel(a.id); setMode('select');
      return;
    }
    const a: Ann = { id: uid++, pg, kind: mode, x, y, w: 0, h: 0, color: COLOR[mode] };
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
    setAnns((l) => l.map((a) => (a.pg !== pg.id ? a : a.kind === 'text' ? { ...a, x: H - a.y - a.h, y: a.x } : { ...a, x: H - a.y - a.h, y: a.x, w: a.h, h: a.w })));
  };
  const move = (i: number, d: number) => setPages((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const dropPage = (pg: Pg) => { setPages((l) => l.filter((x) => x.id !== pg.id)); setAnns((l) => l.filter((a) => a.pg !== pg.id)); };

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const L = await lib(), src = await open(files[0]);
      const out = await assemble(pages.map((p) => ({ doc: src, page: p.src, rot: p.rot })), src);
      const font = await out.embedFont(L.StandardFonts.Helvetica);
      const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return L.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
      for (const a of anns) {
        const k = pages.findIndex((p) => p.id === a.pg);
        if (k < 0) continue;
        const page = out.getPage(k), f = frame(page.getCropBox(), page.getRotation().angle), rotate = L.degrees(f.r);
        const at = (X: number, Ytop: number) => f.at(X, f.H - Ytop); // edits are measured from the top left of the page as shown
        const [x, y] = at(a.x, a.y + a.h);
        if (a.kind === 'text') {
          const size = a.size ?? 14;
          (a.text ?? '').split('\n').forEach((ln, i) => { const [tx, ty] = at(a.x, a.y + i * size * 1.2 + size * 0.93); if (ln.trim()) page.drawText(safe(font, ln), { x: tx, y: ty, size, font, color: rgb(a.color), rotate }); });
        } else if (a.kind === 'image') page.drawImage(await out.embedPng(pngBytes(a.img!)), { x, y, width: a.w, height: a.h, rotate });
        else if (a.kind === 'rect') page.drawRectangle({ x, y, width: a.w, height: a.h, rotate, borderColor: rgb(a.color), borderWidth: 2 });
        else page.drawRectangle({ x, y, width: a.w, height: a.h, rotate, color: rgb(a.color), ...(a.kind === 'highlight' ? { opacity: 0.45, blendMode: L.BlendMode.Multiply } : {}) });
      }
      saveBlob(new Blob([await out.save({ useObjectStreams: true }) as BlobPart], { type: 'application/pdf' }), `${files[0].name.replace(/\.pdf$/i, '')}-edited.pdf`);
    } catch (e) { setErr((e as Error).message || String(e)); } finally { setBusy(false); }
  };

  const zoomTo = (z: number) => setZoom(Math.min(3, Math.max(0.4, Math.round(z * 10) / 10)));
  return (
    <>
      <ToolHeader title="PDF Editor" description="" />
      <Workbench
        layout="free"
        bar={<>
          <StateChip state={err ? 'error' : doc ? 'ready' : 'empty'} label={err || (doc ? `${pages.length} page${pages.length === 1 ? '' : 's'} · ${anns.length} edit${anns.length === 1 ? '' : 's'}` : 'Waiting for a PDF')} />
          {doc && <>
            <span className="seg" role="radiogroup" aria-label="Tool">
              {TOOLS.map(([m, label]) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>{label}</button>)}
              <label className="seg-file" data-on={mode === 'image' || undefined}>Image…<input type="file" accept="image/*" hidden onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ''; }} /></label>
            </span>
            {selected && <>
              {selected.kind !== 'image' && <label className="bar-arg"><span className="wb-label">Color</span><input type="color" className="ctl color" value={selected.color} onChange={(e) => patch(selected.id, { color: e.target.value })} /></label>}
              {selected.kind === 'text' && <label className="bar-arg"><span className="wb-label">Size</span><input type="number" className="ctl num" min={6} max={96} value={selected.size} onChange={(e) => patch(selected.id, { size: Math.max(6, Math.min(96, +e.target.value || 14)) })} /></label>}
              <button type="button" className="wb-btn ghost" onClick={() => remove(selected.id)}>Delete</button>
            </>}
            <button type="button" className="wb-btn ghost" aria-label="Zoom out" onClick={() => zoomTo(zoom - 0.1)}>−</button>
            <span className="wb-label">{Math.round(zoom * 100)}%</span>
            <button type="button" className="wb-btn ghost" aria-label="Zoom in" onClick={() => zoomTo(zoom + 0.1)}>+</button>
            <button type="button" className="wb-btn primary" disabled={busy || !pages.length} onClick={save}>{busy ? 'Saving…' : 'Save PDF'}</button>
            <button type="button" className="wb-btn ghost" onClick={() => setFiles([])}>Close</button>
          </>}
        </>}
        status={doc ? (mode === 'select' ? 'Click an edit to select it; drag to move; Delete removes it' : mode === 'text' ? 'Click where the text should go' : mode === 'image' ? 'Click where the image should go' : 'Drag on the page to draw') : 'Ready'}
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
                      {anns.filter((a) => a.pg === pg.id).map((a) => (
                        <div
                          key={a.id}
                          className={`pdfe-ann k-${a.kind}${a.id === sel ? ' sel' : ''}`}
                          style={{ left: a.x * scale, top: a.y * scale, width: a.w * scale, height: a.kind === 'text' ? undefined : a.h * scale, ...(a.kind === 'rect' ? { borderColor: a.color } : a.kind === 'text' ? {} : a.kind === 'image' ? {} : { background: a.color }) }}
                          onPointerDown={(e) => {
                            e.stopPropagation(); setSel(a.id);
                            if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
                            const x0 = a.x, y0 = a.y;
                            track(e, scale, (dx, dy) => patch(a.id, { x: x0 + dx, y: y0 + dy }));
                          }}
                        >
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
                              style={{ fontSize: (a.size ?? 14) * scale, color: a.color }}
                              onChange={(e) => patch(a.id, { text: e.target.value, h: Math.max(1, e.target.value.split('\n').length) * (a.size ?? 14) * 1.2 })}
                            />
                          )}
                          {a.id === sel && a.kind !== 'text' && (
                            <span className="pdfe-grip" onPointerDown={(e) => { e.stopPropagation(); const w0 = a.w, h0 = a.h, ratio = a.h / a.w; track(e, scale, (dx, dy) => patch(a.id, a.kind === 'image' ? { w: Math.max(10, w0 + dx), h: Math.max(10, w0 + dx) * ratio } : { w: Math.max(4, w0 + dx), h: Math.max(4, h0 + dy) })); }} />
                          )}
                          {a.id === sel && a.kind === 'text' && <span className="pdfe-grip move" title="Drag to move" onPointerDown={(e) => { e.stopPropagation(); const x0 = a.x, y0 = a.y; track(e, scale, (dx, dy) => patch(a.id, { x: x0 + dx, y: y0 + dy })); }} />}
                        </div>
                      ))}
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
