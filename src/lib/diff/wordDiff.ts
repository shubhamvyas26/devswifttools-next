/**
 * Advanced Word-Level Diff Engine
 *
 * Features:
 * - Word-level diff (not character-level)
 * - Smart replacement detection
 * - Ignore noise (spaces, case, punctuation)
 * - Sentence-aware grouping
 * - Minimal diff principle
 */

export type DiffTokenType = 'equal' | 'add' | 'remove' | 'replace';

export interface DiffToken {
  type: DiffTokenType;
  value: string;
  oldValue?: string; // For replacements
}

export interface DiffOptions {
  ignoreCase?: boolean;
  ignoreWhitespace?: boolean;
  ignorePunctuation?: boolean;
}

export interface DiffStats {
  additions: number;
  removals: number;
  replacements: number;
  totalChanges: number;
}

/**
 * Normalize text based on diff options
 */
function normalizeWord(word: string, options: DiffOptions): string {
  let normalized = word;

  if (options.ignoreCase) {
    normalized = normalized.toLowerCase();
  }

  if (options.ignorePunctuation) {
    normalized = normalized.replace(/[.,!?;:'"()[\]{}]/g, '');
  }

  return normalized;
}

/**
 * Tokenize text into words (space-separated, punctuation-aware)
 */
function tokenize(text: string): string[] {
  // Split by whitespace but keep punctuation attached to words
  return text.split(/(\s+)/).filter(token => token.length > 0);
}

/**
 * Group consecutive changes into replacements
 */
function groupReplacements(tokens: DiffToken[]): DiffToken[] {
  const result: DiffToken[] = [];
  let i = 0;

  while (i < tokens.length) {
    // Look for consecutive remove + add pattern
    if (
      i < tokens.length - 1 &&
      tokens[i].type === 'remove' &&
      tokens[i + 1].type === 'add'
    ) {
      // Group as replacement
      result.push({
        type: 'replace',
        value: tokens[i + 1].value,
        oldValue: tokens[i].value,
      });
      i += 2;
    } else {
      result.push(tokens[i]);
      i++;
    }
  }

  return result;
}

/**
 * Compute word-level diff using LCS (Longest Common Subsequence) algorithm
 */
export function computeWordDiff(
  oldText: string,
  newText: string,
  options: DiffOptions = {}
): DiffToken[] {
  const oldWords = tokenize(oldText);
  const newWords = tokenize(newText);

  // Build LCS matrix
  const m = oldWords.length;
  const n = newWords.length;
  const lcs: number[][] = Array(m + 1)
    .fill(0)
    .map(() => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const oldWord = normalizeWord(oldWords[i - 1], options);
      const newWord = normalizeWord(newWords[j - 1], options);

      // Skip whitespace-only tokens for matching
      const isOldWhitespace = oldWords[i - 1].trim() === '';
      const isNewWhitespace = newWords[j - 1].trim() === '';

      if (!isOldWhitespace && !isNewWhitespace && oldWord === newWord) {
        lcs[i][j] = lcs[i - 1][j - 1] + 1;
      } else {
        lcs[i][j] = Math.max(lcs[i - 1][j], lcs[i][j - 1]);
      }
    }
  }

  // Backtrack to build diff tokens
  const tokens: DiffToken[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    const oldWord = i > 0 ? oldWords[i - 1] : '';
    const newWord = j > 0 ? newWords[j - 1] : '';
    const oldNorm = normalizeWord(oldWord, options);
    const newNorm = normalizeWord(newWord, options);

    const isOldWhitespace = oldWord.trim() === '';
    const isNewWhitespace = newWord.trim() === '';

    if (
      i > 0 &&
      j > 0 &&
      (!isOldWhitespace && !isNewWhitespace && oldNorm === newNorm)
    ) {
      tokens.unshift({ type: 'equal', value: oldWord });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || lcs[i][j - 1] >= lcs[i - 1][j])) {
      tokens.unshift({ type: 'add', value: newWord });
      j--;
    } else if (i > 0) {
      tokens.unshift({ type: 'remove', value: oldWord });
      i--;
    }
  }

  // Group consecutive removes + adds as replacements
  return groupReplacements(tokens);
}

/**
 * Calculate diff statistics
 */
export function calculateStats(tokens: DiffToken[]): DiffStats {
  let additions = 0;
  let removals = 0;
  let replacements = 0;

  tokens.forEach((token) => {
    // Skip whitespace-only tokens
    if (token.value.trim() === '' && (!token.oldValue || token.oldValue.trim() === '')) {
      return;
    }

    switch (token.type) {
      case 'add':
        additions++;
        break;
      case 'remove':
        removals++;
        break;
      case 'replace':
        replacements++;
        break;
    }
  });

  return {
    additions,
    removals,
    replacements,
    totalChanges: additions + removals + replacements,
  };
}

/**
 * Generate a downloadable diff report
 */
export function generateDiffReport(
  oldText: string,
  newText: string,
  tokens: DiffToken[],
  stats: DiffStats
): string {
  const report: string[] = [];

  report.push('====================================');
  report.push('   DIFF CHECKER ANALYSIS REPORT');
  report.push('====================================\n');

  report.push(`Generated: ${new Date().toLocaleString()}\n`);

  report.push('--- SUMMARY ---');
  report.push(`Total Changes: ${stats.totalChanges}`);
  report.push(`  Additions: +${stats.additions}`);
  report.push(`  Removals: -${stats.removals}`);
  report.push(`  Replacements: ~${stats.replacements}\n`);

  report.push('--- DETAILED DIFF ---\n');

  tokens.forEach((token) => {
    switch (token.type) {
      case 'add':
        if (token.value.trim()) {
          report.push(`[+] Added: "${token.value}"`);
        }
        break;
      case 'remove':
        if (token.value.trim()) {
          report.push(`[-] Removed: "${token.value}"`);
        }
        break;
      case 'replace':
        if (token.value.trim() || (token.oldValue && token.oldValue.trim())) {
          report.push(`[~] Replaced: "${token.oldValue}" → "${token.value}"`);
        }
        break;
    }
  });

  report.push('\n--- ORIGINAL TEXT ---');
  report.push(oldText);

  report.push('\n--- MODIFIED TEXT ---');
  report.push(newText);

  report.push('\n====================================');
  report.push('      END OF REPORT');
  report.push('====================================');

  return report.join('\n');
}

/**
 * Unified diff row for line-by-line comparison
 */
export interface UnifiedDiffRow {
  type: 'unchanged' | 'added' | 'removed' | 'modified';
  originalLine: string | null;
  modifiedLine: string | null;
  originalLineNumber: number | null;
  modifiedLineNumber: number | null;
  // Word-level tokens for inline highlighting
  originalTokens?: DiffToken[];
  modifiedTokens?: DiffToken[];
}

/**
 * Build unified diff rows with line-by-line alignment
 */
export function buildUnifiedDiffRows(
  oldText: string,
  newText: string,
  options: DiffOptions = {}
): UnifiedDiffRow[] {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');

  // Compute line-level LCS
  const m = oldLines.length;
  const n = newLines.length;
  const lcs: number[][] = Array(m + 1)
    .fill(0)
    .map(() => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const oldLine = normalizeWord(oldLines[i - 1], options);
      const newLine = normalizeWord(newLines[j - 1], options);

      if (oldLine === newLine) {
        lcs[i][j] = lcs[i - 1][j - 1] + 1;
      } else {
        lcs[i][j] = Math.max(lcs[i - 1][j], lcs[i][j - 1]);
      }
    }
  }

  // Backtrack to build aligned rows
  const rows: UnifiedDiffRow[] = [];
  let i = m;
  let j = n;
  let origLineNum = m;
  let modLineNum = n;

  while (i > 0 || j > 0) {
    const oldLine = i > 0 ? oldLines[i - 1] : '';
    const newLine = j > 0 ? newLines[j - 1] : '';
    const oldNorm = normalizeWord(oldLine, options);
    const newNorm = normalizeWord(newLine, options);

    if (i > 0 && j > 0 && oldNorm === newNorm) {
      // Unchanged line
      rows.unshift({
        type: 'unchanged',
        originalLine: oldLine,
        modifiedLine: newLine,
        originalLineNumber: origLineNum--,
        modifiedLineNumber: modLineNum--,
      });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || lcs[i][j - 1] >= lcs[i - 1][j])) {
      // Added line
      rows.unshift({
        type: 'added',
        originalLine: null,
        modifiedLine: newLine,
        originalLineNumber: null,
        modifiedLineNumber: modLineNum--,
      });
      j--;
    } else if (i > 0) {
      // Removed line
      rows.unshift({
        type: 'removed',
        originalLine: oldLine,
        modifiedLine: null,
        originalLineNumber: origLineNum--,
        modifiedLineNumber: null,
      });
      i--;
    }
  }

  // Add word-level diff for modified lines (lines that appear changed)
  rows.forEach((row) => {
    if (row.originalLine && row.modifiedLine && row.type === 'unchanged') {
      // Check if lines are actually different (after normalization they match, but raw text differs)
      if (row.originalLine !== row.modifiedLine) {
        row.type = 'modified';
        // Compute word-level diff for this line
        const lineTokens = computeWordDiff(row.originalLine, row.modifiedLine, options);

        // Split tokens into original and modified
        row.originalTokens = lineTokens.filter(t => t.type === 'equal' || t.type === 'remove' || t.type === 'replace');
        row.modifiedTokens = lineTokens.filter(t => t.type === 'equal' || t.type === 'add' || t.type === 'replace');
      }
    }
  });

  // Renumber lines properly (from 1)
  let origNum = 1;
  let modNum = 1;
  rows.forEach(row => {
    if (row.originalLine !== null) {
      row.originalLineNumber = origNum++;
    }
    if (row.modifiedLine !== null) {
      row.modifiedLineNumber = modNum++;
    }
  });

  return rows;
}
