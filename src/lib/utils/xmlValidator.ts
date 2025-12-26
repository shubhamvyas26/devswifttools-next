import formatXmlString from 'xml-formatter'

/**
 * XML Validator and Formatter using xml-formatter package
 */

export interface XMLValidationResult {
  valid: boolean
  message?: string
  line?: number
  column?: number
}

export interface XMLFormatResult {
  success: boolean
  data?: string
  error?: string
  line?: number
  column?: number
}

/**
 * Validate XML string
 */
export function validateXML(input: string): XMLValidationResult {
  if (!input || input.trim().length === 0) {
    return { valid: false, message: 'XML Error: Empty input' }
  }

  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(input, 'application/xml')

    // Check for parsing errors
    if (doc.getElementsByTagName('parsererror').length > 0) {
      const errorElement = doc.getElementsByTagName('parsererror')[0]
      const errorText = errorElement.textContent || 'XML parsing error'

      // Extract line and column from error message
      let line = 1
      let column = 1

      const lineMatch = errorText.match(/line (\d+)/i)
      const columnMatch = errorText.match(/column (\d+)/i)

      if (lineMatch) line = parseInt(lineMatch[1], 10)
      if (columnMatch) column = parseInt(columnMatch[1], 10)

      return {
        valid: false,
        message: `XML Error: ${errorText.split('\n')[0]}`,
        line,
        column,
      }
    }

    return { valid: true }
  } catch (error) {
    return {
      valid: false,
      message: `XML Error: ${error instanceof Error ? error.message : 'Invalid XML'}`,
    }
  }
}

/**
 * Format XML with indentation using xml-formatter
 */
export function formatXML(input: string, indent: number = 2): XMLFormatResult {
  // First validate
  const validation = validateXML(input)
  if (!validation.valid) {
    return {
      success: false,
      error: validation.message,
      line: validation.line,
      column: validation.column,
    }
  }

  try {
    const formatted = formatXmlString(input, {
      indentation: '  '.repeat(indent),
      collapseContent: true,
      lineSeparator: '\n',
    })

    return { success: true, data: formatted }
  } catch (error) {
    return {
      success: false,
      error: `XML Error: ${error instanceof Error ? error.message : 'Failed to format'}`,
    }
  }
}

/**
 * Minify XML (remove unnecessary whitespace)
 */
export function minifyXML(input: string): XMLFormatResult {
  const validation = validateXML(input)
  if (!validation.valid) {
    return {
      success: false,
      error: validation.message,
      line: validation.line,
      column: validation.column,
    }
  }

  try {
    const minified = formatXmlString(input, {
      indentation: '',
      collapseContent: true,
      lineSeparator: '',
    })

    return { success: true, data: minified }
  } catch (error) {
    return {
      success: false,
      error: `XML Error: ${error instanceof Error ? error.message : 'Failed to minify'}`,
    }
  }
}
