/**
 * JSON Formatter Utilities
 *
 * Features:
 * - Beautify (format with indentation)
 * - Minify (remove whitespace)
 * - Validate (check syntax)
 */

export interface FormatResult {
  success: boolean;
  output: string;
  error?: string;
  line?: number;
  column?: number;
}

/**
 * Format JSON with indentation
 */
export function beautifyJSON(input: string, indent: number = 2): FormatResult {
  try {
    const parsed = JSON.parse(input);
    const formatted = JSON.stringify(parsed, null, indent);
    return {
      success: true,
      output: formatted,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
}

/**
 * Minify JSON (remove whitespace)
 */
export function minifyJSON(input: string): FormatResult {
  try {
    const parsed = JSON.parse(input);
    const minified = JSON.stringify(parsed);
    return {
      success: true,
      output: minified,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
}

/**
 * Validate JSON
 */
export function validateJSON(input: string): FormatResult {
  try {
    JSON.parse(input);
    return {
      success: true,
      output: '✓ Valid JSON',
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
}

/**
 * Sort JSON keys alphabetically
 */
export function sortJSON(input: string, indent: number = 2, descending: boolean = false, minified: boolean = false): FormatResult {
  try {
    const parsed = JSON.parse(input);
    const sorted = sortObjectKeys(parsed, descending);
    const formatted = minified ? JSON.stringify(sorted) : JSON.stringify(sorted, null, indent);
    return {
      success: true,
      output: formatted,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
}

/**
 * Helper to recursively sort object keys
 */
function sortObjectKeys(obj: unknown, descending: boolean = false): unknown {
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

function parseJSONError(input: string, error: SyntaxError): { line: number; column: number } {
  const message = error.message
  const match = message.match(/position (\d+)/)

  if (match) {
    const position = parseInt(match[1], 10)
    let line = 1
    let column = 1

    for (let i = 0; i < position && i < input.length; i++) {
      if (input[i] === '\n') {
        line++
        column = 1
      } else {
        column++
      }
    }

    return { line, column }
  }

  return { line: 1, column: 1 }
}

function isValidJSON(value: string): boolean {
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

function decodeNestedJSON(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj
  }

  if (typeof obj === 'string') {
    // Try to parse the string as JSON
    if (isValidJSON(obj)) {
      try {
        const parsed = JSON.parse(obj)
        // Only decode if the parsed result is an object or array
        // Don't decode primitives (numbers, booleans, null, strings)
        if (typeof parsed === 'object' && parsed !== null) {
          // Recursively decode nested JSON
          return decodeNestedJSON(parsed)
        }
        // Return original string if it parses to a primitive
        return obj
      } catch {
        return obj
      }
    }
    return obj
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => decodeNestedJSON(item))
  }

  if (typeof obj === 'object') {
    const result: any = {}
    for (const [key, value] of Object.entries(obj)) {
      result[key] = decodeNestedJSON(value)
    }
    return result
  }

  return obj
}

export function formatJSONSmart(input: string, indent: number = 2): FormatResult {
  // Step 1: Validate parent JSON first
  try {
    const parentParsed = JSON.parse(input)

    // Step 2 & 3: Recursively scan and decode nested JSON strings
    const decoded = decodeNestedJSON(parentParsed)

    // Step 4: Validate parent JSON is still valid after decoding
    const finalJSON = JSON.stringify(decoded)
    JSON.parse(finalJSON)

    // Step 5: Format the result
    return {
      success: true,
      output: JSON.stringify(decoded, null, indent),
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      const { line, column } = parseJSONError(input, error);
      return {
        success: false,
        error: `Syntax Error: ${error.message}`,
        line: line,
        column: column,
        output: "",
      }
    }

    return {
      success: false,
      error: 'Failed to format JSON',
      output: "",
    }
  }
}