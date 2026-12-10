"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Workbench } from "@/components/tools/Workbench";
import { PlaceholderSidebar } from "@/components/tools/PlaceholderSidebar";
import CodeEditor from "@/components/common/CodeEditor";
import { EditorPanel } from "@/components/formatters/EditorLayout";
import { useMockRun } from "@/components/tools/MockParts";
import { scanSchema } from "@/lib/mock/check";
import { DRAFT_KEY } from "@/lib/mock/schemas";

const defaultSchema = `{
  "id": "{{uuid}}",
  "firstName": "{{first_name}}",
  "lastName": "{{last_name}}",
  "email": "{{email}}",
  "phone": "{{phone}}",
  "age": "{{age}}",
  "address": {
    "street": "{{street_address}}",
    "city": "{{city}}",
    "zipCode": "{{zipcode}}",
    "country": "{{country}}"
  },
  "company": {
    "name": "{{company_name}}",
    "jobTitle": "{{job_title}}"
  },
  "createdAt": "{{timestamp}}",
  "isActive": true
}`;

export default function SchemaGeneratorPage() {
  const [schemaInput, setSchemaInput] = useState(defaultSchema);
  const view = useRef<EditorView | null>(null);
  const scan = useMemo(() => scanSchema(schemaInput), [schemaInput]);
  const run = useMockRun({ defaultCount: 10, fileName: "mock-data", getSchema: () => JSON.parse(schemaInput), ready: scan.ok });

  useEffect(() => {
    const draft = sessionStorage.getItem(DRAFT_KEY);
    if (draft) { sessionStorage.removeItem(DRAFT_KEY); setSchemaInput(draft); }
  }, []);

  // Clicking a placeholder puts it at the cursor: bare inside a string, quoted outside one.
  const insert = (token: string) => {
    const v = view.current;
    if (!v) return;
    const { from, to } = v.state.selection.main;
    const line = v.state.doc.lineAt(from);
    const quotes = (line.text.slice(0, from - line.from).match(/(?<!\\)"/g) ?? []).length;
    const text = quotes % 2 ? token : `"${token}"`;
    v.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } });
    v.focus();
  };

  const idle = scan.ok ? `Ready · ${scan.placeholders} placeholder${scan.placeholders === 1 ? "" : "s"}` : scan.error;

  return (
    <>
      <ToolHeader
        title="Schema-Based Mock Data Generator"
        description="Write a JSON shape with {{placeholder}} tokens and get realistic records back"
      />

      <Workbench
        layout="free"
        bar={run.bar}
        status={run.status ?? idle}
      >
        <div className="wb-split">
          <div className="wb-panes">
            <EditorPanel
              title="Schema"
              codeSnippet={<CodeEditor value={schemaInput} onChange={setSchemaInput} language="json" userLinter onView={(v) => { view.current = v; }} placeholder='{"name": "{{full_name}}", "email": "{{email}}"}' />}
            />
            <EditorPanel
              title="Generated data"
              showButtons={!!run.head}
              buttonsDiv={run.head}
              codeSnippet={run.body ?? (scan.ok
                ? <div className="pane-empty">Press Generate or ⌘↵ to build {scan.placeholders ? "records from this schema" : "records"}.</div>
                : <div className="problem" role="alert"><b>Fix the schema to generate.</b><p>{scan.error}</p></div>)}
            />
          </div>
          <aside aria-label="Placeholders">
            <PlaceholderSidebar onInsert={insert} />
          </aside>
        </div>
      </Workbench>

      <section className="tool-notes" aria-label="How to use">
        <h2>How it works</h2>
        <div className="notes">
          <div><h3>Write one record</h3><p>Any JSON object. Nested objects and arrays are kept as written, and each record gets fresh values.</p></div>
          <div><h3>Drop in tokens</h3><p>Click a placeholder to put it at the cursor, or type <code>{"{{placeholder}}"}</code> where data goes. A value that is only a token keeps its type, so <code>{"{{age}}"}</code> is a number. Add <code>|unique</code>, as in <code>{"{{city|unique}}"}</code>, to stop a value repeating.</p></div>
          <div><h3>Generate up to 100,000</h3><p>Ids, emails, usernames and phone numbers never repeat. Set a seed to get the same data again. Download as JSON, NDJSON or CSV.</p></div>
        </div>
      </section>
    </>
  );
}
