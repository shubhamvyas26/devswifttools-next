export type Format = 'json' | 'xml' | 'yaml'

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

// Helper: Extract line and column from XML error
function parseXMLError(errorText: string): { line: number; column: number; message: string } {
  // Try to extract line number from error message
  // Format: "error on line X, column Y"
  const lineMatch = errorText.match(/line (\d+)/i)
  const columnMatch = errorText.match(/column (\d+)/i)

  let line = 1
  let column = 1

  if (lineMatch) {
    line = parseInt(lineMatch[1], 10)
  }

  if (columnMatch) {
    column = parseInt(columnMatch[1], 10)
  }

  // Extract just the error message
  let message = errorText
  if (message.includes('error on line')) {
    message = message.split('error on line')[0].trim()
  }
  if (!message) {
    message = 'XML parsing error'
  }

  return { line, column, message: `XML Error: ${message}` }
}

// XML operations
function parseXML(xmlString: string): { xmlDoc: Document; error?: { line: number; column: number; message: string } } {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlString, 'application/xml')

  if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
    const errorElement = xmlDoc.getElementsByTagName('parsererror')[0]
    const errorText = errorElement.textContent || 'XML parsing error'
    const errorInfo = parseXMLError(errorText)
    return { xmlDoc, error: errorInfo }
  }

  return { xmlDoc }
}

function formatXMLNode(
  node: Node,
  indent: string = '',
  indentString: string = '  '
): string {
  if (node.nodeType === 3) {
    // Text node
    const text = node.textContent?.trim()
    return text ? indent + text : ''
  }

  if (node.nodeType === 8) {
    // Comment node
    return indent + '<!--' + node.textContent + '-->'
  }

  if (node.nodeType === 1) {
    // Element node
    const element = node as Element
    let result = indent + '<' + element.tagName

    // Add attributes
    for (let i = 0; i < element.attributes.length; i++) {
      const attr = element.attributes[i]
      result += ` ${attr.name}="${attr.value}"`
    }

    if (element.childNodes.length === 0) {
      result += ' />'
    } else if (
      element.childNodes.length === 1 &&
      element.childNodes[0].nodeType === 3
    ) {
      // Only text content
      result += '>' + element.textContent + '</' + element.tagName + '>'
    } else {
      result += '>\n'
      for (let i = 0; i < element.childNodes.length; i++) {
        const child = element.childNodes[i]
        const formatted = formatXMLNode(
          child,
          indent + indentString,
          indentString
        )
        if (formatted) {
          result += formatted + '\n'
        }
      }
      result += indent + '</' + element.tagName + '>'
    }

    return result
  }

  return ''
}

export function formatXML(input: string, indent: number = 2): FormatResult {
  try {
    const { xmlDoc, error } = parseXML(input)

    if (error) {
      return {
        type: 'error',
        message: error.message,
        line: error.line,
        column: error.column,
      }
    }

    const indentString = ' '.repeat(indent)
    const formatted = formatXMLNode(xmlDoc.documentElement, '', indentString)
    return {
      type: 'success',
      data: formatted,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'XML formatting error'
    return {
      type: 'error',
      message: `XML Error: ${message}`,
    }
  }
}

export function minifyXML(input: string): FormatResult {
  try {
    const { xmlDoc, error } = parseXML(input)

    if (error) {
      return {
        type: 'error',
        message: error.message,
        line: error.line,
        column: error.column,
      }
    }

    const serializer = new XMLSerializer()
    const minified = serializer.serializeToString(xmlDoc.documentElement)
    return {
      type: 'success',
      data: minified,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'XML minification error'
    return {
      type: 'error',
      message: `XML Error: ${message}`,
    }
  }
}

export function validateXML(input: string): FormatResult {
  try {
    const { error } = parseXML(input)

    if (error) {
      return {
        type: 'error',
        message: error.message,
        line: error.line,
        column: error.column,
      }
    }

    return {
      type: 'success',
      data: '✓ Valid XML',
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid XML'
    return {
      type: 'error',
      message: `XML Error: ${message}`,
    }
  }
}

// Helper: Validate YAML structure and return detailed error info
function validateYAMLStructure(input: string): { valid: boolean; error?: { message: string; line: number; column: number } } {
  const lines = input.trim().split('\n')
  if (lines.length === 0) {
    return {
      valid: false,
      error: {
        message: 'YAML Error: Empty input',
        line: 1,
        column: 1,
      },
    }
  }

  // Check basic structure
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNum = i + 1

    if (line.trim() === '') continue

    const currentIndent = line.search(/\S/)
    if (currentIndent < 0) continue

    // Check for tabs
    if (line.includes('\t')) {
      return {
        valid: false,
        error: {
          message: 'YAML Error: Tabs are not allowed in YAML, use spaces',
          line: lineNum,
          column: line.indexOf('\t') + 1,
        },
      }
    }

    // Check for odd indentation
    if (currentIndent % 2 !== 0) {
      return {
        valid: false,
        error: {
          message: `YAML Error: Invalid indentation at line ${lineNum} (use 2-space indentation)`,
          line: lineNum,
          column: currentIndent + 1,
        },
      }
    }

    // Check for invalid characters in keys
    const colonMatch = line.match(/:\s/)
    if (colonMatch) {
      // This is likely a key-value pair
      const key = line.substring(0, colonMatch.index).trim()
      if (!key.match(/^[a-zA-Z0-9_-]+$/)) {
        if (key.includes('  ')) {
          return {
            valid: false,
            error: {
              message: `YAML Error: Invalid key format at line ${lineNum}`,
              line: lineNum,
              column: currentIndent + 1,
            },
          }
        }
      }
    }
  }

  return { valid: true }
}

// YAML operations (basic support - full YAML parsing requires a library)
export function formatYAML(input: string): FormatResult {
  // Basic YAML formatting - just return as-is if valid structure
  try {
    const validation = validateYAMLStructure(input)

    if (!validation.valid && validation.error) {
      return {
        type: 'error',
        message: validation.error.message,
        line: validation.error.line,
        column: validation.error.column,
      }
    }

    return {
      type: 'success',
      data: input.trimEnd(),
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid YAML format'
    return {
      type: 'error',
      message: `YAML Error: ${message}`,
    }
  }
}

export function validateYAML(input: string): FormatResult {
  // Basic YAML validation
  try {
    const validation = validateYAMLStructure(input)

    if (!validation.valid && validation.error) {
      return {
        type: 'error',
        message: validation.error.message,
        line: validation.error.line,
        column: validation.error.column,
      }
    }

    return {
      type: 'success',
      data: '✓ Valid YAML',
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid YAML'
    return {
      type: 'error',
      message: `YAML Error: ${message}`,
    }
  }
}

// Format dispatcher
export function format(
  input: string,
  format: Format,
  action: 'format' | 'minify' | 'validate',
  indent: number = 2
): FormatResult {
  switch (format) {
    case 'json':
      switch (action) {
        case 'format':
          return formatJSON(input, indent)
        case 'minify':
          return minifyJSON(input)
        case 'validate':
          return validateJSON(input)
      }
      break

    case 'xml':
      switch (action) {
        case 'format':
          return formatXML(input, indent)
        case 'minify':
          return minifyXML(input)
        case 'validate':
          return validateXML(input)
      }
      break

    case 'yaml':
      switch (action) {
        case 'format':
          return formatYAML(input)
        case 'minify':
          return formatYAML(input)
        case 'validate':
          return validateYAML(input)
      }
      break

    default:
      return {
        type: 'error',
        message: `Unknown format: ${format}`,
      }
  }
}
