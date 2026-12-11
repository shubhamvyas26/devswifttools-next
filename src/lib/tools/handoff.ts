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

// One read per page, shared by the drop zone and the text filler, which both ask on the same navigation.
let taking: Promise<Parcel | null> | null = null;
const reset = () => { taking = null; };

/** Keeps the parcel for the next page. Await it before navigating away, or a full page load may not see it. */
async function put(p: Parcel) { pending = p; reset(); await idb('readwrite', (s) => s.put(p, KEY)); }

/** The parcel, once: the first read empties both memory and storage. */
function current(): Promise<Parcel | null> {
  return (taking ??= (async () => {
    const p = pending ?? (await idb<Parcel>('readonly', (s) => s.get(KEY))) ?? null;
    pending = null;
    await idb('readwrite', (s) => s.delete(KEY));
    return p && Date.now() - p.at < TTL ? p : null;
  })());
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

/** The handed-off files this tool accepts. Called once by the tool's drop zone; the hand-off is used up either way. */
export async function takeHandoff(accept: string, multiple?: boolean): Promise<File[]> {
  const ok = ((await current())?.files ?? []).filter((f) => accepts(accept, f));
  reset();
  return multiple ? ok : ok.slice(0, 1);
}

const INPUTS = 'main .pane-body textarea:not([readonly]):not([disabled]), main .pane-body .cm-content[contenteditable="true"]';
const FALLBACK = 'main .wb textarea:not([readonly]):not([disabled]), main .wb .cm-content[contenteditable="true"]';

/**
 * Puts handed-off text into the open tool's first input once it renders, as if typed, so the tool runs on it.
 * Works on any tool without the tool knowing: a textarea gets a native value set plus an input event (React's onChange
 * sees it); a CodeMirror editor gets a document change. Gives up after 8 s (the tool never showed an input).
 */
export function deliverText() {
  let cancelled = false, stopFill = () => {};
  current().then((p) => { if (!cancelled && p?.text) { reset(); stopFill = fill(p.text); } });
  return () => { cancelled = true; stopFill(); };
}

function fill(text: string) {
  const t0 = Date.now();
  let done = false;
  const tryFill = () => {
    if (done) return;
    const el = document.querySelector<HTMLElement>(INPUTS) ?? document.querySelector<HTMLElement>(FALLBACK);
    if (!el) { if (Date.now() - t0 > 8000) stop(); return; }
    done = true; stop();
    if (el instanceof HTMLTextAreaElement) {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, text);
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
  return stop;
}
