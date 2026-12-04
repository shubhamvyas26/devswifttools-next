"use client";

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Workbench } from "@/components/tools/Workbench";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { PlaceholderSidebar } from "@/components/tools/PlaceholderSidebar";
import { Wand2, RotateCcw, Copy, Check, Download } from "lucide-react";
import {
  generateFromSchema,
  isValidJSON,
} from "@/lib/generators/schemaGenerator";
import CodeEditor from "@/components/common/CodeEditor";
import { EditorPanel } from "@/components/formatters/EditorLayout";

const defaultSchema = `{
  "users": [
    {
      "id": "{{uuid}}",
      "firstName": "{{first_name}}",
      "lastName": "{{last_name}}",
      "email": "{{email}}",
      "phone": "{{phone_number}}",
      "avatar": "{{avatar_url}}",
      "address": {
        "street": "{{street_address}}",
        "city": "{{city}}",
        "state": "{{state}}",
        "zipCode": "{{zip_code}}",
        "country": "{{country}}"
      },
      "company": {
        "name": "{{company_name}}",
        "jobTitle": "{{job_title}}",
        "department": "{{department}}"
      },
      "account": {
        "username": "{{username}}",
        "createdAt": "{{iso_timestamp}}",
        "lastLogin": "{{iso_timestamp}}",
        "isActive": true
      }
    }
  ]
}`;

export default function SchemaGeneratorPage() {
  const [schemaInput, setSchemaInput] = useState(defaultSchema);
  const [generatedOutput, setGeneratedOutput] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [count, setCount] = useState(1);

  const handleCount = (value) => {
    if (value > 50) {
      setCount(50);
      return;
    }

    setCount(value);
  };

  const handleGenerate = () => {
    setError("");
    setGeneratedOutput("");

    // Validate JSON
    if (!isValidJSON(schemaInput)) {
      setError("Invalid JSON schema. Please check your syntax.");
      return;
    }

    try {
      const schema = JSON.parse(schemaInput);
      const output: any[] = [];
      for (let i = 1; i <= count; i++) {
        const generated = generateFromSchema(schema);
        output.push(generated);
      }

      setGeneratedOutput(JSON.stringify(output, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate data");
    }
  };

  const handleReset = () => {
    setSchemaInput(defaultSchema);
    setGeneratedOutput("");
    setError("");
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!generatedOutput) return;

    try {
      await navigator.clipboard.writeText(generatedOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleDownload = () => {
    if (!generatedOutput) return;

    const blob = new Blob([generatedOutput], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "generated-mock-data.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const actions: ToolAction[] = [
    {
      label: "Generate",
      onClick: handleGenerate,
      icon: Wand2,
      variant: "primary",
      disabled: !schemaInput.trim(),
    },
    {
      label: copied ? "Copied!" : "Copy",
      onClick: handleCopy,
      icon: copied ? Check : Copy,
      variant: "secondary",
      disabled: !generatedOutput,
    },
    {
      label: "Download",
      onClick: handleDownload,
      icon: Download,
      variant: "secondary",
      disabled: !generatedOutput,
    },
    {
      label: "Reset",
      onClick: handleReset,
      icon: RotateCcw,
      variant: "secondary",
    },
  ];

  return (
    <>
      <ToolHeader
        title="Schema-Based Mock Data Generator"
        description="Write a JSON shape with {{placeholder}} tokens and get realistic records back"
      />

      <Workbench
        layout="free"
        bar={
          <>
            <label className="chip">
              Records
              <input type="number" min={1} max={50} value={count} aria-label="Number of records" onChange={(e) => handleCount(Number(e.target.value) || 1)} />
            </label>
            <ToolActions actions={actions} />
          </>
        }
        status={error ? `Schema error · ${error}` : generatedOutput ? `${count} record${count > 1 ? "s" : ""} generated` : "Ready"}
      >
        <div className="wb-split">
          <div className="wb-panes">
            <EditorPanel
              title="Schema"
              codeSnippet={<CodeEditor value={schemaInput} onChange={setSchemaInput} language="json" placeholder='{"name": "{{full_name}}", "email": "{{email}}"}' />}
            />
            <EditorPanel
              title="Generated data"
              showCopy={!!generatedOutput}
              output={generatedOutput}
              codeSnippet={
                error ? (
                  <div className="problem" role="alert"><b>The schema didn&apos;t generate.</b><p>{error}</p></div>
                ) : generatedOutput ? (
                  <CodeEditor value={generatedOutput} onChange={() => {}} language="json" readOnly={true} />
                ) : (
                  <div className="pane-empty">Generate to see records built from the schema.</div>
                )
              }
            />
          </div>
          <aside aria-label="Placeholders">
            <PlaceholderSidebar />
          </aside>
        </div>
      </Workbench>

      <section className="tool-notes" aria-label="How to use">
        <h2>How it works</h2>
        <div className="notes">
          <div><h3>Write the shape</h3><p>Any JSON object or array. Nested objects and arrays are kept as written.</p></div>
          <div><h3>Drop in tokens</h3><p>Use <code>{"{{placeholder}}"}</code> tokens where data goes. Click one in the list to copy it.</p></div>
          <div><h3>Generate</h3><p>Every token is filled with a realistic value, once per record.</p></div>
        </div>
      </section>
    </>
  );
}
