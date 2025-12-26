import React from 'react';
import { CopyButton } from './CopyButton';

interface CodeExampleProps {
  title?: string;
  input?: string;
  output?: string;
  code?: string;
  language?: string;
  description?: string;
}

/**
 * Server-side component for displaying code examples
 * Uses client-side CopyButton for interactive functionality
 */
export const CodeExample: React.FC<CodeExampleProps> = ({
  title,
  input,
  output,
  code,
  language = 'json',
  description,
}) => {
  return (
    <div className="space-y-3">
      {title && (
        <h4 className="font-semibold text-slate-900 dark:text-gray-100">{title}</h4>
      )}
      {description && (
        <p className="text-sm text-gray-600 dark:text-gray-400">{description}</p>
      )}

      {/* Single code block */}
      {code && !input && !output && (
        <div className="relative">
          <div className="absolute top-3 right-3 z-10">
            <CopyButton text={code} />
          </div>
          <pre className="bg-gray-50 dark:bg-gray-900/50 border border-slate-200/60 dark:border-white/15 rounded-lg p-4 overflow-x-auto">
            <code className="text-sm font-mono text-gray-800 dark:text-gray-200">
              {code}
            </code>
          </pre>
        </div>
      )}

      {/* Input/Output pair */}
      {(input || output) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {input && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  Input
                </span>
                <CopyButton text={input} />
              </div>
              <pre className="bg-red-50/50 dark:bg-red-950/20 border border-red-200/60 dark:border-red-900/30 rounded-lg p-3 overflow-x-auto">
                <code className="text-xs font-mono text-gray-800 dark:text-gray-200 whitespace-pre">
                  {input}
                </code>
              </pre>
            </div>
          )}

          {output && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  Output
                </span>
                <CopyButton text={output} />
              </div>
              <pre className="bg-green-50/50 dark:bg-green-950/20 border border-green-200/60 dark:border-green-900/30 rounded-lg p-3 overflow-x-auto">
                <code className="text-xs font-mono text-gray-800 dark:text-gray-200 whitespace-pre">
                  {output}
                </code>
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
