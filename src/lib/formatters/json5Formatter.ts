/**
 * JSON5 Formatter Utilities
 *
 * Features:
 * - Beautify (format with indentation)
 * - Minify (convert to JSON and remove whitespace)
 * - Validate (check syntax)
 * - Convert to standard JSON
 */

import JSON5 from 'json5';

export interface FormatResult {
  success: boolean;
  output: string;
  error?: string;
}

export function beautifyJSON5(input: string, indent: number = 2): FormatResult {
  try {
    const parsed = JSON5.parse(input);
    const formatted = JSON5.stringify(parsed, null, indent);

    return {
      success: true,
      output: formatted,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error formatting JSON5',
    };
  }
}

export function minifyJSON5(input: string): FormatResult {
  try {
    const parsed = JSON5.parse(input);
    const minified = JSON.stringify(parsed); // Convert to standard JSON without spacing

    return {
      success: true,
      output: minified,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error minifying JSON5',
    };
  }
}

export function validateJSON5(input: string): FormatResult {
  try {
    JSON5.parse(input);

    return {
      success: true,
      output: '✓ Valid JSON5',
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Invalid JSON5',
    };
  }
}

export function json5ToJSON(input: string, indent: number = 2): FormatResult {
  try {
    const parsed = JSON5.parse(input);
    const json = JSON.stringify(parsed, null, indent);

    return {
      success: true,
      output: json,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error converting JSON5 to JSON',
    };
  }
}

export function sortJSON5(input: string, indent: number = 2, descending: boolean = false): FormatResult {
  try {
    const parsed = JSON5.parse(input);
    const sorted = sortObjectKeys(parsed, descending);
    const formatted = JSON5.stringify(sorted, null, indent);

    return {
      success: true,
      output: formatted,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error sorting JSON5',
    };
  }
}

function sortObjectKeys(obj: unknown, descending: boolean): unknown {
  if (Array.isArray(obj)) {
    return obj.map(item => sortObjectKeys(item, descending));
  }

  if (obj !== null && typeof obj === 'object') {
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(obj).sort();
    const orderedKeys = descending ? keys.reverse() : keys;

    orderedKeys.forEach((key) => {
      sorted[key] = sortObjectKeys((obj as Record<string, unknown>)[key], descending);
    });

    return sorted;
  }

  return obj;
}
