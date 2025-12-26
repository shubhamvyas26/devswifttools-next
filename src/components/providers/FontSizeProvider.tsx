'use client';

/**
 * Font Size Provider
 * Syncs font size changes to the DOM (initial class is set by script in layout.tsx)
 */

import { useAppStore } from '@/lib/store/appStore';
import { useEffect, useRef } from 'react';

export function FontSizeProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useAppStore();
  const isInitialMount = useRef(true);

  useEffect(() => {
    // Skip the initial mount to prevent hydration mismatch
    // The font size class is already applied by the script in layout.tsx
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    // Only update when user changes the setting
    const root = document.documentElement;
    root.classList.remove('font-size-small', 'font-size-medium', 'font-size-large');
    root.classList.add(`font-size-${settings.fontSize}`);
  }, [settings.fontSize]);

  return <>{children}</>;
}
