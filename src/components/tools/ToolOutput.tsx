'use client';

/**
 * ToolOutput Component
 * Read-only output area with copy functionality
 */

import { Copy, Check } from 'lucide-react';
import { useState } from 'react';

interface ToolOutputProps {
  value: string;
  label?: string;
  placeholder?: string;
  className?: string;
  rows?: number;
}

export function ToolOutput({
  value,
  label,
  placeholder = 'Output will appear here...',
  className = '',
  rows = 10,
}: ToolOutputProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value) return;
    
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  return (
    <div className={`flex flex-col ${className}`}>
      <div className="flex items-center justify-between mb-2">
        {label && (
          <label className="block text-sm font-medium text-gray-900 dark:text-gray-100">
            {label}
          </label>
        )}
        {value && (
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium
              bg-white/70 dark:bg-[#030712]/70 
              backdrop-blur-xl 
              border border-slate-200/60 dark:border-white/15 
              rounded-lg
              text-gray-700 dark:text-gray-300
              hover:bg-gray-50 dark:hover:bg-gray-800
              transition-all duration-200"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy
              </>
            )}
          </button>
        )}
      </div>
      <textarea
        value={value}
        placeholder={placeholder}
        readOnly
        rows={rows}
        className="w-full px-4 py-3 font-mono text-sm 
          bg-white/70 dark:bg-[#030712]/70 
          backdrop-blur-xl 
          border border-slate-200/60 dark:border-white/15 
          rounded-xl 
          text-gray-900 dark:text-gray-100 
          placeholder-gray-400 dark:placeholder-gray-500
          resize-none
          cursor-default
          transition-all duration-200"
      />
    </div>
  );
}
