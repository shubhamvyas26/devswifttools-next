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
import CodeEditor from '@/components/common/CodeEditor';
import { Copy, Check, AlertCircle, Download, Minimize2, SortAsc, SortDesc, Trash2, Wand2 } from 'lucide-react';
import { xmlAdditionalInfo } from './additionalInfoData';
import {
  beautifyXML,
  minifyXML,
  validateXML,
  sortXML,
} from "@/lib/formatters/xmlFormatter";
import Checkbox from '../common/Checkbox';
import AdditionalInfo from './AdditionalInfo';
import { EditorPanel } from './EditorLayout';
import { useAppStore } from '@/lib/store/appStore';
import { ToolHeader } from '../tools/ToolHeader';
import { TOOL_METADATA } from '@/lib/seo/metadata';

export function XMLFormatter() {
  const { settings, xmlFormatterState, setXmlFormatterState } = useAppStore();
  const [input, setInput] = useState(xmlFormatterState.input);
  const [output, setOutput] = useState(xmlFormatterState.output);
  const [error, setError] = useState("");
  const [indent, setIndent] = useState(xmlFormatterState.indent);
  const [copied, setCopied] = useState(false);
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
      alert('✓ Valid XML');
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
        alert("No output to download");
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
      alert("Download failed");
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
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
    <div className="w-full h-full flex flex-col">
      <ToolHeader
        title={TOOL_METADATA.xmlFormatter.title}
        description={TOOL_METADATA.xmlFormatter.description}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        
        {/* LEFT GROUP: Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 grow sm:grow-0">
          <button
            onClick={handleFormat}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-sm"
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span className="text-sm font-medium whitespace-nowrap">Format</span>
          </button>
          
          {!autoFormat && (
            <button
              onClick={handleValidate}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-sm"
            >
              <span className="text-sm font-medium whitespace-nowrap">Validate</span>
            </button>
          )}

          <button
            onClick={handleMinify}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 transition-all"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span className="text-sm font-medium whitespace-nowrap">Minify</span>
          </button>

          <button
            onClick={() => handleSort(false)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 transition-all"
          >
            <SortAsc className="h-3.5 w-3.5" />
            <span className="text-sm font-medium whitespace-nowrap">Sort Keys</span>
          </button>
          <button
            onClick={() => handleSort(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/15"
          >
            <SortDesc className="h-3.5 w-3.5" />
            <span className="text-sm font-medium">Sort Keys</span>
          </button>
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/15 hover:border-red-200 dark:hover:border-red-900/30 hover:bg-red-50 dark:hover:bg-red-900/10 text-slate-600 dark:text-zinc-400 hover:text-red-600 transition-all"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="text-sm font-medium whitespace-nowrap">Clear</span>
          </button>
          
          <button
            onClick={handleSample}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 transition-all"
          >
            <span className="text-sm font-medium whitespace-nowrap text-slate-600 dark:text-zinc-400">Load Sample</span>
          </button>
        </div>

        {/* RIGHT GROUP: Settings & Inputs */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-4">
            <Checkbox
              checked={autoFormat}
              onChange={setAutoFormat}
              label="Auto Format"
            />
          </div>

          <div className="h-4 w-px bg-slate-300 dark:bg-zinc-700 hidden sm:block" />
          <div className="flex items-center gap-3">
             <label
              htmlFor="indent"
              className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500"
            >
              Indent
            </label>
            <div className="relative group">
              <input
                id="indent"
                type="number"
                min={0}
                max={8}
                value={indent}
                onChange={(e) => setIndent(Number(e.target.value) || 0)}
                className="
                  w-16 rounded-md
                  bg-white dark:bg-zinc-900
                  border border-zinc-200 dark:border-zinc-800
                  py-1 pl-2 pr-7
                  text-sm font-mono text-zinc-900 dark:text-zinc-100
                  outline-none
                  focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10
                  transition-all
                  appearance-none
                "
              />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-zinc-400 group-focus-within:text-indigo-500 transition-colors">
                SP
              </span>
            </div>
          </div>
        </div>
      </div>
      {/* Editor Area - Side by side on desktop, stacked on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
        <EditorPanel
          title="Input"
          buttonsDiv={
            <span className="text-sm text-gray-500">
              {(input.length / 1024).toFixed(2)} kB
            </span>
          }
          showButtons={input.trim() !== ""}
          codeSnippet={
            <CodeEditor
              value={input}
              onChange={setInput}
              readOnly={false}
              language="xml"
            />
          }
        ></EditorPanel>
        <EditorPanel
          title="Output"
          codeSnippet={
            <>
              {error && (
                <div className="mx-4 mt-4 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800 dark:text-red-200">
                      Error
                    </p>
                    <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                      {error}
                    </p>
                  </div>
                </div>
              )}
              <CodeEditor
                hide={!!error}
                value={output}
                language="xml"
                readOnly={true}
                onChange={() => {}}
              />
            </>
          }
          buttonsDiv={
            <>
              <button
                onClick={handleCopy}
                className="p-1 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {copied ? (
                  <>
                    <Check
                      className="size-4 text-gray-600 dark:text-gray-400"
                      strokeWidth={2}
                    />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy
                      className="size-4 text-gray-600 dark:text-gray-400"
                      strokeWidth={2}
                    />
                  </>
                )}
              </button>
              <button
                onClick={handleDownload}
                disabled={!output}
                className="p-1 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                title="Download as file"
              >
                <Download
                  className="size-4 text-gray-600 dark:text-gray-400"
                  strokeWidth={2}
                />
              </button>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {(output.length / 1024).toFixed(2)} kB
              </span>
            </>
          }
          showButtons={output.trim() !== ""}
        />
      </div>
      <AdditionalInfo items={xmlAdditionalInfo} />
    </div>
  );
}
