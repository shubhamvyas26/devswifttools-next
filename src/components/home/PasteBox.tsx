"use client";

import { useEffect, useRef } from "react";
import DST, { type View } from "@/lib/paste-detect";
import { SITE_TOOLS } from "@/data/site-tools";
import { ROUTES, KIND_LABEL, fileKind, isTextFile, textKind, textHint, opensWith, type Kind } from "@/data/paste-routes";
import { handoff, handoffText } from "@/lib/tools/handoff";
import { mostUsed, pinned } from "@/lib/usage";

// Ported from impeccable/site/index.html. The result pane is driven imperatively (innerHTML), exactly as designed;
// React only owns the static frame, so it never re-renders over the injected markup.

const EMPTY_HTML = `<div class="empty">
  <h2>Paste text or drop a file</h2>
  <p>Text is detected and formatted right here. A spreadsheet, PDF, image, audio or video file brings up the tools that open it, and goes with you to the one you pick.</p>
  <div class="samples">
    <button type="button" data-sample="json">JSON</button><button type="button" data-sample="yaml">YAML</button>
    <button type="button" data-sample="sql">SQL</button><button type="button" data-sample="csv">CSV</button>
    <button type="button" data-sample="xml">XML</button><button type="button" data-sample="md">Markdown</button>
    <button type="button" data-sample="b64">Base64</button>
  </div>
  <p class="hint"><kbd class="mod">⌘</kbd><kbd>V</kbd> pastes here from anywhere on the page</p>
</div>`;

const SAMPLES: Record<string, string> = {
  json: '{"service":"billing-api","version":"2.4.1","replicas":3,"regions":["eu-west-1","us-east-2"],"tls":{"enabled":true,"minVersion":"1.2"},"owner":null}',
  yaml: 'service: billing-api\nreplicas: 3\nregions:\n  - eu-west-1\n  - us-east-2\ntls:\n  enabled: true\n  minVersion: "1.2"',
  sql: "select u.id, u.email, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.created_at > '2025-01-01' and u.active = true group by u.id, u.email order by orders desc limit 20",
  csv: 'id,email,plan,seats\n1042,ada@example.com,team,12\n1043,linus@example.com,free,1\n1044,grace@example.com,enterprise,250',
  xml: '<?xml version="1.0"?><deployment env="staging"><service name="billing-api"><replicas>3</replicas><region>eu-west-1</region><region>us-east-2</region></service></deployment>',
  md: '# Release 2.4\n\nShips the **billing-api** rewrite.\n\n- Faster invoice generation\n- New `retries` option\n- See the [migration notes](#docs)',
  b64: 'eyJ0ZWFtIjoicGxhdGZvcm0iLCJvbmNhbGwiOiJhZGFAZXhhbXBsZS5jb20ifQ==',
};

const fmtKind = (f: string): Kind => (f === 'json5' ? 'json' : f in ROUTES ? f as Kind : 'text');
const isTool = (href: string) => SITE_TOOLS.some((t) => t.href === href);
// "Most used" is this visitor's own tools first (counted on their device), then the site-wide favourites
const hrefsFor = (k: Kind) => k === 'popular' ? mostUsed(ROUTES.popular.map((s) => `/tools/${s}`), 12, isTool) : ROUTES[k].map((s) => `/tools/${s}`);
const toolsFor = (k: Kind) => hrefsFor(k).map((h) => SITE_TOOLS.find((t) => t.href === h)).filter((t) => !!t);
const bytes = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
const TEXT_MAX = 2 * 1048576; // bigger text files are handed to a tool instead of the box

const ARROW = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const highlight = (text: string, fmt: string) => {
  const t = DST.esc(text);
  if (fmt === 'json') return t.replace(/(&quot;|")((?:\\.|[^"\\])*?)\1(\s*:)?|\b(true|false|null|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|([{}\[\],])/gi,
    (m, q, s, c, lit, p) => p ? `<span class="p">${p}</span>` : lit ? `<span class="n">${lit}</span>` : `<span class="${c ? 'k' : 's'}">${m.replace(/:$/, '').replace(/\s+$/, '')}</span>${c ? ':' : ''}`);
  if (fmt === 'yaml') return t.replace(/^(\s*-?\s*)([\w"'.-][^:\n]*)(:)/gm, '$1<span class="k">$2</span>$3');
  if (fmt === 'sql') return t.replace(/\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|LEFT JOIN|RIGHT JOIN|INNER JOIN|JOIN|ON|AND|OR|AS|DESC|ASC|COUNT|SUM|AVG|MIN|MAX|DISTINCT|WITH|UNION ALL|RETURNING|NOT|NULL|IN|IS|LIKE)\b/g, '<span class="k">$1</span>').replace(/('[^']*')/g, '<span class="s">$1</span>');
  if (fmt === 'markup') return t.replace(/(\s[\w:-]+=)(&quot;[^&]*&quot;)/g, '$1<span class="s">$2</span>').replace(/(&lt;\/?)([\w:-]+)/g, '$1<span class="k">$2</span>');
  return t;
};
const fmtOfView = (fmt: string, v: View) => v.id === 'yaml' ? 'yaml' : v.id === 'csv' ? 'csv' : (v.id === 'json' || fmt === 'json' || fmt === 'json5') ? 'json' : fmt === 'sql' ? 'sql' : (fmt === 'xml' || fmt === 'html' || v.id === 'html') ? 'markup' : 'plain';

// Measured, not asserted: resource requests this page started since the input was processed.
const net = (since: number) => {
  const n = performance.getEntriesByType('resource').filter(e => e.startTime >= since).length;
  return `${n} network request${n === 1 ? '' : 's'} since paste`;
};

/** `fileIndex` is [slug, accept] for every catalogued tool that opens files, built on the server from the registry. */
export function PasteBox({ fileIndex }: { fileIndex: [string, string][] }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = <T extends HTMLElement>(sel: string) => root.current!.querySelector<T>(sel)!;
    const paste = root.current!, src = q<HTMLTextAreaElement>('#src'), out = q('#out'), views = q('#views'),
      fmtSel = q<HTMLSelectElement>('#fmt'), status = q('#status'), clearBtn = q<HTMLButtonElement>('#clear'),
      tools = q('#ptools'), picker = q<HTMLInputElement>('#pick');
    let files: File[] = [];

    // the row of tools that fit what is in the box; links hand any dropped files to the tool they open
    // the first 12 show; a file usually fits many more tools, which one click reveals
    const SHOWN = 12;
    function renderTools(k: Kind, title = k === 'popular' ? (pinned().length ? 'Your tools' : 'Most used') : `Tools for ${KIND_LABEL[k]}`, slugs?: string[], all = false) {
      const list = slugs ? slugs.map((s) => SITE_TOOLS.find((t) => t.href === `/tools/${s}`)).filter((t) => !!t) : toolsFor(k);
      const shown = all ? list : list.slice(0, SHOWN);
      tools.innerHTML = `<span class="pt-h">${DST.esc(title)}</span>` + shown.map((t) => `<a href="${t.href}">${DST.esc(t.name)}</a>`).join('')
        + (shown.length < list.length ? `<button class="pt-more" type="button">Show all ${list.length}</button>` : '');
      tools.querySelectorAll<HTMLAnchorElement>('a').forEach(carry);
      const more = tools.querySelector<HTMLButtonElement>('.pt-more');
      if (more) more.onclick = () => { renderTools(k, title, slugs, true); tools.querySelectorAll<HTMLAnchorElement>('a')[SHOWN]?.focus(); };
    }

    // a tool link takes what is in the box along: dropped files, or the pasted text, so the tool opens with its output ready
    function carry(a: HTMLAnchorElement) {
      a.onclick = async (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // new tab: left to the browser
        e.preventDefault();
        // stored before leaving: the tool page may be a full page load, which starts with empty memory
        if (files.length) await handoff(files); else if (src.value.trim()) await handoffText(src.value);
        location.assign(a.getAttribute('href')!);
      };
    }

    // one previewable file (PDF, image, video, audio) is shown in the box, from a local blob URL
    let previewUrl = '';
    const dropPreview = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = ''; };
    function preview(f: File, k: Kind) {
      dropPreview();
      if (!['pdf', 'image', 'svg', 'video', 'audio'].includes(k)) return '';
      previewUrl = URL.createObjectURL(f);
      const u = previewUrl, n = DST.esc(f.name);
      return k === 'pdf' ? `<iframe src="${u}" title="Preview of ${n}"></iframe>`
        : k === 'video' ? `<video src="${u}" controls playsinline></video>`
        : k === 'audio' ? `<div class="filed"><ul><li><b>${n}</b><span>${bytes(f.size)}</span></li></ul><audio src="${u}" controls></audio></div>`
        : `<img src="${u}" alt="Preview of ${n}">`;
    }

    // full screen: the result pane fills the window (Esc or the button closes it), so it works on every browser
    function setFull(on: boolean) {
      paste.classList.toggle('full', on);
      document.documentElement.classList.toggle('paste-full', on);
      views.querySelectorAll<HTMLButtonElement>('.full-btn').forEach((b) => { b.textContent = on ? 'Exit full screen' : 'Full screen'; b.setAttribute('aria-pressed', String(on)); });
    }
    function bindFull() {
      const b = views.querySelector<HTMLButtonElement>('.full-btn');
      if (b) b.onclick = () => setFull(!paste.classList.contains('full'));
    }
    const FULL_BTN = '<button class="copy full-btn" type="button" aria-pressed="false">Full screen</button>';

    function showFiles(list: File[], t0: number) {
      files = list; const k = fileKind(list[0]);
      paste.dataset.state = 'ready'; views.hidden = true; clearBtn.hidden = false; src.value = '';
      const label = k === 'excel' ? 'Excel workbook' : KIND_LABEL[k] === 'any file' ? 'File' : KIND_LABEL[k].toUpperCase().replace(/S$/, '');
      fmtSel.options[0].textContent = `${label} · detected`; fmtSel.value = 'auto';
      const total = list.reduce((n, f) => n + f.size, 0);
      const media = list.length === 1 ? preview(list[0], k) : (dropPreview(), '');
      if (media) {
        views.hidden = false;
        views.innerHTML = `<span class="v-file">${DST.esc(list[0].name)}</span><span class="tools">${FULL_BTN}</span>`;
        bindFull();
        out.innerHTML = `<div class="filed-prev fresh">${media}</div>`;
      } else out.innerHTML = `<div class="filed fresh"><ul>${list.slice(0, 6).map((f) => `<li><b>${DST.esc(f.name)}</b><span>${bytes(f.size)}</span></li>`).join('')}${list.length > 6 ? `<li><span>and ${list.length - 6} more</span></li>` : ''}</ul>
        <p>Pick a tool below. ${list.length > 1 ? 'The files go' : 'The file goes'} with you, still only in this tab.</p></div>`;
      renderTools(k, `Open ${list.length > 1 ? 'them' : 'it'} with`, opensWith(list, k, fileIndex));
      setStatus(`${list.length} file${list.length > 1 ? 's' : ''} · ${bytes(total)} · read locally`, net(t0));
    }

    async function takeFiles(list: File[]) {
      if (!list.length) return;
      const one = list[0], t0 = performance.now();
      if (list.length === 1 && isTextFile(one) && one.size <= TEXT_MAX) {
        const text = await one.text();
        // a NUL byte means binary (an MPEG-TS video named .ts, say); an empty file has nothing to format: both stay files
        if (text.trim() && !text.slice(0, 8192).includes('\0')) {
          files = []; hint = textHint(one.name); forced = hint?.fmt ?? 'auto'; fmtSel.value = forced; src.value = text; run(true); return;
        }
      }
      showFiles(list, t0);
    }
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    let hint: ReturnType<typeof textHint> = null, forced = 'auto', active: { res: { views: View[] }; i: number } | null = null, seq = 0, timer: ReturnType<typeof setTimeout> | undefined;

    const setStatus = (left: string, right: string) => { status.innerHTML = `<span>${left}</span><span>${right}</span>`; };

    function renderView(fmt: string, res: { views: View[] }, i: number, fresh: boolean) {
      const v = res.views[i]; active = { res, i };
      views.querySelectorAll<HTMLElement>('.v').forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      let body;
      if (v.image) body = `<img src="${DST.esc(v.image)}" alt="Decoded image preview">`;
      else if (v.html) body = `<div class="md">${v.html}</div>`;
      else body = `<pre class="${['min', 'sha', 'b64', 'decoded'].includes(v.id) ? 'wrap-lines' : ''}">${highlight(v.text ?? '', fmtOfView(fmt, v))}</pre>`;
      out.innerHTML = body; out.scrollTop = 0;
      if (fresh) out.firstElementChild?.classList.add('fresh');
    }

    function bindSamples() {
      if (!isMac) out.querySelectorAll('.mod').forEach(k => { k.textContent = 'Ctrl'; });
      out.querySelectorAll<HTMLElement>('[data-sample]').forEach(b => b.onclick = () => {
        hint = null; forced = 'auto'; src.value = SAMPLES[b.dataset.sample!]; run(true); src.focus(); src.setSelectionRange(0, 0); src.scrollTop = 0;
      });
    }

    async function run(fresh: boolean) {
      const raw = src.value, my = ++seq;
      if (raw) { files = []; dropPreview(); }
      clearBtn.hidden = !raw;
      const fmt = !raw.trim() ? 'empty' : forced !== 'auto' ? forced : DST.detect(raw);
      if (fmt === 'empty') {
        hint = null; paste.dataset.state = 'empty'; views.hidden = true; setFull(false); dropPreview(); out.innerHTML = EMPTY_HTML; bindSamples();
        fmtSel.options[0].textContent = 'Auto-detect'; fmtSel.value = 'auto'; active = null;
        renderTools('popular'); setStatus('Waiting for input', ''); return;
      }
      const info = DST.FORMATS[fmt];
      if (forced === 'auto') { fmtSel.options[0].textContent = info.label + (fmt === 'text' ? '' : ' · detected'); fmtSel.value = 'auto'; }
      const t0 = performance.now();
      const res = await DST.transform(fmt, raw);
      if (my !== seq) return; // a newer paste won
      const ms = Math.max(1, Math.round(performance.now() - t0));
      const size = new Blob([raw]).size, kb = size > 1024 ? (size / 1024).toFixed(1) + ' KB' : size + ' B';
      if (res.error !== undefined) {
        paste.dataset.state = 'error'; views.hidden = true; setFull(false);
        out.innerHTML = `<div class="problem"><b>This doesn't parse as ${DST.esc(info.label)}.</b><p>${DST.esc(res.error)}</p>
          <p style="font-family:var(--sans)">Fix the input, or tell us what it is:</p>
          <div class="samples">${['json', 'yaml', 'xml', 'csv', 'sql', 'text'].filter(f => f !== fmt).map(f => `<button type="button" data-force="${f}">${DST.FORMATS[f].label}</button>`).join('')}</div></div>`;
        out.querySelectorAll<HTMLElement>('[data-force]').forEach(b => b.onclick = () => { hint = null; forced = b.dataset.force!; fmtSel.value = forced; run(true); });
        renderTools(hint?.kind ?? fmtKind(fmt)); setStatus(`${kb} in · not valid ${info.label}`, net(t0)); return;
      }
      paste.dataset.state = 'ready'; views.hidden = false;
      views.innerHTML = res.views.map((v, k) => `<button class="v" role="tab" type="button" aria-selected="${k === 0}">${DST.esc(v.label)}</button>`).join('') +
        `<span class="tools">${FULL_BTN}${res.views.some(v => v.text) ? '<button class="copy cp" type="button">Copy</button>' : ''}<a class="open" href="${info.tool}">Open ${DST.esc(info.name)} ${ARROW}</a></span>`;
      views.querySelectorAll<HTMLElement>('.v').forEach((b, k) => b.onclick = () => renderView(fmt, res, k, false));
      carry(views.querySelector<HTMLAnchorElement>('.open')!);
      bindFull();
      views.onkeydown = e => {
        if (!active || !/Arrow(Left|Right)/.test(e.key) || !(e.target as HTMLElement).classList.contains('v')) return;
        const n = (active.i + (e.key === 'ArrowRight' ? 1 : -1) + res.views.length) % res.views.length;
        renderView(fmt, res, n, false); views.querySelectorAll<HTMLElement>('.v')[n].focus();
      };
      const cp = views.querySelector<HTMLButtonElement>('.cp');
      if (cp) cp.onclick = () => { const v = active!.res.views[active!.i]; navigator.clipboard.writeText(v.text ?? v.html ?? '').then(() => { cp.textContent = 'Copied'; setTimeout(() => cp.textContent = 'Copy', 1400); }); };
      renderView(fmt, res, 0, fresh);
      renderTools(hint?.kind ?? textKind(raw) ?? fmtKind(fmt));
      setStatus(`${kb} in · ${info.label} · done in ${ms} ms`, net(t0));
    }

    bindSamples(); renderTools('popular');
    const onDrag = (e: DragEvent) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); paste.dataset.drop = e.type === 'dragleave' ? '' : 'over'; };
    const onDrop = (e: DragEvent) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); paste.dataset.drop = ''; takeFiles(Array.from(e.dataTransfer.files)); };
    const onPick = () => { takeFiles(Array.from(picker.files ?? [])); picker.value = ''; };
    const onInput = () => { clearTimeout(timer); timer = setTimeout(() => run(false), src.value.length > 200000 ? 250 : 90); };
    const onSrcPaste = () => { hint = null; forced = 'auto'; setTimeout(() => run(true)); };
    const onFmt = () => { hint = null; forced = fmtSel.value; run(true); };
    const onClear = () => { src.value = ''; files = []; hint = null; forced = 'auto'; run(false); src.focus(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && paste.classList.contains('full')) setFull(false); };
    // paste anywhere on the page lands in the hero, unless you're typing in another field
    const onDocPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.clipboardData?.files.length && !t.closest?.('[contenteditable]')) { e.preventDefault(); takeFiles(Array.from(e.clipboardData.files)); return; }
      if (t.closest?.('input,textarea,[contenteditable]')) return;
      const text = e.clipboardData?.getData('text');
      if (!text) return;
      e.preventDefault(); hint = null; forced = 'auto'; src.value = text; src.focus(); run(true);
      paste.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    };
    src.addEventListener('input', onInput);
    src.addEventListener('paste', onSrcPaste);
    fmtSel.addEventListener('change', onFmt);
    clearBtn.addEventListener('click', onClear);
    document.addEventListener('paste', onDocPaste);
    document.addEventListener('keydown', onKey);
    (['dragenter', 'dragover', 'dragleave'] as const).forEach((t) => paste.addEventListener(t, onDrag));
    paste.addEventListener('drop', onDrop);
    picker.addEventListener('change', onPick);
    return () => {
      (['dragenter', 'dragover', 'dragleave'] as const).forEach((t) => paste.removeEventListener(t, onDrag));
      paste.removeEventListener('drop', onDrop);
      picker.removeEventListener('change', onPick);
      clearTimeout(timer); seq++;
      src.removeEventListener('input', onInput);
      src.removeEventListener('paste', onSrcPaste);
      fmtSel.removeEventListener('change', onFmt);
      clearBtn.removeEventListener('click', onClear);
      document.removeEventListener('paste', onDocPaste);
      document.removeEventListener('keydown', onKey);
      setFull(false); dropPreview();
    };
  }, [fileIndex]);

  return (
    <div className="paste" id="paste" data-state="empty" ref={root}>
      <div className="paste-bar">
        <label className="fmt"><span className="sr">Detected format</span>
          <select id="fmt" aria-describedby="fmt-note" defaultValue="auto">
            <option value="auto">Auto-detect</option>
            <option value="json">JSON</option><option value="json5">JSON5</option><option value="yaml">YAML</option>
            <option value="xml">XML</option><option value="html">HTML</option><option value="sql">SQL</option>
            <option value="csv">CSV</option><option value="md">Markdown</option><option value="b64">Base64</option>
            <option value="b64img">Base64 image</option><option value="date">Date</option><option value="text">Plain text</option>
          </select>
        </label>
        <span className="fmt-note" id="fmt-note">Paste anywhere on this page, or drop a file</span>
        <span className="local" title="Everything below is processed by JavaScript in this tab">
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          <span>Runs in this tab</span>
        </span>
        <label className="icon-btn pick">Open a file<input id="pick" type="file" multiple className="sr" /></label>
        <button className="icon-btn" id="clear" type="button" hidden>Clear</button>
      </div>
      <div className="panes">
        <div className="input">
          <label htmlFor="src" className="sr">Paste anything</label>
          <textarea id="src" spellCheck={false} autoComplete="off" autoCapitalize="off" placeholder="Paste anything: a JSON payload, a SQL query, a CSV export, a JWT… or drop a spreadsheet, PDF, image or video" />
        </div>
        <div className="result" aria-live="polite">
          <div className="views" role="tablist" aria-label="Output view" id="views" hidden suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />
          <div className="out" id="out" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: EMPTY_HTML }} />
        </div>
      </div>
      <nav className="paste-tools" id="ptools" aria-label="Matching tools" suppressHydrationWarning />
      <div className="status" id="status" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '<span>Waiting for input</span><span></span>' }} />
    </div>
  );
}
