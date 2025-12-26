'use client';

import { useState, useEffect } from 'react';
import { getItem, setItem } from '@/lib/storage';

/**
 * Simple hook to sync state with localStorage
 * Automatically respects the storage toggle setting
 */
export function useLocalStorage<T>(
  key: string,
  defaultValue: T
): [T, (value: T | ((prev: T) => T)) => void] {
  // Initialize with default value (prevents hydration mismatch)
  const [value, setValue] = useState<T>(defaultValue);
  const [mounted, setMounted] = useState(false);

  // Load from localStorage after mount
  useEffect(() => {
    const stored = getItem<T>(key, defaultValue);
    setValue(stored ?? defaultValue);
    setMounted(true);
  }, [key, defaultValue]);

  // Update localStorage when value changes
  useEffect(() => {
    if (mounted) {
      setItem(key, value);
    }
  }, [key, value, mounted]);

  return [value, setValue];
}
