"use client";

/** The input of a table tool: paste text, or drop files. The visible tab is the input the tool reads. */

import { useState } from "react";
import type { FileMeta } from "@/lib/table/engine";
import { bytes } from "../Workbench";
import { fmtBytes } from "../ToolBits";

import { TABLE_ACCEPT } from "@/lib/table/io";
export { TABLE_ACCEPT };
const DELIM_NAME: Record<string, string> = { ",": "comma", "\t": "tab", ";": "semicolon", "|": "pipe" };
const n = (x: number) => x.toLocaleString("en-US");

export type Pick = { file: number; sheet: number };

const info = (f: FileMeta, s: FileMeta["sheets"][number] | undefined) => (
  <span className="tin-meta">
    {s ? <>{n(s.rows)} rows × {n(s.cols)}</> : "empty"}
    <span>{fmtBytes(f.size)}</span>
    <span>{f.encoding}</span>
    {s && s.cols > 1 && f.encoding !== "Excel" && <span>{DELIM_NAME[s.delim] ?? s.delim}</span>}
  </span>
);
const arrow = (d: string) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const UP = arrow("M8 13V3M4 7l4-4 4 4"), DOWN = arrow("M8 3v10M4 9l4 4 4-4");
const X = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;

/** order: a multi tool reads every file, in this order (first = main / highest priority), instead of the one picked */
export function TableInput({ tab, setTab, text, setText, files, pick, setPick, order, setOrder, onAdd, onRemove, label, placeholder, error, onSample }: {
  tab: "paste" | "files"; setTab: (t: "paste" | "files") => void;
  text: string; setText: (s: string) => void;
  files: FileMeta[]; pick: Pick; setPick: (p: Pick) => void;
  order?: Pick[]; setOrder?: (o: Pick[]) => void;
  onAdd: (f: File[]) => void; onRemove: (i: number) => void;
  label: string; placeholder: string; error?: string; onSample?: () => void;
}) {
  const [over, setOver] = useState(false);
  const picker = (cap: string) => <label className="wb-btn">{cap}<input type="file" accept={TABLE_ACCEPT} multiple onChange={(e) => { if (e.target.files?.length) onAdd(Array.from(e.target.files)); e.target.value = ""; }} /></label>;

  return (
    <div
      className={`pane tin${over ? " over" : ""}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setOver(false); onAdd(Array.from(e.dataTransfer.files)); }}
    >
      <div className="pane-head">
        <span role="tablist" aria-label="Input source" style={{ display: "contents" }}>
          <button type="button" role="tab" className="v" aria-selected={tab === "paste"} onClick={() => setTab("paste")}>{label}</button>
          <button type="button" role="tab" className="v" aria-selected={tab === "files"} onClick={() => setTab("files")}>Files{files.length > 0 && <span className="tin-count">{files.length}</span>}</button>
        </span>
        <span className="meta">{tab === "paste" ? text && bytes(text) : files.length > 0 && picker("Add files")}{onSample && <button type="button" className="wb-btn ghost" onClick={onSample}>Load sample</button>}</span>
      </div>
      <div className="pane-body">
        {tab === "paste" ? (
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={label} spellCheck={false} autoComplete="off" autoCapitalize="off" />
        ) : files.length && order && setOrder ? (
          <ol className="tin-files" aria-label="Tables, in priority order">
            {order.map((p, k) => {
              const f = files[p.file];
              if (!f) return null;
              const move = (to: number) => { const o = [...order]; [o[k], o[to]] = [o[to], o[k]]; setOrder(o); };
              return (
                <li key={`${f.name}-${p.file}`}>
                  <span className="tin-pick static">
                    <span className="tin-rank" aria-hidden="true">{k + 1}</span>
                    <b title={f.name}>{f.name}{k === 0 && <small> · main</small>}</b>
                    {info(f, f.sheets[p.sheet])}
                  </span>
                  {f.sheets.length > 1 && (
                    <select className="ctl bar-field" aria-label={`Sheet in ${f.name}`} value={p.sheet} onChange={(e) => setOrder(order.map((q, j) => (j === k ? { ...q, sheet: Number(e.target.value) } : q)))}>
                      {f.sheets.map((sh, j) => <option key={sh.name} value={j}>{sh.name}</option>)}
                    </select>
                  )}
                  <button type="button" className="wb-btn ghost" aria-label={`Move ${f.name} up`} disabled={k === 0} onClick={() => move(k - 1)}>{UP}</button>
                  <button type="button" className="wb-btn ghost" aria-label={`Move ${f.name} down`} disabled={k === order.length - 1} onClick={() => move(k + 1)}>{DOWN}</button>
                  <button type="button" className="wb-btn ghost" aria-label={`Remove ${f.name}`} onClick={() => onRemove(p.file)}>{X}</button>
                </li>
              );
            })}
          </ol>
        ) : files.length ? (
          <ul className="tin-files" role="radiogroup" aria-label="File to use">
            {files.map((f, i) => {
              const s = f.sheets[i === pick.file ? pick.sheet : 0] ?? f.sheets[0];
              const on = i === pick.file;
              return (
                <li key={`${f.name}-${i}`} className={on ? "on" : undefined}>
                  <button type="button" role="radio" aria-checked={on} className="tin-pick" onClick={() => setPick({ file: i, sheet: 0 })}>
                    <span className="tin-dot" aria-hidden="true" />
                    <b title={f.name}>{f.name}</b>
                    {info(f, s)}
                  </button>
                  {f.sheets.length > 1 && (
                    <select className="ctl bar-field" aria-label={`Sheet in ${f.name}`} value={on ? pick.sheet : 0} onChange={(e) => setPick({ file: i, sheet: Number(e.target.value) })}>
                      {f.sheets.map((sh, j) => <option key={sh.name} value={j}>{sh.name}</option>)}
                    </select>
                  )}
                  <button type="button" className="wb-btn ghost" aria-label={`Remove ${f.name}`} onClick={() => onRemove(i)}>
                    {X}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <label className="drop-empty">
            <b>Drop CSV, TSV or Excel files here, or click to choose</b>
            <span>Up to 50 MB a file (15 MB for Excel). Opened in this tab, never uploaded.</span>
            <input type="file" accept={TABLE_ACCEPT} multiple onChange={(e) => { if (e.target.files?.length) onAdd(Array.from(e.target.files)); e.target.value = ""; }} />
          </label>
        )}
        {error && <p className="tin-err" role="alert">{error}</p>}
      </div>
    </div>
  );
}
