'use client';

import { ThemeProvider } from 'next-themes';
import { SessionProvider } from 'next-auth/react';
import { SettingsProvider } from '@/lib/context/SettingsContext';
import { FontSizeProvider } from '@/components/providers/FontSizeProvider';
import { useEffect } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Report web vitals to analytics (only in production)
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
      import('web-vitals').then(({ }) => {});
    }
  }, []);

  // no session refetch on tab focus: each one is a billed Cloudflare Worker request
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        storageKey="devswifttools-theme"
      >
        <SettingsProvider>
          <FontSizeProvider>
            {children}
          </FontSizeProvider>
        </SettingsProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
