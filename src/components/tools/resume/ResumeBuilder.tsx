'use client';

/**
 * Resume Builder: a stepper over the template's sections, with a live paginated preview drawn from the same layout
 * the PDF uses. The draft autosaves to this browser; PDF and Word are made here, on click, with lazily loaded code.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Page, Resume, Style } from '@/lib/resume/types';
import { blank, defaultPaper, emptyResume, hasData, heading, sectionOrder, templateById } from '@/lib/resume/templates';
import { fileName, toDoc } from '@/lib/resume/format';
import { issues, type Issue } from '@/lib/resume/validate';
import { fetchFonts, metricsOf, type Metrics } from '@/lib/resume/fonts';
import { layout } from '@/lib/resume/layout';
import { KEY, clearDraft, loadDraft, parseResume, saveDraft } from '@/lib/resume/store';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { saveBlob } from '@/components/tools/ToolBits';
import { LocalBadge, NetCount } from '@/components/tools/Workbench';
import Preview, { type Fit } from './Preview';
import TemplateStep, { samplePages } from './TemplateStep';
import SectionForm from './SectionForm';
import ReviewStep, { type Step } from './ReviewStep';

// Storage can be switched off (or throw on access); then drafts aren't kept and saveDraft reports it.
const NONE = { getItem: () => null, setItem: () => { throw new Error('no storage'); }, removeItem: () => undefined };
const store = () => { try { return window.localStorage; } catch { return NONE; } };

const metrics = new Map<Style['font'], Promise<Metrics>>(); // parsed once per family
const metricsFor = (f: Style['font']) => {
  let p = metrics.get(f);
  if (!p) { p = fetchFonts(f).then(metricsOf); p.catch(() => metrics.delete(f)); metrics.set(f, p); }
  return p;
};

const fresh = () => emptyResume(defaultPaper(navigator.language || 'en'));

export default function ResumeBuilder() {
  const [r, setR] = useState<Resume | null>(null);
  const [notice, setNotice] = useState('');
  const [step, setStep] = useState<Step>('template');
  const [fonts, setFonts] = useState<{ font: Style['font']; m: Metrics } | null>(null);
  const [fontErr, setFontErr] = useState('');
  const [laid, setLaid] = useState<{ pages: Page[]; font: Style['font']; fit: Fit } | null>(null);
  const [busy, setBusy] = useState<'' | 'pdf' | 'docx'>('');
  const [sheet, setSheet] = useState(false);
  const [tries, setTries] = useState(0);
  const dlg = useRef<HTMLDialogElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const latest = useRef<Resume | null>(null); // a change not yet saved
  const loadedDraft = useRef<Resume | null>(null); // the draft as read from storage, which needn't be saved back
  const [stale, setStale] = useState(false); // another tab changed the draft: stop autosaving over it

  const load = () => {
    const { resume, error } = loadDraft(store());
    loadedDraft.current = resume;
    setR(resume ?? fresh());
    setNotice(error ?? '');
    setStale(false);
  };
  useEffect(load, []);
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === KEY) { latest.current = null; setStale(true); } };
    addEventListener('storage', on);
    return () => removeEventListener('storage', on);
  }, []);

  // autosave 500 ms after the last change, or at once if the page is left before then
  useEffect(() => {
    if (!r || stale || r === loadedDraft.current) return;
    latest.current = r;
    const t = setTimeout(() => { latest.current = null; const msg = saveDraft(store(), r); if (msg) setNotice(msg); }, 500);
    return () => clearTimeout(t);
  }, [r, stale]);
  useEffect(() => {
    const flush = () => { if (latest.current) saveDraft(store(), latest.current); latest.current = null; };
    addEventListener('pagehide', flush);
    return () => { removeEventListener('pagehide', flush); flush(); };
  }, []);

  const font = r?.style.font;
  useEffect(() => {
    if (!font) return;
    let dead = false;
    setFontErr('');
    metricsFor(font).then(
      (m) => { if (!dead) { setFonts({ font, m }); setFontErr(''); } },
      () => { if (!dead) setFontErr("The resume fonts couldn't load. Check your connection, then try again."); },
    );
    return () => { dead = true; };
  }, [font, tries]);
  const m = fonts && fonts.font === font ? fonts.m : null;
  const fit = useMemo(() => (m ? { ascent: m.ascent, descent: m.descent } : null), [m]);

  useEffect(() => {
    if (!r || !m || !fit) return;
    const t = setTimeout(() => setLaid({ pages: layout(toDoc(r), r.style, m), font: r.style.font, fit }), 150);
    return () => clearTimeout(t);
  }, [r, m, fit]);

  const list = useMemo(() => (r ? issues(r, m ? m.hasGlyph : () => true) : []), [r, m]);

  const loaded = r !== null;
  // after a step change, put focus on its heading and bring the panel's top into view if it scrolled away
  useEffect(() => {
    // keep the current step in view in the rail, which scrolls sideways on narrow screens
    const b = panel.current?.querySelector<HTMLElement>('.rb-steps [aria-current]'), rail = b?.closest<HTMLElement>('.rb-rail');
    if (b && rail) rail.scrollLeft += b.getBoundingClientRect().left - rail.getBoundingClientRect().left - (rail.clientWidth - b.offsetWidth) / 2;
    if (!moved.current) return;
    moved.current = false;
    head.current?.focus({ preventScroll: true });
    if ((panel.current?.getBoundingClientRect().top ?? 0) < 0) panel.current?.scrollIntoView({ block: 'start' });
  }, [step, loaded]);

  if (!r) {
    return (
      <>
        <ToolHeader title="Resume Builder" description="An ATS-friendly resume as PDF and Word, from career templates." />
        <div className="wb rb"><p className="rb-wait">Loading your draft…</p></div>
      </>
    );
  }

  const set = (fn: (x: Resume) => Resume) => setR((x) => (x ? fn(x) : x));
  const tpl = templateById(r.template);
  const steps: Step[] = ['template', ...sectionOrder(r), 'review'];
  const cur = steps.includes(step) ? step : 'template';
  const at = steps.indexOf(cur);
  const labelOf = (s: Step) => (s === 'template' ? 'Template' : s === 'review' ? 'Review & download' : heading(tpl, s));
  const go = (s: Step) => { moved.current = true; setStep(s); };
  const flagged = new Map<Step, Issue['level']>();
  // "{Heading} is empty and won't be printed" lists on Review but doesn't flag the rail, so a new resume isn't all "!"
  for (const i of list) if (i.level === 'error' || !/ is empty and won't be printed\.$/.test(i.text)) if (flagged.get(i.section) !== 'error') flagged.set(i.section, i.level);
  const done = (s: Step) => (s === 'contact' ? !!r.contact.name.trim() : s !== 'template' && s !== 'review' && hasData(r, s));
  const pages = laid && laid.font === r.style.font ? laid.pages : null;

  const download = async (kind: 'pdf' | 'docx') => {
    if (!m) return;
    setBusy(kind);
    try {
      const doc = toDoc(r);
      let data: Uint8Array, type: string;
      if (kind === 'pdf') {
        const [{ toPdf }, bytes] = await Promise.all([import('@/lib/resume/pdf'), fetchFonts(r.style.font)]);
        data = await toPdf(layout(doc, r.style, m), bytes, { name: doc.name, lang: navigator.language || 'en' });
        type = 'application/pdf';
      } else {
        const { toDocx } = await import('@/lib/resume/docx');
        data = await toDocx(doc, r.style);
        type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      }
      saveBlob(new Blob([data as BlobPart], { type }), fileName(r.contact.name, kind));
    } catch (e) {
      setNotice(`The ${kind === 'pdf' ? 'PDF' : 'Word file'} couldn't be made: ${(e as Error).message}`);
    } finally {
      setBusy('');
    }
  };

  const openFile = async (f: File | undefined) => {
    if (!f) return;
    let p: Resume | null = null;
    try { p = parseResume(JSON.parse(await f.text())); } catch { /* not JSON */ }
    if (!p) { setNotice("That file isn't a resume saved from this tool."); return; }
    if (!(blank(r.contact) && blank(r.data)) && !confirm('Replace the resume you are editing with this file?')) return;
    setR(p); setNotice(''); setStale(false); go('template');
  };

  const startOver = () => {
    if (!confirm('Start over? This clears your resume from this browser. Use "Save as file" first to keep a copy.')) return;
    clearDraft(store()); setR(fresh()); setNotice(''); setStale(false); go('template');
  };

  // until something is typed, the template step previews the sample resume in the chosen template, so templates can be compared
  const sample = cur === 'template' && blank(r.contact) && blank(r.data) && m && pages ? samplePages(m, r.template, r.style) : null;
  const preview = (onJump: (s: Step) => void) => <Preview pages={sample ?? pages} font={r.style.font} fit={laid?.fit ?? null} onJump={onJump} error={fontErr} retry={() => setTries((n) => n + 1)}
    note={sample ? `Sample content in the ${tpl.name} template. Your details replace it as you fill in the steps.` : undefined} />;
  const n = pages?.length ?? 0;

  return (
    <>
      <ToolHeader
        title="Resume Builder"
        description="An ATS-friendly resume as PDF and Word, from career templates."
        actions={<>
          <button type="button" className="btn btn-quiet rb-act" onClick={() => saveBlob(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }), 'resume-draft.json')}>Save as file</button>
          <button type="button" className="btn btn-quiet rb-act" onClick={() => fileIn.current?.click()}>Open file</button>
          <input ref={fileIn} type="file" accept=".json,application/json" hidden onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="btn btn-quiet rb-act" onClick={startOver}>Start over</button>
        </>}
      />
      <div className="rb-notice" role="status">
        {notice && <><p>{notice}</p><button type="button" className="wb-btn ghost" onClick={() => setNotice('')}>Dismiss</button></>}
        {stale && <><p>This draft was changed in another tab.</p><button type="button" className="wb-btn" onClick={load}>Load the latest</button></>}
      </div>
      <div className="wb rb" ref={panel}>
        <div className="wb-bar">
          <nav className="rb-rail" aria-label="Steps">
            <ol className="rb-steps">
              {steps.map((s, i) => {
                const bad = flagged.get(s);
                const ok = !bad && done(s);
                return (
                  <li key={s}>
                    <button type="button" aria-current={s === cur ? 'step' : undefined} onClick={() => go(s)}>
                      <span className="rb-n" aria-hidden="true">{i + 1}</span>
                      {labelOf(s)}
                      {bad ? <span className="rb-mark" data-level={bad}><span aria-hidden="true">!</span><span className="sr"> (needs attention)</span></span>
                        : ok ? <span className="rb-mark"><span aria-hidden="true">✓</span><span className="sr"> (done)</span></span> : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          <button type="button" className="wb-btn rb-sheet-btn" onClick={() => { setSheet(true); dlg.current?.showModal(); }}>Preview</button>
          <LocalBadge />
        </div>
        <div className="rb-body">
          <div className="rb-form">
            <h2 ref={head} tabIndex={-1}>{labelOf(cur)}</h2>
            {cur === 'template' ? <TemplateStep r={r} set={set} m={m} fit={fit} />
              : cur === 'review' ? <ReviewStep r={r} set={set} list={list} pages={pages} labelOf={labelOf} go={go} ready={!!m && !!pages} busy={busy} fontErr={fontErr} retry={() => setTries((n) => n + 1)} download={download} preview={preview(go)} />
              : <SectionForm key={cur} r={r} id={cur} set={set} />}
            <div className="rb-nav">
              {at > 0 && <button type="button" className="wb-btn" onClick={() => go(steps[at - 1])}>Back</button>}
              {at < steps.length - 1 && <button type="button" className="wb-btn primary" onClick={() => go(steps[at + 1])}>Next: {labelOf(steps[at + 1])}</button>}
            </div>
          </div>
          <aside className="rb-aside" aria-label="Preview">
            <div className="rb-stick">{preview(go)}</div>
          </aside>
        </div>
        <div className="status">
          <span>{n ? `${n} page${n === 1 ? '' : 's'} · ${r.style.paper} · autosaved in this browser` : 'Autosaved in this browser'}</span>
          <span><NetCount /></span>
        </div>
      </div>
      <dialog ref={dlg} className="rb-sheet" aria-labelledby="rb-sheet-h" onClose={() => setSheet(false)}>
        <header>
          <h2 id="rb-sheet-h">Preview</h2>
          <button type="button" className="wb-btn" onClick={() => dlg.current?.close()}>Close</button>
        </header>
        {sheet && preview((s) => { dlg.current?.close(); go(s); })}
      </dialog>
    </>
  );
}
