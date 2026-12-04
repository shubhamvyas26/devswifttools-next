"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { ProfileDropdown } from "../auth/ProfileDropdown";
import { SITE_TOOLS, matchTool } from "@/data/site-tools";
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

/** Site header from the impeccable redesign, with the ⌘K / "/" tool palette. */
export function Navbar() {
  const router = useRouter();
  const { data: session } = useSession();
  const pal = useRef<HTMLDialogElement>(null);
  const searchBtn = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [modK, setModK] = useState("⌘K");

  const hits = SITE_TOOLS.filter(t => !q.trim() || matchTool(t, q));
  const cur = Math.min(sel, Math.max(0, hits.length - 1));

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

  return (
    <div className="dst dst-contents">
      <header className="top">
        <div className="wrap">
          <Link className="brand" href="/" aria-label="DevSwiftTools home">
            <BrandMark size={28} />
            <span className="wordmark">devswift<span>tools</span></span>
          </Link>
          <nav className="nav" aria-label="Primary">
            <Link href="/#tools">Tools</Link><Link href="/docs">Docs</Link><Link href="/blogs">Knowledge Hub</Link>
          </nav>
          <div className="end">
            <button ref={searchBtn} className="search-btn" type="button" aria-label="Search tools" onClick={openPal}>
              <SearchIcon size={15} />
              <span>Search tools</span><kbd>{modK}</kbd>
            </button>
            <ThemeSwitch />
            <Link className="fb" href="/#feedback">Feedback</Link>
            {session?.user && (
              <ProfileDropdown onSettingsClick={() => router.push("/settings")} onAboutClick={() => router.push("/about")} />
            )}
            <details className="menu">
              <summary>Menu</summary>
              <nav aria-label="Mobile">
                <Link href="/#tools">All tools</Link><Link href="/docs">Docs</Link><Link href="/blogs">Knowledge Hub</Link><Link href="/#feedback">Feedback</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      <dialog
        className="pal"
        ref={pal}
        aria-label="Search tools"
        onClick={e => { if (e.target === pal.current) pal.current?.close(); }}
        onClose={() => searchBtn.current?.focus()}
      >
        <div className="pal-in">
          <SearchIcon size={17} />
          <input
            type="text" placeholder="Jump to a tool…" aria-label="Jump to a tool" aria-controls="pal-list" autoComplete="off" autoFocus
            value={q}
            aria-activedescendant={hits.length ? `po-${cur}` : ""}
            onChange={e => { setQ(e.target.value); setSel(0); }}
            onKeyDown={e => {
              if (e.key === "ArrowDown") { setSel(Math.min(cur + 1, hits.length - 1)); e.preventDefault(); }
              if (e.key === "ArrowUp") { setSel(Math.max(cur - 1, 0)); e.preventDefault(); }
              if (e.key === "Enter" && hits[cur]) go(hits[cur].href);
            }}
          />
          <kbd>esc</kbd>
        </div>
        <ul id="pal-list" role="listbox" aria-label="Tools" ref={listRef}>
          {hits.length ? hits.map((t, i) => (
            <li key={t.href}>
              <a role="option" id={`po-${i}`} href={t.href} aria-selected={i === cur} onClick={e => { e.preventDefault(); go(t.href); }}>
                {t.name}<small>{t.group}</small>
              </a>
            </li>
          )) : (
            <li className="none">No tool matches. <Link href="/#feedback" onClick={() => pal.current?.close()}>Suggest one</Link></li>
          )}
        </ul>
      </dialog>
    </div>
  );
}
