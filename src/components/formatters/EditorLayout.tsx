"use client";

/**
 * ToolOutput Component
 * Read-only output area with copy functionality
 */

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { useToastStore } from "@/lib/store/toastStore";
export interface EditorPanelProps {
  title: string;
  codeSnippet: JSX.Element;
  buttonsDiv?: JSX.Element;
  showButtons?: boolean;
  showCopy?: boolean;
  output?: string;
}

export function EditorPanel({
  title,
  codeSnippet,
  buttonsDiv,
  showButtons,
  showCopy,
  output,
}: EditorPanelProps) {
  const [copied, setCopied] = useState(false);
  const { addToast } = useToastStore();

  const handleCopy = async () => {
    if (!output) return;

    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      addToast("Copied to clipboard!", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy:", error);
      addToast("Failed to copy to clipboard", "error");
    }
  };
  return (
    <div className="flex flex-col h-full border border-slate-200/60 dark:border-white/15 rounded-xl bg-card overflow-hidden hover:shadow-sm transition-shadow duration-200">
      {/* Panel Header */}
      <div className="flex h-10 items-center justify-between px-4 py-2 border-b border-slate-200/60 dark:border-white/15">
        <span className="font-semibold text-muted-foreground uppercase text-sm tracking-wide">
          {title}
        </span>
        {showButtons && (
          <div className="flex items-center gap-2">{buttonsDiv}</div>
        )}
        {showCopy && (
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium
              bg-white/70 dark:bg-[#030712]/70 
              backdrop-blur-xl 
              rounded-lg
              text-gray-700 dark:text-gray-300
              focus:outline-none
              hover:bg-gray-50 dark:hover:bg-gray-800
              transition-all duration-200"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy
              </>
            )}
          </button>
        )}
      </div>

      {/* Editor Area */}
      <div className="flex-1 relative max-h-[calc(100vh-260px)] overflow-y-auto">
        {codeSnippet}
      </div>
    </div>
  );
}
