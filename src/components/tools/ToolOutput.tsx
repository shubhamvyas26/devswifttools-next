"use client";

/**
 * ToolOutput Component
 * Read-only output area with copy functionality
 */

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { EditorPanel } from "../formatters/EditorLayout";
import { useToastStore } from "@/lib/store/toastStore";

interface ToolOutputProps {
  value: string;
  label?: string;
  placeholder?: string;
  className?: string;
  rows?: number;
}

export function ToolOutput({
  value,
  label,
  placeholder = "Output will appear here...",
  className = "",
  rows = 10,
}: ToolOutputProps) {
  const [copied, setCopied] = useState(false);
  const { addToast } = useToastStore();

  const handleCopy = async () => {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      addToast("Copied to clipboard!", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy:", error);
      addToast("Failed to copy to clipboard", "error");
    }
  };

  return (
    <EditorPanel
      title={label || ""}
      showButtons={!!value}
      buttonsDiv={
        <button
          onClick={handleCopy}
          className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium
              bg-white/70 dark:bg-[#0B1120] 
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
      }
      codeSnippet={
        <textarea
          value={value}
          placeholder={placeholder}
          readOnly
          rows={rows}
          className="w-full px-4 py-3 font-mono text-sm 
          bg-white/70 dark:bg-[#0B1120] 
          backdrop-blur-xl 
          text-gray-900 dark:text-gray-100 
          placeholder-gray-400 dark:placeholder-gray-500
          resize-none
          cursor-default
          outline-none
          transition-all duration-200"
        />
      }
    ></EditorPanel>
  );
}
