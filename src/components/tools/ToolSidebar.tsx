"use client";

/**
 * The tool page shell: a tools sidebar (248px, folds to a 56px rail, a drawer on phones) beside the page.
 * Tool pages hide the site nav bar (CSS: body:has(.tool-shell) header.top), so the sidebar carries
 * home, search (the Navbar's ⌘K palette, still mounted), pinned tools, the whole catalogue and the site links.
 * Nothing here fetches: the catalogue is the static SITE_TOOLS list, and links never prefetch.
 */

import Link from "@/components/common/Link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandMark, SearchIcon, CoffeeMug } from "@/components/common/SiteIcons";
import { COFFEE_URL } from "@/data/site-tools";
import { Braces, Globe, Palette, Type, FileText, Image as ImageIcon, AudioLines, Wrench, PanelLeftClose, PanelLeftOpen, Table2, Settings, House, GraduationCap, Gamepad2, GitCompareArrows, type LucideIcon } from "lucide-react";
import { sidebarModel, toolsByHref, readPref, writePref, PHONE, WIDE, type SideSection } from "@/lib/tools/shell";
import { pinned } from "@/lib/usage";

const ICON: Record<string, LucideIcon> = { code: Braces, data: Table2, web: Globe, design: Palette, text: Type, pdf: FileText, files: ImageIcon, av: AudioLines, utility: Wrench };
function SecIcon({ id, size = 16 }: { id: string; size?: number }) {
  const I = ICON[id] ?? Wrench;
  return <I size={size} strokeWidth={1.75} aria-hidden="true" className="ts-icon" />;
}

/** The site's own places, above the tool catalogue: the sidebar is the navigation for every page. */
const SITE: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/learn", label: "Learn", icon: GraduationCap },
  { href: "/arcade", label: "Arcade", icon: Gamepad2 },
  { href: "/tools/diffchecker", label: "Diffchecker", icon: GitCompareArrows },
];
const here = (href: string, path: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

/** Top bar for pages without a tool header (hidden by CSS when one is present): the menu button and where you are. */
function SiteBar({ pathname }: { pathname: string }) {
  const at = SITE.filter((s) => s.href !== "/").find((s) => here(s.href, pathname));
  const label = at?.label ?? (pathname.startsWith("/tools") ? "Tools" : pathname === "/" ? "Home" : pathname.split("/")[1].replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()));
  const deep = at && pathname !== at.href;
  // a deeper page's own h1 is its real name; the path is only a first-paint stand-in
  const [h1, setH1] = useState<string>();
  useEffect(() => { setH1(document.querySelector("main h1")?.textContent?.trim() || undefined); }, [pathname]);
  return (
    <div className="tool-head site-bar">
      <button type="button" className="btn btn-quiet th-menu" aria-label="Open the menu" onClick={() => dispatchEvent(new Event("dst:sidebar"))}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <div className="th-title">
        <small>{deep ? <Link href={at.href}>{at.label}</Link> : "DevSwiftTools"}</small>
        <b className="site-bar-t">{deep ? h1 ?? pathname.split("/").filter(Boolean).slice(1).map((p) => p.replace(/-/g, " ")).join(" / ") : label}</b>
      </div>
      <div className="cta">
        <button type="button" className="btn btn-quiet" onClick={openSearch}><SearchIcon size={14} /> Search <kbd>⌘K</kbd></button>
      </div>
    </div>
  );
}

/** Opens the Navbar's search palette: it listens for ⌘K on document. */
const openSearch = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }));

function Fold({ dir }: { dir: "in" | "out" }) {
  const I = dir === "in" ? PanelLeftClose : PanelLeftOpen;
  return <I size={16} strokeWidth={1.75} aria-hidden="true" />;
}

function Sections({ model, pathname, onPick }: { model: SideSection[]; pathname: string; onPick?: () => void }) {
  // the current page's section starts open; the visitor can open others
  const [open, setOpen] = useState<Set<string>>(() => new Set(model.filter((s) => s.open).map((s) => s.id)));
  useEffect(() => setOpen(new Set(model.filter((s) => s.open).map((s) => s.id))), [model]);
  return (
    <ul className="ts-secs">
      {model.map((s) => {
        const on = open.has(s.id);
        return (
          <li key={s.id} data-sec={s.id}>
            <button type="button" className="ts-sec" aria-expanded={on} onClick={() => setOpen((o) => { const n = new Set(o); if (on) n.delete(s.id); else n.add(s.id); return n; })}>
              <SecIcon id={s.id} /><span>{s.label}</span><small>{s.count}</small>
            </button>
            {on && (
              <ul className="ts-groups">
                {s.groups.map((g) => (
                  <li key={g.id}>
                    <Link href={g.href} className="ts-group" aria-current={pathname === g.href ? "page" : undefined} onClick={onPick}><span>{g.label}</span><small>{g.count}</small></Link>
                    {g.open && (
                      <ul className="ts-tools">
                        {g.tools.map((t) => <li key={t.href}><Link href={t.href} aria-current={t.current ? "page" : undefined} onClick={onPick}>{t.name}</Link></li>)}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ToolShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const model = useMemo(() => sidebarModel(pathname), [pathname]);
  // null until mount: the server can't know the width or the saved choice, so CSS media queries pick the first paint
  const [side, setSide] = useState<"open" | "rail" | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [fly, setFly] = useState<string | null>(null);
  // the flyout opens beside its icon: level with it in the top half of the window, rising from it in the bottom half
  const [flyAt, setFlyAt] = useState<React.CSSProperties>({});
  const [mine, setMine] = useState<{ pins: { name: string; href: string }[] }>({ pins: [] });
  const flyBtn = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const saved = readPref("sidebar");
    if (saved !== null) setSide(saved ? "open" : "rail");
  }, []);
  useEffect(() => {
    setMine({ pins: toolsByHref(pinned(), 5) });
    setDrawer(false); setFly(null);
  }, [pathname]);

  // the tool header's ☰ button: a drawer on phones, open/rail above that
  useEffect(() => {
    const toggle = () => {
      if (innerWidth < PHONE) { setDrawer((d) => !d); return; }
      setSide((s) => {
        const next = (s ?? (innerWidth >= WIDE ? "open" : "rail")) === "open" ? "rail" : "open";
        writePref("sidebar", next === "open");
        return next;
      });
    };
    addEventListener("dst:sidebar", toggle);
    return () => removeEventListener("dst:sidebar", toggle);
  }, []);

  useEffect(() => {
    if (!drawer && !fly) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (drawer) document.querySelector<HTMLElement>(".th-menu")?.focus(); else flyBtn.current?.focus();
      setDrawer(false); setFly(null);
    };
    const off = (e: PointerEvent) => { if (fly && !(e.target as Element).closest?.(".ts-fly, .ts-rail-sec")) setFly(null); };
    document.addEventListener("keydown", esc); document.addEventListener("pointerdown", off);
    return () => { document.removeEventListener("keydown", esc); document.removeEventListener("pointerdown", off); };
  }, [drawer, fly]);

  // the drawer opens from the header's menu button, after it in the page: move focus in so Tab stays inside
  useEffect(() => { if (drawer) requestAnimationFrame(() => document.querySelector<HTMLElement>(".tside .ts-find")?.focus()); }, [drawer]);

  const fold = (open: boolean) => { setSide(open ? "open" : "rail"); writePref("sidebar", open); setFly(null); };
  const flySec = model.find((s) => s.id === fly);

  return (
    <div className="dst tool-shell" data-side={side ?? undefined} data-drawer={drawer || undefined}>
      <aside className="tside" aria-label="Site and tools">
        <div className="ts-top">
          <Link className="ts-brand" href="/" aria-label="DevSwiftTools home"><BrandMark size={28} /><span className="wordmark">devswift<span>tools</span></span></Link>
          <button type="button" className="ts-ico ts-fold" onClick={() => (drawer ? setDrawer(false) : fold(false))} aria-label="Collapse the tools sidebar" title="Collapse"><Fold dir="in" /></button>
        </div>

        {/* full sidebar */}
        <div className="ts-scroll">
          <button type="button" className="ts-find" onClick={openSearch}><SearchIcon size={14} /><span>Find a tool</span><kbd>⌘K</kbd></button>
          {mine.pins.length > 0 && <><h2 className="ts-h">Pinned</h2><ul className="ts-mine">{mine.pins.map((t) => <li key={t.href}><Link href={t.href} aria-current={t.href === pathname ? "page" : undefined}>{t.name}</Link></li>)}</ul></>}
          <ul className="ts-site">{SITE.map(({ href, label, icon: I }) => <li key={href}><Link href={href} aria-current={here(href, pathname) ? "page" : undefined}><I size={16} strokeWidth={1.75} aria-hidden="true" className="ts-icon" />{label}</Link></li>)}</ul>
          <h2 className="ts-h"><Link href="/tools">All tools</Link></h2>
          <Sections model={model} pathname={pathname} onPick={() => setDrawer(false)} />
        </div>

        {/* rail: section icons with flyouts */}
        <div className="ts-rail">
          <button type="button" className="ts-ico ts-unfold" onClick={() => fold(true)} aria-label="Expand the tools sidebar" title="Expand"><Fold dir="out" /></button>
          <button type="button" className="ts-ico" onClick={openSearch} aria-label="Find a tool (⌘K)" title="Find a tool (⌘K)"><SearchIcon size={15} /></button>
          {SITE.map(({ href, label, icon: I }) => <Link key={href} className="ts-ico ts-rail-site" href={href} aria-label={label} title={label} aria-current={here(href, pathname) ? "page" : undefined}><I size={16} strokeWidth={1.75} aria-hidden="true" /></Link>)}
          <span className="ts-rail-sep" aria-hidden="true" />
          <div className="ts-rail-secs" onScroll={() => fly && setFly(null)}>
            {model.map((s) => (
              <button key={s.id} type="button" className="ts-rail-sec" data-sec={s.id} data-here={s.open || undefined} aria-label={s.label} title={s.label}
                aria-expanded={fly === s.id} aria-controls="ts-fly" onClick={(e) => { flyBtn.current = e.currentTarget; const r = e.currentTarget.getBoundingClientRect(); setFlyAt(r.top > innerHeight / 2 ? { top: "auto", bottom: innerHeight - r.bottom } : { top: r.top }); setFly(fly === s.id ? null : s.id); }}>
                <SecIcon id={s.id} />
              </button>
            ))}
          </div>
          <span className="ts-rail-end">
            <a className="ts-ico ts-buy-ico" href={COFFEE_URL} target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee" title="Buy me a coffee"><CoffeeMug size={16} /></a>
            <Link className="ts-ico ts-rail-site" href="/settings" aria-label="Settings, theme included" title="Settings" aria-current={pathname === "/settings" ? "page" : undefined}><Settings size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
          </span>
        </div>
        {flySec && (
          <div className="ts-fly" id="ts-fly" style={flyAt} role="dialog" aria-label={flySec.label} data-sec={flySec.id}>
            <p className="ts-fly-h"><SecIcon id={flySec.id} />{flySec.label}</p>
            <ul className="ts-groups">
              {flySec.groups.map((g) => <li key={g.id}><Link href={g.href} className="ts-group" onClick={() => setFly(null)}><span>{g.label}</span><small>{g.count}</small></Link></li>)}
            </ul>
          </div>
        )}

        <div className="ts-foot">
          <a className="ts-buy" href={COFFEE_URL} target="_blank" rel="noopener noreferrer"><CoffeeMug size={16} />Buy me a coffee</a>
          <Link href="/docs">Docs</Link><Link href="/feedback">Feedback</Link>
          <span className="ts-foot-end">
            <Link className="ts-ico" href="/settings" aria-label="Settings, theme included" title="Settings" aria-current={pathname === "/settings" ? "page" : undefined}><Settings size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
          </span>
        </div>
      </aside>
      <button type="button" className="ts-backdrop" aria-label="Close the tools menu" tabIndex={-1} onClick={() => setDrawer(false)} />
      <div className="tool-main"><SiteBar pathname={pathname} />{children}</div>
    </div>
  );
}
