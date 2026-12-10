"use client";

/**
 * ToolHeader: breadcrumb, title, one-line claim, and quiet actions on the right
 * (Load sample when the tool has one, Pin for catalogued tools, Docs always).
 */

import Link from '@/components/common/Link';
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SITE_TOOLS, categoryHref, docsHref } from "@/data/site-tools";
import { pinned, togglePin } from "@/lib/usage";

/** Pinned tools lead the landing page's "Your tools" row and the search box, on this device only. */
function PinButton({ href }: { href: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(pinned().includes(href)), [href]);
  return (
    <button type="button" className="btn btn-quiet pin" aria-pressed={on} onClick={() => setOn(togglePin(href))}
      title={on ? "Unpin: stop listing it first" : "Pin: list it first on the home page and in search (saved on this device)"}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l1.9 4 4.4.5-3.3 3 .9 4.4L8 11.2l-3.9 2.2.9-4.4-3.3-3 4.4-.5z" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
      {on ? "Pinned" : "Pin"}
    </button>
  );
}

interface ToolHeaderProps {
  title: string;
  description: string;
  onSample?: () => void;
  actions?: React.ReactNode;
  /** replaces "Nothing leaves this tab." where the browser's own service may be involved */
  tail?: string;
}

export function ToolHeader({ title, description, onSample, actions, tail = "Nothing leaves this tab." }: ToolHeaderProps) {
  const pathname = usePathname();
  const tool = SITE_TOOLS.find(t => t.href === pathname);
  // The catalogue's one-line description beats long SEO copy in the claim.
  const claim = tool?.desc ?? description;
  return (
    <div className="tool-head">
      <div>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link href="/#tools">Tools</Link>
          {tool && <>/<Link href={categoryHref(tool.groupId)}><b>{tool.group}</b></Link></>}
        </nav>
        <h1>{title}</h1>
        <p className="claim">{claim.replace(/\.?$/, ".")} <b>{tail}</b></p>
      </div>
      <div className="cta">
        {actions}
        {onSample && <button type="button" className="btn btn-quiet" onClick={onSample}>Load sample</button>}
        {tool && <PinButton href={tool.href} />}
        <Link className="btn btn-quiet" href={tool ? docsHref(tool) : "/docs"}>Docs</Link>
      </div>
    </div>
  );
}
