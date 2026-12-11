/**
 * Which tools this visitor opens, counted in localStorage on their own device (never sent anywhere).
 * The landing page and the search box list these first, then fill up with the site-wide favourites.
 */
const KEY = 'dst.usage.v1';
type Usage = Record<string, { n: number; t: number }>;

function read(): Usage {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

export function recordUse(href: string) {
  try {
    const u = read(), e = u[href];
    u[href] = { n: (e?.n ?? 0) + 1, t: Date.now() };
    // keep the 60 most recent so the record stays small
    const keep = Object.entries(u).sort((a, b) => b[1].t - a[1].t).slice(0, 60);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* storage full or blocked: usage is a nicety */ }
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
