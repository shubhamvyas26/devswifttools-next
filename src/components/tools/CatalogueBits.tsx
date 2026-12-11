"use client";

/** The two interactive bits of a catalogue page: the featured panel's cursor light, and the All tools filter. */

import { useState } from "react";

/** A panel whose soft light follows the pointer (CSS reads --mx and --my). */
export function Spotlight({ children, ...rest }: React.HTMLAttributes<HTMLDivElement> & { "data-n"?: number }) {
  return (
    <div
      {...rest}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
    >
      {children}
    </div>
  );
}

/** Hides the server-rendered rows (li[data-hay]) that don't contain every typed word; the markup stays crawlable. */
export function CatFilter() {
  const [q, setQ] = useState("");
  const apply = (raw: string) => {
    setQ(raw);
    const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    document.querySelectorAll<HTMLElement>(".cat-all .cat-group").forEach((g) => {
      let n = 0;
      g.querySelectorAll<HTMLLIElement>("li[data-hay]").forEach((li) => {
        const ok = words.every((w) => li.dataset.hay!.includes(w));
        li.hidden = !ok; n += Number(ok);
      });
      g.hidden = !n; shown += n;
    });
    const none = document.querySelector<HTMLElement>(".cat-none");
    if (none) none.hidden = shown > 0;
  };
  return <input className="ctl cat-filter" type="search" placeholder="Filter these tools" aria-label="Filter these tools" value={q} onChange={(e) => apply(e.target.value)} />;
}
