'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { isStorageEnabled, setStorageEnabled } from '@/lib/storage';

interface SettingsContextType {
  enableStorage: boolean;
  setEnableStorage: (enabled: boolean) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [enableStorage, setEnableStorageState] = useState(true);
  const [mounted, setMounted] = useState(false);

  // Load initial state from localStorage
  useEffect(() => {
    setEnableStorageState(isStorageEnabled());
    setMounted(true);
  }, []);

  const setEnableStorage = (enabled: boolean) => {
    setEnableStorageState(enabled);
    setStorageEnabled(enabled);
  };

  // Prevent hydration mismatch
  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <SettingsContext.Provider value={{ enableStorage, setEnableStorage }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
