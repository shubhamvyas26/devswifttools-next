"use client";

import { useState, useRef } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import {
  GitCompare,
  RotateCcw,
  ArrowLeftRight,
  Download,
  ChevronUp,
  ChevronDown,
  Settings2,
} from "lucide-react";
import {
  computeWordDiff,
  calculateStats,
  generateDiffReport,
  buildUnifiedDiffRows,
  type DiffToken,
  type DiffOptions,
  type DiffStats,
  type UnifiedDiffRow,
} from "@/lib/diff/wordDiff";
import { ToolInput } from "@/components/tools/ToolInput";

export default function DiffCheckerPage() {
  const [leftText, setLeftText] = useState("");
  const [rightText, setRightText] = useState("");
  const [diffRows, setDiffRows] = useState<UnifiedDiffRow[]>([]);
  const [stats, setStats] = useState<DiffStats | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [currentChange, setCurrentChange] = useState(0);

  // Diff options
  const [options, setOptions] = useState<DiffOptions>({
    ignoreCase: false,
    ignoreWhitespace: false,
    ignorePunctuation: false,
  });

  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  const compareTexts = () => {
    const rows = buildUnifiedDiffRows(leftText, rightText, options);

    // Calculate stats from rows
    const additions = rows.filter((r) => r.type === "added").length;
    const removals = rows.filter((r) => r.type === "removed").length;
    const replacements = rows.filter((r) => r.type === "modified").length;
    const diffStats = {
      additions,
      removals,
      replacements,
      totalChanges: additions + removals + replacements,
    };

    setDiffRows(rows);
    setStats(diffStats);
    setShowDiff(true);
    setCurrentChange(0);
    rowRefs.current = [];
  };

  const reset = () => {
    setLeftText("");
    setRightText("");
    setDiffRows([]);
    setStats(null);
    setShowDiff(false);
    setCurrentChange(0);
  };

  const swap = () => {
    const temp = leftText;
    setLeftText(rightText);
    setRightText(temp);
    if (showDiff) {
      compareTexts();
    }
  };

  const downloadReport = () => {
    if (!stats) return;

    // Generate report from rows
    const tokens = computeWordDiff(leftText, rightText, options);
    const report = generateDiffReport(leftText, rightText, tokens, stats);
    const blob = new Blob([report], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `diff-report-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navigateToChange = (direction: "next" | "prev") => {
    if (!stats || stats.totalChanges === 0) return;

    const changedRows = diffRows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => row.type !== "unchanged");

    if (changedRows.length === 0) return;

    let newIndex = currentChange;
    if (direction === "next") {
      newIndex = (currentChange + 1) % changedRows.length;
    } else {
      newIndex =
        currentChange === 0 ? changedRows.length - 1 : currentChange - 1;
    }

    setCurrentChange(newIndex);
    const rowIndex = changedRows[newIndex].idx;
    rowRefs.current[rowIndex]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  const actions: ToolAction[] = [
    {
      label: "Compare",
      onClick: compareTexts,
      icon: GitCompare,
      variant: "primary",
      disabled: !leftText && !rightText,
    },
    {
      label: "Swap",
      onClick: swap,
      icon: ArrowLeftRight,
      variant: "secondary",
    },
    {
      label: "Reset",
      onClick: reset,
      icon: RotateCcw,
      variant: "secondary",
    },
  ];

  // Render tokens for a line with inline highlighting
  const renderLineTokens = (
    tokens: DiffToken[] | undefined,
    type: "original" | "modified"
  ) => {
    if (!tokens || tokens.length === 0) return null;

    return tokens.map((token, idx) => {
      if (token.type === "equal") {
        return <span key={idx}>{token.value}</span>;
      }

      if (token.type === "remove" && type === "original") {
        return (
          <span
            key={idx}
            className="bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 line-through px-0.5"
          >
            {token.value}
          </span>
        );
      }

      if (token.type === "add" && type === "modified") {
        return (
          <span
            key={idx}
            className="bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200 px-0.5"
          >
            {token.value}
          </span>
        );
      }

      if (token.type === "replace") {
        if (type === "original") {
          return (
            <span
              key={idx}
              className="bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 line-through px-0.5"
            >
              {token.oldValue}
            </span>
          );
        } else {
          return (
            <span
              key={idx}
              className="bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200 px-0.5"
            >
              {token.value}
            </span>
          );
        }
      }

      return null;
    });
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <ToolHeader
        title="Advanced Diff Checker"
        description="Compare texts with intelligent word-level diff highlighting"
      />

      <ToolActions actions={actions} />

      {/* Options Panel */}
      <div className="space-y-3">
        <button
          onClick={() => setShowOptions(!showOptions)}
          className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
        >
          <Settings2 className="w-4 h-4" />
          {showOptions ? "Hide" : "Show"} Options
        </button>

        {showOptions && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Ignore Noise
            </h4>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.ignoreCase}
                  onChange={(e) =>
                    setOptions({ ...options, ignoreCase: e.target.checked })
                  }
                  className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-slate-600 dark:text-slate-400">
                  Ignore Case
                </span>
              </label>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.ignoreWhitespace}
                  onChange={(e) =>
                    setOptions({
                      ...options,
                      ignoreWhitespace: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-slate-600 dark:text-slate-400">
                  Ignore Extra Spaces
                </span>
              </label>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.ignorePunctuation}
                  onChange={(e) =>
                    setOptions({
                      ...options,
                      ignorePunctuation: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-slate-600 dark:text-slate-400">
                  Ignore Punctuation
                </span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Input Areas (Below diff results) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ToolInput
          value={leftText}
          onChange={setLeftText}
          rows={25}
          label="Original Text"
          placeholder="Paste your original text here..."
        />

        <ToolInput
          value={rightText}
          onChange={setRightText}
          rows={25}
          label="Modified Text"
          placeholder="Paste your modified text here..."
        />
      </div>

      {/* Diff Results (Above inputs) */}
      {showDiff && (
        <div className="space-y-4">
          {/* Stats and Navigation */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-4 text-sm">
              {stats && stats.totalChanges > 0 ? (
                <>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {stats.totalChanges} change
                    {stats.totalChanges > 1 ? "s" : ""}
                  </span>
                  <span className="text-green-600 dark:text-green-400">
                    +{stats.additions}
                  </span>
                  <span className="text-red-600 dark:text-red-400">
                    -{stats.removals}
                  </span>
                  <span className="text-indigo-600 dark:text-indigo-400">
                    ~{stats.replacements}
                  </span>
                </>
              ) : (
                <span className="text-slate-600 dark:text-slate-400">
                  No differences found
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {stats && stats.totalChanges > 0 && (
                <>
                  <button
                    onClick={() => navigateToChange("prev")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    title="Previous change"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400 min-w-12 text-center">
                    {currentChange + 1} / {stats.totalChanges}
                  </span>
                  <button
                    onClick={() => navigateToChange("next")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    title="Next change"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                onClick={downloadReport}
                disabled={!stats || stats.totalChanges === 0}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                Download Report
              </button>
            </div>
          </div>

          {/* Unified Diff Display - Single Scrollbar */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="max-h-150 overflow-y-auto">
              {diffRows.map((row, rowIndex) => {
                // const changedRows = diffRows.filter(
                //   (r) => r.type !== "unchanged"
                // );
                // const changeIdx = changedRows.findIndex(
                //   (_, idx) =>
                //     changedRows[idx] ===
                //     diffRows.filter((r) => r.type !== "unchanged")[
                //       currentChange
                //     ]
                // );

                // Row background based on type
                let rowBg = "";
                if (row.type === "added")
                  rowBg = "bg-green-50/50 dark:bg-green-900/10";
                else if (row.type === "removed")
                  rowBg = "bg-red-50/50 dark:bg-red-900/10";
                else if (row.type === "modified")
                  rowBg = "bg-yellow-50/50 dark:bg-yellow-900/10";

                return (
                  <div
                    key={rowIndex}
                    ref={(el) => {
                      if (row.type !== "unchanged")
                        rowRefs.current[rowIndex] = el;
                    }}
                    className={`grid grid-cols-2 border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${rowBg}`}
                  >
                    {/* Original Column */}
                    <div className="flex border-r border-slate-200 dark:border-slate-700">
                      {/* Line Number */}
                      <div className="w-12 shrink-0 p-1 text-xs text-slate-500 dark:text-slate-400 text-center select-none bg-slate-50 dark:bg-slate-900/50">
                        {row.originalLineNumber ?? ""}
                      </div>
                      {/* Line Content */}
                      <div className="flex-1 px-3 py-1 font-mono text-sm whitespace-pre-wrap wrap-break-words">
                        {row.originalLine !== null ? (
                          row.originalTokens ? (
                            renderLineTokens(row.originalTokens, "original")
                          ) : row.type === "removed" ||
                            row.type === "modified" ? (
                            <span
                              className={
                                row.type === "removed"
                                  ? "text-red-800 dark:text-red-200 line-through"
                                  : ""
                              }
                            >
                              {row.originalLine}
                            </span>
                          ) : (
                            <span className="text-slate-800 dark:text-slate-200">
                              {row.originalLine}
                            </span>
                          )
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">
                            &nbsp;
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Modified Column */}
                    <div className="flex">
                      {/* Line Number */}
                      <div className="w-12 shrink-0 p-1 text-xs text-slate-500 dark:text-slate-400 text-center select-none bg-slate-50 dark:bg-slate-900/50">
                        {row.modifiedLineNumber ?? ""}
                      </div>
                      {/* Line Content */}
                      <div className="flex-1 px-3 py-1 font-mono text-sm whitespace-pre-wrap wrap-break-words">
                        {row.modifiedLine !== null ? (
                          row.modifiedTokens ? (
                            renderLineTokens(row.modifiedTokens, "modified")
                          ) : row.type === "added" ||
                            row.type === "modified" ? (
                            <span
                              className={
                                row.type === "added"
                                  ? "text-green-800 dark:text-green-200"
                                  : ""
                              }
                            >
                              {row.modifiedLine}
                            </span>
                          ) : (
                            <span className="text-slate-800 dark:text-slate-200">
                              {row.modifiedLine}
                            </span>
                          )
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">
                            &nbsp;
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {diffRows.length === 0 && (
                <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                  No differences to display
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
