"use client";

/** Mock Data Generator: pick a sample schema from the public repo and generate up to 100,000 records. */

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PencilLine } from "lucide-react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Workbench } from "@/components/tools/Workbench";
import CodeEditor from "@/components/common/CodeEditor";
import { useMockRun } from "@/components/tools/MockParts";
import { DRAFT_KEY, loadSchemas, SCHEMAS_REPO, type SampleSchema } from "@/lib/mock/schemas";

const fieldCount = (v: unknown): number =>
  v && typeof v === "object" ? Object.values(v).reduce<number>((n, x) => n + (x && typeof x === "object" && !Array.isArray(x) ? fieldCount(x) : 1), 0) : 0;

export default function MockDataGeneratorPage() {
  const router = useRouter();
  const [schemas, setSchemas] = useState<SampleSchema[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [view, setView] = useState<"schema" | "data">("schema");
  const scrolled = useRef(false);

  const load = () => {
    setLoadError("");
    loadSchemas()
      .then((s) => { setSchemas(s); setSelectedId((id) => id || s.find((x) => x.id === "user-basic")?.id || s[0]?.id || ""); })
      .catch((e) => setLoadError(`Couldn't load the sample schemas (${e.message}). Check your connection and try again.`));
  };
  useEffect(load, []);

  const all = useMemo(() => schemas ?? [], [schemas]);
  const categories = useMemo(() => [...new Set(all.map((t) => t.category))], [all]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((t) => (category === "All" || t.category === category) && (!q || `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(q)));
  }, [all, query, category]);
  const current = all.find((t) => t.id === selectedId);
  const schemaText = useMemo(() => (current ? JSON.stringify(current.schema, null, 2) : ""), [current]);

  const run = useMockRun({ defaultCount: 10, fileName: current?.id ?? "mock-data", getSchema: () => current?.schema, ready: !!current });
  // Show the data as soon as a run starts; picking another schema goes back to its fields.
  useEffect(() => { if (run.busy || run.hasResult) setView("data"); }, [run.busy, run.hasResult]);
  const pick = (id: string) => { setSelectedId(id); setView("schema"); run.reset(); };

  const editInSchemaGenerator = () => {
    sessionStorage.setItem(DRAFT_KEY, schemaText);
    router.push("/tools/schema-generator");
  };

  return (
    <>
      <ToolHeader
        title="Mock Data Generator"
        description="Generate up to 100,000 realistic records from ready-made schemas"
      />

      <Workbench
        layout="free"
        bar={run.bar}
        status={run.status ?? (current ? `${current.name} · ${fieldCount(current.schema)} fields` : loadError ? "Schemas unavailable" : "Loading schemas…")}
      >
        <div className="wb-split mock-split">
          <aside aria-label="Schemas">
            <div className="pane-head"><b>Schemas</b><span className="meta">{schemas ? `${filtered.length} / ${all.length}` : ""}</span></div>
            {loadError ? (
              <div className="problem" role="alert"><b>No schemas yet.</b><p>{loadError}</p><button type="button" className="wb-btn" onClick={load}>Try again</button></div>
            ) : !schemas ? (
              <div className="pane-empty">Loading schemas…</div>
            ) : (
              <>
                <div className="mock-filter">
                  <input className="ctl" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search schemas…" aria-label="Search schemas" />
                  <select className="ctl" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Schema category">
                    <option value="All">All categories</option>
                    {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <ul className="tokens mock-list" aria-label="Schemas">
                  {filtered.length === 0 ? (
                    <li className="pane-empty">No schema matches. <a href={SCHEMAS_REPO} target="_blank" rel="noreferrer">Add one on GitHub</a>.</li>
                  ) : filtered.map((t, i) => (
                    <li key={t.id}>
                      {category === "All" && t.category !== filtered[i - 1]?.category && <h4>{t.category}</h4>}
                      <button type="button" aria-current={t.id === selectedId ? "true" : undefined} onClick={() => pick(t.id)} title={t.description}
                        ref={t.id === selectedId ? (el) => { if (el && !scrolled.current) { scrolled.current = true; const ul = el.closest("ul"); if (ul) ul.scrollTop += el.getBoundingClientRect().top - ul.getBoundingClientRect().top - ul.clientHeight / 2; } } : undefined}>
                        <span>{t.name}</span>
                        <small>{fieldCount(t.schema)} fields</small>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mock-contrib">Missing one? <a href={SCHEMAS_REPO} target="_blank" rel="noreferrer">Add a schema on GitHub</a></p>
              </>
            )}
          </aside>
          <div className="pane">
            <div className="pane-head">
              <span role="tablist" aria-label="View" className="mock-tabs">
                <button type="button" role="tab" className="chip" aria-selected={view === "schema"} onClick={() => setView("schema")}>Schema</button>
                <button type="button" role="tab" className="chip" aria-selected={view === "data"} onClick={() => setView("data")}>Data</button>
              </span>
              <span className="meta">
                {view === "schema" && current
                  ? <button type="button" className="wb-btn" onClick={editInSchemaGenerator}><PencilLine aria-hidden="true" />Edit in Schema Generator</button>
                  : run.head}
              </span>
            </div>
            <div className="pane-body">
              {view === "schema"
                ? current
                  ? <><p className="mock-desc">{current.description}</p><CodeEditor value={schemaText} onChange={() => {}} language="json" readOnly /></>
                  : <div className="pane-empty">Pick a schema on the left.</div>
                : run.body ?? <div className="pane-empty">Press Generate or ⌘↵ to build records from {current ? current.name : "the schema"}.</div>}
            </div>
          </div>
        </div>
      </Workbench>
    </>
  );
}
