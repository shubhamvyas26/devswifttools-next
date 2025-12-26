/**
 * SQL Formatter Utilities
 *
 * Features:
 * - Beautify (format with indentation)
 * - Minify (remove whitespace)
 * - Support for multiple SQL dialects
 */

import { format as formatSQL } from 'sql-formatter';

export interface FormatResult {
  success: boolean;
  output: string;
  error?: string;
}

export type SQLDialect = 'mysql' | 'postgresql' | 'sqlite' | 'sql' | 'mariadb' | 'tsql' | 'plsql';

export function beautifySQL(
  input: string,
  indent: number = 2,
  dialect: SQLDialect = 'sql'
): FormatResult {
  try {
    const formatted = formatSQL(input, {
      language: dialect,
      tabWidth: indent,
      keywordCase: 'upper',
      indentStyle: 'standard',
    });

    return {
      success: true,
      output: formatted,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error formatting SQL',
    };
  }
}

export function minifySQL(input: string): FormatResult {
  try {
    // Remove extra whitespace and newlines
    const minified = input
      .replace(/\s+/g, ' ')
      .replace(/\s*([(),;])\s*/g, '$1')
      .trim();

    return {
      success: true,
      output: minified,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error minifying SQL',
    };
  }
}

export function validateSQL(input: string): FormatResult {
  try {
    // Basic validation - check for common SQL patterns
    if (!input.trim()) {
      throw new Error('Empty SQL');
    }

    // Check for balanced parentheses
    const openParens = (input.match(/\(/g) || []).length;
    const closeParens = (input.match(/\)/g) || []).length;

    if (openParens !== closeParens) {
      throw new Error('Unbalanced parentheses');
    }

    // Try to format it (sql-formatter will throw if invalid)
    formatSQL(input, { language: 'sql' });

    return {
      success: true,
      output: '✓ Valid SQL',
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Invalid SQL',
    };
  }
}
