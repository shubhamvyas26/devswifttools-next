"use client";

/**
 * XML Formatter Component
 *
 * Features:
 * - Format/Beautify XML
 * - Minify XML
 * - Validate XML
 * - Configurable indentation
 * - Copy to clipboard
 */

import { useEffect, useState } from "react";
import { useToastStore } from "@/lib/store/toastStore";
import { sqlAdditionalInfo } from "./additionalInfoData";
import {
  beautifySQL,
  minifySQL,
  validateSQL,
} from "@/lib/formatters/sqlFormatter";
import { useAppStore } from "@/lib/store/appStore";
import { TOOL_METADATA } from "@/lib/seo/metadata";
import { FormatterView } from "./FormatterView";

export function SQLFormatter() {
  const { settings, sqlFormatterState, setSqlFormatterState } = useAppStore();
  const { addToast } = useToastStore();
  const [input, setInput] = useState(sqlFormatterState.input);
  const [output, setOutput] = useState(sqlFormatterState.output);
  const [error, setError] = useState("");
  const [indent, setIndent] = useState(sqlFormatterState.indent);
  const [autoFormat, setAutoFormat] = useState(sqlFormatterState.autoFormat);

  useEffect(() => {
    console.log("Change in error state", error, error.length);
  }, [error]);

  useEffect(() => {
    if (settings.useLocalStorage) {
      setSqlFormatterState({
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
    setSqlFormatterState,
  ]);

  // Auto-format effect
  useEffect(() => {
    if (input === "") {
      setError("");
      setOutput("");
      return;
    }

    if (!autoFormat) return;

    const result = validateSQL(input);
    if (!result.success) {
      setError(result.error || "Invalid SQL");
      return;
    }

    setError("");

    const resp = beautifySQL(input, indent);

    if (resp.success) {
      setOutput(resp.output);
    } else {
      setError(resp.error || "Error formatting SQL");
    }
  }, [input, indent, autoFormat]);

  const handleFormat = () => {
    const result = beautifySQL(input, indent);

    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error formatting SQL");
    }
  };

  const handleMinify = () => {
    const result = minifySQL(input);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error minifying SQL");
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
      const fileExtension = downloadFormat === "txt" ? "txt" : "sql";
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .slice(0, -5);
      const finalFilename = `formatted-sql-${timestamp}.${fileExtension}`;

      // Determine MIME type based on download format preference
      const mimeType =
        downloadFormat === "txt" ? "text/plain" : "application/sql";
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
    const sample = `SELECT O.OrderID,O.OrderDate,C.CustomerName,C.ContactName,C.Country,OD.ProductID,OD.Quantity,OD.UnitPrice,P.ProductName,(OD.Quantity * OD.UnitPrice)AS TotalLineItem FROM Orders O JOIN Customers C ON O.CustomerID = C.CustomerID JOIN OrderDetails OD ON O.OrderID = OD.OrderID JOIN Products P ON OD.ProductID = P.ProductID WHERE C.Country IN('USA','Canada','Mexico')AND O.OrderDate >= '2024-01-01' AND(P.CategoryID = 1 OR P.CategoryID = 2)ORDER BY C.Country,O.OrderDate DESC;`;
    setInput(sample);
    setError("");
  };

  return (
    <FormatterView
      title={TOOL_METADATA.sqlFormatter.title}
      description={TOOL_METADATA.sqlFormatter.description}
      language="sql"
      label="SQL"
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
      info={sqlAdditionalInfo}
    />
  );
}
