"use client";

/** Column options as chips from the real header. The value stays the ", "-joined text the tools already read. */

import { useEffect, useRef, useState } from "react";

const split = (v: string) => v.split(",").map((s) => s.trim()).filter(Boolean);

export function ColumnPicker({ id, label, value, onChange, columns, single }: {
  id: string; label: string; value: string; onChange: (v: string) => void; columns: string[]; single?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [q, setQ] = useState("");
  const picked = split(value);
  const shown = columns.filter((c) => c.toLowerCase().includes(q.trim().toLowerCase()));
  const missing = picked.filter((p) => !columns.includes(p));

  useEffect(() => {
    const close = (e: PointerEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const toggle = (c: string) => {
    if (single) { onChange(picked[0] === c ? "" : c); if (ref.current) ref.current.open = false; return; }
    onChange((picked.includes(c) ? picked.filter((p) => p !== c) : [...picked, c]).join(", "));
  };

  return (
    <details ref={ref} className="colpick" onKeyDown={(e) => { if (e.key === "Escape" && ref.current?.open) { ref.current.open = false; ref.current.querySelector("summary")?.focus(); } }}>
      <summary id={id} className="ctl bar-field" aria-label={`${label}: ${picked.length ? picked.join(", ") : single ? "none" : "all columns"}`}>
        <span className="colpick-value">{picked.length ? picked.join(", ") : single ? "Pick a column" : "All columns"}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <div className="colpick-pop" role="group" aria-label={label}>
        {columns.length > 8 && <input className="ctl colpick-q" type="search" placeholder="Find a column" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Find a column for ${label}`} />}
        <div className="colpick-chips">
          {shown.map((c) => (
            <button key={c} type="button" role={single ? "radio" : "checkbox"} aria-checked={picked.includes(c)} className="colchip" onClick={() => toggle(c)}>
              {!single && picked.includes(c) && <span className="colchip-n">{picked.indexOf(c) + 1}</span>}
              {c || <i>(blank header)</i>}
            </button>
          ))}
          {!shown.length && <span className="colpick-none">No column matches “{q}”.</span>}
        </div>
        {missing.length > 0 && <p className="colpick-warn">Not in this file: {missing.join(", ")}</p>}
        {!single && picked.length > 0 && <button type="button" className="wb-btn ghost" onClick={() => onChange("")}>Clear</button>}
      </div>
    </details>
  );
}
