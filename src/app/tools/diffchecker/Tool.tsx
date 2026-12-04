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
import { Workbench } from "@/components/tools/Workbench";
import Checkbox from "@/components/common/Checkbox";

export default function DiffCheckerPage() {
  const [leftText, setLeftText] = useState("");
  const [rightText, setRightText] = useState("");
  const [diffRows, setDiffRows] = useState<UnifiedDiffRow[]>([]);
  const [stats, setStats] = useState<DiffStats | null>(null);
  const [showDiff, setShowDiff] = useState(false);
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

  // Inline word marks: removed words struck in red on the left, added words in green on the right.
  const renderLineTokens = (tokens: DiffToken[] | undefined, side: "original" | "modified") => {
    if (!tokens || tokens.length === 0) return null;
    return tokens.map((token, idx) => {
      if (token.type === "equal") return <span key={idx}>{token.value}</span>;
      if (token.type === "remove" && side === "original") return <del key={idx}>{token.value}</del>;
      if (token.type === "add" && side === "modified") return <ins key={idx}>{token.value}</ins>;
      if (token.type === "replace") return side === "original" ? <del key={idx}>{token.oldValue}</del> : <ins key={idx}>{token.value}</ins>;
      return null;
    });
  };

  const changedIdx = diffRows.map((r, i) => (r.type !== "unchanged" ? i : -1)).filter((i) => i >= 0);
  const currentRow = changedIdx[currentChange];

  const cell = (num: number | null | undefined, line: string | null, tokens: DiffToken[] | undefined, side: "original" | "modified") => (
    <div>
      <span className="ln">{num ?? ""}</span>
      <span className="tx">{line === null ? "\u00a0" : tokens ? renderLineTokens(tokens, side) : line}</span>
    </div>
  );

  return (
    <>
      <ToolHeader
        title="Diff Checker"
        description="Compare two texts with word-level highlighting"
      />

      <Workbench
        bar={
          <>
            <ToolActions actions={actions} />
            <span className="wb-sep" aria-hidden="true" />
            <Checkbox checked={!!options.ignoreCase} onChange={(v) => setOptions({ ...options, ignoreCase: v })} label="Ignore case" />
            <Checkbox checked={!!options.ignoreWhitespace} onChange={(v) => setOptions({ ...options, ignoreWhitespace: v })} label="Ignore extra spaces" />
            <Checkbox checked={!!options.ignorePunctuation} onChange={(v) => setOptions({ ...options, ignorePunctuation: v })} label="Ignore punctuation" />
          </>
        }
      >
        <ToolInput value={leftText} onChange={setLeftText} label="Original" placeholder="Paste the original text…" />
        <ToolInput value={rightText} onChange={setRightText} label="Changed" placeholder="Paste the changed text…" />
      </Workbench>

      {showDiff && stats && (
        <Workbench
          layout="free"
          badge={false}
          status={`${diffRows.length} line${diffRows.length === 1 ? "" : "s"} compared`}
          bar={
            <>
              {stats.totalChanges > 0 ? (
                <span className="diff-stats" role="status">
                  <span>{stats.totalChanges} change{stats.totalChanges > 1 ? "s" : ""}</span>
                  <span className="a">+{stats.additions}</span>
                  <span className="r">−{stats.removals}</span>
                  <span className="m">~{stats.replacements}</span>
                </span>
              ) : (
                <span className="chip" data-state="ready" role="status"><i className="dot" aria-hidden="true" />No differences</span>
              )}
              {stats.totalChanges > 0 && (
                <span className="wb-group">
                  <button type="button" className="wb-btn" onClick={() => navigateToChange("prev")} aria-label="Previous change"><ChevronUp aria-hidden="true" /></button>
                  <span className="diff-stats" style={{ color: "var(--dim)" }}>{currentChange + 1} / {stats.totalChanges}</span>
                  <button type="button" className="wb-btn" onClick={() => navigateToChange("next")} aria-label="Next change"><ChevronDown aria-hidden="true" /></button>
                  <button type="button" className="wb-btn" onClick={downloadReport}><Download aria-hidden="true" />Report</button>
                </span>
              )}
            </>
          }
        >
          <div className="diff" aria-label="Differences, original on the left, changed on the right">
            {diffRows.map((row, rowIndex) => (
              <div
                key={rowIndex}
                ref={(el) => { if (row.type !== "unchanged") rowRefs.current[rowIndex] = el; }}
                className="diff-row"
                data-type={row.type}
                data-current={rowIndex === currentRow}
              >
                {cell(row.originalLineNumber, row.originalLine, row.originalTokens, "original")}
                {cell(row.modifiedLineNumber, row.modifiedLine, row.modifiedTokens, "modified")}
              </div>
            ))}
            {diffRows.length === 0 && <div className="pane-empty" style={{ height: 120 }}>Both sides are empty.</div>}
          </div>
        </Workbench>
      )}
    </>
  );
}
