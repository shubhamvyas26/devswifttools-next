"use client";

import { useEffect, useRef, useState } from "react";
import { Wand2, Square, Download } from "lucide-react";
import CodeEditor from "@/components/common/CodeEditor";
import { ToolActions } from "@/components/tools/ToolActions";
import { saveBlob } from "@/components/tools/ToolBits";
import { CopyButton } from "@/components/docs/CopyButton";
import { MAX_RECORDS } from "@/lib/mock/generate";
import { useMock, type Format } from "@/lib/mock/useMock";
import { FORMAT, FORMATS } from "@/lib/mock/formats";

const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const n = (x: number) => x.toLocaleString("en-US");

/**
 * Shared by the Schema Generator and Mock Data Generator: records, format and seed chips,
 * Generate / Cancel (also ⌘↵), the progress view, the preview, and Download + Copy for the output header.
 * getSchema throws to report a problem; ready=false disables Generate.
 */
export function useMockRun({ defaultCount, fileName, getSchema, ready }: { defaultCount: number; fileName: string; getSchema: () => unknown; ready: boolean }) {
  const m = useMock();
  const [count, setCount] = useState(defaultCount);
  const [format, setFormat] = useState<Format>("json");
  const [seed, setSeed] = useState("");
  const busy = m.progress !== null;

  const generate = () => {
    if (!ready || busy) return;
    try { m.run(getSchema(), count, format, seed.trim() ? Number(seed) : undefined); }
    catch (e) { m.fail((e as Error).message); }
  };
  const latest = useRef(generate);
  latest.current = generate;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); latest.current(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const bar = (
    <>
      <label className="chip">
        Records
        <input type="number" min={1} max={MAX_RECORDS} value={count} aria-label="Number of records" style={{ width: 72 }}
          onChange={(e) => setCount(Math.max(1, Math.min(MAX_RECORDS, Math.floor(Number(e.target.value)) || 1)))} />
      </label>
      <label className="chip">
        Format
        <select value={format} aria-label="Download format" onChange={(e) => { setFormat(e.target.value as Format); m.clear(); }}>
          {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      </label>
      <label className="chip" title="The same seed and schema give the same data">
        Seed
        <input inputMode="numeric" placeholder="random" value={seed} aria-label="Seed" style={{ width: 72 }}
          onChange={(e) => setSeed(e.target.value.replace(/\D/g, "").slice(0, 9))} />
      </label>
      <ToolActions actions={[
        busy
          ? { label: "Cancel", onClick: m.cancel, icon: Square, variant: "secondary" }
          : { label: "Generate", onClick: generate, icon: Wand2, variant: "primary", disabled: !ready },
      ]} />
      <kbd className="mock-kbd" aria-hidden="true">⌘↵</kbd>
    </>
  );

  const r = m.result;
  const status = m.error ? `Error · ${m.error}`
    : busy ? `Generating · ${n(Math.round((m.progress ?? 0) * count))} of ${n(count)}`
    : r ? `${n(r.count)} record${r.count > 1 ? "s" : ""} · ${fmtBytes(r.size)} ${FORMAT[r.format].label}`
    : null;

  const body = m.error ? (
    <div className="problem" role="alert"><b>The schema didn&apos;t generate.</b><p>{m.error}</p></div>
  ) : busy ? (
    <div className="mock-busy" role="status">
      <div className="mock-bar" aria-hidden="true"><i style={{ transform: `scaleX(${m.progress ?? 0})` }} /></div>
      <p><b>{n(Math.round((m.progress ?? 0) * count))}</b> of {n(count)} records</p>
      <button type="button" className="wb-btn" onClick={m.cancel}>Cancel</button>
    </div>
  ) : r ? (
    <CodeEditor value={JSON.stringify(r.preview, null, 2)} onChange={() => {}} language="json" readOnly />
  ) : null;

  const head = r && !busy ? (
    <>
      {r.count > r.preview.length && <span className="mock-note">First {n(r.preview.length)} of {n(r.count)}</span>}
      <button type="button" className="wb-btn" onClick={() => r.blob && saveBlob(r.blob, `${fileName}.${FORMAT[r.format].ext}`)}>
        <Download aria-hidden="true" />{FORMAT[r.format].label} · {fmtBytes(r.size)}
      </button>
      {r.text !== null && <CopyButton text={r.text} />}
    </>
  ) : null;

  return { bar, status, body, head, busy, hasResult: !!r, reset: m.clear };
}
