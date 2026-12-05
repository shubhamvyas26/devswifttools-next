import type { Face, Page } from './types.ts';
import type { FontBytes } from './fonts.ts';

export async function toPdf(pages: Page[], bytes: FontBytes, meta: { name: string; lang: string }): Promise<Uint8Array> {
  const [{ PDFDocument, PDFString, rgb }, fontkitMod] = await Promise.all([import('@cantoo/pdf-lib'), import('@pdf-lib/fontkit')]);
  const doc = await PDFDocument.create();
  const fk = ((fontkitMod as { default?: unknown }).default ?? fontkitMod) as Parameters<typeof doc.registerFontkit>[0];
  // The fork calls subset.encode() with no stream, which @pdf-lib/fontkit's restructure encoder can't do; answer that call from encodeStream().
  doc.registerFontkit({
    create: (...a: Parameters<typeof fk.create>) => {
      const f = fk.create(...a) as any;
      const cs = f.createSubset.bind(f);
      f.createSubset = () => {
        const sub = cs(), enc = sub.encode.bind(sub);
        sub.encode = (st?: unknown) => st ? enc(st) : new Promise<Uint8Array>((ok, no) => {
          const parts: Uint8Array[] = [];
          sub.encodeStream().on('data', (b: Uint8Array) => parts.push(b)).on('end', () => ok(new Uint8Array(parts.flatMap((p) => [...p])))).on('error', no);
        });
        return sub;
      };
      return f;
    },
  } as typeof fk);
  const font = {} as Record<Face, Awaited<ReturnType<typeof doc.embedFont>>>;
  for (const k of ['regular', 'semibold', 'bold'] as Face[]) font[k] = await doc.embedFont(bytes[k], { subset: true });
  const name = meta.name.trim();
  doc.setTitle(name ? `${name} – Resume` : 'Resume', { showInWindowTitleBar: true });
  if (name) doc.setAuthor(name);
  doc.setCreator('DevSwiftTools Resume Builder');
  doc.setProducer('DevSwiftTools Resume Builder');
  doc.setLanguage(meta.lang);
  for (const p of pages) {
    const page = doc.addPage([p.w, p.h]);
    for (const r of p.runs) { // array order is the reading order
      const f = font[r.face];
      page.drawText(r.text, { x: r.x, y: p.h - r.y, size: r.size, font: f, characterSpacing: r.spacing });
      if (r.link) {
        const w = f.widthOfTextAtSize(r.text, r.size) + (r.spacing ?? 0) * Math.max(0, [...r.text].length - 1);
        const y = p.h - r.y;
        const ref = doc.context.register(doc.context.obj({
          Type: 'Annot', Subtype: 'Link', Rect: [r.x, y - r.size * 0.25, r.x + w, y + r.size * 0.8], Border: [0, 0, 0],
          A: { S: 'URI', URI: PDFString.of(r.link) },
        }));
        page.node.addAnnot(ref);
      }
    }
    for (const l of p.rules) page.drawLine({ start: { x: l.x1, y: p.h - l.y }, end: { x: l.x2, y: p.h - l.y }, thickness: 0.5, color: rgb(0.2, 0.2, 0.2) });
  }
  return doc.save();
}
