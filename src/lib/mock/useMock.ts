'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Format, Job } from './mock.worker';

export type { Format };
// blob is null when the file was written straight to disk; text is kept only for files small enough to copy (5 MB).
export type MockResult = { preview: unknown[]; blob: Blob | null; size: number; count: number; format: Format; text: string | null };
const COPY_LIMIT = 5_000_000;

/** Runs mock generation in a Web Worker. Cancel terminates the worker (a file being written is discarded). */
export function useMock() {
  const worker = useRef<Worker | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [bytes, setBytes] = useState(0);
  const [result, setResult] = useState<MockResult | null>(null);
  const [error, setError] = useState('');

  const cancel = useCallback(() => { worker.current?.terminate(); worker.current = null; setProgress(null); }, []);
  useEffect(() => cancel, [cancel]);

  const run = useCallback((schema: unknown, count: number, format: Format, seed?: number, extra: Pick<Job, 'file' | 'table'> = {}) => {
    cancel();
    setError('');
    setResult(null);
    setProgress(0);
    setBytes(0);
    const w = new Worker(new URL('./mock.worker.ts', import.meta.url));
    worker.current = w;
    w.onmessage = async (e) => {
      const d = e.data;
      if (d.progress !== undefined) { setBytes(d.bytes ?? 0); return setProgress(d.progress); }
      if (d.error) setError(d.error);
      else {
        const text = d.blob && format !== 'xlsx' && d.blob.size <= COPY_LIMIT ? await d.blob.text() : null;
        setResult({ preview: d.preview, blob: d.blob, size: d.size, count, format, text });
      }
      w.terminate();
      worker.current = null;
      setProgress(null);
    };
    w.onerror = (e) => { setError(e.message || 'Generation failed'); cancel(); };
    w.postMessage({ schema, count, format, seed, ...extra } satisfies Job);
  }, [cancel]);

  return { run, cancel, progress, bytes, result, error, fail: setError, clear: () => { setResult(null); setError(''); } };
}
