'use client';

/**
 * Draws the layout engine's Page[] as positioned spans in white page boxes, so the preview breaks lines and pages
 * exactly where the PDF does. Purely visual (aria-hidden); the download is the real document.
 */

import { useEffect, useRef, useState } from 'react';
import type { Page, SectionId, Style } from '@/lib/resume/types';

const PX = 96 / 72; // CSS px per pt
const WEIGHT = { regular: 400, semibold: 600, bold: 700 } as const;

export type Fit = { ascent: number; descent: number };

/** One page at a fixed pixel width. Clicking text that belongs to a section calls onJump with it. */
export function PageBox({ page, width, font, fit, onJump }: { page: Page; width: number; font: Style['font']; fit: Fit; onJump?: (s: SectionId) => void }) {
  const k = width / (page.w * PX);
  return (
    <div className="rb-page" style={{ width, height: page.h * PX * k }} aria-hidden="true"
      onClick={onJump && ((e) => { const s = (e.target as HTMLElement).closest<HTMLElement>('[data-sec]')?.dataset.sec; if (s) onJump(s as SectionId); })}>
      <div className="rb-paper" style={{ width: `${page.w}pt`, height: `${page.h}pt`, transform: `scale(${k})`, fontFamily: font === 'serif' ? '"RB Serif"' : '"RB Sans"', lineHeight: fit.ascent + fit.descent }}>
        {page.runs.map((r, i) => (
          <span key={i} data-sec={onJump ? r.sec : undefined} style={{
            left: `${r.x}pt`, top: `${r.y - fit.ascent * r.size}pt`, fontSize: `${r.size}pt`, fontWeight: WEIGHT[r.face],
            letterSpacing: r.spacing ? `${r.spacing}pt` : undefined,
          }}>{r.text}</span>
        ))}
        {page.rules.map((l, i) => <i key={`r${i}`} style={{ left: `${l.x1}pt`, top: `${l.y - 0.25}pt`, width: `${l.x2 - l.x1}pt` }} />)}
      </div>
    </div>
  );
}

/** Every page, scaled to the column width. */
export default function Preview({ pages, font, fit, onJump, error, retry, note }: { pages: Page[] | null; font: Style['font']; fit: Fit | null; onJump: (s: SectionId) => void; error?: string; retry?: () => void; note?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="rb-preview" ref={box}>
      {note && <p className="rb-sample">{note}</p>}
      {error ? <div className="rb-wait"><p>{error}</p>{retry && <button type="button" className="wb-btn" onClick={retry}>Retry</button>}</div>
        : !pages || !fit || !w ? <p className="rb-wait">Loading fonts…</p>
        : pages.map((p, i) => <PageBox key={i} page={p} width={w} font={font} fit={fit} onJump={onJump} />)}
      <p className="rb-hint">The download is the real document; this is a preview of it.</p>
    </div>
  );
}
