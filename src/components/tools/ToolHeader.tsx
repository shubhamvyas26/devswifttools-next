"use client";

/**
 * ToolHeader: one sticky 60px row. Group link above the title, Pin and Related beside it,
 * the tool's own actions, Load sample, Docs and the privacy badge on the right.
 * The description lives in the guide below; here it is only the title's tooltip.
 */

import Link from '@/components/common/Link';
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SITE_TOOLS, categoryHref, docsHref } from "@/data/site-tools";
import { pinned, togglePin } from "@/lib/usage";
import { LocalBadge } from "./Workbench";

/** Pinned tools lead the sidebar, the landing page's "Your tools" row and the search box, on this device only. */
function PinButton({ href }: { href: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(pinned().includes(href)), [href]);
  return (
    <button type="button" className="btn btn-quiet pin" aria-pressed={on} aria-label={on ? "Unpin this tool" : "Pin this tool"} onClick={() => setOn(togglePin(href))}
      title={on ? "Unpin: stop listing it first" : "Pin: list it first in the sidebar and search (saved on this device)"}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l1.9 4 4.4.5-3.3 3 .9 4.4L8 11.2l-3.9 2.2.9-4.4-3.3-3 4.4-.5z" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
      <span>{on ? "Pinned" : "Pin"}</span>
    </button>
  );
}

function Related({ groupId, group, href }: { groupId: string; group: string; href: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", esc); document.addEventListener("pointerdown", off);
    return () => { document.removeEventListener("keydown", esc); document.removeEventListener("pointerdown", off); };
  }, [open]);
  const all = SITE_TOOLS.filter(t => t.groupId === groupId);
  return (
    <div className="rel" ref={box}>
      <button ref={btn} type="button" className="btn btn-quiet" aria-expanded={open} aria-controls="rel-pop" aria-label="Related tools" onClick={() => setOpen(o => !o)}>
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <span>Related</span>
      </button>
      {open && (
        <div className="rel-pop" id="rel-pop">
          <ul>{all.slice(0, 12).map(t => <li key={t.href}><Link href={t.href} aria-current={t.href === href ? "page" : undefined} onClick={() => setOpen(false)}>{t.name}</Link></li>)}</ul>
          <Link className="rel-all" href={categoryHref(groupId)} onClick={() => setOpen(false)}>All {all.length} {group.toLowerCase()}</Link>
        </div>
      )}
    </div>
  );
}

interface ToolHeaderProps {
  title: string;
  description: string;
  onSample?: () => void;
  actions?: React.ReactNode;
  /** kept for callers; shown only in the title's tooltip */
  tail?: string;
}

export function ToolHeader({ title, description, onSample, actions, tail = "Nothing leaves this tab." }: ToolHeaderProps) {
  const pathname = usePathname();
  const tool = SITE_TOOLS.find(t => t.href === pathname);
  return (
    <div className="tool-head">
      <button type="button" className="btn btn-quiet th-menu" aria-label="Open the tools menu" onClick={() => dispatchEvent(new Event("dst:sidebar"))}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <div className="th-title">
        {tool && <small><Link href={categoryHref(tool.groupId)}>{tool.group}</Link></small>}
        <h1 title={`${(tool?.desc ?? description).replace(/\.?$/, ".")} ${tail}`}>{title}</h1>
      </div>
      <div className="cta">
        {actions}
        {onSample && <button type="button" className="btn btn-quiet" onClick={onSample}>Load sample</button>}
        {tool && <Related groupId={tool.groupId} group={tool.group} href={tool.href} />}
        {tool && <PinButton href={tool.href} />}
        <Link className="btn btn-quiet th-docs" href={tool ? docsHref(tool) : "/docs"}>Docs</Link>
        <LocalBadge />
      </div>
    </div>
  );
}
