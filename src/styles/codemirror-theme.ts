// ============================================================================
// CodeMirror Theme Configuration
// ============================================================================
// Combined light and dark theme with syntax highlighting

import { EditorView } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

// ============================================================================
// LIGHT THEME
// ============================================================================

const lightThemeSettings = {
  background: '#ffffff',
  foreground: '#495164',
  caret: '#3b82f6',
  selection: '#bfdbfe',
  selectionOpacity: '0.4',
  selectionMatch: '#fef08a',
  selectionMatchOpacity: '0.3',
  gutterBackground: 'transparent',
  gutterForeground: '#8291a9',
  gutterBorder: '#dde4ee',
  lineHighlight: '#f9fafb',
  activeLineGutterBg: '#f9fafb',
}

const lightHighlightStyle = HighlightStyle.define([
  { tag: t.comment, color: '#787b80' },
  { tag: t.lineComment, color: '#787b80' },
  { tag: t.blockComment, color: '#787b80' },
  { tag: t.docComment, color: '#787b80' },

  { tag: t.definition(t.typeName), color: '#194a7b' },
  { tag: t.typeName, color: '#194a7b' },
  { tag: t.className, color: '#000000' },

  { tag: t.tagName, color: '#1e47e5' },
  { tag: t.variableName, color: '#1e47e5' },
  { tag: t.propertyName, color: '#1e47e5' },
  { tag: t.definition(t.propertyName), color: '#000000' },
  { tag: t.special(t.propertyName), color: '#000000' },

  { tag: t.attributeName, color: '#5f89f0' },
  { tag: t.labelName, color: '#000000' },
  { tag: t.namespace, color: '#000000' },

  { tag: t.string, color: '#1c9f2f' },
  { tag: t.special(t.string), color: '#000000' },
  { tag: t.attributeValue, color: '#1e9f2f' },

  { tag: t.number, color: '#e2400d' },
  { tag: t.integer, color: '#e2400d' },
  { tag: t.float, color: '#e2400d' },

  { tag: t.bool, color: '#ff1100' },
  { tag: t.regexp, color: '#00ffee' },
  { tag: t.escape, color: '#1c9f2f' },
  { tag: t.null, color: '#0e0aff' },

  { tag: t.angleBracket, color: '#7e0ae5' },
  { tag: t.squareBracket, color: '#7e0ae5' },
  { tag: t.brace, color: '#7e0ae5' },

  { tag: t.keyword, color: '#1e47e5' },
  { tag: t.operator, color: '#000000' },
  { tag: t.punctuation, color: '#000000' },
])

export const lightTheme = [
  EditorView.theme(
    {
      '.cm-content': {
        color: lightThemeSettings.foreground,
        backgroundColor: lightThemeSettings.background,
        caretColor: lightThemeSettings.caret,
      },
      '.cm-gutters': {
        backgroundColor: lightThemeSettings.gutterBackground,
        borderRightColor: lightThemeSettings.gutterBorder,
        color: lightThemeSettings.gutterForeground,
      },
      '.cm-activeLineGutter': {
        backgroundColor: lightThemeSettings.activeLineGutterBg,
      },
      '.cm-activeLine': {
        backgroundColor: lightThemeSettings.lineHighlight,
      },
      '.cm-cursor': {
        borderLeftColor: lightThemeSettings.caret,
        borderLeftWidth: '2px',
      },
      // Selection styling - multiple selectors for compatibility
      '.cm-selectionBackground': {
        backgroundColor: `rgba(191, 219, 254, ${lightThemeSettings.selectionOpacity})`,
      },
      '.cm-selectionLayer .cm-selectionBackground': {
        backgroundColor: `rgba(191, 219, 254, ${lightThemeSettings.selectionOpacity})`,
      },
      '.cm-content ::selection': {
        backgroundColor: `rgba(191, 219, 254, ${lightThemeSettings.selectionOpacity})`,
      },
      '&.cm-focused .cm-selectionBackground': {
        backgroundColor: `rgba(59, 130, 246, 0.5)`,
      },
      '&.cm-focused .cm-selectionLayer .cm-selectionBackground': {
        backgroundColor: `rgba(59, 130, 246, 0.5)`,
      },
      '&.cm-focused .cm-content ::selection': {
        backgroundColor: `rgba(59, 130, 246, 0.5)`,
      },
      // Selection matches
      '.cm-selectionMatch': {
        backgroundColor: `rgba(254, 240, 138, ${lightThemeSettings.selectionMatchOpacity})`,
        outline: '1px solid rgba(245, 158, 11, 0.4)',
      },
      // Search results
      '.cm-searchMatch': {
        backgroundColor: 'rgba(251, 191, 36, 0.3)',
        outline: '1px solid rgba(217, 119, 6, 0.4)',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'rgba(249, 115, 22, 0.5)',
        outline: '1px solid rgba(194, 65, 12, 0.6)',
      },
      // Bracket matching
      '.cm-matchingBracket': {
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
        outline: '1px solid rgba(59, 130, 246, 0.4)',
      },
      '.cm-nonmatchingBracket': {
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        outline: '1px solid rgba(239, 68, 68, 0.3)',
      },
    },
    { dark: false }
  ),
  syntaxHighlighting(lightHighlightStyle),
]

// ============================================================================
// DARK THEME
// ============================================================================

const darkThemeSettings = {
  background: 'transparent',
  foreground: '#cbd5e1',
  caret: '#60a5fa',
  selection: '#151a23',
  selectionOpacity: '0.5',
  selectionMatch: '#713f12',
  selectionMatchOpacity: '0.4',
  gutterBackground: 'transparent',
  gutterForeground: '#64748b',
  gutterBorder: '#EDF1F6',
  gutterActiveForeground: '#ffffff',
  lineHighlight: '#171717',
  activeLineGutterBg: 'transparent',
}

const darkHighlightStyle = HighlightStyle.define([
  { tag: t.comment, color: '#6b7280' },
  { tag: t.lineComment, color: '#6c7180' },
  { tag: t.blockComment, color: '#6c7080' },
  { tag: t.docComment, color: '#6c7081' },

  { tag: t.definition(t.typeName), color: '#93c5fd' },
  { tag: t.typeName, color: '#93c5fd' },
  { tag: t.className, color: '#ffffff' },

  { tag: t.tagName, color: '#60a5fa' },
  { tag: t.variableName, color: '#60a5fa' },
  { tag: t.propertyName, color: '#60a5fa' },
  { tag: t.definition(t.propertyName), color: '#ffffff' },
  { tag: t.special(t.propertyName), color: '#ffffff' },

  { tag: t.attributeName, color: '#b1c6ff' },
  { tag: t.labelName, color: '#ffffff' },
  { tag: t.namespace, color: '#ffffff' },

  { tag: t.string, color: '#4ade80' },
  { tag: t.special(t.string), color: '#ffffff' },
  { tag: t.attributeValue, color: '#4ade80' },

  { tag: t.number, color: '#facc15' },
  { tag: t.integer, color: '#facc15' },
  { tag: t.float, color: '#facc15' },

  { tag: t.bool, color: '#f87171' },
  { tag: t.regexp, color: '#00ffee' },
  { tag: t.escape, color: '#4ade80' },
  { tag: t.null, color: '#60a5fa' },

  { tag: t.angleBracket, color: '#c084fc' },
  { tag: t.squareBracket, color: '#c084fc' },
  { tag: t.brace, color: '#c084fc' },

  { tag: t.keyword, color: '#60a5fa' },
  { tag: t.operator, color: '#ffffff' },
  { tag: t.punctuation, color: '#ffffff' },
])

export const darkTheme = [
  EditorView.theme(
    {
      '.cm-content': {
        color: darkThemeSettings.foreground,
        backgroundColor: darkThemeSettings.background,
        caretColor: darkThemeSettings.caret,
      },
      '.cm-gutters': {
        backgroundColor: darkThemeSettings.gutterBackground,
        borderRightColor: darkThemeSettings.gutterBorder,
        color: darkThemeSettings.gutterForeground,
      },
      '.cm-activeLineGutter': {
        backgroundColor: darkThemeSettings.activeLineGutterBg,
      },
      '.cm-activeLine': {
        backgroundColor: darkThemeSettings.lineHighlight,
      },
      '.cm-cursor': {
        borderLeftColor: darkThemeSettings.caret,
        borderLeftWidth: '2px',
      },
      // Selection styling - multiple selectors for compatibility
      '.cm-selectionBackground': {
        backgroundColor: `rgba(30, 58, 138, ${darkThemeSettings.selectionOpacity})`,
      },
      '.cm-selectionLayer .cm-selectionBackground': {
        backgroundColor: `rgba(30, 58, 138, ${darkThemeSettings.selectionOpacity})`,
      },
      '.cm-content ::selection': {
        backgroundColor: `rgba(30, 58, 138, ${darkThemeSettings.selectionOpacity})`,
      },
      '&.cm-focused .cm-selectionBackground': {
        backgroundColor: `rgba(96, 165, 250, 0.4)`,
      },
      '&.cm-focused .cm-selectionLayer .cm-selectionBackground': {
        backgroundColor: `rgba(96, 165, 250, 0.4)`,
      },
      '&.cm-focused .cm-content ::selection': {
        backgroundColor: `rgba(96, 165, 250, 0.4)`,
      },
      // Selection matches
      '.cm-selectionMatch': {
        backgroundColor: `rgba(113, 63, 18, ${darkThemeSettings.selectionMatchOpacity})`,
        outline: '1px solid rgba(180, 83, 9, 0.5)',
      },
      // Search results
      '.cm-searchMatch': {
        backgroundColor: 'rgba(251, 146, 60, 0.2)',
        outline: '1px solid rgba(251, 146, 60, 0.5)',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'rgba(251, 146, 60, 0.4)',
        outline: '1px solid rgba(251, 146, 60, 0.7)',
      },
      // Bracket matching
      '.cm-matchingBracket': {
        backgroundColor: 'rgba(96, 165, 250, 0.2)',
        outline: '1px solid rgba(96, 165, 250, 0.5)',
      },
      '.cm-nonmatchingBracket': {
        backgroundColor: 'rgba(248, 113, 113, 0.15)',
        outline: '1px solid rgba(248, 113, 113, 0.4)',
      },
    },
    { dark: true }
  ),
  syntaxHighlighting(darkHighlightStyle),
]
