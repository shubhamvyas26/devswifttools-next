import {
  lineNumbers,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
} from '@codemirror/view'

import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands'
import {
  bracketMatching,
  foldKeymap,
  indentOnInput,
  foldGutter,
} from '@codemirror/language'
import {
  closeBrackets,
  closeBracketsKeymap,
  autocompletion,
  completionKeymap,
} from '@codemirror/autocomplete'
import {
  highlightSelectionMatches,
} from '@codemirror/search'
import { keymap } from '@codemirror/view'

/**
 * Extended setup with all features for advanced editors
 * Includes line numbers, code folding, bracket matching, autocompletion, search, etc.
 */
export const advancedSetup = [
  highlightSpecialChars(),
  history(),
  foldGutter(),
  // drawSelection(),
  dropCursor(),
  // EditorState.allowMultipleSelections.of(true),
  indentOnInput(),
  bracketMatching(),
  closeBrackets(),
  autocompletion(),
  lineNumbers(),
  rectangularSelection(),
  crosshairCursor(),
  highlightSelectionMatches(),
  keymap.of([
    ...closeBracketsKeymap,
    ...defaultKeymap,
    // ...searchKeymap,
    ...historyKeymap,
    ...foldKeymap,
    ...completionKeymap,
    indentWithTab,
  ]),
]

/**
 * Minimal setup for basic editors
 * Only includes essential features like line numbers and basic editing
 */
export const basicEditorSetup = [
  highlightSpecialChars(),
  history(),
  drawSelection(),
  lineNumbers(),
  dropCursor(),
  indentOnInput(),
  bracketMatching(),
  rectangularSelection(),
  autocompletion(),
  keymap.of([
    ...defaultKeymap,
    ...historyKeymap,
    indentWithTab,
  ]),
]
