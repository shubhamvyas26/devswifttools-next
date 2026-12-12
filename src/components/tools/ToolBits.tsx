"use client";
/* eslint-disable @next/next/no-img-element -- results are blob: URLs, which next/image cannot optimise */

/** Building blocks for registry tools: typed option fields, the output pane (code / preview / download), file drop and results. */

import { useEffect, useMemo, useRef, useState } from "react";
import type { Arg, FileOut } from "@/lib/tools/types";
import { takeHandoff, accepts } from "@/lib/tools/handoff";
import { recordFile } from "@/lib/usage";
import { CopyButton } from "../formatters/EditorLayout";
import { ColumnPicker } from "./table/ColumnPicker";
import dynamic from "next/dynamic";
import type { Language } from "@/components/common/CodeEditor";

// the formatters' editor, loaded only on tools whose output is code
const CodeEditor = dynamic(() => import("@/components/common/CodeEditor"), { ssr: false });
const noop = () => {};

/** The editor language for an output, from its file name or label, else a sniff of the text; undefined keeps plain text. */
export function outLang(label: string, file = "", value = ""): Language | undefined {
  const k = `${file} ${label}`.toLowerCase();
  if (/json/.test(k)) return "json";
  if (/\bya?ml\b|\.ya?ml\b|compose/.test(k)) return "yaml";
  if (/html/.test(k)) return "html";
  if (/xml|svg/.test(k)) return "xml";
  if (/\bsql\b/.test(k)) return "sql";
  if (/markdown|\.md\b/.test(k)) return "markdown";
  if (/\bcss\b|styles/.test(k)) return "css";
  const v = value.trimStart();
  if (/^[[{]/.test(v) && v.length < 2e6) try { JSON.parse(v); return "json"; } catch { /* not JSON */ }
  if (v.startsWith("<svg") || v.startsWith("<?xml")) return "xml";
  return undefined;
}

/** A read-only result: the formatters' highlighted editor when it is code, a plain text box otherwise. */
export function CodeOut({ value, label, file }: { value: string; label: string; file?: string }) {
  const lang = useMemo(() => outLang(label, file, value), [label, file, value]);
  return lang
    ? <div className="fresh pane-code" role="region" aria-label={label}><CodeEditor value={value} language={lang} readOnly onChange={noop} /></div>
    : <textarea key="out" className="fresh" value={value} readOnly aria-label={label} spellCheck={false} />;
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`);

/** One option control. Values are always strings so every tool reads its options the same way. */
export function ArgField({ arg: [label, , kind = "text"], value, onChange, id, inBar, columns }: { arg: Arg; value: string; onChange: (v: string) => void; id: string; inBar?: boolean; columns?: string[] }) {
  const cls = `ctl${inBar ? " bar-field" : ""}`;
  let control: React.ReactNode;
  if ((kind === "columns" || kind === "column") && columns?.length) {
    control = <ColumnPicker id={id} label={label} value={value} onChange={onChange} columns={columns} single={kind === "column"} />;
  } else if (kind.startsWith("select:")) {
    control = (
      <select id={id} className={cls} value={value} onChange={(e) => onChange(e.target.value)}>
        {kind.slice(7).split("|").map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (kind.startsWith("range:")) {
    const [min, max, step = "1"] = kind.slice(6).split(":");
    control = (
      <span className="range">
        <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(e.target.value)} />
        <output htmlFor={id}>{value}</output>
      </span>
    );
  } else if (kind === "check") {
    control = <input id={id} type="checkbox" className="chk" checked={value === "1"} onChange={(e) => onChange(e.target.checked ? "1" : "")} />;
  } else if (kind === "color") {
    control = (
      <span className="color-field">
        <input id={id} type="color" value={/^#[\da-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <input className={cls} value={value} spellCheck={false} onChange={(e) => onChange(e.target.value)} aria-label={`${label} (hex)`} size={8} />
      </span>
    );
  } else if (kind === "textarea") {
    control = <textarea id={id} className="ctl area" rows={4} value={value} spellCheck={false} onChange={(e) => onChange(e.target.value)} />;
  } else {
    control = (
      <input
        id={id}
        className={cls}
        type={kind === "number" ? "number" : "text"}
        inputMode={kind === "number" ? "decimal" : undefined}
        value={value}
        spellCheck={false}
        autoComplete="off"
        size={inBar ? Math.max(4, Math.min(28, value.length + 2)) : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  if (inBar) return <span className="bar-arg"><label htmlFor={id} className="wb-label">{label}</label>{control}</span>;
  return <label className="field" htmlFor={id}><span>{label}</span>{control}</label>;
}

/** All options as one form pane (calculators, generators with many settings). */
export function FormPane({ args, values, set, title = "Options", children, columns }: { args: Arg[]; values: string[]; set: (i: number, v: string) => void; title?: string; children?: React.ReactNode; columns?: string[] }) {
  return (
    <div className="pane">
      <div className="pane-head"><b>{title}</b></div>
      <div className="pane-body"><div className="fields form-pad">
        {args.map((a, i) => <ArgField key={a[0]} arg={a} id={`arg-${i}`} value={values[i]} onChange={(v) => set(i, v)} columns={columns} />)}
        {children}
      </div></div>
    </div>
  );
}

/** Rasterise an SVG string to PNG at the given width (height follows the SVG's aspect ratio); a negative width means the SVG's own size. */
export async function svgToPng(svg: string, w: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ratio = img.naturalHeight && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1;
    const width = w < 0 ? img.naturalWidth || 1024 : w;
    const c = Object.assign(document.createElement("canvas"), { width, height: Math.round(width * ratio) });
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("PNG export failed"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Output with an optional preview frame and file download. Preview frames are sandboxed: no same-origin access, scripts only when asked. */
export function OutputPane({ value, label, placeholder, preview, scripts, download, png }: { value: string; label: string; placeholder: string; preview?: string; scripts?: boolean; download?: [string, string]; png?: number }) {
  const [view, setView] = useState<"preview" | "code">("preview");
  const showPreview = preview !== undefined && view === "preview";
  return (
    <div className="pane">
      <div className="pane-head">
        {preview !== undefined ? (
          <span role="tablist" aria-label="Output view" style={{ display: "contents" }}>
            <button type="button" role="tab" className="v" aria-selected={view === "preview"} onClick={() => setView("preview")}>Preview</button>
            <button type="button" role="tab" className="v" aria-selected={view === "code"} onClick={() => setView("code")}>{label}</button>
          </span>
        ) : <b>{label}</b>}
        <span className="meta">
          {png && <button type="button" className="wb-btn" disabled={!value.trim().startsWith("<svg")} onClick={async () => saveBlob(await svgToPng(value, png), (download?.[0] ?? "image.svg").replace(/\.\w+$/, "") + ".png")}>PNG</button>}
          {download && <button type="button" className="wb-btn" disabled={!value} onClick={() => saveBlob(new Blob(download[1] === 'text/csv' ? ['\uFEFF', value] : [value], { type: download[1] }), download[0])}>{png ? "SVG" : "Download"}</button>}
          <CopyButton text={value} />
        </span>
      </div>
      <div className="pane-body">
        {showPreview && value ? (
          <iframe className="preview-frame" title={`${label} preview`} sandbox={scripts ? "allow-scripts allow-modals" : ""} srcDoc={preview} />
        ) : value ? (
          <CodeOut value={value} label={label} file={download?.[0]} />
        ) : (
          <div className="pane-empty">{placeholder}</div>
        )}
      </div>
    </div>
  );
}

/** Files inside dropped folders, with their folder path kept in webkitRelativePath (as the folder picker does). */
async function walk(items: DataTransferItemList): Promise<File[]> {
  const out: File[] = [];
  const visit = async (e: FileSystemEntry): Promise<void> => {
    if (e.isFile) {
      const f = await new Promise<File>((ok, no) => (e as FileSystemFileEntry).file(ok, no));
      out.push(Object.defineProperty(f, "webkitRelativePath", { value: e.fullPath.replace(/^\//, "") }));
    } else if (e.isDirectory) {
      const r = (e as FileSystemDirectoryEntry).createReader();
      // readEntries returns at most ~100 entries per call
      for (let batch = await new Promise<FileSystemEntry[]>((ok, no) => r.readEntries(ok, no)); batch.length; batch = await new Promise<FileSystemEntry[]>((ok, no) => r.readEntries(ok, no))) {
        for (const c of batch) await visit(c);
      }
    }
  };
  for (const e of Array.from(items).map((i) => i.webkitGetAsEntry()).filter((e): e is FileSystemEntry => !!e)) await visit(e);
  return out;
}

const inTextField = (el: Element | null) => !!el?.closest?.("input, textarea, select, [contenteditable=true], .cm-editor");

/**
 * Drop zone + file list. directory: also take folders (picker and drop).
 * compact: once files are in, only their names and an Add/Replace button that opens a drop dialog; the results get the room.
 * global: the whole page takes dropped files, and pasted images when no text field has focus.
 */
export function FileDrop({ files, setFiles, accept, multiple, hint, directory, compact, global }: { files: File[]; setFiles: (f: File[]) => void; accept: string; multiple?: boolean; hint?: string; directory?: boolean; compact?: boolean; global?: boolean }) {
  const [over, setOver] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  // files dropped on the landing page arrive here; empty (and a no-op) on a normal visit
  useEffect(() => { let live = true; void takeHandoff(accept, multiple).then((got) => { if (live && got.length) setFiles(got); }); return () => { live = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const add = (list: FileList | File[] | null) => {
    if (!list?.length) return;
    const picked = Array.from(list);
    setFiles(multiple ? [...files, ...picked] : picked.slice(0, 1));
    dlg.current?.close();
  };
  const addRef = useRef(add);
  addRef.current = add;
  // the sidebar's Recent names the file last opened here
  useEffect(() => { recordFile(location.pathname, files); }, [files]);
  useEffect(() => {
    if (!global) return;
    // a file dropped outside the zone would otherwise make the browser open it and lose the work
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); };
    // only files this tool takes: a stray screenshot pasted on a PDF tool must not replace the PDF
    const fit = (list: FileList | File[]) => Array.from(list).filter((f) => accepts(accept, f));
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.files.length || e.defaultPrevented) return;
      e.preventDefault();
      if (directory) walk(e.dataTransfer.items).then((got) => { const ok = fit(got); if (ok.length) addRef.current(ok); });
      else { const ok = fit(e.dataTransfer.files); if (ok.length) addRef.current(ok); }
    };
    const paste = (e: ClipboardEvent) => {
      if (!e.clipboardData?.files.length || inTextField(document.activeElement)) return;
      const ok = fit(e.clipboardData.files);
      if (ok.length) { e.preventDefault(); addRef.current(ok); }
    };
    document.addEventListener("dragover", over); document.addEventListener("drop", drop); document.addEventListener("paste", paste);
    return () => { document.removeEventListener("dragover", over); document.removeEventListener("drop", drop); document.removeEventListener("paste", paste); };
  }, [global, accept, directory]);
  const input = <input type="file" accept={accept} multiple={multiple} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />;
  const folder = directory && <label className="wb-btn">Choose a folder<input type="file" {...{ webkitdirectory: "" }} onChange={(e) => { add(e.target.files); e.target.value = ""; }} /></label>;
  const onDrop = (e: React.DragEvent) => { e.preventDefault(); setOver(false); if (directory) walk(e.dataTransfer.items).then(add); else add(e.dataTransfer.files); };
  const zone = (
    <label className="drop-empty">
      <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0-4 4m4-4 4 4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <b>Drop {multiple ? "files" : "a file"} here</b>
      <span className="wb-btn primary">Choose {multiple ? "files" : "a file"}</span>
      <span>{global ? "or paste with ⌘V. " : ""}{hint ?? accept.replace(/,/g, ", ")}. Opened in this tab, never uploaded.</span>
      {input}
    </label>
  );
  if (compact && files.length) return (
    <div className="drop-bar" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <ul className="file-chips" aria-label={multiple ? "Files" : "File"}>
        {files.map((f, i) => (
          <li key={`${f.name}-${i}`}>
            <b title={f.name}>{f.name}</b><span>{fmtBytes(f.size)}</span>
            {multiple && <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>}
          </li>
        ))}
      </ul>
      <button type="button" className="wb-btn" onClick={() => dlg.current?.showModal()}>{multiple ? "Add files" : "Replace file"}</button>
      <button type="button" className="wb-btn ghost" onClick={() => setFiles([])}>Clear</button>
      <dialog ref={dlg} className="drop-dlg" aria-label={multiple ? "Add files" : "Replace the file"} onClick={(e) => { if (e.target === e.currentTarget) dlg.current?.close(); }}>
        <div className={`drop${over ? " over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
          {zone}
          {folder && <div className="drop-actions">{folder}</div>}
        </div>
        <form method="dialog"><button className="wb-btn ghost drop-dlg-x" aria-label="Close">✕</button></form>
      </dialog>
    </div>
  );
  return (
    <div
      className={`drop${over ? " over" : ""}${files.length ? " has" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      {files.length ? (
        <>
          <ul className="file-list">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <b title={f.name}>{f.name}</b><span>{fmtBytes(f.size)}</span>
                {multiple && i > 0 && <button type="button" className="wb-btn ghost" aria-label={`Move ${f.name} up`} onClick={() => { const n = [...files]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setFiles(n); }}>↑</button>}
                <button type="button" className="wb-btn ghost" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ul>
          <div className="drop-actions">
            <label className="wb-btn">{multiple ? "Add files" : "Replace file"}{input}</label>
            {folder}
            <button type="button" className="wb-btn ghost" onClick={() => setFiles([])}>Clear</button>
          </div>
        </>
      ) : zone}
      {!files.length && folder && <div className="drop-actions">{folder}</div>}
    </div>
  );
}

/** Results of a file tool: previews by type, per-file download, and a ZIP of everything. */
export function FileResults({ files, text, busy, err, sources, head }: { files: FileOut[]; text?: string; busy: boolean; err?: string; sources?: File[]; head?: React.ReactNode }) {
  const compare = files.length === 1 && !text && sources?.length === 1 && sources[0].type.startsWith("image/") && files[0].blob.type.startsWith("image/");
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f.blob)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const zip = async () => {
    const { zipSync } = await import("fflate");
    const used = new Map<string, number>();
    const entries: Record<string, Uint8Array> = {};
    for (const f of files) {
      const n = used.get(f.name) ?? 0;
      used.set(f.name, n + 1);
      entries[n ? f.name.replace(/(\.[^.]+)?$/, `-${n}$1`) : f.name] = new Uint8Array(await f.blob.arrayBuffer());
    }
    saveBlob(new Blob([zipSync(entries, { level: 0 }) as BlobPart], { type: "application/zip" }), "devswifttools-files.zip");
  };
  return (
    <div className="pane">
      <div className="pane-head">
        {head ?? <b>Result</b>}
        <span className="meta">
          {text && <CopyButton text={text} />}
          {files.length > 1 && <button type="button" className="wb-btn primary" onClick={zip}>Download all (.zip)</button>}
        </span>
      </div>
      <div className="pane-body">
        {err ? <div className="pane-empty problem"><p>{err}</p></div>
          : busy && !files.length && !text ? <div className="pane-empty">Working…</div>
          : !files.length && !text ? <div className="pane-empty">Results appear here. Everything runs in this tab.</div>
          : compare ? <Compare before={sources![0]} after={files[0]} />
          : (
            <div className="results">
              {text && <pre className="result-text">{text}</pre>}
              {files.map((f, i) => {
                const t = f.blob.type;
                return (
                  <figure key={i} className="result">
                    {t.startsWith("image/") ? <img src={urls[i]} alt={f.name} />
                      : t.startsWith("audio/") ? <audio controls src={urls[i]} />
                      : t.startsWith("video/") ? <video controls src={urls[i]} />
                      : t === "application/pdf" ? <iframe title={f.name} src={urls[i]} />
                      : null}
                    <figcaption>
                      <span><b title={f.name}>{f.name}</b><small>{fmtBytes(f.blob.size)}{f.note ? ` · ${f.note}` : ""}</small></span>
                      <button type="button" className="wb-btn" onClick={() => saveBlob(f.blob, f.name)}>Download</button>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
      </div>
    </div>
  );
}

const kindOf = (b: Blob) => (b.type.split("/")[1] ?? "file").replace(/^(svg\+xml|x-icon)$/, (m) => (m === "x-icon" ? "ico" : "svg")).toUpperCase();

/** Before and after on one stage: drag the divider (or use ←/→) to compare; nothing re-runs while you look. */
export function Compare({ before, after }: { before: Blob; after: FileOut }) {
  const a = useMemo(() => URL.createObjectURL(before), [before]);
  const b = useMemo(() => URL.createObjectURL(after.blob), [after.blob]);
  useEffect(() => () => URL.revokeObjectURL(a), [a]);
  useEffect(() => () => URL.revokeObjectURL(b), [b]);
  const stage = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(50);
  const at = (clientX: number) => { const r = stage.current!.getBoundingClientRect(); setX(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100))); };
  return (
    <div className="compare">
      <div className="compare-stage" ref={stage} style={{ "--x": `${x}%` } as React.CSSProperties}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); at(e.clientX); }}
        onPointerMove={(e) => { if (e.buttons) at(e.clientX); }}>
        <img src={a} alt="Original" draggable={false} />
        <img src={b} alt={after.name} draggable={false} className="after" />
        <div className="compare-handle" role="slider" tabIndex={0} aria-label="Compare original and result" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x)}
          onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setX((v) => Math.min(100, Math.max(0, v + (e.key === "ArrowLeft" ? -2 : 2)))); } }} />
        <span className="compare-tag l">Original · {kindOf(before)} {fmtBytes(before.size)}</span>
        <span className="compare-tag r">{kindOf(after.blob)} · {fmtBytes(after.blob.size)}</span>
        <button type="button" className="wb-btn compare-full" aria-label="Full screen" title="Full screen" onPointerDown={(e) => e.stopPropagation()}
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())}>⤢</button>
      </div>
      <div className="compare-foot">
        <span><b title={after.name}>{after.name}</b>{after.note && <small>{after.note}</small>}</span>
        <button type="button" className="wb-btn primary" onClick={() => saveBlob(after.blob, after.name)}>Download</button>
      </div>
    </div>
  );
}

/** Original, output and the difference, large enough to read at a glance. */
export function Stat3({ before, after }: { before: number; after: number }) {
  const pct = before ? Math.round((1 - after / before) * 100) : 0;
  const grew = pct < 0;
  return (
    <dl className="stat3">
      <div><dt>Original</dt><dd>{fmtBytes(before)}</dd></div>
      <div><dt>Output</dt><dd>{fmtBytes(after)}</dd></div>
      <div data-grew={grew || undefined}><dt>{grew ? "Grew" : "Saved"}</dt><dd>{Math.abs(pct)}%</dd></div>
    </dl>
  );
}
