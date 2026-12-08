"use client";

/**
 * ToolHeader: breadcrumb, title, one-line claim, and quiet actions on the right
 * (Load sample when the tool has one, Docs always).
 */

import Link from '@/components/common/Link';
import { usePathname } from "next/navigation";
import { SITE_TOOLS, categoryHref, docsHref } from "@/data/site-tools";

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
        <Link className="btn btn-quiet" href={tool ? docsHref(tool) : "/docs"}>Docs</Link>
      </div>
    </div>
  );
}
