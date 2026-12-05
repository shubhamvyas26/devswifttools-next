import type { Face, Style } from './types.ts';

export type FontBytes = Record<Face, Uint8Array>;
// ascent/descent are per 1pt of size; descent is the positive distance below the baseline.
export type Metrics = { width: (face: Face, text: string, size: number, spacing?: number) => number; ascent: number; descent: number; hasGlyph: (cp: number) => boolean };

const FAMILY: Record<Style['font'], string> = { sans: 'SourceSans3', serif: 'SourceSerif4' };
const FILE: Record<Face, string> = { regular: 'Regular', semibold: 'Semibold', bold: 'Bold' };
export const FONT_FILES = Object.fromEntries((['sans', 'serif'] as const).map((f) =>
  [f, Object.fromEntries((Object.keys(FILE) as Face[]).map((k) => [k, `/fonts/resume/${FAMILY[f]}-${FILE[k]}.ttf`]))])) as Record<Style['font'], Record<Face, string>>;

const cache = new Map<Style['font'], Promise<FontBytes>>();
export function fetchFonts(font: Style['font']): Promise<FontBytes> {
  let p = cache.get(font);
  if (!p) {
    p = Promise.all((Object.keys(FILE) as Face[]).map(async (k) => {
      const res = await fetch(FONT_FILES[font][k]);
      if (!res.ok) throw new Error(`Font ${FONT_FILES[font][k]}: HTTP ${res.status}`);
      return [k, new Uint8Array(await res.arrayBuffer())] as const;
    })).then((e) => Object.fromEntries(e) as FontBytes);
    p.catch(() => cache.delete(font)); // a failed fetch can be retried
    cache.set(font, p);
  }
  return p;
}

type FK = typeof import('@pdf-lib/fontkit');
export async function metricsOf(bytes: FontBytes): Promise<Metrics> {
  const mod = (await import('@pdf-lib/fontkit')) as FK & { default?: FK };
  const fk = mod.default ?? mod;
  const fonts = Object.fromEntries((Object.keys(bytes) as Face[]).map((k) => [k, fk.create(bytes[k])])) as Record<Face, ReturnType<FK['create']>>;
  const reg = fonts.regular;
  const memo = new Map<string, number>(); // unkerned glyph advances: exactly what pdf-lib draws // wrapping re-measures line prefixes: ~785 ms uncached vs ~3 ms cached
  return {
    ascent: reg.ascent / reg.unitsPerEm,
    descent: Math.abs(reg.descent) / reg.unitsPerEm,
    hasGlyph: (cp) => reg.hasGlyphForCodePoint(cp),
    width(face, text, size, spacing = 0) {
      const key = `${face}\u0000${text}`;
      let w = memo.get(key);
      if (w === undefined) { w = text ? fonts[face].layout(text).glyphs.reduce((a, g) => a + g.advanceWidth, 0) / fonts[face].unitsPerEm : 0; if (memo.size > 50000) memo.clear(); memo.set(key, w); }
      return w * size + spacing * Math.max(0, [...text].length - 1);
    },
  };
}
