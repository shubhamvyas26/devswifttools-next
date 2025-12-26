
export interface FormatError {
  type: 'error'
  message: string
  line?: number
  column?: number
}

export interface FormatSuccess {
  type: 'success'
  data: string
}

export type FormatResult = FormatSuccess | FormatError

// Helper: Extract line and column from JSON error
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

// JSON operations
export function formatJSON(input: string, indent: number = 2): FormatResult {
  try {
    const parsed = JSON.parse(input)
    return {
      type: 'success',
      data: JSON.stringify(parsed, null, indent),
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      const { line, column } = parseJSONError(input, error)
      return {
        type: 'error',
        message: `Syntax Error: ${error.message}`,
        line,
        column,
      }
    }
    return {
      type: 'error',
      message: 'Failed to format JSON',
    }
  }
}

export function minifyJSON(input: string): FormatResult {
  try {
    const parsed = JSON.parse(input)
    return {
      type: 'success',
      data: JSON.stringify(parsed),
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      const { line, column } = parseJSONError(input, error)
      return {
        type: 'error',
        message: `Syntax Error: ${error.message}`,
        line,
        column,
      }
    }
    return {
      type: 'error',
      message: 'Failed to minify JSON',
    }
  }
}

export function validateJSON(input: string): FormatResult {
  try {
    JSON.parse(input)
    return {
      type: 'success',
      data: '✓ Valid JSON',
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      const { line, column } = parseJSONError(input, error)
      return {
        type: 'error',
        message: `Syntax Error: ${error.message}`,
        line,
        column,
      }
    }
    return {
      type: 'error',
      message: 'Invalid JSON',
    }
  }
}

/**
 * Smart JSON formatter that scans for and decodes nested JSON strings
 * Process:
 * 1. Validate parent JSON is valid first
 * 2. Recursively scan for string values that are valid JSON
 * 3. Decode nested JSON strings and unmarshal them
 * 4. Validate parent JSON remains valid after decoding
 * 5. Format the final result
 */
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
      type: 'success',
      data: JSON.stringify(decoded, null, indent),
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      const { line, column } = parseJSONError(input, error)
      return {
        type: 'error',
        message: `Syntax Error: ${error.message}`,
        line,
        column,
      }
    }
    return {
      type: 'error',
      message: 'Failed to format JSON',
    }
  }
}