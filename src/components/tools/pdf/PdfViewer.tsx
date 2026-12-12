'use client';

/**
 * PDF viewer and presenter: pages render with pdf.js as they scroll into view, at any zoom, with text search and a
 * full-screen presentation mode. Shared by /tools/pdf-viewer and /tools/pdf-presentation.
 */

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { FileDrop } from '@/components/tools/ToolBits';
import { pdfjs } from '@/lib/tools/pdf';

const PT = 96 / 72; // CSS px per PDF point at 100%

/** Open a PDF with pdf.js, with a readable error for password-protected files. */
/** A thumbnail's jump: scrolls only the page pane. scrollIntoView would also scroll the document and push the toolbar under the header. */
export function toPage(id: string) {
  const el = document.getElementById(id), box = el?.closest<HTMLElement>(".pdfe-canvas");
  if (el && box) box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top, behavior: "smooth" });
}

export async function openJs(f: File): Promise<PDFDocumentProxy> {
  const J = await pdfjs();
  try { return await J.getDocument({ data: new Uint8Array(await f.arrayBuffer()), enableXfa: false }).promise; }
  catch (e) { throw new Error((e as Error).name === 'PasswordException' ? 'This PDF needs a password. Remove it with Unlock PDF first.' : `Could not open the PDF: ${(e as Error).message}`); }
}

/** Render page i into a fresh canvas (a canvas can't take two renders at once) and swap it in. */
export function PageCanvas({ doc, i, scale, rot = 0, className, lazy = true, children }: { doc: PDFDocumentProxy; i: number; scale: number; rot?: number; className?: string; lazy?: boolean; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(!lazy);
  const [size, setSize] = useState<[number, number] | null>(null);
  useEffect(() => {
    if (!lazy) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '800px' });
    io.observe(box.current!);
    return () => io.disconnect();
  }, [lazy]);
  useEffect(() => {
    let dead = false, task: { cancel: () => void; promise: Promise<unknown> } | undefined;
    (async () => {
      const p = await doc.getPage(i + 1), rotation = (p.rotate + rot) % 360, vp = p.getViewport({ scale, rotation });
      if (dead) return;
      setSize([vp.width, vp.height]);
      if (!seen) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas');
      c.width = Math.ceil(vp.width * dpr); c.height = Math.ceil(vp.height * dpr);
      task = p.render({ canvas: c, viewport: p.getViewport({ scale: scale * dpr, rotation }) });
      try { await task.promise; } catch { return; } // cancelled by a newer render
      if (!dead) art.current?.replaceChildren(c);
    })();
    return () => { dead = true; task?.cancel(); };
  }, [doc, i, scale, rot, seen]);
  return (
    <div ref={box} className={`pdfv-page ${className ?? ''}`} data-page={i + 1} style={size ? { width: size[0], height: size[1] } : { width: 595 * scale, height: 842 * scale }}>
      <div ref={art} className="pdfv-art" />
      {children}
    </div>
  );
}

export default function PdfViewer({ present = false }: { present?: boolean }) {
  const [files, setFiles] = useState<File[]>([]);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [fitW, setFitW] = useState(800);
  const [pageW, setPageW] = useState(595);
  const [cur, setCur] = useState(1);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<number[]>([]);
  const [hitAt, setHitAt] = useState(0);
  const [show, setShow] = useState(false);
  const [slide, setSlide] = useState(0);
  const [slideScale, setSlideScale] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const texts = useRef<string[]>([]);

  useEffect(() => {
    const f = files[0];
    setDoc(null); setErr(''); setHits([]); texts.current = []; setCur(1); setSlide(0);
    if (!f) return;
    let d: PDFDocumentProxy | null = null, dead = false;
    openJs(f).then(async (x) => {
      d = x;
      const w = (await x.getPage(1)).getViewport({ scale: 1 }).width;
      if (!dead) { setPageW(w); setDoc(x); }
    }, (e: Error) => !dead && setErr(e.message));
    return () => { dead = true; d?.loadingTask.destroy(); };
  }, [files]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFitW(el.clientWidth - 48));
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);
  const scale = zoom === 'fit' ? Math.max(0.2, fitW / pageW) : zoom * PT;

  const onScroll = () => {
    const el = scroller.current!, mid = el.scrollTop + el.clientHeight / 3;
    const k = [...el.querySelectorAll<HTMLElement>('.pdfv-page')].findIndex((p) => p.offsetTop + p.offsetHeight > mid);
    if (k >= 0) setCur(k + 1);
  };
  const go = (p: number) => { const el = scroller.current?.querySelector<HTMLElement>(`[data-page="${p}"]`); if (el) scroller.current!.scrollTo({ top: el.offsetTop - 16, behavior: 'smooth' }); };

  // search: each page's text is read once, then matched on every keystroke
  useEffect(() => {
    if (!doc || !query.trim()) { setHits([]); return; }
    let dead = false;
    const t = setTimeout(async () => {
      for (let i = texts.current.length; i < doc.numPages && !dead; i++) {
        const tc = await (await doc.getPage(i + 1)).getTextContent();
        texts.current[i] = tc.items.map((x) => ('str' in x ? x.str : '')).join(' ').toLowerCase();
      }
      if (dead) return;
      const q = query.trim().toLowerCase(), h = texts.current.flatMap((s, i) => (s.includes(q) ? [i + 1] : []));
      setHits(h); setHitAt(0);
      if (h.length) go(h[0]);
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [doc, query]);

  // presentation: one page fills the screen; keys and clicks move through it
  useEffect(() => {
    if (!show || !doc) return;
    const key = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); setSlide((s) => Math.min(doc.numPages - 1, s + 1)); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); setSlide((s) => Math.max(0, s - 1)); }
      else if (e.key === 'Home') setSlide(0);
      else if (e.key === 'End') setSlide(doc.numPages - 1);
      else if (e.key === 'Escape') setShow(false);
    };
    const fs = () => { if (!document.fullscreenElement) setShow(false); };
    const fit = () => doc.getPage(slide + 1).then((p) => { const v = p.getViewport({ scale: 1 }); setSlideScale(Math.min(innerWidth / v.width, innerHeight / v.height)); });
    fit();
    addEventListener('keydown', key); addEventListener('resize', fit); document.addEventListener('fullscreenchange', fs);
    return () => { removeEventListener('keydown', key); removeEventListener('resize', fit); document.removeEventListener('fullscreenchange', fs); };
  }, [show, doc, slide]);
  const start = (from: number) => { setSlide(from); setShow(true); stage.current?.requestFullscreen?.().catch(() => { /* shown full-window instead */ }); };
  const stop = () => { if (document.fullscreenElement) document.exitFullscreen(); setShow(false); };

  const n = doc?.numPages ?? 0;
  const zoomTo = (z: number) => setZoom(Math.min(4, Math.max(0.25, Math.round(z * 100) / 100)));
  return (
    <>
      <ToolHeader title={present ? 'PDF Presentation Mode' : 'PDF Viewer'} description="" />
      <Workbench
        layout="free"
        bar={<>
          <StateChip state={err ? 'error' : doc ? 'ready' : 'empty'} label={err || (doc ? (present ? `${n} slides` : `Page ${cur} of ${n}`) : 'Waiting for a PDF')} />
          {doc && <button type="button" className="wb-btn primary" onClick={() => start(present ? 0 : cur - 1)}>{present ? 'Start presentation' : 'Present'}</button>}
          {doc && !present && <>
            <button type="button" className="wb-btn ghost" aria-label="Zoom out" onClick={() => zoomTo(scale / PT - 0.1)}>−</button>
            <span className="wb-label">{Math.round((scale / PT) * 100)}%</span>
            <button type="button" className="wb-btn ghost" aria-label="Zoom in" onClick={() => zoomTo(scale / PT + 0.1)}>+</button>
            <button type="button" className="wb-btn ghost" onClick={() => setZoom('fit')}>Fit width</button>
            <label className="bar-arg"><span className="wb-label">Page</span><input className="ctl num" type="number" min={1} max={n} value={cur} onChange={(e) => { const v = +e.target.value; if (v >= 1 && v <= n) { setCur(v); go(v); } }} /></label>
            <label className="bar-arg"><span className="wb-label">Find</span><input className="ctl" type="search" value={query} placeholder="Search text" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && hits.length) { const k = (hitAt + 1) % hits.length; setHitAt(k); go(hits[k]); } }} /></label>
            {query.trim() && <span className="wb-label">{hits.length ? `on ${hits.length} page${hits.length > 1 ? 's · Enter for the next' : ''}` : 'no match'}</span>}
          </>}
          {doc && <button type="button" className="wb-btn ghost" onClick={() => setFiles([])}>Close</button>}
        </>}
        status={doc ? `${n} page${n === 1 ? '' : 's'} · ${files[0]?.name}` : 'Ready'}
      >
        {!doc ? (
          <div className="pdfv-drop"><FileDrop files={files} setFiles={setFiles} accept=".pdf,application/pdf" hint="A PDF file" /></div>
        ) : present ? (
          <div className="pdfv-grid">
            {Array.from({ length: n }, (_, i) => (
              <button type="button" key={i} className="pdfv-thumb" onClick={() => start(i)} aria-label={`Present from slide ${i + 1}`}>
                <PageCanvas doc={doc} i={i} scale={0.3} /><span>{i + 1}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="pdfv-scroll" ref={scroller} onScroll={onScroll}>
            {Array.from({ length: n }, (_, i) => <PageCanvas key={i} doc={doc} i={i} scale={scale} className={hits.includes(i + 1) ? 'hit' : ''} />)}
          </div>
        )}
      </Workbench>
      <div ref={stage} className={`pdfv-stage${show ? ' on' : ''}`} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setSlide((s) => (e.clientX - r.left < r.width / 3 ? Math.max(0, s - 1) : Math.min(n - 1, s + 1))); }}>
        {show && doc && <PageCanvas key={slide} doc={doc} i={slide} scale={slideScale} lazy={false} />}
        {show && <div className="pdfv-hud"><span>{slide + 1} / {n}</span><button type="button" className="wb-btn" onClick={(e) => { e.stopPropagation(); stop(); }}>Exit (Esc)</button></div>}
      </div>
    </>
  );
}
