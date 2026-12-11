'use client';

/**
 * ToolInput: an input pane with a plain monospace textarea.
 */

import { EditorPanel } from '../formatters/EditorLayout';
import { bytes } from './Workbench';

interface ToolInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  rows?: number;
  autoResize?: boolean;
  className?: string;
  onSample?: () => void;
}

export function ToolInput({ value, onChange, placeholder = 'Paste or type here…', label, onSample }: ToolInputProps) {
  return (
    <EditorPanel
      title={label || 'Input'}
      showButtons={!!value}
      buttonsDiv={<span>{bytes(value)}</span>}
      tools={onSample && <button type="button" className="wb-btn ghost" onClick={onSample}>Load sample</button>}
      codeSnippet={
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={label || 'Input'}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
        />
      }
    />
  );
}
