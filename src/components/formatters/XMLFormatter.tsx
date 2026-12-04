'use client';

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

import { useEffect, useState } from 'react';
import { useToastStore } from "@/lib/store/toastStore";
import { xmlAdditionalInfo } from './additionalInfoData';
import {
  beautifyXML,
  minifyXML,
  validateXML,
  sortXML,
} from "@/lib/formatters/xmlFormatter";
import { useAppStore } from '@/lib/store/appStore';
import { TOOL_METADATA } from '@/lib/seo/metadata';
import { FormatterView } from "./FormatterView";

export function XMLFormatter() {
  const { settings, xmlFormatterState, setXmlFormatterState } = useAppStore();
  const { addToast } = useToastStore();
  const [input, setInput] = useState(xmlFormatterState.input);
  const [output, setOutput] = useState(xmlFormatterState.output);
  const [error, setError] = useState("");
  const [indent, setIndent] = useState(xmlFormatterState.indent);
  const [autoFormat, setAutoFormat] = useState(xmlFormatterState.autoFormat);

  useEffect(() => {
      if (settings.useLocalStorage) {
        setXmlFormatterState({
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
      setXmlFormatterState,
    ]);
  
    // Auto-format effect
      useEffect(() => {
        if (input === "") {
          setError("");
          setOutput("");
          return;
        }
    
        if (!autoFormat) return;
    
        const result = validateXML(input);
        if (!result.success) {
          setError(result.error || "Invalid XML");
          return;
        }
    
        setError("");
    
        const resp = beautifyXML(input, indent, {
          collapseContent: true,
        });
    
        if (resp.success) {
          setOutput(resp.output);
        } else {
          setError(resp.error || "Error formatting XML");
        }
      }, [input, indent, autoFormat]);

  const handleFormat = () => {
    const result = beautifyXML(input, indent, {
      collapseContent: true,
    });
    if (result.success) {
      setOutput(result.output);
      setError('');
    } else {
      setError(result.error || 'Error formatting XML');
    }
  };

  const handleSort = (desc: boolean) => {
      // Check if current output is minified (no newlines or minimal whitespace)
      const isMinified = output && !output.includes("\n");
      const result = sortXML(input, {
        descending: desc,
        minified: !!isMinified,
        indentation: indent,
      });
      if (result.success) {
        setOutput(result.output);
        setError("");
      } else {
        setError(result.error || "Error sorting XML");
      }
    };

  const handleMinify = () => {
    const result = minifyXML(input);
    if (result.success) {
      setOutput(result.output);
      setError('');
    } else {
      setError(result.error || 'Error minifying XML');
    }
  };

  const handleValidate = () => {
    const result = validateXML(input);
    if (result.success) {
      setError('');
      handleFormat(); // the state chip turns "Valid"
    } else {
      setError(result.error || 'Invalid XML');
    }
  };

  const handleClear = () => {
    setInput('');
    setOutput('');
    setError('');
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
      const fileExtension = downloadFormat === "txt" ? "txt" : "xml";
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .slice(0, -5);
      const finalFilename = `formatted-xml-${timestamp}.${fileExtension}`;

      // Determine MIME type based on download format preference
      const mimeType =
        downloadFormat === "txt" ? "text/plain" : "application/xml";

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
    const sample = `<?xml version="1.0" encoding="UTF-8"?>
<bookstore>
<book category="cooking">
<title lang="en">Everyday Italian</title>
<author>Giada De Laurentiis</author>
<year>2005</year>
<price>30.00</price>
</book>
<book category="children">
<title lang="en">Harry Potter</title>
<author>J K. Rowling</author>
<year>2005</year>
<price>29.99</price>
</book>
</bookstore>`;
    setInput(sample);
    setError('');
  };

  return (
    <FormatterView
      title={TOOL_METADATA.xmlFormatter.title}
      description={TOOL_METADATA.xmlFormatter.description}
      language="xml"
      label="XML"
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
      info={xmlAdditionalInfo}
    />
  );
}
