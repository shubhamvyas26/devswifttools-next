'use client';

/**
 * PDF Studio: open a PDF to read it page by page, then take the same file to the PDF tool that does the next job
 * (edit, merge, split, compress, sign…). Pages are drawn by pdf.js in this tab.
 */

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { FileDrop } from '@/components/tools/ToolBits';
import { PageCanvas, openJs } from '@/components/tools/pdf/PdfViewer';
import { Shortcuts } from './Shortcuts';

const PT = 96 / 72;
const TOOLS = ['/tools/pdf-editor', '/tools/pdf-annotate', '/tools/pdf-sign', '/tools/pdf-merge', '/tools/pdf-split', '/tools/pdf-compress', '/tools/pdf-organizer', '/tools/pdf-rotate', '/tools/pdf-page-numbers', '/tools/pdf-watermark', '/tools/pdf-protect', '/tools/pdf-to-images', '/tools/pdf-to-text'];
const size = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

export default function PdfStudio() {
  const [files, setFiles] = useState<File[]>([]);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState(1);
  const view = useRef<HTMLDivElement>(null);
  const file = files[0] ?? null;

  useEffect(() => {
    setDoc(null); setErr('');
    if (!file) return;
    let d: PDFDocumentProxy | null = null, dead = false;
    openJs(file).then((x) => { d = x; if (!dead) setDoc(x); }, (e: Error) => !dead && setErr(e.message));
    return () => { dead = true; d?.loadingTask.destroy(); };
  }, [file]);

  const zoomTo = (z: number) => setZoom(Math.min(3, Math.max(0.2, Math.round(z * 100) / 100)));
  /** Zoom so the first page fills the viewer's width, as a reader expects on opening. */
  const fit = async () => {
    const el = view.current; if (!doc || !el) return;
    const w = (await doc.getPage(1)).getViewport({ scale: 1 }).width * PT;
    zoomTo(Math.min(1.5, (el.clientWidth - 48) / w));
  };
  useEffect(() => { fit(); }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = doc ? Array.from({ length: doc.numPages }, (_, i) => i) : [];

  return (
    <>
      <ToolHeader title="PDF Studio" description="" />
      <Workbench
        layout="free"
        optionsKind="studio"
        options={<Shortcuts file={file} hrefs={TOOLS} />}
        bar={<>
          <StateChip state={err ? 'error' : doc ? 'ready' : 'empty'} label={err || (doc && file ? `${doc.numPages} page${doc.numPages === 1 ? '' : 's'} · ${size(file.size)}` : 'Waiting for a PDF')} />
          {doc && <>
            <button type="button" className="wb-btn ghost" aria-label="Zoom out" onClick={() => zoomTo(zoom - 0.1)}>−</button>
            <span className="wb-label">{Math.round(zoom * 100)}%</span>
            <button type="button" className="wb-btn ghost" aria-label="Zoom in" onClick={() => zoomTo(zoom + 0.1)}>+</button>
            <button type="button" className="wb-btn ghost" onClick={fit}>Fit width</button>
            <button type="button" className="wb-btn ghost" onClick={() => setFiles([])}>Close</button>
          </>}
        </>}
        status={doc ? 'Pick a tool on the right to work on this file' : 'Ready'}
      >
        <div className="studio-body">{!doc ? (
          <div className="pdfv-drop"><FileDrop files={files} setFiles={setFiles} accept=".pdf,application/pdf" hint="A PDF file" /></div>
        ) : (
          <div className="pdfe">
            <ol className="pdfe-pages" aria-label="Pages">
              {pages.map((i) => (
                <li key={i}>
                  <button type="button" className="pdfe-thumb" onClick={() => document.getElementById(`ps-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} aria-label={`Go to page ${i + 1}`}>
                    <PageCanvas doc={doc} i={i} scale={0.16} />
                  </button>
                  <span className="pdfe-ctl"><b>{i + 1}</b></span>
                </li>
              ))}
            </ol>
            <div className="pdfe-canvas" data-mode="select" ref={view}>
              {pages.map((i) => <div key={i} id={`ps-${i}`}><PageCanvas doc={doc} i={i} scale={zoom * PT} /></div>)}
            </div>
          </div>
        )}</div>
      </Workbench>
    </>
  );
}
