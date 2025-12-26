/**
 * HTML Formatter Utilities
 *
 * Features:
 * - Beautify (format with indentation)
 * - Minify (remove whitespace)
 * - Validate (check syntax)
 */

import prettier from 'prettier/standalone';
import htmlParser from 'prettier/plugins/html';

export interface FormatResult {
  success: boolean;
  output: string;
  error?: string;
}

export async function beautifyHTML(
  input: string,
  indent: number = 2
): Promise<FormatResult> {
  try {
    const formatted = await prettier.format(input, {
      parser: 'html',
      plugins: [htmlParser],
      tabWidth: indent,
      printWidth: 80,
      htmlWhitespaceSensitivity: 'css',
    });

    return {
      success: true,
      output: formatted.trim(),
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error formatting HTML',
    };
  }
}

export function minifyHTML(input: string): FormatResult {
  try {
    // Remove comments, extra whitespace, and newlines
    const minified = input
      .replace(/<!--[\s\S]*?-->/g, '') // Remove comments
      .replace(/>\s+</g, '><') // Remove whitespace between tags
      .replace(/\s{2,}/g, ' ') // Collapse multiple spaces
      .trim();

    return {
      success: true,
      output: minified,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error minifying HTML',
    };
  }
}

export function validateHTML(input: string): FormatResult {
  try {
    if (!input.trim()) {
      throw new Error('Empty HTML');
    }

    // Use DOMParser for validation
    const parser = new DOMParser();
    const doc = parser.parseFromString(input, 'text/html');

    // Check for parser errors
    const errorNode = doc.querySelector('parsererror');
    if (errorNode) {
      throw new Error(errorNode.textContent || 'Invalid HTML');
    }

    // Basic tag balance check
    const openTags = input.match(/<(\w+)[^>]*>/g) || [];
    const closeTags = input.match(/<\/(\w+)>/g) || [];

    // Filter out self-closing tags
    const selfClosingTags = ['img', 'br', 'hr', 'input', 'meta', 'link'];
    const openTagNames = openTags
      .map(tag => tag.match(/<(\w+)/)?.[1])
      .filter(tag => tag && !selfClosingTags.includes(tag.toLowerCase()));

    const closeTagNames = closeTags.map(tag => tag.match(/<\/(\w+)>/)?.[1]).filter(Boolean);

    if (openTagNames.length !== closeTagNames.length) {
      console.warn('Warning: Potentially unbalanced tags');
    }

    return {
      success: true,
      output: '✓ Valid HTML',
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Invalid HTML',
    };
  }
}

// Synchronous version using simple formatting
export function beautifyHTMLSync(input: string, indent: number = 2): FormatResult {
  try {
    const formatted = simpleHTMLFormat(input, indent);
    return {
      success: true,
      output: formatted,
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Error formatting HTML',
    };
  }
}

function simpleHTMLFormat(html: string, indent: number): string {
  const tab = ' '.repeat(indent);
  let formatted = '';
  let indentLevel = 0;

  // Split by tags
  const tokens = html.split(/(<[^>]+>)/g).filter(token => token.trim());

  tokens.forEach(token => {
    if (token.startsWith('</')) {
      // Closing tag
      indentLevel--;
      formatted += tab.repeat(Math.max(0, indentLevel)) + token + '\n';
    } else if (token.startsWith('<')) {
      // Opening tag
      formatted += tab.repeat(indentLevel) + token + '\n';
      // Check if self-closing or void element
      if (!token.endsWith('/>') && !isVoidElement(token)) {
        indentLevel++;
      }
    } else {
      // Text content
      const trimmed = token.trim();
      if (trimmed) {
        formatted += tab.repeat(indentLevel) + trimmed + '\n';
      }
    }
  });

  return formatted.trim();
}

function isVoidElement(tag: string): boolean {
  const voidElements = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'];
  const tagName = tag.match(/<(\w+)/)?.[1]?.toLowerCase();
  return tagName ? voidElements.includes(tagName) : false;
}
