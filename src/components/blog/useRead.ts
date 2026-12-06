'use client';
import { useEffect, useState } from 'react';
import { loadRead, READ_EVENT, READ_KEY } from '@/lib/learn/read';

/** Articles this browser has read, kept in sync across tabs. Empty until mounted (no SSR mismatch). */
export function useRead(): Record<string, number> {
  const [read, setRead] = useState<Record<string, number>>({});
  useEffect(() => {
    const sync = () => setRead(loadRead());
    const onStorage = (e: StorageEvent) => { if (e.key === READ_KEY) sync(); };
    sync();
    window.addEventListener(READ_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(READ_EVENT, sync); window.removeEventListener('storage', onStorage); };
  }, []);
  return read;
}
