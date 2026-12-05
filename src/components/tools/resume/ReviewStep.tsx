'use client';

/** The last step: what needs fixing, what the template leaves out, and the two downloads. */

import type { Page, Resume, SectionId } from '@/lib/resume/types';
import type { Issue } from '@/lib/resume/validate';
import { hiddenData } from '@/lib/resume/validate';
import { SectionsPanel } from './TemplateStep';

export type Step = SectionId | 'template' | 'review';

export default function ReviewStep({ r, set, list, pages, labelOf, go, ready, busy, fontErr, retry, download, preview }: {
  r: Resume; set: (fn: (r: Resume) => Resume) => void; list: Issue[]; pages: Page[] | null;
  labelOf: (s: Step) => string; go: (s: Step) => void; ready: boolean; busy: '' | 'pdf' | 'docx'; fontErr: string; retry: () => void;
  download: (kind: 'pdf' | 'docx') => void; preview: React.ReactNode;
}) {
  const hidden = hiddenData(r);
  const errors = list.some((i) => i.level === 'error');
  const long = pages && pages.length > 2;
  const blocked = errors || !ready || !!busy;
  return (
    <>
      <section className="rb-group" aria-labelledby="rb-check-h">
        <h3 id="rb-check-h">Checklist</h3>
        {list.length || long ? (
          <ul className="rb-issues">
            {list.map((i, k) => (
              <li key={k} data-level={i.level}>
                <b>{i.level === 'error' ? 'Error' : 'Warning'}</b>
                <span>{i.text}</span>
                <button type="button" className="wb-btn ghost" onClick={() => go(i.section)}>Go to {labelOf(i.section)}</button>
              </li>
            ))}
            {long && (
              <li data-level="warn">
                <b>Warning</b>
                <span>Your resume is {pages.length} pages. Most recruiters prefer one or two. The Compact size fits more on a page.</span>
                <button type="button" className="wb-btn ghost" onClick={() => go('template')}>Go to {labelOf('template')}</button>
              </li>
            )}
          </ul>
        ) : <p className="rb-help">{ready ? 'Nothing to fix. Your resume is ready to download.' : fontErr ? 'The check for unprintable characters needs the fonts.' : 'Checking…'}</p>}
      </section>
      {hidden.length > 0 && (
        <section className="rb-group" aria-labelledby="rb-hidden-h">
          <h3 id="rb-hidden-h">Kept but not printed</h3>
          <ul className="rb-hidden">
            {hidden.map((h) => <li key={h.section}>{h.off ? 'Switched off' : 'Not in this template'}: {h.heading} ({h.count} {h.count === 1 ? 'entry' : 'entries'})</li>)}
          </ul>
          <p className="rb-help">Turn a section on below, or pick another template, to print it.</p>
        </section>
      )}
      <SectionsPanel r={r} set={set} />
      <section className="rb-group" aria-labelledby="rb-dl-h">
        <h3 id="rb-dl-h">Download</h3>
        <div className="rb-dl">
          <button type="button" className="btn btn-primary" disabled={blocked} aria-describedby="rb-dl-why" onClick={() => download('pdf')}>{busy === 'pdf' ? 'Making PDF…' : 'Download PDF'}</button>
          <button type="button" className="btn btn-quiet" disabled={blocked} aria-describedby="rb-dl-why" onClick={() => download('docx')}>{busy === 'docx' ? 'Making Word file…' : 'Download Word'}</button>
        </div>
        <p className="rb-help" id="rb-dl-why">
          {errors ? 'Fix the errors above to download.' : fontErr && !ready ? fontErr : !ready ? 'Loading fonts…' : 'PDF keeps the exact layout. Word (.docx) lets you edit it later; Word may break pages differently.'}
        </p>
        {fontErr && !ready && <button type="button" className="wb-btn rb-add" onClick={retry}>Retry</button>}
      </section>
      <div className="rb-narrow">{preview}</div>
    </>
  );
}
