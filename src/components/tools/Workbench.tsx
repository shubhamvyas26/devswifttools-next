"use client";

import { useEffect, useState } from "react";

/**
 * Workbench: the landing page's paste panel, given one tool's job.
 * bar → top row (chips, actions; the "Runs in this tab" badge is appended),
 * children → panes (EditorPanel / ToolInput / ToolOutput) or any body,
 * status → mono strip along the bottom (right side defaults to a measured network-request count).
 */

interface WorkbenchProps {
  bar?: React.ReactNode;
  children: React.ReactNode;
  status?: React.ReactNode;
  statusRight?: React.ReactNode;
  /** "split" (default): two panes side by side; "one": stacked; "free": no fixed height, children render as-is */
  layout?: "split" | "one" | "free";
  autoHeight?: boolean;
  /** false on secondary panels so the privacy badge shows once per page */
  badge?: boolean;
}

export function LocalBadge() {
  return (
    // a link, not a claim: the home page shows how to check it in DevTools → Network
    <a className="local" href="/#privacy" title="Processed by JavaScript in this tab. Check it: open DevTools → Network, then use the tool.">
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
      <span>Runs in this tab</span>
    </a>
  );
}

// Measured, not asserted: resource requests started since the last edit inside a panel.
// Counting from the edit (as the home paste box does) leaves out the app's own load-time traffic.
export function NetCount() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let t0 = -1, c = 0;
    const onEdit = (e: Event) => {
      if (!(e.target as Element | null)?.closest?.(".wb")) return;
      t0 = performance.now(); c = 0; setN(0);
    };
    const obs = new PerformanceObserver(list => {
      if (t0 < 0) return;
      c += list.getEntries().filter(e => e.startTime >= t0).length;
      setN(c);
    });
    obs.observe({ type: "resource" });
    document.addEventListener("input", onEdit, true);
    document.addEventListener("paste", onEdit, true);
    return () => { obs.disconnect(); document.removeEventListener("input", onEdit, true); document.removeEventListener("paste", onEdit, true); };
  }, []);
  return <span title="Counted by your browser (PerformanceObserver), not by us. Check it yourself: DevTools → Network.">{n === null ? "Processed in this tab" : `${n} network request${n === 1 ? "" : "s"} since your last edit`}</span>;
}

export function Workbench({ bar, children, status, statusRight, layout = "split", autoHeight, badge = true }: WorkbenchProps) {
  return (
    <div className="wb">
      {bar !== undefined && (
        <div className="wb-bar">
          {bar}
          {badge && <LocalBadge />}
        </div>
      )}
      {layout === "free" ? children : (
        <div className={`wb-panes${layout === "one" ? " one" : ""}${autoHeight ? " auto" : ""}`}>{children}</div>
      )}
      <div className="status"><span>{status ?? "Ready"}</span><span>{statusRight ?? <NetCount />}</span></div>
    </div>
  );
}

/** Human-readable byte size, as the status strips show it. */
export const bytes = (s: string) => {
  const n = new Blob([s]).size;
  return n > 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`;
};

/** The status chip at the start of a panel bar: empty, ready or error, announced to screen readers. */
export function StateChip({ state, label }: { state: "empty" | "ready" | "error"; label: string }) {
  return <span className="chip" data-state={state === "empty" ? undefined : state} role="status"><i className="dot" aria-hidden="true" />{label}</span>;
}
