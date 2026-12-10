"use client";

import Link from '@/components/common/Link';
import { GAMES } from '@/lib/games/registry';
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { ProfileDropdown } from "../auth/ProfileDropdown";
import { SITE_TOOLS, SECTIONS, TOOL_GROUPS, listed, categoryHref, searchTools, COFFEE_URL } from "@/data/site-tools";
import { ROUTES } from "@/data/paste-routes";
import { recordUse, mostUsed } from "@/lib/usage";
import { deliverText } from "@/lib/tools/handoff";
import { useTheme } from "next-themes";
import { RouteLoader, startRouteLoader } from "./RouteLoader";
import { BrandMark, SearchIcon, SunIcon, MoonIcon, DocsIcon, CoffeeMug } from "./SiteIcons";

const icon = (d: string) => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const SlidersIcon = () => icon("M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4");
const ChatIcon = () => icon("M5 5.5h14a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-8l-4.5 3.5V17H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z");
const GearIcon = () => icon("M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6");
const SystemIcon = () => icon("M4 5h16v11H4zM9 20h6M12 16v4");

/** Docs, feedback, theme and settings behind one header button. The theme switch waits for mount: the server cannot know the stored theme. */
function SiteMenu() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const themes = [["light", "Light", <SunIcon key="l" size={15} />], ["dark", "Dark", <MoonIcon key="d" size={15} />], ["system", "System", <SystemIcon key="s" />]] as const;
  const links = [
    ["/docs", "Docs", "How the tools work", <DocsIcon key="d" size={16} />],
    ["/feedback", "Feedback", "Suggest a tool or report a bug", <ChatIcon key="f" />],
    ["/settings", "Settings", "Storage, privacy and text size", <GearIcon key="s" />],
  ] as const;
  return (
    <NavMenu label={<SlidersIcon />} ariaLabel="Docs, feedback, theme and settings" id="site-menu" className="sm" btnClass="theme-btn" hover={false}>
      <div className="sm-theme">
        <span id="sm-theme-l">Theme</span>
        <div role="radiogroup" aria-labelledby="sm-theme-l" className="sm-seg">
          {themes.map(([id, name, ic]) => (
            <button key={id} type="button" role="radio" aria-checked={mounted && theme === id} onClick={() => setTheme(id)}>{ic}<span>{name}</span></button>
          ))}
        </div>
      </div>
      <ul className="sm-links">
        {links.map(([href, name, sub, ic]) => <li key={href}><Link href={href}>{ic}<b>{name}</b><span>{sub}</span></Link></li>)}
      </ul>
    </NavMenu>
  );
}

export type Article = [title: string, href: string, topic: string];
type Hit = { name: string; href: string; sub: string };
type Block = { label: string; hits: Hit[] };

const PAGES: Hit[] = [
  { name: "All tools", href: "/#tools", sub: "Every tool, by category" },
  { name: "Learn", href: "/learn", sub: "Lessons and free resources" },
  { name: "Interview", href: "/interview", sub: "The interview path" },
  { name: "Quiz", href: "/quiz", sub: "Tech and everyday quizzes" },
  { name: "Play", href: "/games", sub: "Snake, Glide, Bricks, Mines and the wheel" },
  ...GAMES.map((g) => ({ name: g.name, href: `/games/${g.slug}`, sub: g.blurb })),
  { name: "Contribute", href: "/contribute", sub: "Add quiz questions and schemas" },
  { name: "Resume builder", href: "/tools/resume-builder", sub: "ATS-friendly resumes, PDF and Word" },
  { name: "Diffchecker", href: "/tools/diffchecker", sub: "Text, code, JSON, CSV, Word and PDF" },
  { name: "Docs", href: "/docs", sub: "How the tools work" },
  { name: "Privacy", href: "/privacy", sub: "What the site collects" },
  { name: "Feedback", href: "/feedback", sub: "Suggest a tool or report a bug" },
  { name: "Buy me a coffee", href: COFFEE_URL, sub: "Support the site" },
];
const CATS: (Hit & { hay: string })[] = TOOL_GROUPS.map((g) => ({
  name: g.label, href: categoryHref(g.id), sub: `${listed(g).length} tools · ${SECTIONS.find((s) => s.id === g.section)?.label}`,
  hay: `${g.label} ${g.blurb}`.toLowerCase(),
}));
const toHit = (href: string): Hit | null => { const t = SITE_TOOLS.find((x) => x.href === href); return t ? { name: t.name, href: t.href, sub: t.group } : null; };
const isTool = (href: string) => SITE_TOOLS.some((t) => t.href === href);
const POPULAR: Hit[] = ROUTES.popular.map((s) => toHit(`/tools/${s}`)).filter((t) => !!t);
const has = (hay: string, q: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));

/** Search across the whole site: tools first, then categories, articles and pages. */
function search(q: string, articles: Article[], popular: Hit[]): Block[] {
  if (!q.trim()) return [{ label: "Most used", hits: popular }, { label: "Pages", hits: PAGES.slice(0, 5) }];
  const tools = searchTools(q).slice(0, 8).map((t) => ({ name: t.name, href: t.href, sub: t.group }));
  return [
    { label: "Tools", hits: tools },
    { label: "Categories", hits: CATS.filter((c) => has(c.hay, q)).slice(0, 4) },
    { label: "Articles", hits: articles.filter(([t, , topic]) => has(`${t} ${topic}`.toLowerCase(), q)).slice(0, 6).map(([name, href, sub]) => ({ name, href, sub })) },
    { label: "Pages", hits: PAGES.filter((p) => has(`${p.name} ${p.sub}`.toLowerCase(), q)) },
  ].filter((b) => b.hits.length);
}

/** A header dropdown: opens on hover after a beat, on click, closes on Escape, outside click and navigation. */
function NavMenu({ label, id, className = "", children, ariaLabel, btnClass = "tm-btn", hover: onHover = true }: { label: ReactNode; id: string; className?: string; children: ReactNode; ariaLabel?: string; btnClass?: string; hover?: boolean }) {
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
    <div className={`tm ${className}`} ref={box} onPointerEnter={(e) => onHover && e.pointerType === "mouse" && hover(true)} onPointerLeave={(e) => onHover && e.pointerType === "mouse" && hover(false)}>
      <button type="button" className={btnClass} aria-label={ariaLabel} title={ariaLabel} aria-expanded={open} aria-controls={id} onClick={() => { clearTimeout(timer.current); setOpen((v) => !v); }}>
        {label}{onHover && <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </button>
      <div className="tm-panel" id={id} hidden={!open}>{children}</div>
    </div>
  );
}

/** The Tools menu: every section with its categories, one click from anywhere. */
function ToolsMenu() {
  return (
    <NavMenu label="Tools" id="tools-menu">
      <div className="tm-grid">
        {SECTIONS.map((s) => (
          <section key={s.id} aria-labelledby={`tm-${s.id}`}>
            <h3 id={`tm-${s.id}`}><Link href={`/#sec-${s.id}`}>{s.label}</Link></h3>
            <ul>{TOOL_GROUPS.filter((g) => g.section === s.id).map((g) => <li key={g.id}><Link href={categoryHref(g.id)}>{g.label}<small>{listed(g).length}</small></Link></li>)}</ul>
          </section>
        ))}
      </div>
      <p className="tm-foot"><Link href="/#tools">Browse all {SITE_TOOLS.length} tools</Link><span>Every tool runs in your browser</span></p>
    </NavMenu>
  );
}

const PLAY = GAMES.map((g) => ({ href: `/games/${g.slug}`, name: g.name, sub: g.blurb }));

/** The Play menu: the games and the wheel, with the hub at the foot. */
function PlayMenu() {
  return (
    <NavMenu label="Play" id="play-menu" className="cm">
      <ul className="cm-list">
        {PLAY.map((c) => <li key={c.href}><Link href={c.href}><b>{c.name}</b><span>{c.sub}</span></Link></li>)}
      </ul>
      <p className="tm-foot"><Link href="/games">All games</Link><span>Scores stay on this device</span></p>
    </NavMenu>
  );
}

const CAREER = [
  { href: "/learn", name: "Learn", sub: "Courses and free resources, by subject" },
  { href: "/interview", name: "Interview", sub: "The path to follow, stop by stop" },
  { href: "/quiz", name: "Quiz", sub: "Tech and everyday quizzes" },
  { href: "/tools/resume-builder", name: "Resume builder", sub: "ATS-friendly resumes, PDF and Word" },
];

/** The Career menu: learning, interview prep and the resume builder. */
function CareerMenu() {
  return (
    <NavMenu label="Career" id="career-menu" className="cm">
      <ul className="cm-list">
        {CAREER.map((c) => <li key={c.href}><Link href={c.href}><b>{c.name}</b><span>{c.sub}</span></Link></li>)}
      </ul>
    </NavMenu>
  );
}

/** Site header: Tools menu, main pages, and ⌘K / "/" search across tools, categories, articles and pages. */
export function Navbar({ articles = [] }: { articles?: Article[] }) {
  const { data: session } = useSession();
  const pal = useRef<HTMLDialogElement>(null);
  const searchBtn = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [modK, setModK] = useState("⌘K");
  const [popular, setPopular] = useState(POPULAR);
  const path = usePathname();

  // count tool visits on this device, and hand text pasted on the landing page to the tool just opened
  useEffect(() => {
    if (isTool(path)) recordUse(path);
    setPopular(mostUsed(POPULAR.map((h) => h.href), 8, isTool).map(toHit).filter((h) => !!h));
    return deliverText();
  }, [path]);

  const blocks = useMemo(() => search(q, articles, popular), [q, articles, popular]);
  const flat = blocks.flatMap((b) => b.hits);
  const cur = Math.min(sel, Math.max(0, flat.length - 1));

  const openPal = () => { const d = pal.current; if (d && !d.open) { setQ(""); setSel(0); d.showModal(); } };
  const go = (href: string) => { pal.current?.close(); if (/^https?:/.test(href)) window.open(href, "_blank", "noopener"); else { startRouteLoader(href); location.assign(href); } };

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
      <RouteLoader />
      <header className="top">
        <div className="wrap">
          <Link className="brand" href="/" aria-label="DevSwiftTools home">
            <BrandMark size={28} />
            <span className="wordmark">devswift<span>tools</span></span>
          </Link>
          <nav className="nav" aria-label="Primary">
            <ToolsMenu />
            <CareerMenu /><PlayMenu /><Link href="/tools/diffchecker">Diffchecker</Link>
          </nav>
          <div className="end">
            <button ref={searchBtn} className="search-btn" type="button" aria-label="Search tools, articles and pages" onClick={openPal}>
              <SearchIcon size={15} />
              <span>Search tools, articles…</span><kbd>{modK}</kbd>
            </button>
            <a className="coffee" href={COFFEE_URL} target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee" title="Buy me a coffee"><CoffeeMug size={20} /><span className="coffee-t">Buy me a coffee</span></a>
            <SiteMenu />
            {session?.user && (
              <ProfileDropdown onSettingsClick={() => location.assign("/settings")} onAboutClick={() => location.assign("/about")} />
            )}
            <details className="menu">
              <summary>Menu</summary>
              <nav aria-label="Mobile">
                <Link href="/#tools">All tools</Link><Link href="/learn">Learn</Link><Link href="/interview">Interview</Link><Link href="/quiz">Quiz</Link><Link href="/tools/resume-builder">Resume builder</Link><Link href="/games">Play</Link><Link href="/tools/diffchecker">Diffchecker</Link><a href={COFFEE_URL} target="_blank" rel="noopener noreferrer">Buy me a coffee</a>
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
            type="text" name="site-q" placeholder="Search tools, categories, articles…" aria-label="Search the site" aria-controls="pal-list" autoComplete="off" autoFocus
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
            <p className="none">Nothing matches “{q.trim()}”. <Link href="/feedback" onClick={() => pal.current?.close()}>Suggest a tool</Link></p>
          )}
        </div>
      </dialog>
    </div>
  );
}
