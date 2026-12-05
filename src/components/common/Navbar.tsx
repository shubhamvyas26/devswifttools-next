"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { ProfileDropdown } from "../auth/ProfileDropdown";
import { SITE_TOOLS, SECTIONS, TOOL_GROUPS, listed, categoryHref, matchTool } from "@/data/site-tools";
import { ROUTES } from "@/data/paste-routes";
import { useTheme } from "next-themes";
import { BrandMark, SearchIcon, SunIcon, MoonIcon } from "./SiteIcons";

/** Light/dark switch. Renders an empty slot until mounted, since the server cannot know the stored theme. */
function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = resolvedTheme !== "light";
  return (
    <button type="button" className="theme-btn" onClick={() => setTheme(dark ? "light" : "dark")} aria-label={mounted ? `Switch to ${dark ? "light" : "dark"} theme` : "Switch theme"}>
      {mounted && (dark ? <SunIcon size={16} /> : <MoonIcon size={16} />)}
    </button>
  );
}

export type Article = [title: string, href: string, topic: string];
type Hit = { name: string; href: string; sub: string };
type Block = { label: string; hits: Hit[] };

const PAGES: Hit[] = [
  { name: "All tools", href: "/#tools", sub: "Every tool, by category" },
  { name: "Knowledge Hub", href: "/blogs", sub: "Engineering articles" },
  { name: "Interview prep", href: "/interview", sub: "Community interview questions" },
  { name: "Docs", href: "/docs", sub: "How the tools work" },
  { name: "Privacy", href: "/privacy", sub: "What the site collects" },
  { name: "Suggest a tool", href: "/#feedback", sub: "Or report a bug" },
];
const CATS: (Hit & { hay: string })[] = TOOL_GROUPS.map((g) => ({
  name: g.label, href: categoryHref(g.id), sub: `${listed(g).length} tools · ${SECTIONS.find((s) => s.id === g.section)?.label}`,
  hay: `${g.label} ${g.blurb}`.toLowerCase(),
}));
const POPULAR: Hit[] = ROUTES.popular.map((s) => SITE_TOOLS.find((t) => t.href === `/tools/${s}`)).filter((t) => !!t).map((t) => ({ name: t.name, href: t.href, sub: t.group }));
const has = (hay: string, q: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));

/** Search across the whole site: tools first, then categories, articles and pages. */
function search(q: string, articles: Article[]): Block[] {
  if (!q.trim()) return [{ label: "Popular tools", hits: POPULAR }, { label: "Pages", hits: PAGES.slice(0, 4) }];
  const tools = SITE_TOOLS.filter((t) => matchTool(t, q)).sort((a, b) => Number(a.alias) - Number(b.alias)).slice(0, 8).map((t) => ({ name: t.name, href: t.href, sub: t.group }));
  return [
    { label: "Tools", hits: tools },
    { label: "Categories", hits: CATS.filter((c) => has(c.hay, q)).slice(0, 4) },
    { label: "Articles", hits: articles.filter(([t, , topic]) => has(`${t} ${topic}`.toLowerCase(), q)).slice(0, 6).map(([name, href, sub]) => ({ name, href, sub })) },
    { label: "Pages", hits: PAGES.filter((p) => has(`${p.name} ${p.sub}`.toLowerCase(), q)) },
  ].filter((b) => b.hits.length);
}

/** The Tools menu: every section with its categories, one click from anywhere. */
function ToolsMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  // hover opens after a beat and closes after a longer one, so crossing the gap to the panel does not close it
  const hover = (v: boolean) => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(v), v ? 120 : 220); };
  return (
    <div className="tm" ref={box} onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)} onPointerLeave={(e) => e.pointerType === "mouse" && hover(false)}>
      <button type="button" className="tm-btn" aria-expanded={open} aria-controls="tools-menu" onClick={() => { clearTimeout(timer.current); setOpen((v) => !v); }}>
        Tools<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <div className="tm-panel" id="tools-menu" hidden={!open}>
        <div className="tm-grid">
          {SECTIONS.map((s) => (
            <section key={s.id} aria-labelledby={`tm-${s.id}`}>
              <h3 id={`tm-${s.id}`}><Link href={`/#sec-${s.id}`}>{s.label}</Link></h3>
              <ul>{TOOL_GROUPS.filter((g) => g.section === s.id).map((g) => <li key={g.id}><Link href={categoryHref(g.id)}>{g.label}<small>{listed(g).length}</small></Link></li>)}</ul>
            </section>
          ))}
        </div>
        <p className="tm-foot"><Link href="/#tools">Browse all {SITE_TOOLS.filter((t) => !t.alias).length} tools</Link><span>Every tool runs in your browser</span></p>
      </div>
    </div>
  );
}

/** Site header: Tools menu, main pages, and ⌘K / "/" search across tools, categories, articles and pages. */
export function Navbar({ articles = [] }: { articles?: Article[] }) {
  const router = useRouter();
  const { data: session } = useSession();
  const pal = useRef<HTMLDialogElement>(null);
  const searchBtn = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [modK, setModK] = useState("⌘K");

  const blocks = useMemo(() => search(q, articles), [q, articles]);
  const flat = blocks.flatMap((b) => b.hits);
  const cur = Math.min(sel, Math.max(0, flat.length - 1));

  const openPal = () => { const d = pal.current; if (d && !d.open) { setQ(""); setSel(0); d.showModal(); } };
  const go = (href: string) => { pal.current?.close(); router.push(href); };

  useEffect(() => {
    // shortcut hints follow the platform
    if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) setModK("Ctrl K");
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.("input,textarea,select,[contenteditable]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPal(); }
      else if (e.key === "/" && !typing) { e.preventDefault(); openPal(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    listRef.current?.querySelector(`#po-${cur}`)?.scrollIntoView({ block: "nearest" });
  }, [cur, q]);

  let n = -1;
  return (
    <div className="dst dst-contents">
      <header className="top">
        <div className="wrap">
          <Link className="brand" href="/" aria-label="DevSwiftTools home">
            <BrandMark size={28} />
            <span className="wordmark">devswift<span>tools</span></span>
          </Link>
          <nav className="nav" aria-label="Primary">
            <ToolsMenu />
            <Link href="/blogs">Knowledge Hub</Link><Link href="/interview">Interview prep</Link><Link href="/docs">Docs</Link>
          </nav>
          <div className="end">
            <button ref={searchBtn} className="search-btn" type="button" aria-label="Search tools, articles and pages" onClick={openPal}>
              <SearchIcon size={15} />
              <span>Search tools, articles…</span><kbd>{modK}</kbd>
            </button>
            <ThemeSwitch />
            <Link className="fb" href="/#feedback">Feedback</Link>
            {session?.user && (
              <ProfileDropdown onSettingsClick={() => router.push("/settings")} onAboutClick={() => router.push("/about")} />
            )}
            <details className="menu">
              <summary>Menu</summary>
              <nav aria-label="Mobile">
                <Link href="/#tools">All tools</Link><Link href="/blogs">Knowledge Hub</Link><Link href="/interview">Interview prep</Link><Link href="/docs">Docs</Link><Link href="/#feedback">Feedback</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      <dialog
        className="pal"
        ref={pal}
        aria-label="Search the site"
        onClick={e => { if (e.target === pal.current) pal.current?.close(); }}
        onClose={() => searchBtn.current?.focus()}
      >
        <div className="pal-in">
          <SearchIcon size={17} />
          <input
            type="text" placeholder="Search tools, categories, articles…" aria-label="Search the site" aria-controls="pal-list" autoComplete="off" autoFocus
            value={q}
            aria-activedescendant={flat.length ? `po-${cur}` : ""}
            onChange={e => { setQ(e.target.value); setSel(0); }}
            onKeyDown={e => {
              if (e.key === "ArrowDown") { setSel(Math.min(cur + 1, flat.length - 1)); e.preventDefault(); }
              if (e.key === "ArrowUp") { setSel(Math.max(cur - 1, 0)); e.preventDefault(); }
              if (e.key === "Enter" && flat[cur]) go(flat[cur].href);
            }}
          />
          <kbd>esc</kbd>
        </div>
        <div id="pal-list" role="listbox" aria-label="Results" ref={listRef} className="pal-list">
          {flat.length ? blocks.map((b) => (
            <div role="group" aria-label={b.label} key={b.label}>
              <p className="pal-h" aria-hidden="true">{b.label}</p>
              {b.hits.map((h) => {
                const i = ++n;
                return (
                  <a key={h.href} role="option" id={`po-${i}`} href={h.href} aria-selected={i === cur} onMouseMove={() => { if (i !== cur) setSel(i); }} onClick={e => { e.preventDefault(); go(h.href); }}>
                    <span>{h.name}</span><small>{h.sub}</small>
                  </a>
                );
              })}
            </div>
          )) : (
            <p className="none">Nothing matches “{q.trim()}”. <Link href="/#feedback" onClick={() => pal.current?.close()}>Suggest a tool</Link></p>
          )}
        </div>
      </dialog>
    </div>
  );
}
