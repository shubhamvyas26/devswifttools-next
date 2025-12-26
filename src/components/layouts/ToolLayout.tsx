import { ReactNode } from 'react';

interface ToolLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
}

export function ToolLayout({ children, title, description }: ToolLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Tool Header */}
      <div className="bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-gray-400">
              {description}
            </p>
          )}
        </div>
      </div>

      {/* Tool Content */}
      <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white dark:bg-gray-950 rounded-lg border border-gray-200 dark:border-gray-800 shadow-sm">
          {children}
        </div>
      </div>

      {/* Tool Footer */}
      <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="text-center text-sm text-gray-500 dark:text-gray-400">
          <p>
            All processing happens in your browser. Your data never leaves your device.
          </p>
        </div>
      </div>
    </div>
  );
}
