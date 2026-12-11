/**
 * Which tools this visitor opens, counted in localStorage on their own device (never sent anywhere).
 * The landing page and the search box list these first, then fill up with the site-wide favourites.
 */
const KEY = 'dst.usage.v1';
type Usage = Record<string, { n: number; t: number; f?: string }>;

function read(): Usage {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

export function recordUse(href: string) {
  try {
    const u = read(), e = u[href];
    u[href] = { n: (e?.n ?? 0) + 1, t: Date.now(), f: e?.f };
    // keep the 60 most recent so the record stays small
    const keep = Object.entries(u).sort((a, b) => b[1].t - a[1].t).slice(0, 60);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* storage full or blocked: usage is a nicety */ }
}

/** Remembers the file last opened in a tool (only its name, on this device), so Recent can say "CSV Studio, team.csv". */
export function recordFile(href: string, files: { name: string }[]) {
  if (!files.length) return;
  try {
    const u = read();
    u[href] = { n: u[href]?.n ?? 1, t: Date.now(), f: files.length > 1 ? `${files[0].name} +${files.length - 1}` : files[0].name };
    localStorage.setItem(KEY, JSON.stringify(u));
  } catch { /* storage full or blocked */ }
}

/** Tools this visitor opened, newest first, with the file last opened in each. */
export function recentUse(limit: number): { href: string; t: number; file?: string }[] {
  return Object.entries(read()).sort((a, b) => b[1].t - a[1].t).slice(0, limit).map(([href, e]) => ({ href, t: e.t, file: typeof e.f === 'string' ? e.f : undefined }));
}

/** The visitor's own most opened tools (opened at least twice), with how often. */
export function usedMost(limit: number): { href: string; n: number }[] {
  return Object.entries(read()).filter(([, e]) => Number.isFinite(e?.n) && e.n >= 2).sort((a, b) => b[1].n - a[1].n || b[1].t - a[1].t).slice(0, limit).map(([href, e]) => ({ href, n: e.n }));
}

/** Tools this visitor opened, newest first. */
export function recent(limit: number): string[] {
  return Object.entries(read()).sort((a, b) => b[1].t - a[1].t).slice(0, limit).map(([h]) => h);
}

/** The visitor's tools: pinned ones (newest pin first), then most used (ties: most recent), then `fallback` in its own order, without repeats. */
export function mostUsed(fallback: string[], limit: number, known: (href: string) => boolean): string[] {
  const mine = Object.entries(read()).filter(([h, e]) => known(h) && Number.isFinite(e?.n)).sort((a, b) => b[1].n - a[1].n || b[1].t - a[1].t).map(([h]) => h);
  return [...new Set([...pinned().filter(known), ...mine, ...fallback])].slice(0, limit);
}

// Pinned tools, also only on this device: no account needed.
const PINS = 'dst.pins.v1';

export function pinned(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(PINS) || '[]');
    return Array.isArray(v) ? v.filter((h) => typeof h === 'string') : [];
  } catch { return []; }
}

/** Pins `href`, or unpins it if already pinned. Returns whether it is pinned now. */
export function togglePin(href: string): boolean {
  const now = pinned(), on = !now.includes(href);
  try { localStorage.setItem(PINS, JSON.stringify(on ? [href, ...now] : now.filter((h) => h !== href))); } catch { return !on; }
  return on;
}
