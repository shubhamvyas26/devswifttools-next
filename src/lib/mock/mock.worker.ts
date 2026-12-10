import { createGenerator } from './generate';
import { FORMAT, sheetRows, writer, type Format } from './formats';

export type { Format };
export type Job = { schema: unknown; count: number; seed?: number; format: Format; file?: FileSystemFileHandle; table?: string };
const PREVIEW = 100;
const BATCH = 2000;
const FOLD = 32 << 20; // fold text into a Blob every ~32M chars: browsers can page Blobs to disk, not strings

// Builds records off the main thread in batches so progress can be shown. With a file handle (Chrome, Edge)
// every batch goes straight to disk, which is how a 10M-row file fits; otherwise the result is one Blob.
self.onmessage = async (e: MessageEvent<Job>) => {
  const { schema, count, seed, format, file, table } = e.data;
  let out: FileSystemWritableFileStream | null = null;
  try {
    const g = createGenerator(schema, { seed });
    const preview = Array.from({ length: Math.min(PREVIEW, count) }, () => g.next());
    const nextRecord = (i: number) => (i < preview.length ? preview[i] : g.next());
    const type = FORMAT[format].type;
    out = file ? await file.createWritable() : null;
    let blob = new Blob([], { type });
    let parts: string[] = [];
    let pending = 0;
    let written = 0;
    const emit = async (s: string, force = false) => {
      if (s) { parts.push(s); pending += s.length; }
      if (!force && pending < FOLD) return;
      const chunk = parts.join('');
      parts = [];
      pending = 0;
      written += chunk.length;
      if (out) await out.write(chunk);
      else blob = new Blob([blob, chunk], { type });
    };

    if (format === 'xlsx') {
      const XLSX = await import('xlsx');
      const records = Array.from({ length: count }, (_, i) => nextRecord(i));
      self.postMessage({ progress: 0.9, bytes: 0 });
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(sheetRows(records)), 'Data');
      const data = XLSX.write(book, { type: 'array', bookType: 'xlsx', compression: true }) as ArrayBuffer;
      if (out) await out.write(data);
      else blob = new Blob([data], { type });
    } else {
      const w = writer(format, preview, count, table);
      await emit(w.head);
      let batch: string[] = [];
      for (let i = 0; i < count; i++) {
        batch.push(w.row(nextRecord(i), i));
        if (batch.length === BATCH || i === count - 1) {
          await emit(batch.join(''));
          batch = [];
          self.postMessage({ progress: (i + 1) / count, bytes: written + pending });
        }
      }
      await emit(w.tail, true);
    }
    if (out) await out.close();
    self.postMessage({ done: true, preview, blob: out ? null : blob, size: out ? (await file!.getFile()).size : blob.size });
  } catch (err) {
    await out?.abort().catch(() => {}); // leave no half-written file behind
    self.postMessage({ error: (err as Error).message });
  }
};
