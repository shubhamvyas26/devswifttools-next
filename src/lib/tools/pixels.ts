/**
 * Pure pixel and byte operations behind the image and file tools. Everything here works on plain RGBA buffers
 * (the shape of ImageData) or Uint8Arrays, with no DOM, so the math runs and is tested in Node (micro.check.ts).
 */

/** Machado et al. 2009 severity-1.0 matrices, applied in linear RGB. Shared with the color tool in design.ts. */
export const CVD: Record<string, number[]> = {
  Protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  Deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  Tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  Achromatopsia: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
};
export const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`);

export interface Px { data: Uint8ClampedArray; width: number; height: number }
export const make = (width: number, height: number): Px => ({ data: new Uint8ClampedArray(width * height * 4), width, height });
export const copy = (p: Px): Px => ({ data: new Uint8ClampedArray(p.data), width: p.width, height: p.height });
export const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const rgbOf = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.replace(/./g, '$&$&') : h.padEnd(6, '0');
  return [parseInt(f.slice(0, 2), 16) || 0, parseInt(f.slice(2, 4), 16) || 0, parseInt(f.slice(4, 6), 16) || 0];
};
export const hexOf = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Seeded PRNG, so the same image and settings always give the same grain. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- per-pixel color: a 3×4 matrix (rows of r, g, b, offset) or a 256-entry lookup table ----------
export function matrix(p: Px, m: number[]): Px {
  const d = p.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    d[i] = m[0] * r + m[1] * g + m[2] * b + m[3];
    d[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7];
    d[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11];
  }
  return p;
}
export function lut(p: Px, f: (v: number) => number): Px {
  const t = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) t[v] = f(v);
  const d = p.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = t[d[i]]; d[i + 1] = t[d[i + 1]]; d[i + 2] = t[d[i + 2]]; }
  return p;
}
// The CSS Filter Effects matrices, so results match the browser's own grayscale()/sepia()/saturate()/hue-rotate().
export const grayM = (a: number) => { const s = 1 - a; return [0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s, 0, 0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s, 0, 0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s, 0]; };
export const sepiaM = (a: number) => { const s = 1 - a; return [0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s, 0, 0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s, 0, 0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s, 0]; };
export const saturateM = (s: number) => [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0];
export const hueM = (deg: number) => {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0];
};
/** brightness and contrast in −100…100 */
export const brightness = (p: Px, b: number) => lut(p, (v) => v + b * 2.55);
export function contrast(p: Px, c: number) {
  const k = c * 2.55, f = (259 * (k + 255)) / (255 * (259 - k));
  return lut(p, (v) => f * (v - 128) + 128);
}
export const gamma = (p: Px, g: number) => lut(p, (v) => 255 * (v / 255) ** (1 / g));
export const invert = (p: Px) => lut(p, (v) => 255 - v);
export const solarize = (p: Px, t: number) => lut(p, (v) => (v > t ? 255 - v : v));
export const posterize = (p: Px, levels: number) => { const n = Math.max(2, Math.round(levels)) - 1; return lut(p, (v) => (Math.round((v / 255) * n) / n) * 255); };
/** warmth −100…100: shifts red up and blue down (or the reverse) */
export function warmth(p: Px, w: number) {
  const d = p.data, k = w * 0.4;
  for (let i = 0; i < d.length; i += 4) { d[i] += k; d[i + 2] -= k; }
  return p;
}

export function threshold(p: Px, t: number): Px {
  const d = p.data;
  for (let i = 0; i < d.length; i += 4) { const v = luma(d[i], d[i + 1], d[i + 2]) >= t ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }
  return p;
}
/** Map dark → light luminance onto two colors. */
export function duotone(p: Px, dark: string, light: string): Px {
  const a = rgbOf(dark), b = rgbOf(light), d = p.data;
  for (let i = 0; i < d.length; i += 4) {
    const t = luma(d[i], d[i + 1], d[i + 2]) / 255;
    d[i] = a[0] + (b[0] - a[0]) * t; d[i + 1] = a[1] + (b[1] - a[1]) * t; d[i + 2] = a[2] + (b[2] - a[2]) * t;
  }
  return p;
}
/** Tint: shadows go to black, midtones to the color, highlights to white; amount blends with the original. */
export function colorize(p: Px, color: string, amount: number): Px {
  const c = rgbOf(color), d = p.data, a = clamp01(amount);
  for (let i = 0; i < d.length; i += 4) {
    const l = luma(d[i], d[i + 1], d[i + 2]) / 255;
    for (let k = 0; k < 3; k++) {
      const t = l < 0.5 ? c[k] * l * 2 : c[k] + (255 - c[k]) * (l - 0.5) * 2;
      d[i + k] = d[i + k] * (1 - a) + t * a;
    }
  }
  return p;
}
export function vignette(p: Px, strength: number): Px {
  const { width: w, height: h, data: d } = p, cx = w / 2, cy = h / 2, max = Math.hypot(cx, cy), s = clamp01(strength);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = clamp01((Math.hypot(x - cx, y - cy) / max - 0.35) / 0.65);
    const f = 1 - s * t * t * (3 - 2 * t);
    const i = (y * w + x) * 4;
    d[i] *= f; d[i + 1] *= f; d[i + 2] *= f;
  }
  return p;
}
/** Monochrome grain: the same random offset on all three channels, so it doesn't add color noise. */
export function grain(p: Px, amount: number, seed = 7): Px {
  const d = p.data, r = rng(seed), k = amount * 1.28;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 2 * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  return p;
}

// ---------- neighbourhood ops ----------
/** Average size×size blocks. The optional box (x, y, w, h in px) limits it to one region. */
export function pixelate(p: Px, size: number, box?: [number, number, number, number]): Px {
  const s = Math.max(1, Math.round(size)), d = p.data, W = p.width;
  const [bx, by, bw, bh] = box ?? [0, 0, p.width, p.height];
  for (let y0 = by; y0 < by + bh; y0 += s) for (let x0 = bx; x0 < bx + bw; x0 += s) {
    const x1 = Math.min(x0 + s, bx + bw), y1 = Math.min(y0 + s, by + bh), acc = [0, 0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; for (let k = 0; k < 4; k++) acc[k] += d[i + k]; }
    const n = (x1 - x0) * (y1 - y0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; for (let k = 0; k < 4; k++) d[i + k] = acc[k] / n; }
  }
  return p;
}

function boxPass(src: Float32Array, dst: Float32Array, w: number, h: number, r: number, horiz: boolean) {
  const len = horiz ? w : h, lines = horiz ? h : w, step = horiz ? 4 : w * 4, span = 2 * r + 1;
  for (let l = 0; l < lines; l++) {
    const base = horiz ? l * w * 4 : l * 4;
    for (let k = 0; k < 4; k++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += src[base + Math.min(len - 1, Math.max(0, j)) * step + k];
      for (let j = 0; j < len; j++) {
        dst[base + j * step + k] = acc / span;
        acc += src[base + Math.min(len - 1, j + r + 1) * step + k] - src[base + Math.max(0, j - r) * step + k];
      }
    }
  }
}
/** Three box blurs ≈ a Gaussian with sigma ≈ radius. Done on premultiplied alpha so transparent edges don't go dark. */
export function blur(p: Px, radius: number, box?: [number, number, number, number]): Px {
  const r = Math.max(0, Math.round(radius));
  if (!r) return p;
  const [bx, by, bw, bh] = box ?? [0, 0, p.width, p.height];
  const a = new Float32Array(bw * bh * 4), b = new Float32Array(a.length), d = p.data;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const i = ((y + by) * p.width + x + bx) * 4, j = (y * bw + x) * 4, al = d[i + 3] / 255;
    a[j] = d[i] * al; a[j + 1] = d[i + 1] * al; a[j + 2] = d[i + 2] * al; a[j + 3] = d[i + 3];
  }
  const pr = Math.max(1, Math.round(r / Math.sqrt(3)));
  for (let n = 0; n < 3; n++) { boxPass(a, b, bw, bh, pr, true); boxPass(b, a, bw, bh, pr, false); }
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const i = ((y + by) * p.width + x + bx) * 4, j = (y * bw + x) * 4, al = a[j + 3] / 255 || 1;
    d[i] = a[j] / al; d[i + 1] = a[j + 1] / al; d[i + 2] = a[j + 2] / al; d[i + 3] = a[j + 3];
  }
  return p;
}
/** Unsharp mask: push each pixel away from its blurred neighbourhood. amount 1 = +100%. */
export function sharpen(p: Px, amount: number, radius = 1): Px {
  const b = blur(copy(p), Math.max(1, radius)), d = p.data;
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = d[i + k] + amount * (d[i + k] - b.data[i + k]);
  return p;
}
const grayPlane = (p: Px) => { const g = new Float32Array(p.width * p.height), d = p.data; for (let i = 0; i < g.length; i++) g[i] = luma(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); return g; };
const at = (g: Float32Array, w: number, h: number, x: number, y: number) => g[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
export function emboss(p: Px, strength: number): Px {
  const { width: w, height: h, data: d } = p, g = grayPlane(p);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = 128 + strength * (at(g, w, h, x + 1, y + 1) - at(g, w, h, x - 1, y - 1) + 0.5 * (at(g, w, h, x + 1, y) + at(g, w, h, x, y + 1) - at(g, w, h, x - 1, y) - at(g, w, h, x, y - 1)));
    const i = (y * w + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  return p;
}
/** Sobel edge magnitude. */
export function edges(p: Px, dark = false): Px {
  const { width: w, height: h, data: d } = p, g = grayPlane(p), A = (x: number, y: number) => at(g, w, h, x, y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = A(x + 1, y - 1) + 2 * A(x + 1, y) + A(x + 1, y + 1) - A(x - 1, y - 1) - 2 * A(x - 1, y) - A(x - 1, y + 1);
    const gy = A(x - 1, y + 1) + 2 * A(x, y + 1) + A(x + 1, y + 1) - A(x - 1, y - 1) - 2 * A(x, y - 1) - A(x + 1, y - 1);
    const m = Math.min(255, Math.hypot(gx, gy) / 2), i = (y * w + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = dark ? 255 - m : m;
  }
  return p;
}
/** Pencil sketch: grayscale color-dodged with its own blurred negative. */
export function sketch(p: Px, softness: number): Px {
  matrix(p, grayM(1));
  const inv = blur(invert(copy(p)), softness), d = p.data;
  for (let i = 0; i < d.length; i += 4) { const v = Math.min(255, (d[i] * 255) / Math.max(1, 255 - inv.data[i])); d[i] = d[i + 1] = d[i + 2] = v; }
  return p;
}
/** Halftone: one dot per cell, area proportional to darkness, anti-aliased, on white. */
export function halftone(p: Px, cell: number, colored = false): Px {
  const { width: w, height: h } = p, s = Math.max(2, Math.round(cell)), src = copy(p), d = p.data, sd = src.data;
  for (let y0 = 0; y0 < h; y0 += s) for (let x0 = 0; x0 < w; x0 += s) {
    const x1 = Math.min(x0 + s, w), y1 = Math.min(y0 + s, h), acc = [0, 0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; for (let k = 0; k < 4; k++) acc[k] += sd[i + k]; }
    const n = (x1 - x0) * (y1 - y0), [r, g, b] = acc.map((v) => v / n);
    const dark = 1 - luma(r, g, b) / 255, rad = s * Math.sqrt(dark / Math.PI), cx = x0 + s / 2, cy = y0 + s / 2;
    const ink = colored ? [r, g, b] : [0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const cov = clamp01(rad - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + 0.5), i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) d[i + k] = 255 + (ink[k] - 255) * cov;
    }
  }
  return p;
}

// ---------- color vision deficiency (same matrices as the color tool), with lookup tables for speed ----------
const LIN = Float32Array.from({ length: 256 }, (_, v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const GAM = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const v = i / 4096; return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055); });
export function cvd(p: Px, type: string): Px {
  const m = CVD[type], d = p.data;
  if (!m) throw new Error(`Unknown type "${type}".`);
  const g = (v: number) => GAM[Math.round(clamp01(v) * 4096)];
  for (let i = 0; i < d.length; i += 4) {
    const r = LIN[d[i]], gr = LIN[d[i + 1]], b = LIN[d[i + 2]];
    d[i] = g(m[0] * r + m[1] * gr + m[2] * b); d[i + 1] = g(m[3] * r + m[4] * gr + m[5] * b); d[i + 2] = g(m[6] * r + m[7] * gr + m[8] * b);
  }
  return p;
}

// ---------- transparency ----------
/** Make pixels near a color transparent. tolerance and feather are 0…100 (% of the largest RGB distance). */
export function removeColor(p: Px, color: string, tolerance: number, feather: number): Px {
  const c = rgbOf(color), d = p.data, t = (tolerance / 100) * 441.7, f = Math.max(0.001, (feather / 100) * 441.7);
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);
    d[i + 3] *= clamp01((dist - t) / f);
  }
  return p;
}
/** Chroma key on "how much greener than red and blue", then pull green spill out of what stays. */
export function greenScreen(p: Px, tolerance: number, despill = true): Px {
  const d = p.data, lo = 100 - tolerance, hi = lo + 40;
  for (let i = 0; i < d.length; i += 4) {
    const m = Math.max(d[i], d[i + 2]), key = d[i + 1] - m;
    d[i + 3] *= clamp01((hi - key) / (hi - lo));
    if (despill && key > 0) d[i + 1] = m;
  }
  return p;
}
/** Keep the dark ink, drop the paper: alpha from darkness below the threshold. ink "" keeps the original color. */
export function inkOnly(p: Px, t: number, ink = ''): Px {
  const d = p.data, c = ink ? rgbOf(ink) : null;
  for (let i = 0; i < d.length; i += 4) {
    const l = luma(d[i], d[i + 1], d[i + 2]);
    d[i + 3] *= clamp01((t - l) / 48);
    if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
  }
  return p;
}
/** Bounding box of pixels with alpha > 8, or null if all transparent. */
export function opaqueBox(p: Px): [number, number, number, number] | null {
  const { width: w, height: h, data: d } = p;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// ---------- analysis ----------
/** Per-pixel difference: changed pixels in red over a faded grayscale of the first image. */
export function diff(a: Px, b: Px, tolerance: number): { px: Px; changed: number; total: number; maxDelta: number } {
  const w = Math.min(a.width, b.width), h = Math.min(a.height, b.height), out = make(w, h), t = (tolerance / 100) * 255;
  let changed = 0, maxDelta = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * a.width + x) * 4, j = (y * b.width + x) * 4, o = (y * w + x) * 4;
    const delta = Math.max(Math.abs(a.data[i] - b.data[j]), Math.abs(a.data[i + 1] - b.data[j + 1]), Math.abs(a.data[i + 2] - b.data[j + 2]), Math.abs(a.data[i + 3] - b.data[j + 3]));
    if (delta > maxDelta) maxDelta = delta;
    if (delta > t) { changed++; out.data.set([255, 0, 64, 255], o); }
    else { const v = 255 - (255 - luma(a.data[i], a.data[i + 1], a.data[i + 2])) * 0.25; out.data.set([v, v, v, 255], o); }
  }
  return { px: out, changed, total: w * h, maxDelta };
}
/** Dominant colors by k-means (k-means++ seeding, fixed seed) on up to ~20k sampled opaque pixels. */
export function quantize(p: Px, k: number): { hex: string; rgb: [number, number, number]; share: number }[] {
  const d = p.data, n = p.width * p.height, step = Math.max(1, Math.floor(n / 20000)), pts: number[][] = [];
  for (let i = 0; i < n; i += step) if (d[i * 4 + 3] > 127) pts.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  if (!pts.length) return [];
  const r = rng(42), dist = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const cs = [pts[Math.floor(r() * pts.length)].slice()];
  while (cs.length < Math.min(k, pts.length)) {
    const ds = pts.map((q) => Math.min(...cs.map((c) => dist(q, c)))), sum = ds.reduce((a, b) => a + b, 0);
    if (!sum) break;
    let x = r() * sum, i = 0;
    while ((x -= ds[i]) > 0 && i < ds.length - 1) i++;
    cs.push(pts[i].slice());
  }
  const lab = new Int32Array(pts.length);
  for (let it = 0; it < 12; it++) {
    const acc = cs.map(() => [0, 0, 0, 0]);
    pts.forEach((q, i) => { let best = 0, bd = Infinity; cs.forEach((c, j) => { const v = dist(q, c); if (v < bd) { bd = v; best = j; } }); lab[i] = best; const a = acc[best]; a[0] += q[0]; a[1] += q[1]; a[2] += q[2]; a[3]++; });
    acc.forEach((a, j) => { if (a[3]) cs[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
  }
  const count = cs.map(() => 0);
  lab.forEach((j) => count[j]++);
  return cs.map((c, j) => ({ rgb: c.map(Math.round) as [number, number, number], hex: hexOf(c[0], c[1], c[2]), share: count[j] / pts.length }))
    .filter((c) => c.share > 0).sort((a, b) => b.share - a.share);
}
export const ASCII: Record<string, string> = { Standard: '@%#*+=-:. ', Detailed: '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. ', Blocks: '█▓▒░ ', Simple: '#+-. ', Binary: '10 ' };
/** One character per pixel, darkest first. Feed it an image already scaled to columns × rows. */
export function ascii(p: Px, chars: string, invert = false): string {
  const cs = [...chars], out: string[] = [], d = p.data;
  for (let y = 0; y < p.height; y++) {
    let line = '';
    for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4, a = d[i + 3] / 255;
      let l = (luma(d[i], d[i + 1], d[i + 2]) * a + 255 * (1 - a)) / 255;
      if (invert) l = 1 - l;
      line += cs[Math.min(cs.length - 1, Math.floor(l * cs.length))];
    }
    out.push(line.replace(/\s+$/, ''));
  }
  return out.join('\n');
}

// ---------- containers ----------
/** Pack PNG images into one .ico (Vista+ ICO holds PNG data directly). */
export function ico(images: { width: number; height: number; png: Uint8Array }[]): Uint8Array {
  const head = 6 + 16 * images.length, total = head + images.reduce((s, i) => s + i.png.length, 0);
  const out = new Uint8Array(total), v = new DataView(out.buffer);
  v.setUint16(2, 1, true); v.setUint16(4, images.length, true);
  let off = head;
  images.forEach((im, i) => {
    const e = 6 + 16 * i;
    out[e] = im.width >= 256 ? 0 : im.width; out[e + 1] = im.height >= 256 ? 0 : im.height;
    v.setUint16(e + 4, 1, true); v.setUint16(e + 6, 32, true); v.setUint32(e + 8, im.png.length, true); v.setUint32(e + 12, off, true);
    out.set(im.png, off); off += im.png.length;
  });
  return out;
}

/** Decode every frame of a GIF, composited onto the full canvas (disposal methods 0–3, interlacing, transparency). */
export function decodeGif(b: Uint8Array): { width: number; height: number; frames: { px: Px; delay: number }[] } {
  if (b.length < 13 || !/^GIF8[79]a$/.test(String.fromCharCode(...b.subarray(0, 6)))) throw new Error('This is not a GIF file.');
  let pos = 6;
  const u16 = () => { const v = b[pos] | (b[pos + 1] << 8); pos += 2; return v; };
  const W = u16(), H = u16(), flags = b[pos]; pos += 3;
  let gct: Uint8Array | null = null;
  if (flags & 0x80) { const n = 3 << ((flags & 7) + 1); gct = b.subarray(pos, pos + n); pos += n; }
  const cv = new Uint8ClampedArray(W * H * 4), frames: { px: Px; delay: number }[] = [];
  let gce = { delay: 0, transp: -1, disposal: 0 };
  const blocks = () => { const parts: Uint8Array[] = []; let len; while (pos < b.length && (len = b[pos++])) { parts.push(b.subarray(pos, pos + len)); pos += len; } return concat(parts); };
  while (pos < b.length) {
    const t = b[pos++];
    if (t === 0x3b) break;
    if (t === 0x21) {
      const label = b[pos++];
      if (label === 0xf9 && b[pos] === 4) { const pf = b[pos + 1]; pos += 2; const delay = u16(); const ti = b[pos]; pos += 2; gce = { disposal: (pf >> 2) & 7, delay: delay * 10, transp: pf & 1 ? ti : -1 }; }
      else blocks();
      continue;
    }
    if (t !== 0x2c) break; // trailing garbage: keep the frames we have
    const x = u16(), y = u16(), w = u16(), h = u16(), lf = b[pos++];
    let ct = gct;
    if (lf & 0x80) { const n = 3 << ((lf & 7) + 1); ct = b.subarray(pos, pos + n); pos += n; }
    if (!ct) throw new Error('The GIF has no color table.');
    const idx = lzw(b[pos++], blocks(), w * h);
    const saved = gce.disposal === 3 ? cv.slice() : null;
    const rows: number[] = [];
    if (lf & 0x40) for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let r = start; r < h; r += step) rows.push(r);
    else for (let r = 0; r < h; r++) rows.push(r);
    rows.forEach((row, i) => {
      const py = y + row;
      if (py >= H) return;
      for (let col = 0; col < w; col++) {
        const ci = idx[i * w + col], px = x + col;
        if (ci === gce.transp || px >= W) continue;
        const o = (py * W + px) * 4;
        cv[o] = ct![ci * 3]; cv[o + 1] = ct![ci * 3 + 1]; cv[o + 2] = ct![ci * 3 + 2]; cv[o + 3] = 255;
      }
    });
    frames.push({ px: { data: cv.slice(), width: W, height: H }, delay: gce.delay });
    if (gce.disposal === 2) for (let r = y; r < Math.min(H, y + h); r++) cv.fill(0, (r * W + x) * 4, (r * W + Math.min(W, x + w)) * 4);
    else if (saved) cv.set(saved);
    gce = { delay: 0, transp: -1, disposal: 0 };
  }
  if (!frames.length) throw new Error('The GIF has no frames.');
  return { width: W, height: H, frames };
}
function lzw(min: number, data: Uint8Array, n: number): Uint8Array {
  const out = new Uint8Array(n), clear = 1 << min, eoi = clear + 1;
  const prefix = new Int16Array(4096), suffix = new Uint8Array(4096), stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) suffix[i] = i;
  let size = min + 1, mask = (1 << size) - 1, next = eoi + 1, old = -1, first = 0, bits = 0, cur = 0, dp = 0, op = 0;
  while (op < n) {
    while (bits < size) { if (dp >= data.length) return out; cur |= data[dp++] << bits; bits += 8; }
    let code = cur & mask;
    cur >>>= size; bits -= size;
    if (code === clear) { size = min + 1; mask = (1 << size) - 1; next = eoi + 1; old = -1; continue; }
    if (code === eoi) break;
    if (old === -1) { out[op++] = suffix[code]; old = first = code; continue; }
    const inCode = code;
    let sp = 0;
    if (code >= next) { stack[sp++] = first; code = old; }
    while (code > eoi) { stack[sp++] = suffix[code]; code = prefix[code]; }
    first = suffix[code]; stack[sp++] = first;
    while (sp && op < n) out[op++] = stack[--sp];
    if (next < 4096) { prefix[next] = old; suffix[next] = first; next++; if (next > mask && size < 12) { size++; mask = (1 << size) - 1; } }
    old = inCode;
  }
  return out;
}

// ---------- metadata stripping, lossless (the pixels are not re-encoded) ----------
/** Drop EXIF/XMP (APP1), IPTC/Photoshop (APP13) and comments from a JPEG. ICC (APP2) and Adobe (APP14) stay: they affect color. */
export function stripJpeg(b: Uint8Array): { bytes: Uint8Array; removed: string[] } {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Not a JPEG file.');
  const keep: Uint8Array[] = [b.subarray(0, 2)], removed: string[] = [];
  let pos = 2;
  while (pos + 4 <= b.length) {
    if (b[pos] !== 0xff) throw new Error('The JPEG structure is damaged.');
    const m = b[pos + 1];
    if (m === 0xda) { keep.push(b.subarray(pos)); break; } // start of scan: the rest is image data
    const len = (b[pos + 2] << 8) | b[pos + 3], seg = b.subarray(pos, pos + 2 + len);
    const id = String.fromCharCode(...seg.subarray(4, 9));
    if (m === 0xe1) removed.push(id.startsWith('Exif') ? 'EXIF' : 'XMP');
    else if (m === 0xed) removed.push('IPTC');
    else if (m === 0xfe) removed.push('Comment');
    else keep.push(seg);
    pos += 2 + len;
  }
  return { bytes: concat(keep), removed };
}
const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);
export function stripPng(b: Uint8Array): { bytes: Uint8Array; removed: string[] } {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!sig.every((v, i) => b[i] === v)) throw new Error('Not a PNG file.');
  const keep: Uint8Array[] = [b.subarray(0, 8)], removed: string[] = [];
  let pos = 8;
  while (pos + 12 <= b.length) {
    const len = ((b[pos] << 24) | (b[pos + 1] << 16) | (b[pos + 2] << 8) | b[pos + 3]) >>> 0, type = String.fromCharCode(...b.subarray(pos + 4, pos + 8));
    if (PNG_DROP.has(type)) removed.push(type); else keep.push(b.subarray(pos, pos + 12 + len));
    pos += 12 + len;
    if (type === 'IEND') break;
  }
  return { bytes: concat(keep), removed };
}
export function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of parts) { out.set(x, o); o += x.length; }
  return out;
}
