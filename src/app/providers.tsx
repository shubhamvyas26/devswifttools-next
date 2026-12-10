'use client';

import { ThemeProvider } from 'next-themes';
import { SessionProvider, useSession } from 'next-auth/react';
import { SettingsProvider } from '@/lib/context/SettingsContext';
import { FontSizeProvider } from '@/components/providers/FontSizeProvider';
import { useEffect } from 'react';

// Every /api/auth/session call is a billed Cloudflare Worker request. Only browsers that signed in here ask for it:
// the login button sets this mark and a signed-out answer clears it. Anonymous visitors make no session request.
const SIGNED_IN = 'dst-signed-in';
export const markSignedIn = () => { try { localStorage.setItem(SIGNED_IN, '1'); } catch { /* storage blocked */ } };
export const clearSignedIn = () => { try { localStorage.removeItem(SIGNED_IN); } catch { /* storage blocked */ } };
const wasSignedIn = () => { try { return localStorage.getItem(SIGNED_IN) === '1'; } catch { return false; } };

function ForgetSignedOut() {
  const { status } = useSession();
  useEffect(() => { if (status === 'unauthenticated') clearSignedIn(); }, [status]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Report web vitals to analytics (only in production)
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
      import('web-vitals').then(({ }) => {});
    }
  }, []);

  // null = known signed out (no request); undefined = fetch. The navbar renders the same for both, so hydration matches.
  const initial = typeof window !== 'undefined' && !wasSignedIn() ? null : undefined;
  return (
    <SessionProvider session={initial} refetchOnWindowFocus={false}>
      <ForgetSignedOut />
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
    </SessionProvider>
  );
}
