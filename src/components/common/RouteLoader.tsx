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
  const [p, setP] = useState(0); // 0 = idle, 0–1 = progress
  const [done, setDone] = useState(false);
  const trickle = useRef<ReturnType<typeof setInterval>>(undefined);
  const running = useRef(false);

  function finish() {
    running.current = false;
    clearInterval(trickle.current);
    setP(1); setDone(true);
    setTimeout(() => setP((x) => (x === 1 ? 0 : x)), 600);
  }

  useEffect(() => {
    const start = () => {
      clearInterval(trickle.current);
      running.current = true;
      setDone(false); setP(0.08);
      // creeps toward 90 % and slows as it goes; the real finish is the pathname change
      trickle.current = setInterval(() => setP((x) => x + (0.9 - x) * 0.06), 160);
      setTimeout(() => { if (running.current) finish(); }, 15000); // never stuck if a navigation is abandoned
    };
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin === location.origin && u.pathname !== location.pathname) start();
    };
    // capture: Next's Link cancels the click itself, so a bubbling listener would see it as already handled
    document.addEventListener("click", click, true);
    window.addEventListener(START, start);
    return () => { document.removeEventListener("click", click, true); window.removeEventListener(START, start); clearInterval(trickle.current); };
  }, []);

  useEffect(() => { if (running.current) finish(); }, [path]);

  return (
    <div className={`rl${p ? " on" : ""}${done ? " done" : ""}`} aria-hidden="true">
      <i style={{ transform: `translateX(${(p - 1) * 100}%)` }} />
    </div>
  );
}
