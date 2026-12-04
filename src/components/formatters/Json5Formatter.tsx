"use client";

/**
 * JSON Formatter Component
 *
 * Features:
 * - Format/Beautify JSON5
 * - Minify JSON5
 * - Validate JSON5
 * - Sort keys alphabetically
 * - Configurable indentation
 * - Copy to clipboard
 */

import { useState, useEffect } from "react";
import { useToastStore } from "@/lib/store/toastStore";
import {
  beautifyJSON5,
  minifyJSON5,
  validateJSON5,
  sortJSON5,
} from "@/lib/formatters/json5Formatter";
import { useAppStore } from "@/lib/store/appStore";
import { json5AdditionalInfo } from "@/components/formatters/additionalInfoData";
import { TOOL_METADATA } from "@/lib/seo/metadata";
import { FormatterView } from "./FormatterView";

export function JSON5Formatter() {
  const { settings, json5FormatterState, setJson5FormatterState } =
    useAppStore();
  const { addToast } = useToastStore();
  const [input, setInput] = useState(json5FormatterState.input);
  const [output, setOutput] = useState(json5FormatterState.output);
  const [error, setError] = useState("");
  const [indent, setIndent] = useState(json5FormatterState.indent);
  const [autoFormat, setAutoFormat] = useState(json5FormatterState.autoFormat);

  // Save state to store when useLocalStorage is enabled
  useEffect(() => {
    if (settings.useLocalStorage) {
      setJson5FormatterState({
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
    setJson5FormatterState,
  ]);

  // Auto-format effect
  useEffect(() => {
    if (input === "") {
      setError("");
      setOutput("");
      return;
    }

    if (!autoFormat) return;

    const result = validateJSON5(input);
    if (!result.success) {
      setError(result.error || "Invalid JSON");
      return;
    }

    setError("");

    const resp = beautifyJSON5(input, indent);

    if (resp.success) {
      setOutput(resp.output);
    } else {
      setError(resp.error || "Error formatting JSON");
    }
  }, [input, indent, autoFormat]);

  const handleFormat = () => {
    const result = beautifyJSON5(input, indent);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error formatting JSON");
    }
  };

  const handleMinify = () => {
    const result = minifyJSON5(input);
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
      const fileExtension = downloadFormat === "txt" ? "txt" : "json5";
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .slice(0, -5);
      const finalFilename = `formatted-json-${timestamp}.${fileExtension}`;

      // Determine MIME type based on download format preference
      const mimeType =
        downloadFormat === "txt" ? "text/plain" : "application/json5";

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
    const result = validateJSON5(input);
    if (result.success) {
      setError("");
      handleFormat(); // the state chip turns "Valid"
    } else {
      setError(result.error || "Invalid JSON");
    }
  };

  const handleSort = (desc: boolean) => {
    const result = sortJSON5(input, indent, desc);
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
  // comments
  unquoted: 'and you can quote me on that',
  singleQuotes: 'I can use "double quotes" here',
  lineBreaks: "Look, Mom! \
No \\n's!",
  hexadecimal: 0xdecaf,
  leadingDecimalPoint: .8675309, andTrailing: 8675309.,
  positiveSign: +1,
  trailingComma: 'in objects', andIn: ['arrays',],
  "backwardsCompatible": "with JSON",
}`;
    setInput(sample);
    setError("");
  };

  return (
    <FormatterView
      title={TOOL_METADATA.json5Formatter.title}
      description={TOOL_METADATA.json5Formatter.description}
      language="json5"
      label="JSON5"
      input={input}
      setInput={setInput}
      output={output}
      error={error}
      autoFormat={autoFormat}
      setAutoFormat={setAutoFormat}
      indent={indent}
      setIndent={setIndent}
      onSort={handleSort}
      onValidate={handleValidate}
      onFormat={handleFormat}
      onMinify={handleMinify}
      onClear={handleClear}
      onSample={handleSample}
      onDownload={handleDownload}
      info={json5AdditionalInfo}
    />
  );
}
