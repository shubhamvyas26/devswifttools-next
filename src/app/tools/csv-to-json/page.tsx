"use client";

/**
 * CSV to JSON Converter
 * Convert CSV format to JSON
 */

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { FileJson, RotateCcw } from "lucide-react";
import CodeEditor from "@/components/common/CodeEditor";
import { EditorPanel } from "@/components/formatters/EditorLayout";

export default function CsvToJsonPage() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const convertToJson = () => {
    try {
      const lines = input.trim().split("\n");
      if (lines.length < 2) {
        setOutput("Error: CSV must have at least a header row and one data row");
        return;
      }

      // Parse CSV (simple parser - handles basic cases)
      const parseCSVLine = (line: string): string[] => {
        const result: string[] = [];
        let current = "";
        let inQuotes = false;

        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          const nextChar = line[i + 1];

          if (char === '"' && inQuotes && nextChar === '"') {
            // Escaped quote
            current += '"';
            i++; // Skip next quote
          } else if (char === '"') {
            // Toggle quote mode
            inQuotes = !inQuotes;
          } else if (char === "," && !inQuotes) {
            // End of field
            result.push(current);
            current = "";
          } else {
            current += char;
          }
        }
        result.push(current); // Add last field
        return result;
      };

      // Parse header
      const headers = parseCSVLine(lines[0]).map((h) => h.trim());

      // Parse data rows
      const jsonData:any = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue; // Skip empty lines

        const values = parseCSVLine(line);
        const row: Record<string, any> = {};

        headers.forEach((header, index) => {
          let value: any = values[index]?.trim() || "";

          // Try to parse as number
          if (value && !isNaN(value) && value !== "") {
            value = Number(value);
          }
          // Try to parse as boolean
          else if (value === "true") {
            value = true;
          } else if (value === "false") {
            value = false;
          }
          // Try to parse as null
          else if (value === "null" || value === "") {
            value = null;
          }

          row[header] = value;
        });

        jsonData.push(row);
      }

      setOutput(JSON.stringify(jsonData, null, 2));
    } catch (error) {
      setOutput(
        `Error: ${error instanceof Error ? error.message : "Invalid CSV"}`
      );
    }
  };

  const reset = () => {
    setInput("");
    setOutput("");
  };

  const actions: ToolAction[] = [
    {
      label: "Convert",
      onClick: convertToJson,
      icon: FileJson,
      variant: "primary",
      disabled: !input.trim(),
    },
    {
      label: "Reset",
      onClick: reset,
      icon: RotateCcw,
      variant: "secondary",
    },
  ];

  return (
    <div className="flex flex-col h-full space-y-6">
      <ToolHeader
        title="CSV to JSON Converter"
        description="Convert CSV format to JSON arrays with proper formatting"
      />

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
        <EditorPanel
          title="CSV Input"
          codeSnippet={
            <CodeEditor
              language="json"
              value={input}
              onChange={setInput}
              placeholder='name,age,email\nJohn Doe,30,john@example.com\nJane Smith,25,jane@example.com'
            />
          }
        />
        <EditorPanel
          title="JSON Output"
          showCopy={!!output}
          output={output}
          codeSnippet={
            <CodeEditor
              language="json"
              value={output}
              onChange={() => {}}
              placeholder="JSON data will appear here..."
              readOnly={true}
            />
          }
        />
      </div>
    </div>
  );
}
