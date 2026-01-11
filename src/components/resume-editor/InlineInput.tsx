'use client';

/**
 * Inline Input Component
 * Editable text input that looks like static text until focused
 */

import { useState, useRef, useEffect } from 'react';

interface InlineInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  multiline?: boolean;
  rows?: number;
}

export function InlineInput({
  value,
  onChange,
  placeholder = 'Click to edit',
  className = '',
  multiline = false,
  rows = 3,
}: InlineInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleFocus = () => {
    setIsEditing(true);
  };

  const handleBlur = () => {
    setIsEditing(false);
    if (localValue !== value) {
      onChange(localValue);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setLocalValue(e.target.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!multiline && e.key === 'Enter') {
      e.preventDefault();
      inputRef.current?.blur();
    }
    if (e.key === 'Escape') {
      setLocalValue(value);
      inputRef.current?.blur();
    }
  };

  const baseClassName = `
    w-full bg-transparent border-0 outline-none resize-none
    ${isEditing ? 'ring-2 ring-indigo-500 ring-offset-2 rounded px-2 -mx-2' : 'hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded px-2 -mx-2 cursor-text'}
    ${!value && !localValue ? 'text-slate-400 italic' : ''}
    ${className}
  `;

  if (multiline) {
    return (
      <textarea
        ref={inputRef as React.RefObject<HTMLTextAreaElement>}
        value={localValue}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={rows}
        className={baseClassName}
      />
    );
  }

  return (
    <input
      ref={inputRef as React.RefObject<HTMLInputElement>}
      type="text"
      value={localValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      className={baseClassName}
    />
  );
}
