"use client";

/**
 * Table output: a windowed grid over rows that stay in the worker, the text view, and export.
 * The page holds only the rows on screen (one or two 200-row pages), so a million-row result scrolls like ten.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CopyButton } from "../../formatters/EditorLayout";
import { saveBlob } from "../ToolBits";
import type { ExportFormat } from "@/lib/table/io";

const ROW = 28, PAGE = 200, OVERSCAN = 12;
const NUM = /^-?[\d,]*\.?\d+(e[+-]?\d+)?%?$/i;

function Grid({ head, rows, fetch, version }: { head: string[]; rows: number; fetch: (start: number, count: number) => Promise<string[][]>; version: number }) {
  const box = useRef<HTMLDivElement>(null);
  const pages = useRef(new Map<number, string[][]>());
  const asked = useRef(new Set<number>());
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(400);
  const [, redraw] = useState(0);
  const live = useRef(version);

  useLayoutEffect(() => {
    live.current = version; pages.current.clear(); asked.current.clear();
    box.current?.scrollTo({ top: 0 }); setTop(0); redraw((n) => n + 1);
  }, [version]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight)); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const first = Math.max(0, Math.floor(top / ROW) - OVERSCAN);
  const last = Math.min(rows, Math.ceil((top + height) / ROW) + OVERSCAN);
  const want = [Math.floor(first / PAGE), Math.floor(Math.max(first, last - 1) / PAGE)];

  useEffect(() => {
    const v = version;
    // keep only the pages on screen; fetch the ones missing
    for (const p of pages.current.keys()) if (p < want[0] || p > want[1]) pages.current.delete(p);
    for (let p = want[0]; p <= want[1]; p++) {
      if (pages.current.has(p) || asked.current.has(p)) continue;
      asked.current.add(p);
      fetch(p * PAGE, PAGE).then((r) => { asked.current.delete(p); if (v === live.current) { pages.current.set(p, r); redraw((n) => n + 1); } });
    }
  }, [want[0], want[1], version]); // eslint-disable-line react-hooks/exhaustive-deps

  // a column reads as numeric when every non-empty cell on the first page is a number
  const first0 = pages.current.get(0);
  const numeric = useCallback((c: number) => !!first0 && first0.some((r) => r[c]) && first0.every((r) => !r[c] || NUM.test(r[c].trim())), [first0]);

  const body: React.ReactNode[] = [];
  for (let i = first; i < last; i++) {
    const row = pages.current.get(Math.floor(i / PAGE))?.[i % PAGE];
    body.push(
      <tr key={i} aria-rowindex={i + 2}>
        <th scope="row" className="tg-n">{(i + 1).toLocaleString("en-US")}</th>
        {head.map((_, c) => <td key={c} className={numeric(c) ? "num" : undefined} title={row?.[c] && row[c].length > 40 ? row[c] : undefined}>{row ? row[c] ?? "" : <span className="tg-wait" />}</td>)}
      </tr>,
    );
  }

  return (
    <div ref={box} className="tgrid" onScroll={(e) => setTop(e.currentTarget.scrollTop)} tabIndex={0} aria-label="Result rows, scroll to see more">
      <table aria-rowcount={rows + 1} aria-colcount={head.length + 1}>
        <thead>
          <tr aria-rowindex={1}>
            <th scope="col" className="tg-n"><span className="sr-only">Row</span></th>
            {head.map((h, c) => <th key={c} scope="col" className={numeric(c) ? "num" : undefined}>{h || <i>(blank)</i>}</th>)}
          </tr>
        </thead>
        <tbody>
          {first > 0 && <tr aria-hidden="true" style={{ height: first * ROW }} />}
          {body}
          {last < rows && <tr aria-hidden="true" style={{ height: (rows - last) * ROW }} />}
        </tbody>
      </table>
    </div>
  );
}

function ExportMenu({ base, onExport, disabled }: { base: string; onExport: (f: ExportFormat, bom: boolean) => Promise<Blob | null>; disabled?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [bom, setBom] = useState(true);
  const [err, setErr] = useState<string>();
  useEffect(() => {
    const close = (e: PointerEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const go = async (f: ExportFormat) => {
    setErr(undefined);
    try {
      const blob = await onExport(f, bom);
      if (blob) { saveBlob(blob, `${base}.${f}`); if (ref.current) ref.current.open = false; }
    } catch (e) { setErr((e as Error).message); }
  };
  const item = (f: ExportFormat, name: string, note: string) => (
    <button type="button" role="menuitem" className="xm-item" onClick={() => go(f)}><b>{name}</b><span>{note}</span></button>
  );
  return (
    <details ref={ref} className={`xmenu${disabled ? " off" : ""}`} onKeyDown={(e) => { if (e.key === "Escape" && ref.current?.open) { ref.current.open = false; ref.current.querySelector("summary")?.focus(); } }}>
      <summary className="wb-btn" aria-disabled={disabled}>Download
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <div className="xm-pop" role="menu" aria-label="Download as">
        {item("csv", "CSV", `${base}.csv`)}
        <label className="xm-bom"><input type="checkbox" className="chk" checked={bom} onChange={(e) => setBom(e.target.checked)} />Mark as UTF-8 so Excel shows accents</label>
        {item("xlsx", "Excel", "Every cell as text, so IDs keep leading zeros")}
        {item("tsv", "TSV", "Tab-separated, pastes into any sheet")}
        {item("json", "JSON", "An array of objects keyed by the header")}
        {err && <p className="tin-err" role="alert">{err}</p>}
      </div>
    </details>
  );
}

export function TableOutput({ label, text, truncated, table, version, fetch, onExport, onFull, base }: {
  label: string; text: string; truncated?: boolean; table: { head: string[]; rows: number }; version: number;
  fetch: (start: number, count: number) => Promise<string[][]>;
  onExport: (f: ExportFormat, bom: boolean) => Promise<Blob | null>; onFull: () => void; base: string;
}) {
  const [view, setView] = useState<"grid" | "text">("grid");
  return (
    <div className="pane">
      <div className="pane-head">
        <span role="tablist" aria-label="Output view" style={{ display: "contents" }}>
          <button type="button" role="tab" className="v" aria-selected={view === "grid"} onClick={() => setView("grid")}>Table</button>
          <button type="button" role="tab" className="v" aria-selected={view === "text"} onClick={() => setView("text")}>{label}</button>
        </span>
        <span className="meta">
          <ExportMenu base={base} onExport={onExport} />
          {!truncated && <CopyButton text={text} />}
        </span>
      </div>
      <div className="pane-body">
        {view === "grid" ? <Grid head={table.head} rows={table.rows} fetch={fetch} version={version} /> : <textarea className="fresh" value={text} readOnly aria-label={label} spellCheck={false} />}
      </div>
      {truncated && <Truncated onFull={onFull} />}
    </div>
  );
}

export function Truncated({ onFull }: { onFull: () => void }) {
  return <p className="tout-cut">The text view shows the first 1 MB. <button type="button" className="linkish" onClick={onFull}>Download the full result</button></p>;
}
