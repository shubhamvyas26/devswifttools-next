"use client";

/**
 * EditorPanel: one pane of a tool Workbench (header row + scrolling body).
 * Panes sit flush inside .wb-panes; the Workbench draws the frame.
 */

import { useState } from "react";
import { useToastStore } from "@/lib/store/toastStore";

export interface EditorPanelProps {
  title: string;
  codeSnippet: React.ReactNode;
  buttonsDiv?: React.ReactNode;
  showButtons?: boolean;
  showCopy?: boolean;
  output?: string;
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const { addToast } = useToastStore();
  return (
    <button
      type="button"
      className="wb-btn"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        } catch {
          addToast("Couldn't copy: the browser blocked clipboard access", "error");
        }
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function EditorPanel({ title, codeSnippet, buttonsDiv, showButtons, showCopy, output }: EditorPanelProps) {
  return (
    <div className="pane">
      <div className="pane-head">
        {title && <b>{title}</b>}
        {(showButtons || (showCopy && output)) && (
          <span className="meta">
            {showButtons && buttonsDiv}
            {showCopy && output && <CopyButton text={output} />}
          </span>
        )}
      </div>
      <div className="pane-body">{codeSnippet}</div>
    </div>
  );
}
