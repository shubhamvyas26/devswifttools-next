'use client';

/** Step 1: pick a career template (with a thumbnail drawn by the real layout engine), the style, and optional sections. */

import type { Page, Resume, Style } from '@/lib/resume/types';
import type { Metrics } from '@/lib/resume/fonts';
import { TEMPLATES, SAMPLE, heading, optionalOf, switchTemplate, templateById } from '@/lib/resume/templates';
import { toDoc } from '@/lib/resume/format';
import { layout } from '@/lib/resume/layout';
import { PageBox } from './Preview';

// Samples depend only on the template and the style, never on what is typed, so each is laid out once.
const samples = new WeakMap<Metrics, Map<string, Page[]>>();
/** The sample resume laid out in a template: thumbnails show its first page, the preview all of it before anything is typed. */
export function samplePages(m: Metrics, id: Resume['template'], st: Style): Page[] {
  let c = samples.get(m);
  if (!c) samples.set(m, (c = new Map()));
  const key = `${id}|${st.font}|${st.size}|${st.paper}`;
  let p = c.get(key);
  if (!p) c.set(key, (p = layout(toDoc({ ...SAMPLE, template: id }), st, m)));
  return p;
}
const thumb = (m: Metrics, id: Resume['template'], st: Style): Page => samplePages(m, id, st)[0];

type Upd = (fn: (r: Resume) => Resume) => void;

export function SectionsPanel({ r, set }: { r: Resume; set: Upd }) {
  const tpl = templateById(r.template);
  const opt = optionalOf(tpl);
  return (
    <fieldset className="rb-group">
      <legend>Sections</legend>
      <p className="rb-help">Optional sections for {tpl.name}. Each prints in its place in the template&rsquo;s order.</p>
      <div className="rb-checks">
        {opt.map((s) => (
          <label key={s} className="rb-check">
            <input type="checkbox" className="chk" checked={r.enabled.includes(s)}
              onChange={(e) => { const on = e.target.checked; set((x) => ({ ...x, enabled: on ? [...x.enabled.filter((y) => y !== s), s] : x.enabled.filter((y) => y !== s) })); }} />
            {heading(tpl, s)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Seg<K extends keyof Style>({ r, set, k, legend, opts }: { r: Resume; set: Upd; k: K; legend: string; opts: [Style[K], string][] }) {
  return (
    <fieldset className="rb-seg">
      <legend>{legend}</legend>
      <div className="seg">
        {opts.map(([v, label]) => (
          <label key={v}>
            <input type="radio" className="sr" name={`rb-${k}`} checked={r.style[k] === v} onChange={() => set((x) => ({ ...x, style: { ...x.style, [k]: v } }))} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function TemplateStep({ r, set, m, fit }: { r: Resume; set: Upd; m: Metrics | null; fit: { ascent: number; descent: number } | null }) {
  return (
    <>
      <fieldset className="rb-group">
        <legend>Career template</legend>
        <p className="rb-help">Each template orders your sections for a kind of career. Switching keeps everything you have typed.</p>
        <div className="rb-cards">
          {TEMPLATES.map((t) => (
            <div key={t.id} className="rb-card">
              {/* the radio covers the whole card, so a click anywhere picks it; its name and description come from the card */}
              <input type="radio" className="rb-cover" name="rb-template" checked={r.template === t.id} aria-labelledby={`rb-t-${t.id}`} aria-describedby={`rb-f-${t.id}`}
                onChange={() => set((x) => switchTemplate(x, t.id))} />
              <span className="rb-thumb">
                {m && fit ? <PageBox page={thumb(m, t.id, r.style)} width={160} font={r.style.font} fit={fit} /> : <span className="rb-thumb-wait" />}
              </span>
              <b id={`rb-t-${t.id}`}>{t.name}</b>
              <small id={`rb-f-${t.id}`}>{t.for}</small>
              <ol aria-label="Section order">{t.order.map((s) => <li key={s}>{heading(t, s)}</li>)}</ol>
            </div>
          ))}
        </div>
      </fieldset>
      <div className="rb-styles">
        <Seg r={r} set={set} k="font" legend="Font" opts={[['sans', 'Sans'], ['serif', 'Serif']]} />
        <Seg r={r} set={set} k="size" legend="Size" opts={[['normal', 'Normal'], ['compact', 'Compact']]} />
        <Seg r={r} set={set} k="paper" legend="Paper" opts={[['A4', 'A4'], ['Letter', 'Letter']]} />
      </div>
      <SectionsPanel r={r} set={set} />
    </>
  );
}
