"use client";

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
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
    <div className="flex h-full min-h-screen max-sm:flex-col">
      {/* Main Content */}
      <div className="flex-1 flex flex-col pr-4 space-y-6 overflow-auto">
        <ToolHeader
          title="Schema-Based Mock Data Generator"
          description="Create realistic mock data by defining a JSON schema with placeholders. Click on placeholders in the sidebar to copy them."
        />

        <ToolActions actions={actions} />
        {/* Schema Input */}
        <div className="flex-1 flex flex-col min-h-0 text-sm">
          <EditorPanel
            codeSnippet={
              <CodeEditor
                value={schemaInput}
                onChange={setSchemaInput}
                language="json"
              />
            }
            title="JSON Schema (with {'{{placeholders}}'})"
            showButtons={true}
            buttonsDiv={
              <div className="flex items-center gap-3">
                <label
                  htmlFor="indent"
                  className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500"
                >
                  Count
                </label>
                <div className="relative group">
                  <input
                    id="indent"
                    type="number"
                    min={0}
                    max={50}
                    value={count}
                    onChange={(e) => handleCount(Number(e.target.value) || 1)}
                    className="
                  w-16 rounded-md
                  bg-white dark:bg-zinc-900
                  border border-zinc-200 dark:border-zinc-800
                  py-1 pl-2
                  text-sm font-mono text-zinc-900 dark:text-zinc-100
                  outline-none
                  focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10
                  transition-all
                  appearance-none
                "
                  />
                </div>
              </div>
            }
          ></EditorPanel>
        </div>

        {/* Error Display */}
        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl">
            <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
          </div>
        )}

        {/* Generated Output */}
        {generatedOutput && (
          <div className="flex-1 flex flex-col min-h-0 text-sm">
            <EditorPanel
              codeSnippet={
                <CodeEditor
                  value={generatedOutput}
                  onChange={() => {}}
                  language="json"
                  readOnly={true}
                />
              }
              title="Generated Mock Data"
              showCopy={!!generatedOutput}
              output={generatedOutput}
            ></EditorPanel>
          </div>
        )}

        {/* Usage Instructions */}
        <div className="bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/30 rounded-xl p-4">
          <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-2">
            How to use:
          </h4>
          <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1 list-disc list-inside">
            <li>Define your JSON schema structure</li>
            <li>
              Use{" "}
              <code className="px-1 py-0.5 bg-blue-100 dark:bg-blue-900/50 rounded">
                {"{{placeholder}}"}
              </code>{" "}
              tokens for data fields
            </li>
            <li>Browse 200+ placeholders in the sidebar</li>
            <li>Click the copy icon to copy any placeholder token</li>
            <li>Click Generate to create realistic mock data</li>
            <li>Supports nested objects and arrays</li>
          </ul>
        </div>
      </div>

      {/* Right Sidebar */}
      <div className="max-w-80 max-sm:max-w-full max-sm:max-h-100 max-sm:overflow-auto md:sticky max-h-screen right-0 top-14 shrink-0">
        <PlaceholderSidebar />
      </div>
    </div>
  );
}
