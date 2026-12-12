"use client";

/**
 * ToolOutput: a read-only output pane with Copy; code is highlighted like the formatters.
 */

import { CopyButton, EditorPanel } from "../formatters/EditorLayout";
import { CodeOut } from "./ToolBits";

interface ToolOutputProps {
  value: string;
  label?: string;
  placeholder?: string;
  className?: string;
  rows?: number;
  extra?: React.ReactNode;
}

export function ToolOutput({ value, label, placeholder = "Output appears here.", extra }: ToolOutputProps) {
  return (
    <EditorPanel
      title={label || "Output"}
      showButtons
      buttonsDiv={<>{extra}<CopyButton text={value} /></>}
      codeSnippet={
        value
          ? <CodeOut value={value} label={label || "Output"} />
          : <div className="pane-empty">{placeholder}</div>
      }
    />
  );
}
