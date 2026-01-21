"use client";

/**
 * JSON to SQL Converter
 * Convert JSON data to SQL INSERT statements
 */

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { Database, RotateCcw } from "lucide-react";
import { EditorPanel } from "@/components/formatters/EditorLayout";
import CodeEditor from "@/components/common/CodeEditor";

export default function JsonToSqlPage() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [tableName, setTableName] = useState("my_table");

  const convertToSql = () => {
    try {
      const data = JSON.parse(input);

      if (Array.isArray(data)) {
        // Handle array of objects
        const statements = data.map((obj) =>
          generateInsertStatement(obj, tableName)
        );
        // Add newline between queries (not within queries)
        setOutput(statements.join("\n\n"));
      } else if (typeof data === "object") {
        // Handle single object
        setOutput(generateInsertStatement(data, tableName));
      } else {
        setOutput("Error: Input must be a JSON object or array of objects");
      }
    } catch (error) {
      setOutput(
        `Error: ${error instanceof Error ? error.message : "Invalid JSON"}`
      );
    }
  };

  const generateInsertStatement = (
    obj: Record<string, any>,
    table: string
  ): string => {
    const columns = Object.keys(obj);
    const values = columns.map((col) => {
      const value = obj[col];
      if (value === null) return "NULL";
      if (typeof value === "string") return `'${value.replace(/'/g, "''")}'`;
      if (typeof value === "boolean") return value ? "1" : "0";
      if (typeof value === "object")
        return `'${JSON.stringify(value).replace(/'/g, "''")}'`;
      return value;
    });

    // No newline before VALUES - keep it on same line for SQL compatibility
    return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")});`;
  };

  const reset = () => {
    setInput("");
    setOutput("");
    setTableName("my_table");
  };

  const actions: ToolAction[] = [
    {
      label: "Convert",
      onClick: convertToSql,
      icon: Database,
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
        title="JSON to SQL Converter"
        description="Convert JSON data to SQL INSERT statements for easy database imports"
      />

      {/* Table Name Input */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
          Table Name
        </label>
        <input
          type="text"
          value={tableName}
          onChange={(e) => setTableName(e.target.value)}
          placeholder="my_table"
          className="w-64 px-4 py-2 font-mono text-sm
            bg-white/70 dark:bg-[#030712]/70
            backdrop-blur-xl
            border border-slate-200/60 dark:border-white/15
            rounded-xl
            text-gray-900 dark:text-gray-100
            placeholder-gray-400 dark:placeholder-gray-500
            focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
            transition-all duration-200"
        />
      </div>

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
        <div>
          <EditorPanel
          title="JSON Input"
          codeSnippet={
            <CodeEditor language="json" value={input} onChange={setInput} />
          }
        />
        </div>
        <div>
          <EditorPanel
          title="SQL Output"
          showCopy={!!output}
          output={output}
          codeSnippet={
            <CodeEditor
              language="sql"
              readOnly={true}
              value={output}
              placeholder="SQL INSERT statements will appear here..."
              onChange={() => {}}
            />
          }
        />
        </div>
      </div>
    </div>
  );
}
