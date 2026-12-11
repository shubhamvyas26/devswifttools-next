"use client";

/**
 * FormatterView: the one render shared by the JSON, JSON5, XML, YAML, SQL and HTML formatters.
 * Each formatter keeps its own state and handlers; this draws them in the Workbench.
 */

import { useState } from "react";
import CodeEditor from "@/components/common/CodeEditor";
import Checkbox from "@/components/common/Checkbox";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Workbench, bytes } from "@/components/tools/Workbench";
import { CopyButton, EditorPanel } from "./EditorLayout";
import AdditionalInfo from "./AdditionalInfo";
import type { AdditionalInfoItem } from "./additionalInfoData";

type Lang = "json" | "json5" | "xml" | "yaml" | "sql" | "html";

interface FormatterViewProps {
  title: string;
  description: string;
  language: Lang;
  /** shown in state chip and errors, e.g. "JSON" */
  label: string;
  input: string;
  setInput: (v: string) => void;
  output: string;
  error: string;
  autoFormat: boolean;
  setAutoFormat: (v: boolean) => void;
  smart?: boolean;
  setSmart?: (v: boolean) => void;
  indent: number;
  setIndent: (v: number) => void;
  onFormat: () => void;
  onMinify: () => void;
  onSort?: (desc: boolean) => void;
  onValidate?: () => void;
  onClear: () => void;
  onSample: () => void;
  onDownload: () => void;
  info: AdditionalInfoItem[];
}

type View = "pretty" | "min" | "asc" | "desc";

export function FormatterView(p: FormatterViewProps) {
  const [view, setView] = useState<View>("pretty");
  const editorLang = p.language === "json5" ? "json" : p.language;

  const views: { id: View; label: string; run: () => void }[] = [
    { id: "pretty", label: "Formatted", run: p.onFormat },
    { id: "min", label: "Minified", run: p.onMinify },
    ...(p.onSort ? [
      { id: "asc" as View, label: "Keys A→Z", run: () => p.onSort!(false) },
      { id: "desc" as View, label: "Keys Z→A", run: () => p.onSort!(true) },
    ] : []),
  ];

  const state = p.error ? "error" : p.output ? "ready" : "empty";
  const stateLabel = p.error ? `Invalid ${p.label}` : p.output ? `Valid ${p.label}` : "Waiting for input";
  const setIndent = (n: number) => p.setIndent(Math.max(0, Math.min(8, n)));

  return (
    <>
      <ToolHeader title={p.title} description={p.description} />

      <Workbench
        bar={
          <>
            <span className="chip" data-state={state} role="status"><i className="dot" aria-hidden="true" />{stateLabel}</span>
            <span className="wb-sep" aria-hidden="true" />
            <Checkbox checked={p.autoFormat} onChange={p.setAutoFormat} label="Auto" />
            {p.setSmart && <Checkbox checked={!!p.smart} onChange={p.setSmart} label="Smart" />}
            {!p.autoFormat && p.onValidate && <button type="button" className="wb-btn primary" onClick={p.onValidate}>Validate</button>}
            {!p.autoFormat && !p.onValidate && <button type="button" className="wb-btn primary" onClick={p.onFormat}>Format</button>}
            <button type="button" className="wb-btn ghost" onClick={() => { p.onClear(); setView("pretty"); }} disabled={!p.input}>Clear</button>
          </>
        }
        status={`${bytes(p.input)} in${p.output ? ` · ${bytes(p.output)} out` : ""}${p.error ? ` · not valid ${p.label}` : ""}`}
      >
        <EditorPanel
          title="Input"
          showButtons={!!p.input}
          buttonsDiv={<span>{bytes(p.input)}</span>}
          tools={<>
            <span className="chip stepper" title="Indent spaces">
              Indent
              <button type="button" className="step" aria-label="Less indent" onClick={() => setIndent(p.indent - 1)}>−</button>
              <input type="number" min={0} max={8} value={p.indent} aria-label="Indent spaces" onChange={e => setIndent(Number(e.target.value) || 0)} />
              <button type="button" className="step" aria-label="More indent" onClick={() => setIndent(p.indent + 1)}>+</button>
            </span>
            {p.onSample && <button type="button" className="wb-btn ghost" onClick={p.onSample}>Load sample</button>}
          </>}
          codeSnippet={<CodeEditor value={p.input} onChange={p.setInput} language={editorLang} placeholder={`Paste ${p.label} here, or load a sample`} />}
        />
        <div className="pane">
          <div className="pane-head" role="tablist" aria-label="Output view">
            {views.map(v => (
              <button
                key={v.id}
                type="button"
                role="tab"
                className="v"
                aria-selected={view === v.id}
                onClick={() => { setView(v.id); v.run(); }}
                disabled={!p.input}
              >{v.label}</button>
            ))}
            <span className="meta">
              <CopyButton text={p.output} />
              <button type="button" className="wb-btn" onClick={p.onDownload} disabled={!p.output}>Download</button>
            </span>
          </div>
          <div className="pane-body">
            {p.error ? (
              <div className="problem" role="alert">
                <b>This doesn&apos;t parse as {p.label}.</b>
                <p>{p.error}</p>
              </div>
            ) : !p.output ? (
              <div className="pane-empty">The formatted result appears here as soon as the input parses.</div>
            ) : null}
            <CodeEditor hide={!!p.error || !p.output} value={p.output} language={editorLang} readOnly onChange={() => {}} />
          </div>
        </div>
      </Workbench>

      <AdditionalInfo items={p.info} />
    </>
  );
}
