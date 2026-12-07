"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createTwoFilesPatch } from "diff";
import { ArrowLeftRight, ChevronDown, ChevronUp, Copy, Download, FileUp, RotateCcw } from "lucide-react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolInput } from "@/components/tools/ToolInput";
import { Workbench, bytes } from "@/components/tools/Workbench";
import Checkbox from "@/components/common/Checkbox";
import { readFile } from "@/lib/diff/read";
import { DEFAULT_OPTS, type Mode, type Opts, type Result, type Row, type Seg, type TreeChange } from "@/lib/diff/types";

type View = "split" | "unified" | "changes" | "table";
type Side = { text: string; file?: { name: string; size: number } };
const MODES: [Mode | "auto", string][] = [["auto", "Auto"], ["lines", "Lines"], ["prose", "Prose"], ["json", "JSON"], ["yaml", "YAML"], ["csv", "CSV"]];
const OPTS: [keyof Opts, string][] = [
  ["ignoreWhitespace", "Ignore whitespace changes"], ["ignoreCase", "Ignore case"], ["ignoreEol", "Ignore line endings"],
  ["ignoreBlank", "Ignore blank lines"], ["ignoreArrayOrder", "Ignore list order (JSON, YAML)"], ["trimCells", "Trim cells (CSV)"],
];
const CONTEXT = 3;

/** Unchanged runs longer than 7 rows fold to "… N unchanged lines", keeping 3 rows of context each side. */
type Item = { row: Row; i: number } | { fold: number; from: number; to: number };
function fold(rows: Row[], open: Set<number>): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < rows.length; ) {
    if (rows[i].kind !== "same") { out.push({ row: rows[i], i }); i++; continue; }
    let j = i;
    while (j < rows.length && rows[j].kind === "same") j++;
    const head = i === 0 ? 0 : CONTEXT, tail = j === rows.length ? 0 : CONTEXT;
    if (j - i - head - tail > 1 && !open.has(i)) {
      for (let k = i; k < i + head; k++) out.push({ row: rows[k], i: k });
      out.push({ fold: i, from: i + head, to: j - tail });
      for (let k = j - tail; k < j; k++) out.push({ row: rows[k], i: k });
    } else for (let k = i; k < j; k++) out.push({ row: rows[k], i: k });
    i = j;
  }
  return out;
}

const Segs = ({ segs, text }: { segs?: Seg[]; text?: string }) =>
  !segs ? <>{text ?? " "}</> : (
    <>{segs.map((s, k) => (s.t === "eq" ? <span key={k}>{s.s}</span> : s.t === "del" ? <del key={k}>{s.s}</del> : <ins key={k}>{s.s}</ins>))}</>
  );

const show = (v: unknown) => (v === undefined ? "" : typeof v === "string" ? v : JSON.stringify(v));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A self-contained HTML page of the changes, for sharing outside the tool. */
function report(r: Result): string {
  const seg = (segs: Seg[] | undefined, t?: string) => (segs ? segs.map((s) => (s.t === "eq" ? esc(s.s) : s.t === "del" ? `<del>${esc(s.s)}</del>` : `<ins>${esc(s.s)}</ins>`)).join("") : esc(t ?? ""));
  let body = "";
  if (r.changes) body = `<table>${r.changes.map((c) => `<tr><td><code>${esc(c.path || "(root)")}</code></td><td>${c.kind}</td><td>${c.segA ? seg(c.segA) : esc(show(c.old))}</td><td>${c.segB ? seg(c.segB) : esc(show(c.new))}</td></tr>`).join("")}</table>`;
  else if (r.csv) body = `<table><tr>${r.csv.columns.map((c) => `<th>${esc(c.name)}${c.status === "same" ? "" : ` (${c.status})`}</th>`).join("")}</tr>${r.csv.rows.filter((x) => x.kind !== "same").map((x) => `<tr class="${x.kind}">${r.csv!.columns.map((_, i) => `<td>${x.cells?.[i] ? seg(x.cells[i]!.a) + " → " + seg(x.cells[i]!.b) : esc((x.b ?? x.a)?.[i] ?? "")}</td>`).join("")}</tr>`).join("")}</table>`;
  else if (r.rows) body = `<table>${r.rows.filter((x) => x.kind !== "same").map((x) => `<tr class="${x.kind}"><td>${x.aNo ?? ""}</td><td>${seg(x.segA, x.a)}</td><td>${x.bNo ?? ""}</td><td>${seg(x.segB, x.b)}</td></tr>`).join("")}</table>`;
  const s = r.stats;
  return `<!doctype html><meta charset="utf-8"><title>Diff report</title><style>body{font:14px/1.5 system-ui;margin:32px;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:4px 8px;vertical-align:top;font-family:ui-monospace,monospace;white-space:pre-wrap}del{background:#fdd;color:#900}ins{background:#dfd;color:#060;text-decoration:none}.add td{background:#f0fff0}.del td{background:#fff0f0}</style><h1>Diff report</h1><p>Compared as ${esc(r.label)}: ${s.changed} changed, ${s.added} added, ${s.removed} removed, ${s.moved} moved.</p>${body}`;
}

export default function DiffChecker() {
  const [left, setLeft] = useState<Side>({ text: "" });
  const [right, setRight] = useState<Side>({ text: "" });
  const [opts, setOpts] = useState<Opts>(DEFAULT_OPTS);
  const [force, setForce] = useState<Mode | "auto">("auto");
  const [csvKey, setCsvKey] = useState<string | null | undefined>(undefined);
  const [result, setResult] = useState<Result | null>(null);
  const [fail, setFail] = useState("");
  const [view, setView] = useState<View>("split");
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [cur, setCur] = useState(0);
  const [note, setNote] = useState("");
  const worker = useRef<Worker | null>(null);
  const seq = useRef(0);
  const rowEls = useRef(new Map<number, HTMLElement>());
  const picker = useRef<HTMLInputElement>(null);
  const pickSide = useRef<"a" | "b">("a");

  useEffect(() => {
    const w = new Worker(new URL("./diff.worker.ts", import.meta.url));
    w.onmessage = (e) => {
      if (e.data.id !== seq.current) return; // a newer diff is on its way
      if (e.data.error) { setFail(e.data.error); return; }
      setFail("");
      setResult(e.data.result);
    };
    worker.current = w;
    return () => w.terminate();
  }, []);

  useEffect(() => {
    if (!left.text && !right.text) { setResult(null); return; }
    const t = setTimeout(() => {
      worker.current?.postMessage({ id: ++seq.current, a: left.text, b: right.text, o: opts, force: force === "auto" ? null : force, names: [left.file?.name, right.file?.name], csvKey });
    }, 250);
    return () => clearTimeout(t);
  }, [left, right, opts, force, csvKey]);

  // Each mode opens on its most useful view.
  const mode = result?.mode;
  const hasChanges = !!result?.changes;
  useEffect(() => {
    setView(hasChanges ? "changes" : mode === "csv" ? "table" : "split");
    setOpen(new Set());
    setCur(0);
  }, [mode, hasChanges]);

  const items = useMemo(() => fold(result?.rows ?? [], open), [result, open]);
  const rowsView = view === "split" || view === "unified";
  const targets = useMemo(() => {
    if (!result) return [];
    if (rowsView) return items.flatMap((it) => ("row" in it && it.row.kind !== "same" ? [it.i] : []));
    if (view === "changes") return (result.changes ?? []).map((_, i) => i);
    return (result.csv?.rows ?? []).flatMap((r, i) => (r.kind !== "same" ? [i] : []));
  }, [result, items, view, rowsView]);

  const go = (d: 1 | -1) => {
    if (!targets.length) return;
    const n = (cur + d + targets.length) % targets.length;
    setCur(n);
    rowEls.current.get(targets[n])?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest?.("textarea, input, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "n" || e.key === "]") go(1);
      if (e.key === "p" || e.key === "[") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const load = async (f: File, side: "a" | "b") => {
    try {
      const text = await readFile(f);
      (side === "a" ? setLeft : setRight)({ text, file: { name: f.name, size: f.size } });
      setFail("");
    } catch (err) { setFail(`${f.name}: ${(err as Error).message}`); }
  };
  const drop = (side: "a" | "b") => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) load(f, side); },
  });
  const flash = (m: string) => { setNote(m); setTimeout(() => setNote(""), 1800); };
  const copy = async (text: string, m: string) => { await navigator.clipboard.writeText(text); flash(m); };
  const download = () => {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([report(result)], { type: "text/html" }));
    Object.assign(document.createElement("a"), { href: url, download: "diff-report.html" }).click();
    URL.revokeObjectURL(url);
  };
  const label = (s: Side, name: string) => (s.file ? `${name} · ${s.file.name} · ${bytes(s.text)}${s.file.name.toLowerCase().endsWith(".pdf") ? " · text only, layout ignored" : ""}` : name);
  const s = result?.stats;
  const total = s ? s.changed + s.added + s.removed + s.moved : 0;
  const csvCols = result?.csv?.columns.filter((c) => c.status === "same").map((c) => c.name) ?? [];
  const ref = (i: number) => (el: HTMLElement | null) => { if (el) rowEls.current.set(i, el); else rowEls.current.delete(i); };
  const isCur = (i: number) => targets[cur] === i;
  const tabs: [View, string][] = result?.mode === "csv" ? [["table", "Table"]] : result?.changes ? [["changes", "Change list"], ["split", "Side by side"], ["unified", "Unified"]] : [["split", "Side by side"], ["unified", "Unified"]];

  const rowCell = (r: Row, side: "a" | "b") => {
    const text = side === "a" ? r.a : r.b;
    return (
      <div>
        <span className="ln">{(side === "a" ? r.aNo : r.bNo) ?? ""}</span>
        <span className="tx">
          {r.kind === "moved" && text !== undefined && <span className="diff-move" title="Moved, not changed">↕ moved </span>}
          <Segs segs={side === "a" ? r.segA : r.segB} text={text} />
        </span>
      </div>
    );
  };
  const uniLine = (r: Row, side: "a" | "b") => (
    <div className="diff-row" data-type={r.kind === "moved" ? "moved" : side === "a" ? "del" : "add"}>
      <div>
        <span className="ln">{side === "a" ? `−${r.aNo}` : `+${r.bNo}`}</span>
        <span className="tx"><Segs segs={side === "a" ? r.segA : r.segB} text={side === "a" ? r.a : r.b} /></span>
      </div>
    </div>
  );

  return (
    <>
      <ToolHeader title="Diff Checker" description="Compare text, code, JSON, YAML, CSV, Word and PDF files. It picks lines, sentences or meaning, and highlights down to the letter only where that helps." />
      <input ref={picker} type="file" hidden
        accept=".txt,.md,.json,.yaml,.yml,.csv,.tsv,.docx,.pdf,.xml,.html,.js,.ts,.tsx,.jsx,.go,.py,.java,.sql,.log,.ini,.toml,text/*"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f, pickSide.current); e.target.value = ""; }} />

      <Workbench
        bar={
          <>
            <button type="button" className="wb-btn" onClick={() => { pickSide.current = "a"; picker.current?.click(); }}><FileUp aria-hidden="true" />Open original</button>
            <button type="button" className="wb-btn" onClick={() => { pickSide.current = "b"; picker.current?.click(); }}><FileUp aria-hidden="true" />Open changed</button>
            <span className="wb-sep" aria-hidden="true" />
            <button type="button" className="wb-btn" onClick={() => { setLeft(right); setRight(left); }}><ArrowLeftRight aria-hidden="true" />Swap</button>
            <button type="button" className="wb-btn" onClick={() => { setLeft({ text: "" }); setRight({ text: "" }); setFail(""); setForce("auto"); setCsvKey(undefined); }}><RotateCcw aria-hidden="true" />Clear</button>
          </>
        }
      >
        <div className="diff-side" {...drop("a")}>
          <ToolInput value={left.text} onChange={(text) => setLeft({ text })} label={label(left, "Original")} placeholder="Paste the original, or drop a file here…" />
        </div>
        <div className="diff-side" {...drop("b")}>
          <ToolInput value={right.text} onChange={(text) => setRight({ text })} label={label(right, "Changed")} placeholder="Paste the changed version, or drop a file here…" />
        </div>
      </Workbench>

      {(result || fail) && (
        <Workbench
          layout="free"
          badge={false}
          status={result ? `Compared as ${result.label}${force === "auto" ? ", picked automatically" : ""}. Keys: n next change, p previous.` : undefined}
          bar={
            <>
              <label className="diff-pick">Compared as
                <select value={force} onChange={(e) => setForce(e.target.value as Mode | "auto")}>
                  {MODES.map(([v, t]) => <option key={v} value={v}>{v === "auto" && result ? `Auto: ${result.label}` : t}</option>)}
                </select>
              </label>
              {result?.mode === "csv" && (
                <label className="diff-pick">Match rows by
                  <select value={csvKey === null ? "" : result.csv?.key ?? ""} onChange={(e) => setCsvKey(e.target.value || null)}>
                    <option value="">Row order</option>
                    {csvCols.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
              )}
              <details className="diff-opts">
                <summary className="wb-btn">Options</summary>
                <div className="menu-pop">
                  {OPTS.map(([k, t]) => <Checkbox key={k} checked={opts[k]} onChange={(v) => setOpts({ ...opts, [k]: v })} label={t} />)}
                </div>
              </details>
              <span className="wb-sep" aria-hidden="true" />
              {s && total > 0 ? (
                <span className="diff-stats" role="status">
                  <span className="m">{s.changed} changed</span><span className="a">{s.added} added</span><span className="r">{s.removed} removed</span>{s.moved > 0 && <span>{s.moved} moved</span>}
                </span>
              ) : s ? <span className="chip" data-state="ready" role="status"><i className="dot" aria-hidden="true" />No differences</span> : null}
              {targets.length > 0 && (
                <span className="wb-group">
                  <button type="button" className="wb-btn" onClick={() => go(-1)} aria-label="Previous change"><ChevronUp aria-hidden="true" /></button>
                  <span className="diff-stats" style={{ color: "var(--dim)" }}>{cur + 1} / {targets.length}</span>
                  <button type="button" className="wb-btn" onClick={() => go(1)} aria-label="Next change"><ChevronDown aria-hidden="true" /></button>
                </span>
              )}
            </>
          }
        >
          {fail && <p className="diff-error" role="alert">{fail}</p>}
          {result?.error && <p className="diff-error" role="alert">{result.error}. Showing a line comparison instead.</p>}
          {result && (
            <>
              <div className="diff-tabs">
                <span role="tablist" aria-label="View">
                  {tabs.map(([v, t]) => (
                    <button key={v} type="button" role="tab" aria-selected={view === v} className="chip" onClick={() => { setView(v); setCur(0); }}>{t}</button>
                  ))}
                </span>
                <span className="diff-tabs-end">
                  {note && <span className="diff-note" role="status">{note}</span>}
                  {(result.mode === "lines" || result.mode === "prose") && (
                    <button type="button" className="wb-btn" onClick={() => copy(createTwoFilesPatch(left.file?.name ?? "original", right.file?.name ?? "changed", left.text, right.text), "Patch copied")}><Copy aria-hidden="true" />Copy patch</button>
                  )}
                  {result.changes && <button type="button" className="wb-btn" onClick={() => copy(JSON.stringify(result.changes, null, 2), "Change list copied")}><Copy aria-hidden="true" />Copy changes as JSON</button>}
                  <button type="button" className="wb-btn" onClick={download}><Download aria-hidden="true" />Report</button>
                </span>
              </div>

              {rowsView && (
                <div className={`diff${view === "unified" ? " diff-uni" : ""}`} aria-label={view === "split" ? "Differences, original on the left, changed on the right" : "Differences, unified"}>
                  {items.map((it) =>
                    "fold" in it ? (
                      <button key={`f${it.fold}`} type="button" className="diff-fold" onClick={() => setOpen(new Set(open).add(it.fold))}>
                        … {it.to - it.from} unchanged {result.mode === "prose" ? "sentences" : "lines"}
                      </button>
                    ) : view === "split" ? (
                      <div key={it.i} ref={ref(it.i)} className="diff-row" data-type={it.row.kind} data-current={isCur(it.i)}>
                        {rowCell(it.row, "a")}{rowCell(it.row, "b")}
                      </div>
                    ) : (
                      <div key={it.i} ref={ref(it.i)} className="diff-uni-group" data-current={isCur(it.i)}>
                        {it.row.kind === "same" ? (
                          <div className="diff-row" data-type="same"><div><span className="ln">{it.row.bNo}</span><span className="tx">{it.row.b}</span></div></div>
                        ) : (
                          <>{it.row.a !== undefined && uniLine(it.row, "a")}{it.row.b !== undefined && uniLine(it.row, "b")}</>
                        )}
                      </div>
                    ),
                  )}
                  {!items.length && <div className="pane-empty" style={{ height: 120 }}>Nothing to compare yet.</div>}
                </div>
              )}

              {view === "changes" && result.changes && (
                <div className="diff diff-list">
                  {result.changes.length === 0 && <p className="diff-none">Same data. Only formatting or key order differs.</p>}
                  {result.changes.map((c: TreeChange, i) => (
                    <div key={i} ref={ref(i)} className="diff-change" data-kind={c.kind} data-current={isCur(i)}>
                      <code className="diff-path">{c.path || "(root)"}</code>
                      <span className="diff-kind">{c.kind === "type" ? "type changed" : c.kind === "moved" ? `moved ${c.from! + 1} → ${c.to! + 1}` : c.kind}</span>
                      <span className="diff-vals">
                        {c.kind !== "added" && c.kind !== "moved" && <del>{c.segA ? <Segs segs={c.segA} /> : show(c.old)}</del>}
                        {(c.kind === "changed" || c.kind === "type") && <span aria-hidden="true"> → </span>}
                        {c.kind !== "removed" && c.kind !== "moved" && <ins>{c.segB ? <Segs segs={c.segB} /> : show(c.new)}</ins>}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {view === "table" && result.csv && (
                <div className="diff diff-table-wrap">
                  <table className="diff-table">
                    <thead>
                      <tr>
                        <th scope="col"><span className="sr-only">Change</span></th>
                        {result.csv.columns.map((c) => <th key={c.name} scope="col" data-status={c.status}>{c.name}{c.status !== "same" && <small> {c.status}</small>}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {result.csv.rows.map((r, i) => (
                        <tr key={i} ref={ref(i)} data-kind={r.kind} data-current={isCur(i)}>
                          <td className="diff-mark">{r.kind === "add" ? "+" : r.kind === "del" ? "−" : r.kind === "changed" ? "~" : ""}</td>
                          {result.csv!.columns.map((_, k) => (
                            <td key={k}>{r.cells?.[k] ? <><del><Segs segs={r.cells[k]!.a} /></del><br /><ins><Segs segs={r.cells[k]!.b} /></ins></> : (r.b ?? r.a)?.[k]}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Workbench>
      )}
    </>
  );
}
