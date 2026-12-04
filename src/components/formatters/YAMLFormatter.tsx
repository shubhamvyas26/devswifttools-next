"use client";

/**
 * YAML Formatter Component
 *
 * Features:
 * - Format/Beautify YAML
 * - Validate YAML
 * - Convert YAML to JSON
 * - Convert JSON to YAML
 * - Configurable indentation
 * - Copy to clipboard
 */

import { useEffect, useState } from "react";
import {
  beautifyYAML,
  validateYAML,
  minifyYAML,
  sortYAML,
} from "@/lib/formatters/yamlFormatter";
import { useAppStore } from "@/lib/store/appStore";
import { yamlAdditionalInfo } from "./additionalInfoData";
import { TOOL_METADATA } from "@/lib/seo/metadata";
import { FormatterView } from "./FormatterView";

export function YAMLFormatter() {
  const { settings, yamlFormatterState, setYamlFormatterState } = useAppStore();
  const [input, setInput] = useState(yamlFormatterState.input);
  const [output, setOutput] = useState(yamlFormatterState.output);
  const [error, setError] = useState("");
  const [indent, setIndent] = useState(yamlFormatterState.indent);
  const [autoFormat, setAutoFormat] = useState(yamlFormatterState.autoFormat);

  useEffect(() => {
    if (settings.useLocalStorage) {
      setYamlFormatterState({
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
    setYamlFormatterState,
  ]);

  // Auto-format effect
  useEffect(() => {
    if (input === "") {
      setError("");
      setOutput("");
      return;
    }

    if (!autoFormat) return;

    const result = validateYAML(input);
    if (!result.success) {
      setError(result.error || "Invalid YAML");
      return;
    }

    setError("");

    const resp = beautifyYAML(input, indent);

    if (resp.success) {
      setOutput(resp.output);
    } else {
      setError(resp.error || "Error formatting YAML");
    }
  }, [input, indent, autoFormat]);

  const handleFormat = () => {
    const result = beautifyYAML(input, indent);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error formatting YAML");
    }
  };

  const handleValidate = () => {
    const result = validateYAML(input);
    if (result.success) {
      setError("");
      handleFormat(); // the state chip turns "Valid"
    } else {
      setError(result.error || "Invalid YAML");
    }
  };

  const handleClear = () => {
    setInput("");
    setOutput("");
    setError("");
  };

  const handleDownload = () => {
    const blob = new Blob([output], { type: "application/x-yaml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "formatted.yaml";
    a.click();
    URL.revokeObjectURL(url);
  };
  const handleSort = (descending: boolean) => {
    const result = sortYAML(input, indent, descending);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error sorting YAML");
    }
  };
  const handleMinify = () => {
    const result = minifyYAML(input);
    if (result.success) {
      setOutput(result.output);
      setError("");
    } else {
      setError(result.error || "Error minifying YAML");
    }
  };


  const handleSample = () => {
    const sample = `# Sample YAML Configuration
name: John Doe
age: 30
email: john@example.com

address:
  street: 123 Main St
  city: New York
  country: USA

hobbies:
  - reading
  - coding
  - traveling

settings:
  theme: dark
  notifications: true
  language: en`;
    setInput(sample);
    setError("");
  };

  return (
    <FormatterView
      title={TOOL_METADATA.yamlFormatter.title}
      description={TOOL_METADATA.yamlFormatter.description}
      language="yaml"
      label="YAML"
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
      info={yamlAdditionalInfo}
    />
  );
}
