"use client";

/** The other tools in this tool's catalogue group, as hairline rows; the current one is marked. */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_TOOLS } from "@/data/site-tools";

export function ToolSiblings() {
  const pathname = usePathname();
  const group = SITE_TOOLS.find(t => t.href === pathname)?.group;
  if (!group) return null;
  const list = SITE_TOOLS.filter(t => t.group === group);
  return (
    <nav className="tool-notes group" aria-label={`More ${group.toLowerCase()}`}>
      <h3>{group} <small>{list.length}</small></h3>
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
