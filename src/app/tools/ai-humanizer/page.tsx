"use client";

import { useState } from "react";
import { humanizeText, HumanizeOptions } from "@/lib/utils/humanizeText";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { EditorPanel } from "@/components/formatters/EditorLayout";
import CodeEditor from "@/components/common/CodeEditor";
import { Wand2, RotateCcw, Info } from "lucide-react";

export default function AIHumanizerPage() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [options, setOptions] = useState<HumanizeOptions>({
    tone: 'natural',
    complexity: 5,
    variability: 5,
  });
  const [stats, setStats] = useState<{
    originalWords: number;
    humanizedWords: number;
    sentencesModified: number;
  } | null>(null);

  const humanize = () => {
    const result = humanizeText(input, options);
    if (result.success) {
      setOutput(result.output);
      setStats(result.stats || null);
    } else {
      setOutput(`Error: ${result.error}`);
      setStats(null);
    }
  };

  const reset = () => {
    setInput("");
    setOutput("");
    setStats(null);
    setOptions({
      tone: 'natural',
      complexity: 5,
      variability: 5,
    });
  };

  const actions: ToolAction[] = [
    {
      label: "Humanize",
      onClick: humanize,
      icon: Wand2,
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
        title="AI Humanizer"
        description="Transform AI-generated text into natural, human-like writing. Adjust tone, complexity, and style while preserving meaning."
      />

      {/* Options Panel */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-slate-200 dark:border-slate-700 p-6 space-y-6">
        <div className="flex items-center gap-2 mb-4">
          <Info className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Humanization Settings
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Tone Selection */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Tone
            </label>
            <select
              value={options.tone}
              onChange={(e) =>
                setOptions({ ...options, tone: e.target.value as HumanizeOptions['tone'] })
              }
              className="w-full px-3 py-2 bg-white dark:bg-gray-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="natural">Natural</option>
              <option value="formal">Formal</option>
              <option value="casual">Casual</option>
              <option value="friendly">Friendly</option>
            </select>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {options.tone === 'natural' && 'Balanced, professional yet approachable'}
              {options.tone === 'formal' && 'Professional, polished writing'}
              {options.tone === 'casual' && 'Relaxed, everyday conversation'}
              {options.tone === 'friendly' && 'Warm, personable, engaging'}
            </p>
          </div>

          {/* Complexity Slider */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Complexity: {options.complexity}
            </label>
            <input
              type="range"
              min="1"
              max="10"
              value={options.complexity}
              onChange={(e) =>
                setOptions({ ...options, complexity: parseInt(e.target.value) })
              }
              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {options.complexity <= 3 && 'Simple, easy-to-read language'}
              {options.complexity > 3 && options.complexity <= 7 && 'Moderate vocabulary'}
              {options.complexity > 7 && 'Rich, sophisticated language'}
            </p>
          </div>

          {/* Variability Slider */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Variability: {options.variability}
            </label>
            <input
              type="range"
              min="1"
              max="10"
              value={options.variability}
              onChange={(e) =>
                setOptions({ ...options, variability: parseInt(e.target.value) })
              }
              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {options.variability <= 3 && 'Consistent sentence structure'}
              {options.variability > 3 && options.variability <= 7 && 'Moderate variation'}
              {options.variability > 7 && 'Highly varied sentence patterns'}
            </p>
          </div>
        </div>
      </div>

      <ToolActions actions={actions} />

      {/* Stats Display */}
      {stats && (
        <div className="bg-indigo-50 dark:bg-indigo-950/20 rounded-lg border border-indigo-200 dark:border-indigo-800 p-4">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {stats.originalWords}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400">Original Words</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {stats.humanizedWords}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400">Humanized Words</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {stats.sentencesModified}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400">Changes Made</p>
            </div>
          </div>
        </div>
      )}

      {/* Editor Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1">
        <EditorPanel
          title="AI-Generated Text"
          codeSnippet={
            <CodeEditor
              value={input}
              onChange={setInput}
              language="markdown"
              placeholder="Paste your AI-generated text here...

Example:
The utilization of this methodology will facilitate enhanced optimization of your workflow processes. It is important to note that substantial improvements can be achieved through the implementation of these techniques."
            />
          }
        />
        <EditorPanel
          title="Humanized Output"
          showCopy={!!output}
          output={output}
          codeSnippet={
            <CodeEditor
              value={output}
              onChange={() => {}}
              language="markdown"
              readOnly={true}
              placeholder="Humanized text will appear here..."
            />
          }
        />
      </div>

      {/* Help Section */}
      <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700 p-6">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">
          How It Works
        </h3>
        <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
          <li className="flex items-start gap-2">
            <span className="text-indigo-600 dark:text-indigo-400 mt-0.5">•</span>
            <span><strong>Tone:</strong> Controls the writing style from formal to casual</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-indigo-600 dark:text-indigo-400 mt-0.5">•</span>
            <span><strong>Complexity:</strong> Adjusts vocabulary sophistication (1=simple, 10=advanced)</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-indigo-600 dark:text-indigo-400 mt-0.5">•</span>
            <span><strong>Variability:</strong> Controls sentence structure diversity for natural flow</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-indigo-600 dark:text-indigo-400 mt-0.5">•</span>
            <span>Removes common AI writing patterns like "delve into", "it should be noted that"</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-indigo-600 dark:text-indigo-400 mt-0.5">•</span>
            <span>Adds contractions and natural transitions for more conversational text</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
