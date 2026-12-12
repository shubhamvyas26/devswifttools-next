"use client";

/**
 * A thin glowing bar across the top while the next screen loads.
 * The App Router has no navigation events, so it starts on a click on an internal link (or startRouteLoader)
 * and finishes when the pathname changes. Fast navigations never show it: it fades in only after 120 ms.
 */

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const START = "dst:route-start";

/** For navigations that don't come from a link click, such as router.push. */
export function startRouteLoader(href: string) {
  if (new URL(href, location.href).pathname !== location.pathname) window.dispatchEvent(new Event(START));
}

export function RouteLoader() {
  const path = usePathname();
  const [on, setOn] = useState(false);
  const [done, setDone] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const run = useRef<Animation>(undefined);
  const running = useRef(false);
  const guard = useRef<ReturnType<typeof setTimeout>>(undefined);

  // One continuous animation that keeps easing toward 92 % (it never visibly stops), then a short run to 100 %
  // from wherever it is. The Web Animations API keeps both on the compositor, so no React render per frame.
  function finish() {
    if (!running.current) return;
    running.current = false;
    clearTimeout(guard.current);
    const el = bar.current, a = run.current;
    if (el && a) { a.commitStyles(); a.cancel(); el.animate([{ transform: "translateX(0)" }], { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" }); }
    setDone(true);
    setTimeout(() => { if (!running.current) setOn(false); }, 700);
  }

  useEffect(() => {
    const start = () => {
      const el = bar.current; if (!el) return;
      clearTimeout(guard.current);
      running.current = true;
      el.getAnimations().forEach((a) => a.cancel());
      run.current = el.animate([{ transform: "translateX(-100%)" }, { transform: "translateX(-40%)", offset: 0.12 }, { transform: "translateX(-8%)" }], { duration: 12000, easing: "cubic-bezier(.1,.6,.3,1)", fill: "forwards" });
      setDone(false); setOn(true);
      guard.current = setTimeout(finish, 15000); // never stuck if a navigation is abandoned
    };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin === location.origin && u.pathname !== location.pathname) start();
    };
    // capture: Next's Link cancels the click itself, so a bubbling listener would see it as already handled
    document.addEventListener("click", click, true);
    window.addEventListener(START, start);
    window.addEventListener("pageshow", finish); // links are full page loads: Back restores this page from the bfcache mid-run
    return () => { document.removeEventListener("click", click, true); window.removeEventListener(START, start); window.removeEventListener("pageshow", finish); clearTimeout(guard.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { finish(); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`rl${on ? " on" : ""}${done ? " done" : ""}`} aria-hidden="true">
      <i ref={bar} />
    </div>
  );
}
