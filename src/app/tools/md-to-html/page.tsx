"use client";

/**
 * Markdown to HTML Converter
 * Convert Markdown to HTML (Basic implementation)
 */

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolInput } from "@/components/tools/ToolInput";
import { ToolOutput } from "@/components/tools/ToolOutput";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { Code, RotateCcw } from "lucide-react";
import { EditorPanel } from "@/components/formatters/EditorLayout";
import CodeEditor from "@/components/common/CodeEditor";

export default function MarkdownToHtmlPage() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const convertToHtml = () => {
    try {
      // Basic Markdown to HTML conversion (placeholder logic)
      let html = input;

      // Headers
      html = html.replace(/^### (.*$)/gim, "<h3>$1</h3>");
      html = html.replace(/^## (.*$)/gim, "<h2>$1</h2>");
      html = html.replace(/^# (.*$)/gim, "<h1>$1</h1>");

      // Bold
      html = html.replace(/\*\*(.*)\*\*/gim, "<strong>$1</strong>");
      html = html.replace(/\_\_(.*?)\_\_/gim, "<strong>$1</strong>");

      // Italic
      html = html.replace(/\*(.*?)\*/gim, "<em>$1</em>");
      html = html.replace(/\_(.*?)\_/gim, "<em>$1</em>");

      // Links
      html = html.replace(/\[(.*?)\]\((.*?)\)/gim, '<a href="$2">$1</a>');

      // Images
      html = html.replace(
        /\!\[(.*?)\]\((.*?)\)/gim,
        '<img alt="$1" src="$2" />'
      );

      // Line breaks
      html = html.replace(/\n$/gim, "<br />");

      // Code blocks
      html = html.replace(/```(.*?)```/gs, "<pre><code>$1</code></pre>");

      // Inline code
      html = html.replace(/`(.*?)`/gim, "<code>$1</code>");

      // Lists
      html = html.replace(/^\* (.*$)/gim, "<li>$1</li>");
      html = html.replace(/(<li>.*<\/li>)/s, "<ul>$1</ul>");

      setOutput(html);
    } catch (error) {
      setOutput(
        `Error: ${error instanceof Error ? error.message : "Conversion failed"}`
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
      onClick: convertToHtml,
      icon: Code,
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
        title="Markdown to HTML Converter"
        description="Convert Markdown syntax to HTML markup"
      />

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <EditorPanel
          title="Markdown Input"
          codeSnippet={
            <CodeEditor
              value={input}
              onChange={setInput}
              placeholder="# Hello World\n\nThis is **bold** text."
              language="markdown"
            />
          }
        />

        <EditorPanel
          title="HTML Output"
          showCopy={!!output}
          output={output}
          codeSnippet={
            <CodeEditor
              value={output}
              placeholder="HTML will appear here..."
              language="markdown"
              onChange={() => {}}
              readOnly={true}
            />
          }
        />
      </div>
    </div>
  );
}
