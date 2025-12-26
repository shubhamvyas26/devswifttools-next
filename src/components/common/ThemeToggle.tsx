'use client';

import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * ThemeToggle Component
 *
 * Provides a button to toggle between light and dark themes.
 * Uses next-themes for theme management to avoid hydration mismatches.
 * Works seamlessly on both static (SSG) and client-side rendered pages.
 */
export function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme, resolvedTheme } = useTheme();

  // Prevent hydration mismatch by only rendering after mount
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    // Return a placeholder with same dimensions to avoid layout shift
    return (
      <button
        className="w-10 h-10 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900"
        aria-label="Loading theme toggle"
        disabled
      >
        <div className="w-5 h-5" />
      </button>
    );
  }

  const toggleTheme = () => {
    // Toggle between light and dark only
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <button
      onClick={toggleTheme}
      className="w-10 h-10 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-200 flex items-center justify-center text-slate-700 dark:text-slate-300"
      aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {resolvedTheme === 'dark' ? (
        <Sun className="w-5 h-5" />
      ) : (
        <Moon className="w-5 h-5" />
      )}
    </button>
  );
}
