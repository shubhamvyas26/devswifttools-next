"use client";

/**
 * Settings as a dialog over the current page. Any link to /settings (sidebar, footer, palette, notes) opens it
 * instead of navigating; /settings itself stays a real page for direct visits and new tabs.
 */

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { SettingsSections, SETTINGS_CLAIM } from "./SettingsPanel";

const EVENT = "dst:settings";

/** Opens the settings dialog, scrolled to `section` (an element id such as "dates") when given. */
export const openSettings = (section?: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: section }));

export function SettingsDialog() {
  const dlg = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const jump = useRef<string | undefined>(undefined);

  // after the sections render: scroll to the section a link asked for (/settings#dates)
  useEffect(() => {
    const id = jump.current;
    jump.current = undefined;
    // the sections mount a frame later (they wait for the client to read saved settings)
    if (open && id) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" })));
  }, [open]);

  useEffect(() => {
    const show = (section?: string) => {
      jump.current = section;
      setOpen(true);
      if (!dlg.current?.open) dlg.current?.showModal();
    };
    const onEvent = (e: Event) => show((e as CustomEvent<string | undefined>).detail);
    // plain left clicks only: a modified click still opens the page in a new tab. On window, capture runs ahead of
    // the route loader's document listener, which skips clicks already prevented.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname !== "/settings" || location.pathname === "/settings") return;
      e.preventDefault();
      show(url.hash.slice(1) || undefined);
    };
    window.addEventListener(EVENT, onEvent);
    window.addEventListener("click", onClick, true);
    return () => { window.removeEventListener(EVENT, onEvent); window.removeEventListener("click", onClick, true); };
  }, []);

  // site.css rules are scoped under .dst; dst-contents adds the scope without a box
  return (
    <div className="dst dst-contents">
    <dialog ref={dlg} className="set-dlg" aria-labelledby="set-dlg-h" onClose={() => setOpen(false)}
      onClick={(e) => { if (e.target === e.currentTarget) dlg.current?.close(); }}>
      <div className="set-dlg-in">
        <header className="set-dlg-head">
          <div>
            <h2 id="set-dlg-h">Settings</h2>
            <p>{SETTINGS_CLAIM}</p>
          </div>
          <form method="dialog"><button className="btn btn-quiet set-dlg-x" aria-label="Close settings"><X size={16} aria-hidden="true" /></button></form>
        </header>
        <div className="set-dlg-body">{open && <SettingsSections />}</div>
      </div>
    </dialog>
    </div>
  );
}
