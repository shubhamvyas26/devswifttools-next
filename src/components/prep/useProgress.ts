'use client';
import { useEffect, useState } from 'react';
import { EMPTY, read, write, type Progress } from '@/lib/prep/progress.ts';

export function useProgress(): [Progress, typeof write] {
  const [p, setP] = useState<Progress>(EMPTY);
  useEffect(() => {
    const sync = () => setP(read());
    sync();
    window.addEventListener('prep:progress', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('prep:progress', sync); window.removeEventListener('storage', sync); };
  }, []);
  return [p, write];
}
