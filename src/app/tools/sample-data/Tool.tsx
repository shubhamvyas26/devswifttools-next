"use client";

/** Sample Data Files: pick a dataset, a format and a size, and download a file of up to 10M rows. No schema to write. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Square } from "lucide-react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Workbench } from "@/components/tools/Workbench";
import { ToolActions } from "@/components/tools/ToolActions";
import { saveBlob, fmtBytes } from "@/components/tools/ToolBits";
import { useMock } from "@/lib/mock/useMock";
import { MAX_FILE_RECORDS } from "@/lib/mock/generate";
import { FORMAT, FORMATS, XLSX_MAX, type Format } from "@/lib/mock/formats";
import { loadSchemas, SCHEMAS_REPO, type SampleSchema } from "@/lib/mock/schemas";

const SIZES = [100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000];
const PREVIEW_ROWS = 10;
const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 1e6 ? `${x / 1e6}M` : x >= 1e3 ? `${x / 1e3}K` : String(x));
const secs = (s: number) => (s < 60 ? `${Math.ceil(s)} s` : `${Math.floor(s / 60)} min ${Math.ceil(s % 60)} s`);

type Picker = (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle>;
const picker = () => (typeof window !== "undefined" ? (window as unknown as { showSaveFilePicker?: Picker }).showSaveFilePicker : undefined);

export default function SampleDataPage() {
  const [schemas, setSchemas] = useState<SampleSchema[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [id, setId] = useState("");
  const [format, setFormat] = useState<Format>("csv");
  const [count, setCount] = useState(1_000);
  // one seed per visit, so the downloaded file starts with the rows shown in the preview
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const [canStream, setCanStream] = useState(false);
  const preview = useMock();
  const file = useMock();
  const started = useRef(0);
  const [saved, setSaved] = useState("");

  const load = () => {
    setLoadError("");
    loadSchemas()
      .then((s) => { setSchemas(s); setId((x) => x || s.find((t) => t.id === "user-basic")?.id || s[0]?.id || ""); })
      .catch((e) => setLoadError(`Couldn't load the datasets (${e.message}). Check your connection and try again.`));
  };
  useEffect(load, []);
  useEffect(() => setCanStream(!!picker()), []);

  const current = schemas?.find((t) => t.id === id);
  const groups = useMemo(() => {
    const m = new Map<string, SampleSchema[]>();
    for (const t of schemas ?? []) m.set(t.category, [...(m.get(t.category) ?? []), t]);
    return [...m];
  }, [schemas]);
  const max = format === "xlsx" ? XLSX_MAX : MAX_FILE_RECORDS;
  const rows = Math.min(count, max);
  const name = current ? `${current.id}-${short(rows).toLowerCase()}.${FORMAT[format].ext}` : "";
  const busy = file.progress !== null;

  // The preview is the first rows of the same file, in the same format (Excel shows as CSV).
  const runPreview = preview.run;
  useEffect(() => {
    if (current) runPreview(current.schema, PREVIEW_ROWS, format === "xlsx" ? "csv" : format, seed, { table: current.id.replace(/\W/g, "_") });
  }, [current, format, seed, runPreview]);

  const download = async () => {
    if (!current || busy) return;
    setSaved("");
    let handle: FileSystemFileHandle | undefined;
    const pick = picker();
    if (pick) {
      try {
        handle = await pick({ suggestedName: name, types: [{ description: FORMAT[format].label, accept: { [FORMAT[format].type]: [`.${FORMAT[format].ext}`] } }] });
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // closed the save dialog
      }
    }
    started.current = Date.now();
    file.run(current.schema, rows, format, seed, { file: handle, table: current.id.replace(/\W/g, "_") });
  };

  // In-memory runs end with a Blob to save; streamed runs are already on disk.
  const r = file.result;
  useEffect(() => {
    if (!r) return;
    if (r.blob) saveBlob(r.blob, name);
    setSaved(`${name} · ${fmtBytes(r.size)}`);
  }, [r]); // eslint-disable-line react-hooks/exhaustive-deps -- save once per result, with the name it was made for

  const p = file.progress ?? 0;
  const elapsed = (Date.now() - started.current) / 1000;
  const status = file.error ? `Error · ${file.error}`
    : busy ? `Writing · ${n(Math.round(p * rows))} of ${n(rows)} rows · ${fmtBytes(file.bytes)}${p > 0.02 && p < 1 ? ` · about ${secs((elapsed * (1 - p)) / p)} left` : ""}`
    : saved ? `Saved ${saved}`
    : current ? `${current.name} · ${n(rows)} rows · ${FORMAT[format].label}`
    : loadError ? "Datasets unavailable" : "Loading datasets…";

  const bar = (
    <ToolActions actions={[
      busy
        ? { label: "Cancel", onClick: file.cancel, icon: Square, variant: "secondary" }
        : { label: `Download ${FORMAT[format].label}`, onClick: download, icon: Download, variant: "primary", disabled: !current },
    ]} />
  );

  return (
    <>
      <ToolHeader title="Sample Data Files" description="Download a sample CSV, Excel, JSON, XML or SQL file with up to 10 million rows" />

      <Workbench bar={bar} status={status}>
        <div className="pane">
          <div className="pane-head"><b>File</b><span className="meta">{name}</span></div>
          <div className="pane-body"><div className="wb-body" style={{ display: "grid", gap: 20 }}>
            {loadError ? (
              <div className="problem" role="alert"><b>No datasets yet.</b><p>{loadError}</p><button type="button" className="wb-btn" onClick={load}>Try again</button></div>
            ) : (
              <label className="field">
                <span>Dataset</span>
                <select className="ctl" value={id} onChange={(e) => { setId(e.target.value); setSaved(""); }} disabled={!schemas || busy}>
                  {!schemas && <option>Loading…</option>}
                  {groups.map(([cat, list]) => (
                    <optgroup key={cat} label={cat}>{list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
                  ))}
                </select>
                {current && <small className="help">{current.description}. Missing one? <a href={SCHEMAS_REPO} target="_blank" rel="noreferrer">Add it on GitHub</a>.</small>}
              </label>
            )}
            <div className="field">
              <span>Format</span>
              <div className="wb-group">
                {FORMATS.map((f) => (
                  <button key={f.id} type="button" className="chip" aria-pressed={format === f.id} disabled={busy} onClick={() => { setFormat(f.id); setSaved(""); }}>{f.label}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <span>Rows</span>
              <div className="wb-group">
                {SIZES.map((s) => (
                  <button key={s} type="button" className="chip" aria-pressed={rows === s} disabled={busy || s > max} onClick={() => { setCount(s); setSaved(""); }}>{short(s)}</button>
                ))}
              </div>
              <input className="ctl" type="number" min={1} max={max} value={rows} aria-label="Exact number of rows" disabled={busy}
                onChange={(e) => { setCount(Math.max(1, Math.min(max, Math.floor(Number(e.target.value)) || 1))); setSaved(""); }} />
              {format === "xlsx" && <small className="help">Excel files go up to {n(XLSX_MAX)} rows. For more, download CSV: Excel opens it too, up to 1,048,576 rows.</small>}
              {!canStream && rows > 1_000_000 && <small className="help">This browser builds the file in memory before saving it. For files over a million rows, Chrome or Edge write straight to disk.</small>}
            </div>
            {busy && (
              <div className="mock-busy" role="status">
                <div className="mock-bar" aria-hidden="true"><i style={{ transform: `scaleX(${p})` }} /></div>
                <p><b>{n(Math.round(p * rows))}</b> of {n(rows)} rows</p>
              </div>
            )}
          </div></div>
        </div>
        <div className="pane">
          <div className="pane-head"><b>Preview</b><span className="meta">First {PREVIEW_ROWS} rows{format === "xlsx" ? ", shown as CSV" : ""}</span></div>
          <div className="pane-body">
            {preview.error ? <div className="problem" role="alert"><b>The preview didn&apos;t build.</b><p>{preview.error}</p></div>
              : preview.result?.text ? <pre style={{ margin: 0, padding: 16, fontFamily: "var(--mono)", fontSize: 13, lineHeight: 1.6, whiteSpace: "pre", overflow: "auto" }}>{preview.result.text}</pre>
              : <div className="pane-empty">{current ? "Building the preview…" : "Pick a dataset."}</div>}
          </div>
        </div>
      </Workbench>
    </>
  );
}
