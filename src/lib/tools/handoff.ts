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
