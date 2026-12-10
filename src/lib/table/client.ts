'use client';
/** Owns the table worker. Cancel terminates it and starts a fresh one with the same files. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { sizeError, type FileMeta, type Req, type Res, type Source } from './engine.ts';
import type { ExportFormat } from './io.ts';
import type { Opts } from '../tools/types.ts';

type Ask = Req extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never;

export function useTableWorker() {
  const worker = useRef<Worker | null>(null);
  const waiting = useRef(new Map<number, (r: Res) => void>());
  const seq = useRef(0);
  const latestRun = useRef(0);
  const kept = useRef<File[]>([]);
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [busy, setBusy] = useState(false);

  const send = useCallback((req: Ask) => new Promise<Res>((resolve) => {
    const id = ++seq.current;
    waiting.current.set(id, resolve);
    worker.current!.postMessage({ ...req, id });
  }), []);

  const spawn = useCallback(() => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<Res>) => { const done = waiting.current.get(e.data.id); waiting.current.delete(e.data.id); done?.(e.data); };
    worker.current = w;
  }, []);

  const load = useCallback(async (list: File[]) => {
    if (!list.length) { setFiles([]); return; }
    const r = await send({ type: 'add', files: await Promise.all(list.map(async (f) => ({ name: f.name, buf: await f.arrayBuffer() }))) });
    if (r.type === 'files') setFiles(r.files);
    if (r.type === 'error') throw new Error(r.message);
  }, [send]);

  useEffect(() => { spawn(); return () => worker.current?.terminate(); }, [spawn]);

  return {
    files,
    busy,
    add: async (list: File[]) => {
      // checked before reading, so a huge file is never loaded into the tab
      const tooBig = sizeError(list, kept.current.reduce((a, f) => a + f.size, 0));
      if (tooBig) throw new Error(tooBig);
      kept.current = [...kept.current, ...list];
      await load(list);
    },
    remove: async (i: number) => { kept.current.splice(i, 1); const r = await send({ type: 'remove', file: i }); if (r.type === 'files') setFiles(r.files); },
    /** Resolves to null when a newer run replaced this one. */
    run: async (mod: string, slug: string, source: Source, opts: Opts, outTable: boolean, sources?: Source[]) => {
      const mine = ++latestRun.current;
      setBusy(true);
      const r = await send({ type: 'run', mod, slug, source, sources, opts, outTable });
      if (mine !== latestRun.current) return null;
      setBusy(false);
      return r;
    },
    page: async (start: number, count: number) => { const r = await send({ type: 'page', start, count }); return r.type === 'page' ? r.rows : []; },
    full: async (mime: string) => { const r = await send({ type: 'full', mime }); return r.type === 'blob' ? r.blob : null; },
    exportAs: async (format: ExportFormat, bom: boolean) => { const r = await send({ type: 'export', format, bom }); if (r.type === 'error') throw new Error(r.message); return r.type === 'blob' ? r.blob : null; },
    cancel: async () => {
      worker.current?.terminate();
      latestRun.current++;
      for (const done of waiting.current.values()) done({ id: -1, type: 'error', message: 'Cancelled.' });
      waiting.current.clear();
      setBusy(false);
      spawn();
      // the new worker gets the same files back; the page's file list (and so the run effect) stays as it was
      if (kept.current.length) await send({ type: 'add', files: await Promise.all(kept.current.map(async (f) => ({ name: f.name, buf: await f.arrayBuffer() }))) });
    },
  };
}
