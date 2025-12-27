'use client';

/**
 * Settings Panel Component
 *
 * Allows users to configure:
 * - localStorage toggle (privacy control)
 * - Theme (light/dark/system)
 * - Editor settings
 */

import { useAppStore } from '@/lib/store/appStore';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { useToastStore } from '@/lib/store/toastStore';

export function SettingsPanel() {
  const { settings, updateSettings, clearAllData } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { addToast } = useToastStore();

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
        Settings
      </h1>
      <p className="text-gray-600 dark:text-gray-400 mb-8">
        Customize your DevSwiftTools experience
      </p>

      {/* Privacy Settings */}
      <section className="mb-8 p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
          Privacy Settings
        </h2>

        <div className="space-y-4">
          {/* localStorage Toggle */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <label
                htmlFor="localStorage"
                className="block font-medium text-gray-900 dark:text-gray-100 mb-1"
              >
                Enable localStorage
              </label>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Save your tool inputs and preferences in your browser. When disabled,
                nothing is stored and all data is cleared on page refresh.
              </p>
            </div>
            <input
              id="localStorage"
              type="checkbox"
              checked={settings.useLocalStorage}
              onChange={(e) => {
                updateSettings({ useLocalStorage: e.target.checked });
                addToast(
                  `localStorage ${e.target.checked ? 'enabled' : 'disabled'}`,
                  'info'
                );
              }}
              className="ml-4 mt-1 h-5 w-5 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
          </div>

          {/* Clear Data Button */}
          {settings.useLocalStorage && (
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => {
                  if (
                    window.confirm(
                      'Are you sure? This will clear all saved data including recent items and preferences.'
                    )
                  ) {
                    clearAllData();
                    addToast('All data cleared successfully', 'success');
                  }
                }}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
              >
                Clear All Data
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Appearance Settings */}
      <section className="mb-8 p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
          Appearance
        </h2>

        <div className="space-y-4">
          {/* Theme Selection */}
          <div>
            <label className="block font-medium text-gray-900 dark:text-gray-100 mb-2">
              Theme
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(['light', 'dark', 'system'] as const).map((themeOption) => (
                <button
                  key={themeOption}
                  onClick={() => {
                    setTheme(themeOption);
                    addToast(`Theme changed to ${themeOption}`, 'success');
                  }}
                  className={`px-4 py-2 rounded-lg border-2 transition-all ${
                    theme === themeOption
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-950 text-brand-700 dark:text-brand-300'
                      : 'border-gray-200 dark:border-gray-700 hover:border-brand-300 dark:hover:border-brand-700'
                  }`}
                >
                  <span className="capitalize">{themeOption}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Font Size */}
          <div>
            <label className="block font-medium text-gray-900 dark:text-gray-100 mb-2">
              Global Font Size
            </label>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Changes font size across the entire application
            </p>
            <div className="grid grid-cols-3 gap-3">
              {(['small', 'medium', 'large'] as const).map((size) => (
                <button
                  key={size}
                  onClick={() => {
                    updateSettings({ fontSize: size });
                    addToast(`Font size changed to ${size}`, 'success');
                  }}
                  className={`px-4 py-2 rounded-lg border-2 transition-all ${
                    settings.fontSize === size
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-950 text-brand-700 dark:text-brand-300'
                      : 'border-gray-200 dark:border-gray-700 hover:border-brand-300 dark:hover:border-brand-700'
                  }`}
                >
                  <span className="capitalize">{size}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Editor Settings */}
      <section className="mb-8 p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
          Editor Settings
        </h2>

        <div className="space-y-4">
          {/* Auto Format */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <label
                htmlFor="autoFormat"
                className="block font-medium text-gray-900 dark:text-gray-100 mb-1"
              >
                Auto Format
              </label>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Automatically format code when pasting
              </p>
            </div>
            <input
              id="autoFormat"
              type="checkbox"
              checked={settings.autoFormat}
              onChange={(e) => {
                updateSettings({ autoFormat: e.target.checked });
                addToast(
                  `Auto format ${e.target.checked ? 'enabled' : 'disabled'}`,
                  'success'
                );
              }}
              className="ml-4 mt-1 h-5 w-5 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
          </div>

          {/* Show Line Numbers */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <label
                htmlFor="lineNumbers"
                className="block font-medium text-gray-900 dark:text-gray-100 mb-1"
              >
                Show Line Numbers
              </label>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Display line numbers in code editors
              </p>
            </div>
            <input
              id="lineNumbers"
              type="checkbox"
              checked={settings.showLineNumbers}
              onChange={(e) => {
                updateSettings({ showLineNumbers: e.target.checked });
                addToast(
                  `Line numbers ${e.target.checked ? 'shown' : 'hidden'}`,
                  'success'
                );
              }}
              className="ml-4 mt-1 h-5 w-5 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
          </div>

          {/* Download File Type */}
          <div>
            <label className="block font-medium text-gray-900 dark:text-gray-100 mb-2">
              Download File Type
            </label>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Choose how formatted data should be downloaded
            </p>
            <div className="grid grid-cols-2 gap-3">
              {(['txt', 'inherit'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => {
                    updateSettings({ downloadFileType: type });
                    addToast(
                      `Download file type set to ${type === 'txt' ? 'always .txt' : 'match type'}`,
                      'success'
                    );
                  }}
                  className={`px-4 py-2 rounded-lg border-2 transition-all ${
                    settings.downloadFileType === type
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-950 text-brand-700 dark:text-brand-300'
                      : 'border-gray-200 dark:border-gray-700 hover:border-brand-300 dark:hover:border-brand-700'
                  }`}
                >
                  <span className="font-medium">
                    {type === 'txt' ? 'Always .txt' : 'Match Type'}
                  </span>
                  <p className="text-xs mt-1 text-gray-600 dark:text-gray-400">
                    {type === 'txt'
                      ? 'Download as .txt file'
                      : 'JSON→.json, XML→.xml'}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Info */}
      <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg">
        <p className="text-sm text-blue-800 dark:text-blue-200">
          <strong>Privacy Note:</strong> All settings and data are stored locally in
          your browser when localStorage is enabled. We never send your data to any
          server.
        </p>
      </div>
    </div>
  );
}
