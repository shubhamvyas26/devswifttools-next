'use client';

/**
 * ToolInput Component
 * Textarea or input for tool data entry
 */

import { useEffect, useRef } from 'react';
import { EditorPanel } from '../formatters/EditorLayout';

interface ToolInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  rows?: number;
  autoResize?: boolean;
  className?: string;
}

export function ToolInput({
  value,
  onChange,
  placeholder = 'Enter your input here...',
  label,
  rows = 10,
  autoResize = true,
  className = '',
}: ToolInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea based on content
  useEffect(() => {
    if (autoResize && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [value, autoResize]);

  return (
    <EditorPanel
      title={label || ""}
      codeSnippet={
        <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full px-4 py-3 font-mono text-sm 
          bg-white/70 dark:bg-[#030712]/70 
          backdrop-blur-xl 
          text-gray-900 dark:text-gray-100 
          placeholder-gray-400 dark:placeholder-gray-500
          focus:outline-none
          resize-none
          transition-all duration-200"
        style={autoResize ? { overflow: 'hidden' } : undefined}
      />
      }
    />
  );
}
