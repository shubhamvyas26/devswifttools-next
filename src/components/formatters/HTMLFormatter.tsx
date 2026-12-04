"use client";

/**
 * HTML Formatter Component
 *
 * Features:
 * - Format/Beautify HTML
 * - Minify HTML
 * - Validate HTML
 * - Configurable indentation
 * - Copy to clipboard
 */

import { useEffect, useState } from "react";
import { useToastStore } from "@/lib/store/toastStore";
import { htmlAdditionalInfo } from "./additionalInfoData";
import {
  beautifyHTMLSync,
  minifyHTML,
  validateHTML,
} from "@/lib/formatters/htmlFormatter";
import { useAppStore } from "@/lib/store/appStore";
import { TOOL_METADATA } from "@/lib/seo/metadata";
import { FormatterView } from "./FormatterView";

export function HTMLFormatter() {
  const { settings, htmlFormatterState, setHtmlFormatterState } = useAppStore();
  const { addToast } = useToastStore();
  const [input, setInput] = useState(htmlFormatterState.input);
  const [output, setOutput] = useState(htmlFormatterState.output);
  const [error, setError] = useState("");
  const [indent, setIndent] = useState(htmlFormatterState.indent);
  const [autoFormat, setAutoFormat] = useState(htmlFormatterState.autoFormat);

  useEffect(() => {
    if (settings.useLocalStorage) {
      setHtmlFormatterState({
        input,
        output,
        indent,
        autoFormat,
      });
    }
  }, [
    input,
    output,
    indent,
    autoFormat,
    settings.useLocalStorage,
    setHtmlFormatterState,
  ]);

  // Auto-format effect
  useEffect(() => {
    if (input === "") {
      setError("");
      setOutput("");
      return;
    }

    if (!autoFormat) return;

    const result = validateHTML(input);
    if (!result.success) {
      setError(result.error || "Invalid HTML");
      return;
    }

    setError("");

    const resp = beautifyHTMLSync(input, indent);

    if (resp.success) {
      setOutput(resp.output);
    } else {
      setError(resp.error || "Error formatting HTML");
    }
  }, [input, indent, autoFormat]);

  const handleFormat = () => {
    const result = beautifyHTMLSync(input, indent);

    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error formatting HTML");
    }
  };

  const handleMinify = () => {
    const result = minifyHTML(input);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error minifying HTML");
    }
  };

  const handleClear = () => {
    setInput("");
    setOutput("");
    setError("");
  };

  const handleDownload = () => {
    try {
      if (!output || output.trim() === "") {
        addToast("Nothing to download yet", "error");
        return;
      }

      // Get download format from settings
      const downloadFormat = settings.downloadFileType;

      // Build filename with the user's preferred format
      const fileExtension = downloadFormat === "txt" ? "txt" : "html";
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .slice(0, -5);
      const finalFilename = `formatted-html-${timestamp}.${fileExtension}`;

      // Determine MIME type based on download format preference
      const mimeType =
        downloadFormat === "txt" ? "text/plain" : "text/html";
      const element = document.createElement("a");
      element.setAttribute(
        "href",
        `data:${mimeType};charset=utf-8,${encodeURIComponent(output)}`
      );
      element.setAttribute("download", finalFilename);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    } catch (error) {
      console.error("Download failed:", error);
      addToast("Download failed", "error");
    }
  };


  const handleSample = () => {
    const sample = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Sample HTML Document</title><style>body{font-family: Arial, sans-serif;margin: 0;padding: 20px;background-color: #f5f5f5;}.container{max-width: 800px;margin: 0 auto;background: white;padding: 20px;border-radius: 8px;box-shadow: 0 2px 4px rgba(0,0,0,0.1);}</style></head><body><div class="container"><h1>Welcome to HTML Formatter</h1><p>This is a sample HTML document with inline styles and multiple elements.</p><ul><li>List item 1</li><li>List item 2</li><li>List item 3</li></ul></div><script>console.log('Hello, World!');</script></body></html>`;
    setInput(sample);
    setError("");
  };

  return (
    <FormatterView
      title={TOOL_METADATA.htmlFormatter.title}
      description={TOOL_METADATA.htmlFormatter.description}
      language="html"
      label="HTML"
      input={input}
      setInput={setInput}
      output={output}
      error={error}
      autoFormat={autoFormat}
      setAutoFormat={setAutoFormat}
      indent={indent}
      setIndent={setIndent}
      onFormat={handleFormat}
      onMinify={handleMinify}
      onClear={handleClear}
      onSample={handleSample}
      onDownload={handleDownload}
      info={htmlAdditionalInfo}
    />
  );
}
