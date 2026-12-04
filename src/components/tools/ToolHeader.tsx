"use client";

/**
 * ToolHeader: breadcrumb, title, one-line claim, and quiet actions on the right
 * (Load sample when the tool has one, Docs always).
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_TOOLS } from "@/data/site-tools";

interface ToolHeaderProps {
  title: string;
  description: string;
  onSample?: () => void;
  actions?: React.ReactNode;
}

const GROUP_ANCHOR: Record<string, string> = { Formatters: "formatters", Converters: "converters", "Data & security": "data", Development: "development" };

export function ToolHeader({ title, description, onSample, actions }: ToolHeaderProps) {
  const pathname = usePathname();
  const tool = SITE_TOOLS.find(t => t.href === pathname);
  const group = tool?.group;
  // The catalogue's one-line description beats long SEO copy in the claim.
  const claim = tool?.desc ?? description;
  return (
    <div className="tool-head">
      <div>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link href="/#tools">Tools</Link>
          {group && <>/<Link href={`/#${GROUP_ANCHOR[group]}`}><b>{group}</b></Link></>}
        </nav>
        <h1>{title}</h1>
        <p className="claim">{claim.replace(/\.?$/, ".")} <b>Nothing leaves this tab.</b></p>
      </div>
      <div className="cta">
        {actions}
        {onSample && <button type="button" className="btn btn-quiet" onClick={onSample}>Load sample</button>}
        <Link className="btn btn-quiet" href="/docs">Docs</Link>
      </div>
    </div>
  );
}
