'use client';

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { GitCompare, RotateCcw, ArrowLeftRight } from 'lucide-react';

interface DiffResult {
  line: number;
  left: string;
  right: string;
  type: 'added' | 'removed' | 'modified';
  leftWords?: Array<{word: string; changed: boolean}>;
  rightWords?: Array<{word: string; changed: boolean}>;
}

export default function DiffCheckerPage() {
  const [leftText, setLeftText] = useState('');
  const [rightText, setRightText] = useState('');
  const [differences, setDifferences] = useState<DiffResult[]>([]);
  const [showDiff, setShowDiff] = useState(false);

  const getWordLevelDiff = (leftLine: string, rightLine: string): {
    leftWords: Array<{word: string; changed: boolean}>;
    rightWords: Array<{word: string; changed: boolean}>;
  } => {
    const leftWords = leftLine.split(/(\s+)/);
    const rightWords = rightLine.split(/(\s+)/);

    // Build a map of word positions for matching
    const leftWordMap = new Map<string, number[]>();
    const rightWordMap = new Map<string, number[]>();

    leftWords.forEach((word, idx) => {
      if (word.trim()) {
        if (!leftWordMap.has(word)) leftWordMap.set(word, []);
        leftWordMap.get(word)!.push(idx);
      }
    });

    rightWords.forEach((word, idx) => {
      if (word.trim()) {
        if (!rightWordMap.has(word)) rightWordMap.set(word, []);
        rightWordMap.get(word)!.push(idx);
      }
    });

    const leftResult: Array<{word: string; changed: boolean}> = [];
    const rightResult: Array<{word: string; changed: boolean}> = [];

    const leftMatched = new Set<number>();
    const rightMatched = new Set<number>();

    // Mark matching words
    leftWords.forEach((word, idx) => {
      if (word.trim() && rightWordMap.has(word) && !leftMatched.has(idx)) {
        const rightPositions = rightWordMap.get(word)!;
        const unmatchedRight = rightPositions.find(pos => !rightMatched.has(pos));
        if (unmatchedRight !== undefined) {
          leftMatched.add(idx);
          rightMatched.add(unmatchedRight);
        }
      }
    });

    // Build results
    leftWords.forEach((word, idx) => {
      const isWhitespace = !word.trim();
      leftResult.push({
        word,
        changed: !isWhitespace && !leftMatched.has(idx)
      });
    });

    rightWords.forEach((word, idx) => {
      const isWhitespace = !word.trim();
      rightResult.push({
        word,
        changed: !isWhitespace && !rightMatched.has(idx)
      });
    });

    return { leftWords: leftResult, rightWords: rightResult };
  };

  const compareTexts = () => {
    const leftLines = leftText.split('\n');
    const rightLines = rightText.split('\n');
    const maxLines = Math.max(leftLines.length, rightLines.length);
    const diffs: DiffResult[] = [];

    for (let i = 0; i < maxLines; i++) {
      const left = leftLines[i] || '';
      const right = rightLines[i] || '';

      if (left !== right) {
        let type: 'added' | 'removed' | 'modified' = 'modified';
        if (!left && right) type = 'added';
        if (left && !right) type = 'removed';

        const { leftWords, rightWords } = getWordLevelDiff(left, right);

        diffs.push({
          line: i + 1,
          left,
          right,
          type,
          leftWords,
          rightWords
        });
      }
    }

    setDifferences(diffs);
    setShowDiff(true);
  };

  const reset = () => {
    setLeftText('');
    setRightText('');
    setDifferences([]);
    setShowDiff(false);
  };

  const swap = () => {
    const temp = leftText;
    setLeftText(rightText);
    setRightText(temp);
  };

  const actions: ToolAction[] = [
    {
      label: 'Compare',
      onClick: compareTexts,
      icon: GitCompare,
      variant: 'primary',
      disabled: !leftText && !rightText,
    },
    {
      label: 'Swap',
      onClick: swap,
      icon: ArrowLeftRight,
      variant: 'secondary',
    },
    {
      label: 'Reset',
      onClick: reset,
      icon: RotateCcw,
      variant: 'secondary',
    },
  ];

  return (
    <div className="flex flex-col h-full p-6 space-y-6">
      <ToolHeader
        title="Difference Checker"
        description="Compare two texts and find differences side by side with word-level highlighting"
      />

      <ToolActions actions={actions} />

      {/* Input Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="flex flex-col">
          <label className="block text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">
            Original Text
          </label>
          <textarea
            value={leftText}
            onChange={(e) => setLeftText(e.target.value)}
            placeholder="Paste your original text here..."
            rows={15}
            className="flex-1 px-4 py-3 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              placeholder-gray-400 dark:placeholder-gray-500
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              resize-none
              transition-all duration-200"
          />
        </div>

        <div className="flex flex-col">
          <label className="block text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">
            Modified Text
          </label>
          <textarea
            value={rightText}
            onChange={(e) => setRightText(e.target.value)}
            placeholder="Paste your modified text here..."
            rows={15}
            className="flex-1 px-4 py-3 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              placeholder-gray-400 dark:placeholder-gray-500
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              resize-none
              transition-all duration-200"
          />
        </div>
      </div>

      {/* Differences Display */}
      {showDiff && (
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
            {differences.length === 0
              ? ' No differences found - texts are identical'
              : `Found ${differences.length} difference${differences.length > 1 ? 's' : ''}`}
          </h3>

          {differences.length > 0 && (
            <div className="bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 rounded-xl overflow-hidden">
              <div className="max-h-[600px] overflow-y-auto">
                {differences.map((diff, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-[auto_1fr_auto_1fr] border-b border-slate-200/60 dark:border-white/15 last:border-0"
                  >
                    {/* Left Line Number */}
                    <div className="w-14 px-2 py-1 bg-gray-100 dark:bg-gray-800/50 text-xs text-gray-500 dark:text-gray-400 text-right font-mono border-r border-slate-200/60 dark:border-white/15 flex items-start justify-end leading-tight">
                      {diff.left ? diff.line : ''}
                    </div>

                    {/* Left Content */}
                    <div className={`px-3 py-1 font-mono text-sm whitespace-pre-wrap break-all leading-tight ${
                      diff.type === 'removed'
                        ? 'bg-red-50/50 dark:bg-red-950/30'
                        : diff.type === 'modified'
                        ? 'bg-red-50/50 dark:bg-red-950/30'
                        : 'bg-gray-50 dark:bg-gray-900/20'
                    }`}>
                      {diff.left ? (
                        diff.leftWords && diff.leftWords.length > 0 ? (
                          <span>
                            {diff.leftWords.map((wordObj, idx) => (
                              <span
                                key={idx}
                                className={wordObj.changed && wordObj.word.trim() ?
                                  'bg-red-200/80 dark:bg-red-900/50' : ''
                                }
                              >
                                {wordObj.word}
                              </span>
                            ))}
                          </span>
                        ) : (
                          diff.left
                        )
                      ) : (
                        <span className="text-gray-400 dark:text-gray-600 italic text-xs">(empty)</span>
                      )}
                    </div>

                    {/* Right Line Number */}
                    <div className="w-14 px-2 py-1 bg-gray-100 dark:bg-gray-800/50 text-xs text-gray-500 dark:text-gray-400 text-right font-mono border-l border-r border-slate-200/60 dark:border-white/15 flex items-start justify-end leading-tight">
                      {diff.right ? diff.line : ''}
                    </div>

                    {/* Right Content */}
                    <div className={`px-3 py-1 font-mono text-sm whitespace-pre-wrap break-all leading-tight ${
                      diff.type === 'added'
                        ? 'bg-green-50/50 dark:bg-green-950/30'
                        : diff.type === 'modified'
                        ? 'bg-green-50/50 dark:bg-green-950/30'
                        : 'bg-gray-50 dark:bg-gray-900/20'
                    }`}>
                      {diff.right ? (
                        diff.rightWords && diff.rightWords.length > 0 ? (
                          <span>
                            {diff.rightWords.map((wordObj, idx) => (
                              <span
                                key={idx}
                                className={wordObj.changed && wordObj.word.trim() ?
                                  'bg-green-200/80 dark:bg-green-900/50' : ''
                                }
                              >
                                {wordObj.word}
                              </span>
                            ))}
                          </span>
                        ) : (
                          diff.right
                        )
                      ) : (
                        <span className="text-gray-400 dark:text-gray-600 italic text-xs">(empty)</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
