"use client";

/**
 * ToolOutput: a read-only output pane with Copy.
 */

import { CopyButton, EditorPanel } from "../formatters/EditorLayout";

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
          ? <textarea key="out" className="fresh" value={value} readOnly aria-label={label || "Output"} spellCheck={false} />
          : <div className="pane-empty">{placeholder}</div>
      }
    />
  );
}
