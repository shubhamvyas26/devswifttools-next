/**
 * Carries files dropped on the landing page to the tool the visitor picks. The files live in this module's memory,
 * which survives Next.js client-side navigation, so nothing is uploaded or stored. A full page load clears them.
 */
let pending: File[] = [];

export const handoff = (files: File[]) => { pending = files; };

/** Whether an <input accept> string (".pdf,application/pdf", "image/*", "") takes this file. */
export function accepts(accept: string, f: { name: string; type: string }): boolean {
  const rules = accept.split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
  if (!rules.length) return true;
  const name = f.name.toLowerCase(), type = f.type.toLowerCase();
  return rules.some((r) => (r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
}

/** The handed-off files this tool accepts. Called once by the tool's drop zone; the hand-off is used up either way. */
export function takeHandoff(accept: string, multiple?: boolean): File[] {
  const ok = pending.filter((f) => accepts(accept, f));
  pending = [];
  return multiple ? ok : ok.slice(0, 1);
}

/** Text pasted on the landing page, waiting for the tool the visitor opens. Same lifetime as the files: memory only. */
let pendingText = '';
export const handoffText = (text: string) => { pendingText = text; };

const INPUTS = 'main .pane-body textarea:not([readonly]):not([disabled]), main .pane-body .cm-content[contenteditable="true"]';
const FALLBACK = 'main .wb textarea:not([readonly]):not([disabled]), main .wb .cm-content[contenteditable="true"]';

/**
 * Puts handed-off text into the open tool's first input once it renders, as if typed, so the tool runs on it.
 * Works on any tool without the tool knowing: a textarea gets a native value set plus an input event (React's onChange
 * sees it); a CodeMirror editor gets a document change. Gives up after 8 s (the tool never showed an input).
 */
export function deliverText() {
  const text = pendingText;
  if (!text) return () => {};
  const t0 = Date.now();
  let done = false;
  const tryFill = () => {
    if (done) return;
    const el = document.querySelector<HTMLElement>(INPUTS) ?? document.querySelector<HTMLElement>(FALLBACK);
    if (!el) { if (Date.now() - t0 > 8000) stop(); return; }
    done = true; pendingText = ''; stop();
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
