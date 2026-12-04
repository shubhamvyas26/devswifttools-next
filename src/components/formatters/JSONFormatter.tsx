"use client";

/**
 * JSON Formatter Component
 *
 * Features:
 * - Format/Beautify JSON
 * - Minify JSON
 * - Validate JSON
 * - Sort keys alphabetically
 * - Configurable indentation
 * - Copy to clipboard
 */

import { useState, useEffect } from "react";
import { useToastStore } from "@/lib/store/toastStore";
import {
  beautifyJSON,
  minifyJSON,
  validateJSON,
  sortJSON,
  formatJSONSmart,
} from "@/lib/formatters/jsonFormatter";
import { useAppStore } from "@/lib/store/appStore";
import { jsonAdditionalInfo } from "@/components/formatters/additionalInfoData";
import { TOOL_METADATA } from "@/lib/seo/metadata";
import { FormatterView } from "./FormatterView";

export function JSONFormatter() {
  const { settings, jsonFormatterState, setJsonFormatterState } = useAppStore();
  const { addToast } = useToastStore();
  const [input, setInput] = useState(jsonFormatterState.input);
  const [output, setOutput] = useState(jsonFormatterState.output);
  const [error, setError] = useState("");
  const [indent, setIndent] = useState(jsonFormatterState.indent);
  const [autoFormat, setAutoFormat] = useState(jsonFormatterState.autoFormat);
  const [smartFormat, setSmartFormat] = useState(
    jsonFormatterState.smartFormat
  );

  // Save state to store when useLocalStorage is enabled
  useEffect(() => {
    if (settings.useLocalStorage) {
      setJsonFormatterState({
        input,
        output,
        indent,
        autoFormat,
        smartFormat,
      });
    }
  }, [
    input,
    output,
    indent,
    autoFormat,
    smartFormat,
    settings.useLocalStorage,
    setJsonFormatterState,
  ]);

  // Auto-format effect
  useEffect(() => {
    if (input === "") {
      setError("");
      setOutput("");
      return;
    }

    if (!autoFormat) return;

    const result = validateJSON(input);
    if (!result.success) {
      setError(result.error || "Invalid JSON");
      return;
    }

    setError("");

    const resp = smartFormat
      ? formatJSONSmart(input, indent)
      : beautifyJSON(input, indent);

    if (resp.success) {
      setOutput(resp.output);
    } else {
      setError(resp.error || "Error formatting JSON");
    }
  }, [input, indent, smartFormat]);

  const handleFormat = () => {
    const result = beautifyJSON(input, indent);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error formatting JSON");
    }
  };

  const handleMinify = () => {
    const result = minifyJSON(input);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error minifying JSON");
    }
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
      const fileExtension = downloadFormat === "txt" ? "txt" : "json";
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .slice(0, -5);
      const finalFilename = `formatted-json5-${timestamp}.${fileExtension}`;

      // Determine MIME type based on download format preference
      const mimeType =
        downloadFormat === "txt" ? "text/plain" : "application/json";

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

  const handleValidate = () => {
    const result = validateJSON(input);
    if (result.success) {
      setError("");
      handleFormat(); // the state chip turns "Valid"
    } else {
      setError(result.error || "Invalid JSON");
    }
  };

  const handleSort = (desc: boolean) => {
    // Check if current output is minified (no newlines or minimal whitespace)
    const isMinified = output && !output.includes("\n");
    const result = sortJSON(input, indent, desc, !!isMinified);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error sorting JSON");
    }
  };

  const handleClear = () => {
    setInput("");
    setOutput("");
    setError("");
  };


  const handleSample = () => {
    const sample = `{
  "name": "John Doe",
  "age": 30,
  "email": "john@example.com",
  "address": {
    "street": "123 Main St",
    "city": "New York",
    "country": "USA"
  },
  "hobbies": ["reading", "coding", "traveling"],
  "active": true
}`;
    setInput(sample);
    setError("");
  };

  return (
    <FormatterView
      title={TOOL_METADATA.jsonFormatter.title}
      description={TOOL_METADATA.jsonFormatter.description}
      language="json"
      label="JSON"
      input={input}
      setInput={setInput}
      output={output}
      error={error}
      autoFormat={autoFormat}
      setAutoFormat={setAutoFormat}
      indent={indent}
      setIndent={setIndent}
      smart={smartFormat}
      setSmart={setSmartFormat}
      onSort={handleSort}
      onValidate={handleValidate}
      onFormat={handleFormat}
      onMinify={handleMinify}
      onClear={handleClear}
      onSample={handleSample}
      onDownload={handleDownload}
      info={jsonAdditionalInfo}
    />
  );
}
