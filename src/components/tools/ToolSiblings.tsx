"use client";

/** The other tools in this tool's catalogue group, as hairline rows; the current one is marked. */

import Link from '@/components/common/Link';
import { usePathname } from "next/navigation";
import { SITE_TOOLS, categoryHref } from "@/data/site-tools";

export function ToolSiblings() {
  const pathname = usePathname();
  const cur = SITE_TOOLS.find(t => t.href === pathname);
  if (!cur) return null;
  // an alias page lists its group too, but aliases themselves stay out of the list
  const list = SITE_TOOLS.filter(t => t.groupId === cur.groupId);
  return (
    <nav className="doc-row doc-sibs" aria-label={`More ${cur.group.toLowerCase()}`}>
      <h2><Link href={categoryHref(cur.groupId)}>{cur.group}</Link> <small>{list.length}</small></h2>
      <ul>
        {list.map(t => (
          <li key={t.href}>
            <Link href={t.href} title={t.desc} aria-current={t.href === pathname ? "page" : undefined}>{t.name}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
