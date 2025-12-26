"use client";

/**
 * JSON to YAML Converter
 * Convert JSON to YAML format
 */

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { FileCode, RotateCcw } from "lucide-react";
import CodeEditor from "@/components/common/CodeEditor";
import { EditorPanel } from "@/components/formatters/EditorLayout";
import yaml from "js-yaml";

export default function JsonToYamlPage() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const convertToYaml = () => {
    try {
      const data = JSON.parse(input);
      const yamlOutput = yaml.dump(data, {
        indent: 2,
        lineWidth: 120,
        noRefs: true,
      });
      setOutput(yamlOutput);
    } catch (error) {
      setOutput(
        `Error: ${error instanceof Error ? error.message : "Invalid JSON"}`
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
      onClick: convertToYaml,
      icon: FileCode,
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
        title="JSON to YAML Converter"
        description="Convert JSON format to YAML with proper formatting"
      />

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
        <EditorPanel
          title="JSON Input"
          codeSnippet={
            <CodeEditor
              language="json"
              value={input}
              onChange={setInput}
              placeholder='{"name": "John Doe", "age": 30, "email": "john@example.com"}'
            />
          }
        />
        <EditorPanel
          title="YAML Output"
          showCopy={!!output}
          output={output}
          codeSnippet={
            <CodeEditor
              language="yaml"
              value={output}
              onChange={() => {}}
              placeholder="YAML data will appear here..."
              readOnly={true}
            />
          }
        />
      </div>
    </div>
  );
}
