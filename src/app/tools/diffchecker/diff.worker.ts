import { compare } from '@/lib/diff/compare';

// Runs the diff off the main thread so typing never stalls.
self.onmessage = (e: MessageEvent) => {
  const { id, a, b, o, force, names, csvKey } = e.data;
  try { self.postMessage({ id, result: compare(a, b, o, force, names, csvKey) }); }
  catch (err) { self.postMessage({ id, error: (err as Error).message }); }
};
