/**
 * Carries files dropped (or text pasted) on the landing page to the tool the visitor picks. Nothing is uploaded:
 * the hand-off is kept in this module's memory (enough for an in-app navigation) and in this browser's IndexedDB
 * (enough for a full page load, which static pages make), then deleted as soon as the tool takes it. IndexedDB stores
 * File objects as they are, at any size; localStorage would need base64 strings and stops near 5 MB.
 * A hand-off older than TTL is dropped unread, so a file never turns up in a tool opened much later.
 */
type Parcel = { files: File[]; text: string; at: number };
const TTL = 2 * 60_000;
let pending: Parcel | null = null;

const DB = 'dst-handoff', STORE = 'parcel', KEY = 'last';
function idb<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest | void): Promise<T | undefined> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(undefined); // Node checks, very old browsers: memory only
  return new Promise((resolve) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => resolve(undefined); // private modes that refuse storage: memory still covers in-app navigation
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode), req = op(tx.objectStore(STORE));
      tx.oncomplete = () => { open.result.close(); resolve(req ? (req.result as T) : undefined); };
      tx.onerror = tx.onabort = () => { open.result.close(); resolve(undefined); };
    };
  });
}

// One read per page, shared by the drop zone and the text filler, which ask in either order and at different times
// (a tool loaded on demand mounts its drop zone late). Whoever uses a part empties it on the shared parcel, so a
// drop zone that remounts (after Close) or the filler never gets it twice. A new page reads afresh.
let taking: { path: string; p: Promise<Parcel | null> } | null = null;
const here = () => (typeof location === 'undefined' ? '' : location.pathname);

/** Keeps the parcel for the next page. Await it before navigating away, or a full page load may not see it. */
async function put(p: Parcel) { pending = p; taking = null; await idb('readwrite', (s) => s.put(p, KEY)); }

/** This page's parcel: the first read empties both memory and storage. */
function current(): Promise<Parcel | null> {
  if (taking?.path === here()) return taking.p;
  const p = (async () => {
    const got = pending ?? (await idb<Parcel>('readonly', (s) => s.get(KEY))) ?? null;
    pending = null;
    await idb('readwrite', (s) => s.delete(KEY));
    return got && Date.now() - got.at < TTL ? got : null;
  })();
  taking = { path: here(), p };
  return p;
}

export const handoff = (files: File[]) => put({ files, text: '', at: Date.now() });
export const handoffText = (text: string) => put({ files: [], text, at: Date.now() });

/** Whether an <input accept> string (".pdf,application/pdf", "image/*", "") takes this file. */
export function accepts(accept: string, f: { name: string; type: string }): boolean {
  const rules = accept.split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
  if (!rules.length) return true;
  const name = f.name.toLowerCase(), type = f.type.toLowerCase();
  // '*/*' means any file, including ones the browser gives no MIME type (Dockerfile, .go, .rs)
  return rules.some((r) => (r === '*/*' || r === '*' ? true : r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
}

const INPUTS = 'main .pane-body textarea:not([readonly]):not([disabled]), main .pane-body .cm-content[contenteditable="true"]';
const FALLBACK = 'main .wb textarea:not([readonly]):not([disabled]), main .wb .cm-content[contenteditable="true"]';
const textBox = () => typeof document === "undefined" ? null : document.querySelector<HTMLElement>(INPUTS) ?? document.querySelector<HTMLElement>(FALLBACK);

// formats that are text inside a file: pasted text can become one of these, and one of these can fill a text box
const TEXT_EXT = /^\.(csv|tsv|tab|txt|text|log|json|jsonl|ndjson|geojson|json5|xml|ya?ml|md|markdown|html?|sql|toml|ini|env|css|m?js|ts|svg)$/;
const textFile = (f: File) => f.size < 20_000_000 && (f.type.startsWith('text/') || /json|xml|yaml|javascript|sql|svg/.test(f.type) || TEXT_EXT.test(f.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? ''));

/** Pasted text as a file this drop zone takes ("pasted.csv" for a CSV tool), or null when it takes no text format. */
function asFile(text: string, accept: string): File | null {
  // a pasted data: URL is the file itself (a Base64 image goes to an image tool as that image)
  const data = text.trim().match(/^data:([\w.+-]+\/[\w.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (data) {
    const bytes = Uint8Array.from(atob(data[2].replace(/\s+/g, '')), (c) => c.charCodeAt(0));
    const f = new File([bytes], `pasted.${data[1].split('/')[1].replace('svg+xml', 'svg').replace('jpeg', 'jpg')}`, { type: data[1] });
    return accepts(accept, f) ? f : null;
  }
  const svg = /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(text);
  const rules = accept.split(',').map((r) => r.trim().toLowerCase());
  const ext = rules.find((r) => TEXT_EXT.test(r) && (r === '.svg') === svg) ?? (!svg && rules.some((r) => r.startsWith('text/')) ? '.txt' : null);
  if (!ext) return null;
  const f = new File([text], `pasted${ext}`, { type: ext === '.csv' ? 'text/csv' : ext === '.svg' ? 'image/svg+xml' : 'text/plain' });
  return accepts(accept, f) ? f : null;
}

/**
 * The handed-off files this tool accepts, once: taken files leave the parcel. Pasted text comes as a file too when
 * the page has no text box to put it in (CSV Studio, PDF-free table tools), so text reaches file-only tools.
 */
export async function takeHandoff(accept: string, multiple?: boolean): Promise<File[]> {
  const p = await current();
  if (!p) return [];
  // emptied a tick later: React's dev mode runs a drop zone's effect twice and keeps only the second answer
  const ok = p.files.filter((f) => accepts(accept, f));
  if (ok.length) { setTimeout(() => { p.files = []; }); return multiple ? ok : ok.slice(0, 1); }
  const f = p.text && !textBox() ? asFile(p.text, accept) : null;
  if (f) { setTimeout(() => { p.text = ''; }); return [f]; }
  return [];
}

/**
 * Puts handed-off text into the open tool's first input once it renders, as if typed, so the tool runs on it.
 * Works on any tool without the tool knowing: a textarea gets a native value set plus an input event (React's onChange
 * sees it); a CodeMirror editor gets a document change. Gives up after 8 s (the tool never showed an input).
 * A handed-off text file (a studio's CSV, say) fills the box too when the page has no drop zone that took it.
 */
export function deliverText() {
  let cancelled = false, stopFill = () => {};
  current().then((p) => { if (!cancelled && (p?.text || p?.files.some(textFile))) stopFill = fill(p); });
  return () => { cancelled = true; stopFill(); };
}

function fill(p: Parcel) {
  const t0 = Date.now();
  let found = false, wait = 0;
  const tryFill = () => {
    if (found) return;
    // no text box: a pasted hex color still sets a color tool's hex field (Palette Generator's base color)
    const el = textBox() ?? (/^\s*#[0-9a-f]{3,8}\s*$/i.test(p.text) ? document.querySelector<HTMLElement>('main input[aria-label$="(hex)"]:not([type=color])') : null);
    if (!el) { if (Date.now() - t0 > 8000) stop(); return; }
    found = true; stop();
    // the box and its tool's drop zone render together: give the drop zone the first pick, then use what is left
    wait = window.setTimeout(async () => {
      const f = p.text ? null : p.files.length === 1 && textFile(p.files[0]) ? p.files[0] : null;
      if (f) p.files = [];
      const text = p.text || (f ? await f.text() : '');
      p.text = '';
      if (text && el.isConnected) put(el, text);
    }, 300);
  };
  const put = (el: HTMLElement, text: string) => {
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
      const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, el instanceof HTMLInputElement ? text.trim() : text);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      run();
    } else {
      import('@codemirror/view').then(({ EditorView }) => {
        const v = EditorView.findFromDOM(el);
        v?.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text } });
        run();
      });
    }
  };
  // tools that wait for a click (Convert, Format…) get their main action pressed once the input has settled
  const run = () => setTimeout(() => {
    const btn = [...document.querySelectorAll<HTMLButtonElement>('main .wb-bar button.primary, main .wb-bar .wb-btn.primary')]
      .find((b) => !b.disabled && !/download|clear|reset|copy|save|upload|open/i.test(b.textContent ?? ''));
    btn?.click();
  }, 120);
  const mo = new MutationObserver(tryFill);
  const iv = setInterval(tryFill, 250);
  function stop() { mo.disconnect(); clearInterval(iv); }
  mo.observe(document.body, { childList: true, subtree: true });
  tryFill();
  return () => { stop(); clearTimeout(wait); };
}
