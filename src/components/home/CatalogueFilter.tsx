"use client";

import { useState } from "react";
import { SITE_TOOLS, matchTool } from "@/data/site-tools";
import { SearchIcon } from "@/components/common/SiteIcons";

// Hides catalogue rows rendered by the server page (#cat li[data-href]); markup stays crawlable.
export function CatalogueFilter() {
  const [value, setValue] = useState("");

  const apply = (raw: string) => {
    setValue(raw);
    const q = raw.trim();
    let shown = 0;
    document.querySelectorAll<HTMLElement>("#cat .group").forEach(g => {
      let n = 0;
      g.querySelectorAll<HTMLLIElement>("li").forEach(li => {
        const t = SITE_TOOLS.find(t => t.href === li.dataset.href);
        const ok = !q || (!!t && matchTool(t, q));
        li.hidden = !ok; n += Number(ok);
      });
      g.hidden = !n; shown += n;
    });
    const nm = document.getElementById("nomatch");
    if (!nm) return;
    nm.hidden = shown > 0;
    if (!shown) {
      nm.textContent = `No tool matches “${q}”. `;
      const a = Object.assign(document.createElement("a"), { href: "#feedback", textContent: "Suggest it" });
      nm.append(a, " and it might be next.");
    }
  };

  return (
    <label className="filter">
      <SearchIcon size={15} />
      <span className="sr">Filter tools</span>
      <input id="filter" type="search" placeholder="Filter: yaml, hash, csv…" autoComplete="off" value={value} onChange={e => apply(e.target.value)} />
    </label>
  );
}
