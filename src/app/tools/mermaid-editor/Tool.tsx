'use client';

/** Mermaid live editor: code on the left, the rendered diagram on the right. Rendering runs in this tab; mermaid loads only when this page does. */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { CopyButton } from '@/components/formatters/EditorLayout';

const SAMPLE = `flowchart LR
  A[Write code] --> B{Tests pass?}
  B -- yes --> C[Ship it]
  B -- no --> D[Fix the bug]
  D --> A`;

type Mermaid = typeof import('mermaid').default;
let lib: Promise<Mermaid> | undefined;
let themed: boolean | undefined;
let seq = 0;

/** Loads mermaid once and (re)initialises it only when the site theme changes. */
async function mermaid(dark: boolean) {
  const m = await (lib ??= import('mermaid').then((x) => x.default));
  if (themed !== dark) {
    // strict: diagram text is sanitised and no click handlers or scripts run.
    // htmlLabels off: labels are plain SVG text, so the SVG can be drawn to a canvas for the PNG.
    m.initialize({ startOnLoad: false, securityLevel: 'strict', theme: dark ? 'dark' : 'default', htmlLabels: false, flowchart: { htmlLabels: false } });
    themed = dark;
  }
  return m;
}

const isDark = () => !document.documentElement.classList.contains('light');
const save = (blob: Blob, name: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

export default function Tool() {
  const [code, setCode] = useState(SAMPLE);
  const [svg, setSvg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(true);
  const [dark, setDark] = useState(true);
  const [pngErr, setPngErr] = useState('');

  useEffect(() => {
    setDark(isDark());
    const mo = new MutationObserver(() => setDark(isDark()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    setBusy(true);
    const t = setTimeout(async () => {
      const id = `mmd-${++seq}`;
      try {
        if (!code.trim()) { if (live) { setSvg(''); setErr(''); } return; }
        const m = await mermaid(dark);
        await m.parse(code);
        const out = await m.render(id, code);
        if (live) { setSvg(out.svg); setErr(''); }
      } catch (e) {
        if (live) setErr(((e as Error).message || String(e)).replace(/^Error:\s*/, ''));
      } finally {
        // mermaid leaves its own error drawing in <body> when a render throws
        document.getElementById('d' + id)?.remove(); document.getElementById(id)?.remove();
        if (live) setBusy(false);
      }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [code, dark]);

  const size = () => {
    const d = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    const vb = (d.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    return { d, w: Math.ceil(vb[2] || 800), h: Math.ceil(vb[3] || 600) };
  };
  const sized = () => { const { d, w, h } = size(); d.setAttribute('width', String(w)); d.setAttribute('height', String(h)); d.removeAttribute('style'); return { text: new XMLSerializer().serializeToString(d), w, h }; };
  const dlSvg = () => save(new Blob([sized().text], { type: 'image/svg+xml' }), 'diagram.svg');
  const dlPng = () => {
    setPngErr('');
    const { text, w, h } = sized(), scale = Math.min(3, 8000 / Math.max(w, h));
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        const g = c.getContext('2d')!;
        g.fillStyle = dark ? '#0d0f13' : '#ffffff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => b ? save(b, 'diagram.png') : setPngErr('The browser could not make the PNG. Download the SVG instead.'), 'image/png');
      } catch { setPngErr('The browser blocked the PNG export for this diagram. Download the SVG instead.'); }
    };
    img.onerror = () => setPngErr('The browser could not draw this diagram to an image. Download the SVG instead.');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  };

  return (
    <>
      <ToolHeader title="Mermaid Live Editor" description="Write Mermaid code and see the diagram as you type." onSample={() => setCode(SAMPLE)} />
      <Workbench
        bar={<>
          <StateChip state={err ? 'error' : svg ? 'ready' : 'empty'} label={err ? 'Syntax error' : busy ? 'Rendering…' : svg ? 'Rendered' : 'Type a diagram'} />
          <button type="button" className="wb-btn" onClick={dlSvg} disabled={!svg || !!err}>Download SVG</button>
          <button type="button" className="wb-btn" onClick={dlPng} disabled={!svg || !!err}>Download PNG</button>
        </>}
        status={pngErr || 'Diagrams are drawn in this tab with the Mermaid library'}
      >
        <div className="pane">
          <div className="pane-head"><b>Mermaid code</b><span className="meta"><CopyButton text={code} /></span></div>
          <div className="pane-body pl-code">
            <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} aria-label="Mermaid code" aria-invalid={!!err} aria-describedby={err ? 'pl-err' : undefined} placeholder={'flowchart LR\n  A --> B'} />
            {err && <pre id="pl-err" className="pl-err" role="alert">{err}</pre>}
          </div>
        </div>
        <div className="pane">
          <div className="pane-head"><b>Diagram</b></div>
          <div className="pane-body pl-prev">
            {svg ? <div className="pl-svg" data-stale={err || undefined} dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="pane-empty">{busy ? 'Loading Mermaid…' : 'The diagram appears here.'}</div>}
          </div>
        </div>
      </Workbench>
    </>
  );
}
