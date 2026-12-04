"use client";

/**
 * YAML to JSON Converter
 * Convert YAML to JSON format
 */

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Workbench } from "@/components/tools/Workbench";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { FileJson, RotateCcw } from "lucide-react";
import CodeEditor from "@/components/common/CodeEditor";
import { EditorPanel } from "@/components/formatters/EditorLayout";
import yaml from "js-yaml";

export default function YamlToJsonPage() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const convertToJson = () => {
    try {
      const data = yaml.load(input);
      const jsonOutput = JSON.stringify(data, null, 2);
      setOutput(jsonOutput);
    } catch (error) {
      setOutput(
        `Error: ${error instanceof Error ? error.message : "Invalid YAML"}`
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
    <>
      <ToolHeader
        title="YAML to JSON Converter"
        description="Convert YAML format to JSON with proper formatting"
      />

      <Workbench bar={<ToolActions actions={actions} />}>
        <EditorPanel
          title="YAML Input"
          codeSnippet={
            <CodeEditor
              language="yaml"
              value={input}
              onChange={setInput}
              placeholder="name: John Doe\nage: 30\nemail: john@example.com"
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
      </Workbench>
    </>
  );
}
