'use client';

import { ThemeProvider } from 'next-themes';
import { SettingsProvider } from '@/lib/context/SettingsContext';
import { FontSizeProvider } from '@/components/providers/FontSizeProvider';
import { useEffect } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Report web vitals to analytics (only in production)
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
      import('web-vitals').then(({ onCLS, onFID, onFCP, onLCP, onTTFB }) => {
        onCLS(console.log);
        onFID(console.log);
        onFCP(console.log);
        onLCP(console.log);
        onTTFB(console.log);
      });
    }
  }, []);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="devswifttools-theme"
    >
      <SettingsProvider>
        <FontSizeProvider>
          {children}
        </FontSizeProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}
