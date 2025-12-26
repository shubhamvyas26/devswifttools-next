/**
 * XML Formatter Utilities
 *
 * Features:
 * - Beautify (format with indentation)
 * - Minify (remove whitespace)
 * - Validate (check syntax)
 * - Smart Format (normalize + beautify)
 */

import xmlFormatter from 'xml-formatter'

export interface FormatResult {
  success: boolean
  output: string
  error?: string
  line?: number
  column?: number
}

export function beautifyXML(
  input: string,
  indent: number = 2,
  options: {
    collapseContent?: boolean
  } = {}
): FormatResult {
  try {
    validateXMLStrict(input)

    const formatted = xmlFormatter(input, {
      indentation: indentToString(indent),
      collapseContent: options.collapseContent ?? true,
      lineSeparator: '\n',
    })

    return {
      success: true,
      output: formatted,
    }
  } catch (error) {
    return formatXMLError(input, error)
  }
}

export function minifyXML(input: string): FormatResult {
  try {
    validateXMLStrict(input)

    const minified = input
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .trim()

    return {
      success: true,
      output: minified,
    }
  } catch (error) {
    return formatXMLError(input, error)
  }
}

export function validateXML(input: string): FormatResult {
  try {
    validateXMLStrict(input)
    return {
      success: true,
      output: '✓ Valid XML',
    }
  } catch (error) {
    return formatXMLError(input, error)
  }
}

export function formatXMLSmart(
  input: string,
  indentation: number = 2
): FormatResult {
  try {
    validateXMLStrict(input)

    const normalized = input
      .replace(/\r\n/g, '\n')
      .replace(/>\s+</g, '><')
      .trim()

    const formatted = xmlFormatter(normalized, {
      indentation: indentToString(indentation),
      collapseContent: true,
      lineSeparator: '\n',
    })

    return {
      success: true,
      output: formatted,
    }
  } catch (error) {
    return formatXMLError(input, error)
  }
}

function validateXMLStrict(input: string): void {
  const parser = new DOMParser()
  const doc = parser.parseFromString(input, 'application/xml')

  const errorNode = doc.querySelector('parsererror')
  if (errorNode) {
    throw new Error(errorNode.textContent || 'Invalid XML')
  }
}

function formatXMLError(input: string, error: unknown): FormatResult {
  if (error instanceof Error) {
    const { line, column } = parseXMLError(error.message)

    return {
      success: false,
      output: '',
      error: error.message,
      line,
      column,
    }
  }

  return {
    success: false,
    output: '',
    error: 'Invalid XML',
  }
}

function parseXMLError(message: string): { line?: number; column?: number } {
  // Firefox & Chrome expose different formats
  const lineMatch = message.match(/line\s+(\d+)/i)
  const columnMatch = message.match(/column\s+(\d+)/i)

  return {
    line: lineMatch ? Number(lineMatch[1]) : undefined,
    column: columnMatch ? Number(columnMatch[1]) : undefined,
  }
}

/**
 * Sort XML elements by tag name (ascending / descending)
 */
export function sortXML(
  input: string,
  options: {
    descending?: boolean
    indentation?: number
    minified?: boolean
  } = {}
): FormatResult {
  try {
    validateXMLStrict(input)

    const parser = new DOMParser()
    const serializer = new XMLSerializer()
    const doc = parser.parseFromString(input, 'application/xml')

    sortXMLElements(doc.documentElement, options.descending ?? false)

    const serialized = serializer.serializeToString(doc)

    if (options.minified) {
      return {
        success: true,
        output: serialized.replace(/>\s+</g, '><').trim(),
      }
    }

    const formatted = xmlFormatter(serialized, {
      indentation: indentToString(options.indentation ?? 2),
      collapseContent: true,
      lineSeparator: '\n',
    })

    return {
      success: true,
      output: formatted,
    }
  } catch (error) {
    return formatXMLError(input, error)
  }
}

function sortXMLElements(element: Element, descending: boolean): void {
  // Collect child ELEMENT nodes only
  const children = Array.from(element.children)

  if (children.length === 0) return

  // Sort by tag name
  children.sort((a, b) => {
    const result = a.tagName.localeCompare(b.tagName)
    return descending ? -result : result
  })

  // Remove existing children
  children.forEach(child => element.removeChild(child))

  // Re-append in sorted order
  children.forEach(child => element.appendChild(child))

  // Recurse
  children.forEach(child => sortXMLElements(child, descending))
}

function indentToString(indent: number): string {
  return ' '.repeat(Math.max(0, indent))
}
