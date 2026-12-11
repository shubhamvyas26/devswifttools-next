/**
 * The tool page shell's decisions, kept pure so node checks can run them:
 * what the tools sidebar lists for a page, and whether the sidebar and options panel start open.
 * Prefs live in localStorage on this device only.
 */
import { SECTIONS, TOOL_GROUPS, SITE_TOOLS, categoryHref, type SectionId } from '../../data/site-tools.ts';

export const SIDEBAR_W = 248, RAIL_W = 56, OPTIONS_W = 300, STRIP_W = 48, WIDE = 1280, PHONE = 768;

export interface SideTool { name: string; href: string; current: boolean }
export interface SideGroup { id: string; label: string; href: string; count: number; open: boolean; tools: SideTool[] }
export interface SideSection { id: SectionId; label: string; count: number; open: boolean; groups: SideGroup[] }

export function sidebarModel(pathname: string): SideSection[] {
  // aliases count toward finding the current group (an alias page opens its group) but are never listed
  const cur = TOOL_GROUPS.find((g) => g.tools.some((r) => r[2] === pathname));
  return SECTIONS.map((s) => {
    const groups = TOOL_GROUPS.filter((g) => g.section === s.id).map((g) => {
      const rows = g.tools.filter((r) => !r[4]);
      const open = g === cur;
      return {
        id: g.id, label: g.label, href: categoryHref(g.id), count: rows.length, open,
        tools: open ? rows.map(([name, , href]) => ({ name, href, current: href === pathname })) : [],
      };
    });
    return { id: s.id, label: s.label, count: groups.reduce((n, g) => n + g.count, 0), open: groups.some((g) => g.open), groups };
  });
}

export function toolsByHref(hrefs: string[], limit: number): { name: string; href: string }[] {
  const out: { name: string; href: string }[] = [];
  for (const h of hrefs) {
    const t = SITE_TOOLS.find((x) => x.href === h);
    if (t && !out.some((o) => o.href === h)) out.push({ name: t.name, href: t.href });
    if (out.length >= limit) break;
  }
  return out;
}

export type Pane = 'sidebar' | 'options-text' | 'options-file';
const KEY = 'dst.shell.v1';

function readAll(store: Pick<Storage, 'getItem'>): Partial<Record<Pane, boolean>> {
  const v = JSON.parse(store.getItem(KEY) || '{}');
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

// the store is read inside try: with storage blocked, even touching globalThis.localStorage throws
export function readPref(p: Pane, store?: Pick<Storage, 'getItem'>): boolean | null {
  try {
    const v = readAll(store ?? globalThis.localStorage)[p];
    return typeof v === 'boolean' ? v : null;
  } catch { return null; } // blocked storage or bad JSON: fall back to the defaults
}

export function writePref(p: Pane, open: boolean, store?: Pick<Storage, 'getItem' | 'setItem'>): void {
  try {
    store ??= globalThis.localStorage;
    let all: Partial<Record<Pane, boolean>> = {};
    try { all = readAll(store); } catch { /* bad JSON: start over */ }
    store.setItem(KEY, JSON.stringify({ ...all, [p]: open }));
  } catch { /* storage blocked: the choice lasts this page only */ }
}

export function defaultOpen(p: Pane, width: number): boolean {
  return p === 'options-text' ? false : width >= WIDE;
}
