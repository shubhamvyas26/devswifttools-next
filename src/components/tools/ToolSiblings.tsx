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
    <nav className="tool-notes group" aria-label={`More ${cur.group.toLowerCase()}`}>
      <h3><Link href={categoryHref(cur.groupId)}>{cur.group}</Link> <small>{list.length}</small></h3>
      <ul className="sib">
        {list.map(t => (
          <li key={t.href}>
            <Link href={t.href} aria-current={t.href === pathname ? "page" : undefined}><b>{t.name}</b><span>{t.desc}</span></Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
