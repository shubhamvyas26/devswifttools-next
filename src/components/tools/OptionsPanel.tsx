"use client";

/**
 * A tool's options, folded into a 48px strip beside the panes so the work gets the width.
 * The gear opens them as a card over the output; the arrow docks them as a 300px column, remembered per kind on this device.
 */

import { useEffect, useRef, useState } from "react";
import { readPref, writePref, defaultOpen } from "@/lib/tools/shell";

const Gear = () => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
const Arrow = ({ dir }: { dir: "in" | "out" }) => <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d={dir === "out" ? "M10 3 5 8l5 5" : "M6 3l5 5-5 5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function OptionsPanel({ kind, children }: { kind: "text" | "file" | "studio"; children: React.ReactNode }) {
  const pane = kind === "file" ? "options-file" : "options-text";
  const [docked, setDocked] = useState(false);
  const [card, setCard] = useState(false);
  const gear = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setDocked(readPref(pane) ?? defaultOpen(pane, innerWidth)), [pane]);
  useEffect(() => {
    if (!card) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setCard(false); gear.current?.focus(); } };
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setCard(false); };
    document.addEventListener("keydown", esc); document.addEventListener("pointerdown", off);
    return () => { document.removeEventListener("keydown", esc); document.removeEventListener("pointerdown", off); };
  }, [card]);

  const dock = (on: boolean) => { setDocked(on); setCard(false); writePref(pane, on); };

  // a studio's panel is its list of tools for the open file: always shown, never folded
  if (kind === "studio") return (
    <aside className="opt opt-docked opt-fixed" aria-label="Tools for this file">
      <div className="opt-head"><b>Shortcuts</b></div>
      <div className="opt-body">{children}</div>
    </aside>
  );
  if (docked) return (
    <aside className="opt opt-docked" aria-label="Options">
      <div className="opt-head"><b>Options</b><button type="button" className="opt-btn" onClick={() => dock(false)} aria-label="Fold the options" title="Fold"><Arrow dir="in" /></button></div>
      <div className="opt-body">{children}</div>
    </aside>
  );
  return (
    <div className="opt opt-strip" ref={box}>
      <button ref={gear} type="button" className="opt-btn" aria-expanded={card} aria-controls="opt-card" aria-label="Options" title="Options" onClick={() => setCard((c) => !c)}><Gear /></button>
      <button type="button" className="opt-btn" onClick={() => dock(true)} aria-label="Keep the options open" title="Keep open"><Arrow dir="out" /></button>
      {card && (
        <div className="opt-card" id="opt-card" role="dialog" aria-label="Options">
          <div className="opt-head"><b>Options</b></div>
          <div className="opt-body">{children}</div>
        </div>
      )}
    </div>
  );
}
