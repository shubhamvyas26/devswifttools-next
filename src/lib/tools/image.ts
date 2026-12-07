/**
 * Image tools: one canvas engine (load → edit → encode) shared by convert, compress, resize, crop, rotate, effects,
 * text, mockups, icons and metadata. The pixel math lives in pixels.ts (pure, tested in Node); this file is the
 * browser glue. Nothing is uploaded: files are read, drawn and encoded in this tab.
 */
import type { Arg, FileOut, FileTool, Micro, Opts } from './types.ts';
import * as P from './pixels.ts';

const num = (s: string | undefined, d: number) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : d; };
const base = (n: string) => n.replace(/\.[^.]+$/, '') || 'image';
const { fmtBytes } = P;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- canvas glue ----------
type C = HTMLCanvasElement;
function canvas(w: number, h: number): C {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  // Safari caps a canvas at ~16.7 MP; others at 268 MP and 32,767 px a side.
  if (W > 32767 || H > 32767 || W * H > 268_000_000) throw new Error(`${W} × ${H} px is larger than a browser canvas allows.`);
  return Object.assign(document.createElement('canvas'), { width: W, height: H });
}
const ctx = (c: C) => {
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) throw new Error('This browser could not create a canvas this large.');
  x.imageSmoothingQuality = 'high';
  return x;
};
/** Decode any image the browser can open into a canvas. EXIF orientation is applied (createImageBitmap does it). */
async function load(f: File): Promise<C> {
  let src: ImageBitmap | HTMLImageElement | null = null, url = '';
  if (!/svg/.test(f.type)) try { src = await createImageBitmap(f); } catch { /* fall back to <img>, which opens SVG and some formats createImageBitmap won't */ }
  if (!src) {
    url = URL.createObjectURL(f);
    const im = new Image();
    im.src = url;
    try { await im.decode(); } catch { URL.revokeObjectURL(url); throw new Error(`${f.name}: this browser can't open ${f.type || 'this file'} as an image.`); }
    src = im;
  }
  try {
    const w = src instanceof HTMLImageElement ? src.naturalWidth || 1024 : src.width, h = src instanceof HTMLImageElement ? src.naturalHeight || w : src.height;
    const c = canvas(w, h);
    ctx(c).drawImage(src, 0, 0, w, h);
    return c;
  } finally {
    if (url) URL.revokeObjectURL(url);
    if (!(src instanceof HTMLImageElement)) src.close();
  }
}
const pxOf = (c: C): P.Px => ctx(c).getImageData(0, 0, c.width, c.height);
function fromPx(p: P.Px): C {
  const c = canvas(p.width, p.height);
  ctx(c).putImageData(p instanceof ImageData ? p : new ImageData(p.data as Uint8ClampedArray<ArrayBuffer>, p.width, p.height), 0, 0);
  return c;
}
function flatten(c: C, color = '#ffffff'): C {
  const o = canvas(c.width, c.height), x = ctx(o);
  x.fillStyle = color; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0);
  return o;
}
function region(c: C, x: number, y: number, w: number, h: number): C {
  const o = canvas(w, h);
  ctx(o).drawImage(c, Math.round(x), Math.round(y), o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
/** High-quality resize: halve first, because one big drawImage step aliases even with smoothing on. */
function scaleTo(c: C, w: number, h: number): C {
  let src = c;
  while (src.width / 2 >= w && src.height / 2 >= h) { const t = canvas(src.width / 2, src.height / 2); ctx(t).drawImage(src, 0, 0, t.width, t.height); src = t; }
  const o = canvas(w, h);
  ctx(o).drawImage(src, 0, 0, o.width, o.height);
  return o;
}
/** Draw c centred inside a w×h box, keeping its ratio. */
function contain(x: CanvasRenderingContext2D, c: C, bx: number, by: number, bw: number, bh: number) {
  const s = Math.min(bw / c.width, bh / c.height), w = c.width * s, h = c.height * s;
  x.drawImage(s < 0.5 ? scaleTo(c, w, h) : c, bx + (bw - w) / 2, by + (bh - h) / 2, w, h);
}
/** Draw c to fill a w×h box, cropping the overflow (from the top for screenshots, the centre otherwise). */
function cover(x: CanvasRenderingContext2D, c: C, bx: number, by: number, bw: number, bh: number, top = false) {
  const s = Math.max(bw / c.width, bh / c.height), sw = bw / s, sh = bh / s;
  x.drawImage(c, (c.width - sw) / 2, top ? 0 : (c.height - sh) / 2, sw, sh, bx, by, bw, bh);
}
const rrect = (x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(X, Y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };

const MIME: Record<string, string> = { PNG: 'image/png', JPEG: 'image/jpeg', WebP: 'image/webp' };
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const same = (f: File) => (f.type in EXT ? f.type : 'image/png');
const mimeFor = (choice: string | undefined, f: File) => MIME[choice ?? ''] ?? same(f);
const label = (m: string) => m.split('/')[1].toUpperCase();

async function encode(c: C, mime: string, q = 0.92, bg = '#ffffff'): Promise<Blob> {
  const src = mime === 'image/jpeg' ? flatten(c, bg) : c; // JPEG has no transparency
  const b = await new Promise<Blob | null>((ok) => src.toBlob(ok, mime, q));
  if (!b) throw new Error('The browser could not encode this image. It may be too large.');
  return b;
}
async function out(c: C, name: string, mime: string, q?: number, note = '', bg?: string): Promise<FileOut> {
  const blob = await encode(c, mime, q, bg), real = blob.type || mime;
  const fell = real !== mime ? `this browser can't write ${label(mime)}, so it saved ${label(real)}` : '';
  return { name: `${name}.${EXT[real] ?? 'png'}`, blob, note: [`${c.width} × ${c.height}`, note, fell].filter(Boolean).join(' · ') };
}
/** One at a time, so a batch of large photos doesn't hold every decoded canvas in memory at once. */
async function seq<I, T>(items: I[], fn: (x: I, i: number) => Promise<T | T[]>): Promise<T[]> {
  const r: T[] = [];
  for (let i = 0; i < items.length; i++) { const v = await fn(items[i], i); if (Array.isArray(v)) r.push(...v); else r.push(v); }
  return r;
}

const ACCEPT = 'image/*,.svg,.avif,.heic,.bmp,.ico';
const HINT = 'PNG, JPEG, WebP, GIF, AVIF, BMP or SVG · add as many as you like';
type Edit = (c: C, o: Opts, f: File) => C | Promise<C>;
type Enc = (o: Opts, f: File) => [mime: string, q?: number];
const keepFormat: Enc = (_, f) => [same(f)];
const asPng: Enc = () => ['image/png'];
const fmtAt = (i: number): Enc => (o, f) => [mimeFor(o.args[i], f), num(o.args[i + 1], 90) / 100];
/** The usual image tool: each file is loaded, edited, encoded. */
const each = (args: Arg[], edit: Edit, enc: Enc = keepFormat, more: Partial<FileTool> = {}): FileTool => ({
  accept: ACCEPT, multiple: true, hint: HINT, args,
  run: async (files, o) => ({ files: await seq(files, async (f) => { const c = await edit(await load(f), o, f); const [m, q] = enc(o, f); return out(c, base(f.name), m, q); }) }),
  ...more, // last, so a tool can supply its own run
});
const pxEdit = (fn: (p: P.Px, a: string[]) => P.Px | void): Edit => (c, o) => { const p = pxOf(c); return fromPx(fn(p, o.args) ?? p); };
/** The same tool with different defaults: format pairs, presets and aliases. */
const preset = (t: FileTool, defs: Record<number, string>, more: Partial<FileTool> = {}): FileTool => ({ ...t, ...more, args: t.args?.map((a, i) => (i in defs ? [a[0], defs[i], a[2]] as Arg : a)) });

const FMT: Arg = ['Format', 'Same as original', 'select:Same as original|PNG|JPEG|WebP'];
const QUAL: Arg = ['Quality %', '90', 'range:10:100'];
const RATIOS = 'Original|1:1|4:3|3:4|3:2|2:3|16:9|9:16|4:5|5:4|21:9';
const ratioOf = (s: string, c: C) => { const m = s.match(/^([\d.]+):([\d.]+)$/); return m ? +m[1] / +m[2] : c.width / c.height; };
const FOCUS: Record<string, [number, number]> = { Center: [0.5, 0.5], Top: [0.5, 0], Bottom: [0.5, 1], Left: [0, 0.5], Right: [1, 0.5], 'Top left': [0, 0], 'Top right': [1, 0], 'Bottom left': [0, 1], 'Bottom right': [1, 1] };

// ---------- geometry ----------
/** The largest box of the given ratio inside the image, shrunk by zoom, placed by focus. */
export function cropBox(w: number, h: number, ratio: number, zoom = 1, focus: [number, number] = [0.5, 0.5]): [number, number, number, number] {
  let bw = w, bh = w / ratio;
  if (bh > h) { bh = h; bw = h * ratio; }
  bw = Math.max(1, Math.round(bw / zoom)); bh = Math.max(1, Math.round(bh / zoom));
  return [Math.round((w - bw) * focus[0]), Math.round((h - bh) * focus[1]), bw, bh];
}
const cropTo = (c: C, aspect: string, zoom = 1, focus = FOCUS.Center) => (aspect === 'Original' && zoom === 1 ? c : region(c, ...cropBox(c.width, c.height, ratioOf(aspect, c), zoom, focus)));
function rotate(c: C, deg: number, flip = 'None'): C {
  if (!deg && flip === 'None') return c;
  const r = (deg * Math.PI) / 180, s = Math.abs(Math.sin(r)), co = Math.abs(Math.cos(r));
  const o = canvas(c.width * co + c.height * s, c.width * s + c.height * co), x = ctx(o);
  x.translate(o.width / 2, o.height / 2); x.rotate(r);
  x.scale(/Horizontal|Both/.test(flip) ? -1 : 1, /Vertical|Both/.test(flip) ? -1 : 1);
  x.drawImage(c, -c.width / 2, -c.height / 2);
  return o;
}
const TURN: Record<string, number> = { None: 0, '90° clockwise': 90, '90° counter-clockwise': -90, '180°': 180 };
const ROT: Arg = ['Rotate', 'None', 'select:None|90° clockwise|90° counter-clockwise|180°'];
const FLIP: Arg = ['Flip', 'None', 'select:None|Horizontal (mirror)|Vertical|Both'];
/** Fit inside max width/height (0 = no limit), never enlarging. */
function fitMax(c: C, mw: number, mh: number): C {
  const s = Math.min(mw > 0 ? mw / c.width : 1, mh > 0 ? mh / c.height : 1, 1);
  return s < 1 ? scaleTo(c, c.width * s, c.height * s) : c;
}

const convert = (target: string, hint?: string): FileTool => ({
  accept: ACCEPT, multiple: true, hint: hint ?? HINT,
  args: [['Convert to', target, 'select:PNG|JPEG|WebP'], ['Quality % (JPEG, WebP)', '90', 'range:10:100'], ['Background for transparency (JPEG)', '#ffffff', 'color']],
  run: async (files, o) => ({
    files: await seq(files, async (f) => {
      const r = await out(await load(f), base(f.name), MIME[o.args[0]] ?? 'image/png', num(o.args[1], 90) / 100, '', o.args[2]);
      return { ...r, note: `${r.note} · was ${fmtBytes(f.size)}` };
    }),
  }),
});

const compress: FileTool = {
  accept: ACCEPT, multiple: true, hint: HINT,
  args: [['Quality %', '75', 'range:10:100'], ['Format', 'Same as original', 'select:Same as original|JPEG|WebP|PNG'], ['Max width px (0 = keep)', '0', 'number']],
  run: async (files, o) => ({
    files: await seq(files, async (f) => {
      const src = await load(f), c = fitMax(src, num(o.args[2], 0), 0), mime = mimeFor(o.args[1], f);
      const r = await out(c, base(f.name), mime, num(o.args[0], 75) / 100);
      // shortcut: a re-encode can't shrink an already-optimised file; then the original is the better answer.
      if (r.blob.size >= f.size && c === src && mime === f.type) return { name: f.name, blob: f, note: `${c.width} × ${c.height} · kept the original: re-encoding made it larger${mime === 'image/png' ? ' (PNG is lossless; choose WebP or JPEG to shrink it)' : ''}` };
      return { ...r, note: `${r.note} · ${Math.round((1 - r.blob.size / f.size) * 100)}% smaller than ${fmtBytes(f.size)}` };
    }),
  }),
};

const resize = each([['Width', '1200', 'number'], ['Height (0 = keep ratio)', '0', 'number'], ['Unit', 'px', 'select:px|%'], ['Fit', 'Fit inside', 'select:Fit inside|Crop to fill|Stretch'], FMT, QUAL], (c, o) => {
  const pct = o.args[2] === '%';
  let W = num(o.args[0], 0), H = num(o.args[1], 0);
  if (W <= 0 && H <= 0) throw new Error('Enter a width or a height.');
  if (pct) { W = (c.width * (W || H)) / 100; H = (c.height * (H || W / c.width * 100)) / 100; }
  else if (!H) H = (c.height * W) / c.width;
  else if (!W) W = (c.width * H) / c.height;
  if (o.args[3] === 'Stretch' || pct || !num(o.args[0], 0) || !num(o.args[1], 0)) return scaleTo(c, W, H);
  if (o.args[3] === 'Fit inside') { const s = Math.min(W / c.width, H / c.height); return scaleTo(c, c.width * s, c.height * s); }
  return scaleTo(cropTo(c, `${W}:${H}`), W, H);
}, fmtAt(4));

const crop = each([['Aspect', '1:1', `select:${RATIOS}|Circle|Custom px`], ['Focus', 'Center', `select:${Object.keys(FOCUS).join('|')}`], ['Zoom %', '100', 'range:100:400'], ['Custom px: left, top, width, height', '0, 0, 800, 600', 'text']], (c, o) => {
  if (o.args[0] === 'Custom px') {
    const [x, y, w, h] = (o.args[3].match(/-?[\d.]+/g) ?? []).map(Number);
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) throw new Error('Custom crop needs four numbers: left, top, width, height (px).');
    const X = Math.max(0, Math.min(x, c.width - 1)), Y = Math.max(0, Math.min(y, c.height - 1));
    return region(c, X, Y, Math.min(w, c.width - X), Math.min(h, c.height - Y));
  }
  const circle = o.args[0] === 'Circle', r = cropTo(c, circle ? '1:1' : o.args[0], num(o.args[2], 100) / 100, FOCUS[o.args[1]] ?? FOCUS.Center);
  if (!circle) return r;
  const m = canvas(r.width, r.height), x = ctx(m);
  x.beginPath(); x.arc(m.width / 2, m.height / 2, m.width / 2, 0, Math.PI * 2); x.clip(); x.drawImage(r, 0, 0);
  return m;
}, (o, f) => [o.args[0] === 'Circle' ? 'image/png' : same(f)]);

const rotateTool = each([['Rotate', '90° clockwise', 'select:None|90° clockwise|90° counter-clockwise|180°|Custom angle'], ['Custom angle °', '15', 'range:-180:180'], FLIP],
  (c, o) => rotate(c, o.args[0] === 'Custom angle' ? num(o.args[1], 0) : TURN[o.args[0]] ?? 0, o.args[2]));

// ---------- effects: each is its own page; image-effects shows them all at once ----------
type Fx = [slug: string, name: string, args: Arg[], fn: (p: P.Px, a: string[]) => P.Px];
const n = (s: string, d = 0) => num(s, d);
export const FX: Fx[] = [
  ['grayscale-image', 'Grayscale', [['Amount %', '100', 'range:0:100']], (p, a) => P.matrix(p, P.grayM(n(a[0]) / 100))],
  ['sepia-filter', 'Sepia', [['Amount %', '100', 'range:0:100']], (p, a) => P.matrix(p, P.sepiaM(n(a[0]) / 100))],
  ['invert-image', 'Invert', [], (p) => P.invert(p)],
  ['duotone-generator', 'Duotone', [['Shadows', '#1e1b4b', 'color'], ['Highlights', '#fcd34d', 'color']], (p, a) => P.duotone(p, a[0], a[1])],
  ['posterize-image', 'Posterize', [['Levels per channel', '4', 'range:2:16']], (p, a) => P.posterize(p, n(a[0], 4))],
  ['threshold-image', 'Black & white', [['Threshold', '128', 'range:1:254']], (p, a) => P.threshold(p, n(a[0], 128))],
  ['emboss-image', 'Emboss', [['Strength', '2', 'range:0.5:6:0.5']], (p, a) => P.emboss(p, n(a[0], 2))],
  ['edge-detection', 'Edges', [['Style', 'White on black', 'select:White on black|Black on white']], (p, a) => P.edges(p, a[0] === 'Black on white')],
  ['photo-to-sketch', 'Pencil sketch', [['Softness', '10', 'range:1:40']], (p, a) => P.sketch(p, n(a[0], 10))],
  ['halftone-generator', 'Halftone', [['Dot spacing px', '8', 'range:3:40'], ['Dots', 'Black', 'select:Black|Original colors']], (p, a) => P.halftone(p, n(a[0], 8), a[1] === 'Original colors')],
  ['pixel-art-maker', 'Pixelate', [['Block size px', '12', 'range:2:100'], ['Color levels', 'Unlimited', 'select:Unlimited|8|6|4|3|2']], (p, a) => { P.pixelate(p, n(a[0], 12)); return a[1] === 'Unlimited' || !a[1] ? p : P.posterize(p, n(a[1], 4)); }],
  ['colorize-image', 'Colorize', [['Color', '#3b82f6', 'color'], ['Amount %', '100', 'range:0:100']], (p, a) => P.colorize(p, a[0], n(a[1], 100) / 100)],
  ['vignette-effect', 'Vignette', [['Strength %', '60', 'range:0:100']], (p, a) => P.vignette(p, n(a[0], 60) / 100)],
  ['film-grain', 'Film grain', [['Amount %', '25', 'range:0:100']], (p, a) => P.grain(p, n(a[0], 25))],
  ['blur-image', 'Blur', [['Radius px', '8', 'range:1:80']], (p, a) => P.blur(p, n(a[0], 8))],
  ['sharpen-image', 'Sharpen', [['Amount %', '80', 'range:10:300'], ['Radius px', '1', 'range:1:5']], (p, a) => P.sharpen(p, n(a[0], 80) / 100, n(a[1], 1))],
  ['gamma-correction', 'Gamma', [['Gamma', '1.4', 'range:0.2:3:0.05']], (p, a) => P.gamma(p, n(a[0], 1.4))],
  ['hue-shift', 'Hue shift', [['Degrees', '90', 'range:-180:180']], (p, a) => P.matrix(p, P.hueM(n(a[0], 90)))],
  ['solarize-image', 'Solarize', [['Threshold', '128', 'range:0:255']], (p, a) => P.solarize(p, n(a[0], 128))],
];
const effects: FileTool = {
  accept: ACCEPT, hint: 'One photo: every effect is applied to it',
  args: [['Size', 'Preview (800 px)', 'select:Preview (800 px)|Full size']],
  run: async (files, o) => {
    const f = files[0], src = await load(f), c = o.args[0] === 'Full size' ? src : fitMax(src, 800, 800);
    return { files: await seq(FX, async ([, name, args, fn]) => out(fromPx(fn(pxOf(c), args.map((a) => a[1]))), `${base(f.name)}-${name.toLowerCase().replace(/\W+/g, '-')}`, same(f), 0.9, name)) };
  },
};

/** Brightness, contrast, saturation, hue, warmth, blur, sharpen, vignette: neutral values are skipped. */
const ADJUST: Arg[] = [['Brightness', '0', 'range:-100:100'], ['Contrast', '0', 'range:-100:100'], ['Saturation %', '100', 'range:0:200'], ['Hue °', '0', 'range:-180:180'], ['Warmth', '0', 'range:-100:100'], ['Blur px', '0', 'range:0:40'], ['Sharpen %', '0', 'range:0:200'], ['Vignette %', '0', 'range:0:100']];
export function adjust(p: P.Px, a: string[]): P.Px {
  const [b, ct, sat, hue, warm, bl, sh, vig] = a.map((x) => num(x, 0));
  if (b) P.brightness(p, b);
  if (ct) P.contrast(p, ct);
  if (num(a[2], 100) !== 100) P.matrix(p, P.saturateM(sat / 100));
  if (hue) P.matrix(p, P.hueM(hue));
  if (warm) P.warmth(p, warm);
  if (bl) P.blur(p, bl);
  if (sh) P.sharpen(p, sh / 100);
  if (vig) P.vignette(p, vig / 100);
  return p;
}
const filters = each(ADJUST, pxEdit((p, a) => adjust(p, a)));
const photoEditor = each([...ADJUST, ['Crop to', 'Original', `select:${RATIOS}`], ROT, FLIP, ['Max width px (0 = keep)', '0', 'number'], FMT, QUAL], (c, o) => {
  const a = o.args, g = fitMax(rotate(cropTo(c, a[8]), TURN[a[9]] ?? 0, a[10]), num(a[11], 0), 0), p = pxOf(g);
  return fromPx(adjust(p, a.slice(0, 8)));
}, fmtAt(12));

// ---------- analysis tools (text out) ----------
const toAscii: FileTool = {
  accept: ACCEPT, hint: 'One image',
  args: [['Width (characters)', '100', 'range:20:300'], ['Characters', 'Standard', `select:${Object.keys(P.ASCII).join('|')}`], ['Invert (light text on dark)', '', 'check']],
  run: async (files, o) => {
    const c = await load(files[0]), cols = Math.round(num(o.args[0], 100));
    // characters are about twice as tall as wide, so half the rows keeps the proportions
    const art = P.ascii(pxOf(scaleTo(c, cols, Math.max(1, Math.round(((cols * c.height) / c.width) * 0.5)))), P.ASCII[o.args[1]] ?? P.ASCII.Standard, o.args[2] === '1');
    return { text: art, files: [{ name: `${base(files[0].name)}-ascii.txt`, blob: new Blob([art], { type: 'text/plain' }), note: `${cols} columns` }] };
  },
};

const palette: FileTool = {
  accept: ACCEPT, hint: 'One image',
  args: [['Colors', '6', 'range:2:16']],
  run: async (files, o) => {
    const cs = P.quantize(pxOf(fitMax(await load(files[0]), 400, 400)), Math.round(num(o.args[0], 6)));
    if (!cs.length) throw new Error('The image is fully transparent.');
    const text = [...cs.map((c, i) => `${c.hex}   rgb(${c.rgb.join(', ')})   ${(c.share * 100).toFixed(1).padStart(5)}%${i ? '' : '   (most common)'}`), '', ':root {', ...cs.map((c, i) => `  --color-${i + 1}: ${c.hex};`), '}'].join('\n');
    const sw = canvas(cs.length * 160, 200), x = ctx(sw);
    cs.forEach((c, i) => {
      x.fillStyle = c.hex; x.fillRect(i * 160, 0, 160, 200);
      x.fillStyle = P.luma(...c.rgb) > 140 ? '#000' : '#fff'; x.font = '600 20px ui-monospace, monospace'; x.fillText(c.hex, i * 160 + 16, 184);
    });
    return { text, files: [await out(sw, `${base(files[0].name)}-palette`, 'image/png')] };
  },
};

const CVD_NOTE: Record<string, string> = { Protanopia: 'no red cones, about 1% of men', Deuteranopia: 'no green cones, about 1% of men', Tritanopia: 'no blue cones, rare', Achromatopsia: 'no color at all, very rare' };
const cvdImage = each([['Simulate', 'All four', 'select:All four|Protanopia|Deuteranopia|Tritanopia|Achromatopsia']], (c) => c, keepFormat, {
  run: async (files, o) => ({
    files: await seq(files, async (f) => {
      const c = await load(f), types = o.args[0] === 'All four' || !o.args[0] ? Object.keys(CVD_NOTE) : [o.args[0]];
      return seq(types, async (t) => out(fromPx(P.cvd(pxOf(c), t)), `${base(f.name)}-${t.toLowerCase()}`, same(f), 0.92, `${t}: ${CVD_NOTE[t]}`));
    }),
  }),
});

// ---------- regions, layout, text ----------
const pctBox = (s: string, c: C): [number, number, number, number] => {
  const v = (s.match(/-?[\d.]+/g) ?? []).map(Number);
  if (v.length < 4) throw new Error('Region needs four numbers: left, top, width, height (in % of the image).');
  const x = Math.max(0, Math.min(100, v[0])), y = Math.max(0, Math.min(100, v[1]));
  const w = Math.min(100 - x, Math.max(0, v[2])), h = Math.min(100 - y, Math.max(0, v[3]));
  return [Math.round((x / 100) * c.width), Math.round((y / 100) * c.height), Math.max(1, Math.round((w / 100) * c.width)), Math.max(1, Math.round((h / 100) * c.height))];
};
const redact = each([['Style', 'Pixelate', 'select:Pixelate|Blur|Solid box'], ['Strength', '16', 'range:2:80'], ['Area', 'Region below', 'select:Region below|Whole image'], ['Region % (left, top, width, height)', '10, 10, 40, 20', 'text'], ['Box color', '#000000', 'color']], (c, o) => {
  const a = o.args, box = a[2] === 'Whole image' ? [0, 0, c.width, c.height] as [number, number, number, number] : pctBox(a[3], c);
  if (a[0] === 'Solid box') { const x = ctx(c); x.fillStyle = a[4]; x.fillRect(...box); return c; }
  const p = pxOf(c);
  if (a[0] === 'Blur') { P.blur(p, n(a[1], 16), box); P.blur(p, n(a[1], 16), box); } // twice: one pass can leave text legible
  else P.pixelate(p, n(a[1], 16), box);
  return fromPx(p);
});

const split = each([['Columns', '3', 'range:1:12'], ['Rows', '3', 'range:1:12']], (c) => c, keepFormat, {
  run: async (files, o) => ({
    files: await seq(files, async (f) => {
      const c = await load(f), cols = Math.round(num(o.args[0], 3)), rows = Math.round(num(o.args[1], 3)), res: FileOut[] = [];
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const x0 = Math.round((k * c.width) / cols), y0 = Math.round((r * c.height) / rows);
        res.push(await out(region(c, x0, y0, Math.round(((k + 1) * c.width) / cols) - x0, Math.round(((r + 1) * c.height) / rows) - y0), `${base(f.name)}-r${r + 1}-c${k + 1}`, same(f)));
      }
      return res;
    }),
  }),
});

const combine: FileTool = {
  accept: ACCEPT, multiple: true, min: 2, hint: 'Two or more images, in the order to join them (use ↑ to reorder)',
  args: [['Layout', 'Vertical', 'select:Vertical|Horizontal|Grid'], ['Grid columns', '2', 'range:1:10'], ['Gap px', '0', 'range:0:200'], ['Background', '#ffffff', 'color'], ['Make sizes match', '1', 'check']],
  run: async (files, o) => {
    const cs = await seq(files, (f) => load(f)), [layout, , , bg] = o.args, gap = num(o.args[2], 0), match = o.args[4] === '1';
    const first = cs[0];
    let W: number, H: number;
    const place: [C, number, number, number, number][] = [];
    if (layout === 'Grid') {
      const cols = Math.max(1, Math.round(num(o.args[1], 2))), cw = first.width, ch = first.height, rows = Math.ceil(cs.length / cols);
      W = cols * cw + (cols - 1) * gap; H = rows * ch + (rows - 1) * gap;
      cs.forEach((c, i) => place.push([c, (i % cols) * (cw + gap), Math.floor(i / cols) * (ch + gap), cw, ch]));
    } else {
      const v = layout !== 'Horizontal', side = v ? first.width : first.height;
      const sz = cs.map((c) => (match ? (v ? [side, (c.height * side) / c.width] : [(c.width * side) / c.height, side]) : [c.width, c.height]));
      W = v ? Math.max(...sz.map((s) => s[0])) : sz.reduce((s, x) => s + x[0], 0) + gap * (cs.length - 1);
      H = v ? sz.reduce((s, x) => s + x[1], 0) + gap * (cs.length - 1) : Math.max(...sz.map((s) => s[1]));
      let at = 0;
      cs.forEach((c, i) => { place.push([c, v ? 0 : at, v ? at : 0, sz[i][0], sz[i][1]]); at += (v ? sz[i][1] : sz[i][0]) + gap; });
    }
    const res = canvas(W, H), x = ctx(res);
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    for (const [c, px, py, w, h] of place) if (layout === 'Grid') contain(x, c, px, py, w, h); else x.drawImage(c, px, py, w, h);
    return { files: [await out(res, 'combined', 'image/png', undefined, `${cs.length} images`)] };
  },
};

const contactSheet: FileTool = {
  accept: ACCEPT, multiple: true, hint: 'Any number of images',
  args: [['Columns', '4', 'range:1:12'], ['Thumbnail width px', '320', 'range:80:800'], ['Show file names', '1', 'check'], ['Background', '#ffffff', 'color']],
  run: async (files, o) => {
    const cols = Math.min(files.length, Math.round(num(o.args[0], 4))), tw = Math.round(num(o.args[1], 320)), th = Math.round(tw * 0.75), names = o.args[2] === '1';
    const gap = Math.round(tw / 16), cap = names ? Math.round(tw / 10) : 0, rows = Math.ceil(files.length / cols);
    const res = canvas(cols * (tw + gap) + gap, rows * (th + cap + gap) + gap), x = ctx(res);
    x.fillStyle = o.args[3]; x.fillRect(0, 0, res.width, res.height);
    const ink = P.luma(...P.rgbOf(o.args[3])) > 128 ? '#333' : '#ddd';
    await seq(files, async (f, i) => {
      const bx = gap + (i % cols) * (tw + gap), by = gap + Math.floor(i / cols) * (th + cap + gap);
      contain(x, await load(f), bx, by, tw, th);
      if (names) { x.fillStyle = ink; x.font = `${Math.round(cap * 0.55)}px system-ui, sans-serif`; x.textAlign = 'center'; x.fillText(fit(x, f.name, tw), bx + tw / 2, by + th + cap * 0.75, tw); }
      return 0;
    });
    return { files: [await out(res, 'contact-sheet', 'image/jpeg', 0.9, `${files.length} images`)] };
  },
};
/** Shorten text with … until it fits the width. */
function fit(x: CanvasRenderingContext2D, s: string, w: number) {
  if (x.measureText(s).width <= w) return s;
  let t = s;
  while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t + '…';
}

const cssName = (s: string) => base(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'icon';
const sprite: FileTool = {
  accept: ACCEPT, multiple: true, hint: 'The icons or frames to pack',
  args: [['Columns (0 = square-ish)', '0', 'number'], ['Padding px', '2', 'range:0:32']],
  run: async (files, o) => {
    const cs = await seq(files, (f) => load(f)), pad = Math.round(num(o.args[1], 2));
    const cols = Math.max(1, Math.round(num(o.args[0], 0)) || Math.ceil(Math.sqrt(cs.length))), cw = Math.max(...cs.map((c) => c.width)) + pad, ch = Math.max(...cs.map((c) => c.height)) + pad;
    const res = canvas(cols * cw - pad, Math.ceil(cs.length / cols) * ch - pad), x = ctx(res);
    const used = new Map<string, number>(), css = [`.sprite { background-image: url('sprite.png'); background-repeat: no-repeat; display: inline-block; }`];
    cs.forEach((c, i) => {
      const px = (i % cols) * cw, py = Math.floor(i / cols) * ch;
      x.drawImage(c, px, py);
      let name = cssName(files[i].name);
      const k = used.get(name) ?? 0; used.set(name, k + 1); if (k) name += `-${k + 1}`;
      css.push(`.sprite-${name} { width: ${c.width}px; height: ${c.height}px; background-position: ${px ? `-${px}px` : '0'} ${py ? `-${py}px` : '0'}; }`);
    });
    const text = css.join('\n');
    return { text, files: [await out(res, 'sprite', 'image/png', undefined, `${cs.length} images`), { name: 'sprite.css', blob: new Blob([text], { type: 'text/css' }) }] };
  },
};

const compare: FileTool = {
  accept: ACCEPT, multiple: true, min: 2, hint: 'Two images: the original first, then the changed one',
  args: [['Tolerance %', '2', 'range:0:50'], ['Output', 'Difference', 'select:Difference|Side by side']],
  run: async (files, o) => {
    const a = await load(files[0]);
    let b = await load(files[1]);
    const resized = a.width !== b.width || a.height !== b.height;
    const note = resized ? `The sizes differ (${a.width} × ${a.height} vs ${b.width} × ${b.height}); the second was scaled to the first to compare.` : '';
    if (resized) b = scaleTo(b, a.width, a.height);
    const d = P.diff(pxOf(a), pxOf(b), num(o.args[0], 2)), pct = (d.changed / d.total) * 100;
    const text = [`${d.changed === 0 ? 'No visible difference' : `${d.changed.toLocaleString()} of ${d.total.toLocaleString()} pixels differ (${pct < 0.01 && pct > 0 ? '<0.01' : pct.toFixed(2)}%)`} at ${num(o.args[0], 2)}% tolerance.`, `Largest single-channel difference: ${d.maxDelta} of 255.`, note].filter(Boolean).join('\n');
    let res = fromPx(d.px);
    if (o.args[1] === 'Side by side') {
      const g = Math.round(a.width / 50), s = canvas(a.width * 3 + g * 2, a.height), x = ctx(s);
      x.fillStyle = '#fff'; x.fillRect(0, 0, s.width, s.height);
      x.drawImage(a, 0, 0); x.drawImage(b, a.width + g, 0); x.drawImage(res, (a.width + g) * 2, 0);
      res = s;
    }
    return { text, files: [await out(res, 'difference', 'image/png')] };
  },
};

const FONTS: Record<string, string> = { 'Sans bold': '800 {s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', Sans: '500 {s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', Serif: '700 {s}px Georgia, "Times New Roman", serif', Mono: '700 {s}px ui-monospace, Menlo, Consolas, monospace', Handwriting: '600 {s}px "Segoe Script", "Bradley Hand", "Comic Sans MS", cursive' };
const font = (f: string, s: number) => (FONTS[f] ?? FONTS['Sans bold']).replace('{s}', String(Math.round(s)));
/** Wrap text to a pixel width; keeps the user's own line breaks. */
function lines(x: CanvasRenderingContext2D, text: string, w: number): string[] {
  return text.split('\n').flatMap((para) => {
    const out: string[] = [];
    let line = '';
    for (const word of para.split(/\s+/)) {
      const t = line ? `${line} ${word}` : word;
      if (line && x.measureText(t).width > w) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
    return out;
  });
}

const watermark = each([['Text', '© Your Name', 'text'], ['Position', 'Bottom right', 'select:Bottom right|Bottom left|Top right|Top left|Center|Tiled'], ['Size % of width', '4', 'range:1:20'], ['Opacity %', '60', 'range:5:100'], ['Color', '#ffffff', 'color']], (c, o) => {
  const [text, pos, , , color] = o.args, x = ctx(c), s = Math.max(8, (c.width * num(o.args[2], 4)) / 100), m = s;
  if (!text.trim()) return c;
  x.font = font('Sans bold', s); x.fillStyle = color; x.globalAlpha = num(o.args[3], 60) / 100;
  x.shadowColor = P.luma(...P.rgbOf(color)) > 128 ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.45)'; x.shadowBlur = s / 6;
  x.textBaseline = 'middle';
  if (pos === 'Tiled') {
    const tw = x.measureText(text).width + s * 3, th = s * 4;
    x.translate(c.width / 2, c.height / 2); x.rotate(-Math.PI / 6);
    const R = Math.hypot(c.width, c.height);
    for (let ty = -R; ty < R; ty += th) for (let tx = -R + ((ty / th) % 2 ? tw / 2 : 0); tx < R; tx += tw) x.fillText(text, tx, ty);
  } else {
    x.textAlign = pos.includes('left') ? 'left' : pos.includes('right') ? 'right' : 'center';
    x.fillText(text, pos.includes('left') ? m : pos.includes('right') ? c.width - m : c.width / 2, pos.startsWith('Top') ? m : pos.startsWith('Bottom') ? c.height - m : c.height / 2);
  }
  return c;
});

const addText = each([['Text', 'Your text here', 'textarea'], ['Position', 'Bottom', 'select:Top|Center|Bottom'], ['Size % of width', '8', 'range:2:30'], ['Color', '#ffffff', 'color'], ['Outline', '#000000', 'color'], ['Font', 'Sans bold', `select:${Object.keys(FONTS).join('|')}`]], (c, o) => {
  const [text, pos, , color, outline, f] = o.args, x = ctx(c), s = (c.width * num(o.args[2], 8)) / 100;
  x.font = font(f, s); x.textAlign = 'center'; x.textBaseline = 'top'; x.lineJoin = 'round';
  const ls = lines(x, text, c.width * 0.92), lh = s * 1.15, total = ls.length * lh;
  let y = pos === 'Top' ? s * 0.5 : pos === 'Center' ? (c.height - total) / 2 : c.height - total - s * 0.5;
  for (const l of ls) {
    x.strokeStyle = outline; x.lineWidth = s / 8; x.strokeText(l, c.width / 2, y);
    x.fillStyle = color; x.fillText(l, c.width / 2, y);
    y += lh;
  }
  return c;
});

const caption = each([['Caption', 'Your caption', 'textarea'], ['Placement', 'Below', 'select:Below|Above'], ['Size % of width', '4', 'range:2:12'], ['Text color', '#111111', 'color'], ['Bar color', '#ffffff', 'color']], (c, o) => {
  const [text, place, , color, bar] = o.args, s = (c.width * num(o.args[2], 4)) / 100, probe = ctx(canvas(1, 1));
  probe.font = font('Sans', s);
  const ls = lines(probe, text, c.width * 0.9), lh = s * 1.3, bh = Math.round(ls.length * lh + s * 1.2);
  const res = canvas(c.width, c.height + bh), x = ctx(res), top = place === 'Above';
  x.fillStyle = bar; x.fillRect(0, 0, res.width, res.height);
  x.drawImage(c, 0, top ? bh : 0);
  x.font = font('Sans', s); x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'top';
  ls.forEach((l, i) => x.fillText(l, c.width / 2, (top ? 0 : c.height) + s * 0.6 + i * lh));
  return res;
});

const border = each([['Border px', '24', 'range:0:300'], ['Color', '#ffffff', 'color'], ['Rounded corners px', '0', 'range:0:300']], (c, o) => {
  const b = Math.round(num(o.args[0], 24)), r = num(o.args[2], 0), res = canvas(c.width + 2 * b, c.height + 2 * b), x = ctx(res);
  x.fillStyle = o.args[1]; rrect(x, 0, 0, res.width, res.height, r); x.fill();
  x.save(); rrect(x, b, b, c.width, c.height, Math.max(0, r - b)); x.clip(); x.drawImage(c, b, b); x.restore();
  return res;
}, (o, f) => [num(o.args[2], 0) > 0 ? 'image/png' : same(f)]);

const rounded = each([['Radius', '40', 'range:0:500'], ['Unit', 'px', 'select:px|% of shorter side']], (c, o) => {
  const v = num(o.args[0], 40), r = o.args[1] === 'px' ? v : (Math.min(c.width, c.height) * Math.min(v, 50)) / 100;
  const res = canvas(c.width, c.height), x = ctx(res);
  rrect(x, 0, 0, c.width, c.height, r); x.clip(); x.drawImage(c, 0, 0);
  return res;
}, asPng);

// ---------- mockups ----------
const BGS: Record<string, [string, string] | null> = { Ocean: ['#06b6d4', '#3b82f6'], Sunset: ['#f97316', '#db2777'], Grape: ['#8b5cf6', '#ec4899'], Mint: ['#34d399', '#0d9488'], Slate: ['#475569', '#111318'], Paper: ['#f6f7f9', '#e2e8f0'], Transparent: null };
const BG_ARG = (d: string): Arg => ['Background', d, `select:${Object.keys(BGS).join('|')}`];
/** Put content on a gradient with padding and a soft shadow. */
function stage(content: C, bg: string, pad: number, shadow: number, radius = 0): C {
  const res = canvas(content.width + 2 * pad, content.height + 2 * pad), x = ctx(res), g = BGS[bg];
  if (g) { const gr = x.createLinearGradient(0, 0, res.width, res.height); gr.addColorStop(0, g[0]); gr.addColorStop(1, g[1]); x.fillStyle = gr; x.fillRect(0, 0, res.width, res.height); }
  if (shadow > 0) {
    x.save(); x.shadowColor = `rgba(0,0,0,${(0.5 * shadow).toFixed(2)})`; x.shadowBlur = pad * 0.6 * shadow + 8; x.shadowOffsetY = pad * 0.2 * shadow;
    x.fillStyle = '#000'; rrect(x, pad, pad, content.width, content.height, radius); x.fill(); x.restore();
  }
  x.save(); rrect(x, pad, pad, content.width, content.height, radius); x.clip(); x.drawImage(content, pad, pad); x.restore();
  return res;
}
/** A browser or macOS window frame with traffic lights; returns the framed screenshot. */
function windowFrame(c: C, dark: boolean, url?: string, windows = false): C {
  const bar = Math.round(Math.max(32, c.width * 0.04)), res = canvas(c.width, c.height + bar), x = ctx(res);
  x.fillStyle = dark ? '#2b2d31' : '#e9e9ec'; x.fillRect(0, 0, res.width, bar);
  if (windows) { // minimize, maximize and close glyphs on the right
    const g = bar * 0.16, cy = bar / 2; x.strokeStyle = dark ? '#d0d2d6' : '#333'; x.lineWidth = Math.max(1, bar * 0.035);
    [3, 2, 1].forEach((k, i) => {
      const cx = res.width - bar * 1.2 * k + bar * 0.6; x.beginPath();
      if (i === 0) { x.moveTo(cx - g, cy); x.lineTo(cx + g, cy); } else if (i === 1) x.rect(cx - g, cy - g, 2 * g, 2 * g); else { x.moveTo(cx - g, cy - g); x.lineTo(cx + g, cy + g); x.moveTo(cx + g, cy - g); x.lineTo(cx - g, cy + g); }
      x.stroke();
    });
  } else ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(bar * 0.55 + i * bar * 0.55, bar / 2, bar * 0.16, 0, Math.PI * 2); x.fill(); });
  if (url) {
    const w = Math.min(res.width * 0.6, Math.max(200, res.width - bar * 4)), ux = (res.width - w) / 2;
    x.fillStyle = dark ? '#1e1f22' : '#ffffff'; rrect(x, ux, bar * 0.2, w, bar * 0.6, bar * 0.3); x.fill();
    x.fillStyle = dark ? '#b5b8bd' : '#555'; x.font = `${Math.round(bar * 0.34)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(fit(x, url, w - bar), res.width / 2, bar / 2);
  }
  x.drawImage(c, 0, bar);
  return res;
}
const studio = each([BG_ARG('Ocean'), ['Padding px', '80', 'range:0:400'], ['Corner radius px', '12', 'range:0:80'], ['Shadow %', '50', 'range:0:100'], ['Window frame', 'None', 'select:None|macOS light|macOS dark']], (c, o) => {
  const a = o.args, framed = a[4] === 'None' ? c : windowFrame(c, a[4] === 'macOS dark');
  return stage(framed, a[0], num(a[1], 80), num(a[3], 50) / 100, num(a[2], 12));
}, asPng);
const frameTool = (windows: boolean) => each([['Theme', 'Light', 'select:Light|Dark'], ['Address bar text', 'example.com', 'text'], BG_ARG('Paper'), ['Padding px', '64', 'range:0:400']],
  (c, o) => stage(windowFrame(c, o.args[0] === 'Dark', o.args[1], windows), o.args[2], num(o.args[3], 64), 0.4, 10), asPng);
const browser = frameTool(false);
const FRAME: Record<string, string> = { Black: '#111214', Silver: '#d6d7db', Gold: '#e3cfa8', Blue: '#2f4157' };
const phone = each([['Frame', 'Black', `select:${Object.keys(FRAME).join('|')}`], BG_ARG('Grape'), ['Padding px', '120', 'range:0:400'], ['Screen fit', 'Fill (crop bottom)', 'select:Fill (crop bottom)|Fit whole image']], (c, o) => {
  const sw = 780, sh = 1688, bez = 28, W = sw + 2 * bez, H = sh + 2 * bez, ph = canvas(W, H), x = ctx(ph);
  x.fillStyle = FRAME[o.args[0]] ?? FRAME.Black; rrect(x, 0, 0, W, H, 124); x.fill();
  x.save(); rrect(x, bez, bez, sw, sh, 96); x.clip(); x.fillStyle = '#000'; x.fillRect(bez, bez, sw, sh);
  if (o.args[3] === 'Fit whole image') contain(x, c, bez, bez, sw, sh); else cover(x, c, bez, bez, sw, sh, true);
  x.restore();
  x.fillStyle = '#000'; rrect(x, W / 2 - 110, bez + 22, 220, 64, 32); x.fill(); // the camera island
  return stage(ph, o.args[1], num(o.args[2], 120), 0.5);
}, asPng);
const laptop = each([['Color', 'Silver', 'select:Silver|Space gray'], BG_ARG('Ocean'), ['Padding px', '80', 'range:0:400']], (c, o) => {
  const sw = 1440, sh = 900, bez = 30, chin = 46, W = sw + 2 * bez, base = 52, overhang = 150, res = canvas(W + 2 * overhang, sh + bez + chin + base), x = ctx(res);
  const silver = o.args[0] !== 'Space gray';
  x.fillStyle = '#0b0b0c'; rrect(x, overhang, 0, W, sh + bez + chin, 36); x.fill();
  cover(x, c, overhang + bez, bez, sw, sh, true);
  const gr = x.createLinearGradient(0, sh + bez + chin, 0, res.height);
  gr.addColorStop(0, silver ? '#e4e5e8' : '#6b6e74'); gr.addColorStop(1, silver ? '#a9abb1' : '#3c3e43');
  x.fillStyle = gr; x.beginPath();
  x.moveTo(0, sh + bez + chin); x.lineTo(res.width, sh + bez + chin); x.lineTo(res.width - 40, res.height); x.lineTo(40, res.height); x.closePath(); x.fill();
  x.fillStyle = silver ? '#c4c6cb' : '#55585e'; rrect(x, res.width / 2 - 140, sh + bez + chin, 280, 14, 7); x.fill(); // thumb notch
  return stage(res, o.args[1], num(o.args[2], 80), 0.45);
}, asPng);

// ---------- background removal ----------
const trimmed = (c: C, on: boolean) => { if (!on) return c; const b = P.opaqueBox(pxOf(c)); if (!b) throw new Error('Everything was removed. Lower the tolerance.'); return region(c, ...b); };
const cornerColor = (p: P.Px) => {
  const { width: w, height: h, data: d } = p, at = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => (y * w + x) * 4);
  return P.hexOf(...([0, 1, 2].map((k) => at.reduce((s, i) => s + d[i + k], 0) / 4) as [number, number, number]));
};
const removeBg = each([['Color to remove', 'Auto (corners)', 'select:Auto (corners)|Pick below'], ['Color', '#ffffff', 'color'], ['Tolerance %', '12', 'range:0:60'], ['Edge softness %', '8', 'range:0:40'], ['Trim empty edges', '', 'check']], (c, o) => {
  const p = pxOf(c), col = o.args[0] === 'Pick below' ? o.args[1] : cornerColor(p);
  return trimmed(fromPx(P.removeColor(p, col, num(o.args[2], 12), num(o.args[3], 8))), o.args[4] === '1');
}, asPng);
const removeWhite = each([['Tolerance %', '8', 'range:0:60'], ['Edge softness %', '6', 'range:0:40'], ['Trim empty edges', '', 'check']],
  (c, o) => trimmed(fromPx(P.removeColor(pxOf(c), '#ffffff', num(o.args[0], 8), num(o.args[1], 6))), o.args[2] === '1'), asPng);
const greenScreen = each([['Tolerance', '50', 'range:0:100'], ['Remove green spill', '1', 'check'], ['Trim empty edges', '', 'check']],
  (c, o) => trimmed(fromPx(P.greenScreen(pxOf(c), num(o.args[0], 50), o.args[1] === '1')), o.args[2] === '1'), asPng);
const INK: Record<string, string> = { 'Keep original': '', Black: '#111111', 'Dark blue': '#1a2a6c' };
const signature = each([['Threshold', '170', 'range:60:240'], ['Ink color', 'Keep original', `select:${Object.keys(INK).join('|')}`], ['Trim to the signature', '1', 'check']],
  (c, o) => trimmed(fromPx(P.inkOnly(pxOf(c), num(o.args[0], 170), INK[o.args[1]] ?? '')), o.args[2] === '1'), asPng);

// ---------- icons ----------
/** Draw the image centred on a size×size square with padding, optional background and rounded corners. */
function square(c: C, size: number, padPct: number, bg: string | null, radiusPct = 0): C {
  const res = canvas(size, size), x = ctx(res), pad = (size * padPct) / 100;
  rrect(x, 0, 0, size, size, (size * radiusPct) / 100);
  if (bg) { x.fillStyle = bg; x.fill(); }
  x.clip();
  contain(x, c, pad, pad, size - 2 * pad, size - 2 * pad);
  return res;
}
const pngBytes = async (c: C) => new Uint8Array(await (await encode(c, 'image/png')).arrayBuffer());
async function icoOf(c: C, sizes: number[], pad = 0, bg: string | null = null, rad = 0): Promise<Blob> {
  const imgs = await seq(sizes, async (s) => ({ width: s, height: s, png: await pngBytes(square(c, s, pad, bg, rad)) }));
  return new Blob([P.ico(imgs) as BlobPart], { type: 'image/x-icon' });
}
const favicon: FileTool = {
  accept: ACCEPT, hint: 'A square logo works best: PNG or SVG, 512 px or larger',
  args: [['Padding %', '0', 'range:0:30'], ['Background', '#ffffff', 'color'], ['Transparent background', '1', 'check'], ['Rounded corners %', '0', 'range:0:50']],
  run: async (files, o) => {
    const c = await load(files[0]), pad = num(o.args[0], 0), bg = o.args[2] === '1' ? null : o.args[1], rad = num(o.args[3], 0);
    const png = async (s: number, name: string, opaque = false) => out(square(c, s, pad, opaque ? bg ?? '#ffffff' : bg, opaque ? 0 : rad), name, 'image/png');
    const manifest = JSON.stringify({ name: '', short_name: '', icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }, { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' }], theme_color: o.args[1], background_color: o.args[1], display: 'standalone' }, null, 2);
    const html = ['<link rel="icon" href="/favicon.ico" sizes="48x48">', '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">', '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">', '<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="manifest" href="/site.webmanifest">'].join('\n');
    return {
      text: `Put the files in your site's root folder, then add this to <head>:\n\n${html}`,
      files: [
        { name: 'favicon.ico', blob: await icoOf(c, [16, 32, 48], pad, bg, rad), note: '16, 32 and 48 px' },
        await png(16, 'favicon-16x16'), await png(32, 'favicon-32x32'),
        // iOS fills transparency with black, so the touch icon is always opaque and square (iOS rounds it)
        await png(180, 'apple-touch-icon', true),
        await png(192, 'android-chrome-192x192'), await png(512, 'android-chrome-512x512'),
        { name: 'site.webmanifest', blob: new Blob([manifest], { type: 'application/manifest+json' }) },
      ],
    };
  },
};
const IOS = [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024];
const ANDROID: [string, number][] = [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]];
const appIcon: FileTool = {
  accept: ACCEPT, hint: 'A square image, 1024 px or larger',
  args: [['Platforms', 'iOS + Android', 'select:iOS + Android|iOS|Android'], ['Background', '#ffffff', 'color'], ['Padding %', '0', 'range:0:30']],
  run: async (files, o) => {
    const c = await load(files[0]), bg = o.args[1], pad = num(o.args[2], 0), res: FileOut[] = [];
    if (o.args[0] !== 'Android') for (const s of IOS) res.push(await out(square(c, s, pad, bg), `ios/AppIcon-${s}`, 'image/png')); // App Store icons must be opaque
    if (o.args[0] !== 'iOS') {
      for (const [d, s] of ANDROID) res.push(await out(square(c, s, pad, bg), `android/mipmap-${d}/ic_launcher`, 'image/png'));
      res.push(await out(square(c, 512, pad, bg), 'android/play-store-512', 'image/png'));
    }
    const small = Math.min(c.width, c.height) < 1024 ? `\nYour image is ${c.width} × ${c.height}; the 1024 px icon is upscaled. Start from 1024 px or an SVG for sharp results.` : '';
    return { files: res, text: `${res.length} icons. "Download all" keeps the ios/ and android/ folders.\niOS: drag AppIcon-1024.png into Xcode's AppIcon set (Xcode 14+ makes the rest), or use the sizes for older projects.\nAndroid: copy the mipmap-* folders into app/src/main/res/.${small}` };
  },
};
const toIco: FileTool = {
  accept: ACCEPT, multiple: true, hint: HINT,
  args: [['Sizes px', '16, 32, 48, 256', 'text']],
  run: async (files, o) => {
    const sizes = [...new Set((o.args[0].match(/\d+/g) ?? []).map(Number).filter((s) => s >= 8 && s <= 256))].sort((a, b) => a - b);
    if (!sizes.length) throw new Error('Enter at least one size between 8 and 256.');
    return { files: await seq(files, async (f) => ({ name: `${base(f.name)}.ico`, blob: await icoOf(await load(f), sizes), note: `${sizes.join(', ')} px` })) };
  },
};

const textFavicon: Micro = {
  noInput: true, form: true, png: 512, download: ['favicon.svg', 'image/svg+xml'], outLabel: 'SVG',
  args: [['Text or emoji', 'D', 'text'], ['Background', '#2563eb', 'color'], ['Text color', '#ffffff', 'color'], ['Shape', 'Rounded', 'select:Rounded|Square|Circle'], ['Font', 'Sans bold', 'select:Sans bold|Serif|Mono']],
  run: (_, o) => {
    const [t, bg, fg, shape, f] = o.args, txt = [...(t.trim() || '?')].slice(0, 3).join(''), len = [...txt].length;
    const fam = f === 'Serif' ? 'Georgia, serif' : f === 'Mono' ? 'ui-monospace, Menlo, monospace' : 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    const shapeEl = shape === 'Circle' ? `<circle cx="50" cy="50" r="50" fill="${esc(bg)}"/>` : `<rect width="100" height="100" rx="${shape === 'Rounded' ? 20 : 0}" fill="${esc(bg)}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">${shapeEl}<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="${fam}" font-weight="700" font-size="${len === 1 ? 62 : len === 2 ? 46 : 34}" fill="${esc(fg)}">${esc(txt)}</text></svg>`;
  },
  preview: (out) => `<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh;gap:16px;background:#f4f4f5;font:13px system-ui"><div style="display:flex;gap:24px;align-items:end">${[16, 32, 64, 180].map((s) => `<figure style="margin:0;text-align:center"><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(out)}" width="${s}" height="${s}"><figcaption>${s}px</figcaption></figure>`).join('')}</div></body>`,
};

const placeholder: Micro = {
  noInput: true, form: true, png: -1, download: ['placeholder.svg', 'image/svg+xml'], outLabel: 'SVG',
  args: [['Width px', '1200', 'number'], ['Height px', '630', 'number'], ['Background', '#e2e8f0', 'color'], ['Text color', '#64748b', 'color'], ['Text (blank = size)', '', 'text']],
  run: (_, o) => {
    const w = Math.round(num(o.args[0], 1200)), h = Math.round(num(o.args[1], 630));
    if (w < 1 || h < 1 || w > 8000 || h > 8000) throw new Error('Width and height must be between 1 and 8000 px.');
    const t = o.args[4].trim() || `${w} × ${h}`, fs = Math.max(8, Math.round(Math.min(w / Math.max(4, t.length * 0.6), h / 3)));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${esc(o.args[2])}"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="600" font-size="${fs}" fill="${esc(o.args[3])}">${esc(t)}</text></svg>`;
  },
  preview: (out) => `<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff"><img style="max-width:92vw;max-height:86vh;box-shadow:0 1px 4px #0002" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(out)}"></body>`,
};

const toBase64: FileTool = {
  accept: ACCEPT, multiple: true, hint: 'Small images (icons, logos) make the most sense inline',
  args: [['Output', 'Data URI', 'select:Data URI|Base64 only|HTML <img>|CSS background|Markdown']],
  run: async (files, o) => {
    const blocks = await seq(files, async (f) => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const b64 = btoa(bin), uri = `data:${f.type || 'application/octet-stream'};base64,${b64}`;
      const v = { 'Base64 only': b64, 'HTML <img>': `<img src="${uri}" alt="${esc(base(f.name))}">`, 'CSS background': `background-image: url("${uri}");`, Markdown: `![${base(f.name)}](${uri})` }[o.args[0]] ?? uri;
      const warn = f.size > 100_000 ? ` · ${fmtBytes(f.size)} becomes ${fmtBytes(v.length)}: inline only small images` : '';
      return files.length > 1 ? `/* ${f.name}${warn} */\n${v}` : warn ? `/* ${warn.slice(3)} */\n${v}` : v;
    });
    return { text: blocks.join('\n\n') };
  },
};

// ---------- GIF ----------
const gifMaker: FileTool = {
  accept: ACCEPT, multiple: true, hint: 'The frames, in order (use ↑ to reorder)',
  args: [['Frame delay ms', '500', 'range:20:5000:10'], ['Width px', '480', 'range:64:1200'], ['Loop', 'Forever', 'select:Forever|Play once'], ['Background', '#ffffff', 'color']],
  run: async (files, o) => {
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    const cs = await seq(files, (f) => load(f)), W = Math.round(num(o.args[1], 480)), H = Math.max(1, Math.round((cs[0].height * W) / cs[0].width));
    const gif = GIFEncoder(), delay = num(o.args[0], 500);
    for (const c of cs) {
      const fr = canvas(W, H), x = ctx(fr);
      x.fillStyle = o.args[3]; x.fillRect(0, 0, W, H); contain(x, c, 0, 0, W, H);
      const data = x.getImageData(0, 0, W, H).data, pal = quantize(data, 256);
      gif.writeFrame(applyPalette(data, pal), W, H, { palette: pal, delay, repeat: o.args[2] === 'Play once' ? -1 : 0 });
    }
    gif.finish();
    return { files: [{ name: 'animation.gif', blob: new Blob([gif.bytes() as BlobPart], { type: 'image/gif' }), note: `${W} × ${H} · ${cs.length} frames · ${((cs.length * delay) / 1000).toFixed(1)} s` }] };
  },
};
const gifFrames: FileTool = {
  accept: '.gif,image/gif', hint: 'An animated GIF',
  args: [['Keep every Nth frame', '1', 'range:1:20']],
  run: async (files, o) => {
    const g = P.decodeGif(new Uint8Array(await files[0].arrayBuffer())), step = Math.max(1, Math.round(num(o.args[0], 1)));
    if (g.frames.length / step > 400) throw new Error(`The GIF has ${g.frames.length} frames. Keep every ${Math.ceil(g.frames.length / 400)}th frame or more to stay under 400 images.`);
    const pad = String(g.frames.length).length, total = g.frames.reduce((s, f) => s + f.delay, 0);
    const res = await seq(g.frames.map((f, i) => ({ ...f, i })).filter(({ i }) => i % step === 0), async (fr) =>
      out(fromPx(fr.px), `${base(files[0].name)}-frame-${String(fr.i + 1).padStart(pad, '0')}`, 'image/png', undefined, `${fr.delay} ms`));
    return { files: res, text: `${g.width} × ${g.height} · ${g.frames.length} frames · ${(total / 1000).toFixed(2)} s per loop${step > 1 ? ` · showing every ${step}th frame` : ''}` };
  },
};

// ---------- info, metadata, QR ----------
const viewer: FileTool = {
  accept: ACCEPT, multiple: true, hint: HINT,
  run: async (files) => {
    const info = await seq(files, async (f) => {
      const c = await load(f), p = pxOf(fitMax(c, 256, 256)), d = p.data;
      let alpha = false, r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 255) alpha = true; r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const px = d.length / 4, gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a), k = gcd(c.width, c.height);
      return [`${f.name}`, `  Type        ${f.type || 'unknown'}`, `  Size        ${fmtBytes(f.size)} (${(f.size * 8 / (c.width * c.height)).toFixed(2)} bits per pixel)`,
        `  Dimensions  ${c.width} × ${c.height} px (${((c.width * c.height) / 1e6).toFixed(2)} MP, ratio ${c.width / k}:${c.height / k})`,
        `  Transparency ${alpha ? 'yes' : 'none'}`, `  Average     ${P.hexOf(r / px, g / px, b / px)}`, `  Modified    ${new Date(f.lastModified).toLocaleString()}`].join('\n');
    });
    return { text: info.join('\n\n'), files: files.map((f) => ({ name: f.name, blob: f })) };
  },
};

const show = (v: unknown): string => {
  if (v instanceof Date) return isNaN(+v) ? 'invalid date' : v.toISOString().replace('T', ' ').replace(/\.000Z$/, ' UTC');
  if (v instanceof Uint8Array || v instanceof ArrayBuffer) return `<${v.byteLength} bytes of binary data>`;
  if (Array.isArray(v)) return v.length > 16 ? `[${v.slice(0, 16).map(show).join(', ')}, … ${v.length} values]` : v.map(show).join(', ');
  if (v && typeof v === 'object') return JSON.stringify(v);
  return String(v);
};
const exif: FileTool = {
  accept: ACCEPT, multiple: true, hint: 'JPEG, HEIC, TIFF, PNG, WebP or AVIF photos',
  run: async (files) => {
    const exifr = (await import('exifr')).default;
    const blocks = await seq(files, async (f) => {
      const lines = [`${f.name}  (${fmtBytes(f.size)}, ${f.type || 'unknown type'})`];
      const buf = new Uint8Array(await f.arrayBuffer()); // exifr type-checks with instanceof, so hand it bytes made in this realm
      try { const c = await load(f); lines.push(`  Dimensions: ${c.width} × ${c.height} px (${((c.width * c.height) / 1e6).toFixed(2)} MP)`); } catch { /* metadata may still be readable */ }
      let meta: Record<string, Record<string, unknown>> | undefined;
      try { meta = await exifr.parse(buf, { tiff: true, exif: true, gps: true, xmp: true, iptc: true, icc: true, jfif: true, ihdr: true, interop: true, ifd1: true, mergeOutput: false }); } catch (e) { lines.push(`  Could not read metadata: ${(e as Error).message}`); }
      if (!meta || !Object.keys(meta).length) { lines.push('  No metadata found.'); return lines.join('\n'); }
      try {
        const gps = await exifr.gps(buf);
        if (gps?.latitude != null) lines.push(`  ⚠ GPS location: ${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}  https://www.openstreetmap.org/?mlat=${gps.latitude.toFixed(6)}&mlon=${gps.longitude.toFixed(6)}#map=16/${gps.latitude.toFixed(5)}/${gps.longitude.toFixed(5)}`);
      } catch { /* no GPS */ }
      for (const [sec, tags] of Object.entries(meta)) {
        if (!tags || typeof tags !== 'object' || !Object.keys(tags).length) continue;
        lines.push('', `  [${sec.toUpperCase()}]`);
        for (const [k, v] of Object.entries(tags)) lines.push(`  ${k.padEnd(28)} ${show(v)}`);
      }
      return lines.join('\n');
    });
    return { text: blocks.join('\n\n') };
  },
};
const stripMeta: FileTool = {
  accept: ACCEPT, multiple: true, hint: 'Photos to clean before sharing',
  run: async (files) => ({
    files: await seq(files, async (f) => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8, isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
      if (isJpeg) {
        const orient = await (await import('exifr')).default.orientation(bytes.buffer).catch(() => 1);
        // Stripping EXIF also drops the rotation flag; a photo that relies on it would turn sideways, so bake the rotation in instead.
        if (orient && orient > 1) { const r = await out(await load(f), base(f.name), 'image/jpeg', 0.95); return { ...r, note: `${r.note} · re-encoded at 95% to keep the rotation; all metadata removed` }; }
      }
      if (isJpeg || isPng) {
        const s = isJpeg ? P.stripJpeg(bytes) : P.stripPng(bytes);
        return { name: f.name, blob: new Blob([s.bytes as BlobPart], { type: f.type || (isJpeg ? 'image/jpeg' : 'image/png') }), note: s.removed.length ? `removed ${[...new Set(s.removed)].join(', ')} · pixels untouched` : 'no metadata found · pixels untouched' };
      }
      const r = await out(await load(f), base(f.name), same(f), 0.95);
      return { ...r, note: `${r.note} · re-encoded, which drops all metadata` };
    }),
  }),
};

type Detector = { detect: (s: CanvasImageSource) => Promise<{ rawValue: string; format: string }[]> };
const qrScan: FileTool = {
  accept: ACCEPT, multiple: true, hint: 'Screenshots or photos of QR codes',
  run: async (files) => {
    const blocks = await seq(files, async (f) => {
      const c = await load(f);
      const BD = (globalThis as { BarcodeDetector?: new (o?: { formats: string[] }) => Detector }).BarcodeDetector;
      if (BD) { try { const r = await new BD().detect(c); if (r.length) return `${f.name}\n${r.map((x) => `[${x.format}] ${x.rawValue}`).join('\n')}`; } catch { /* fall through to jsQR */ } }
      const jsQR = (await import('jsqr')).default;
      for (const size of [1200, 2400, 600]) {
        const s = fitMax(c, size, size), p = pxOf(s), r = jsQR(p.data, p.width, p.height, { inversionAttempts: 'attemptBoth' });
        if (r) return `${f.name}\n${r.data}`;
      }
      return `${f.name}\nNo QR code found. Crop closer to the code, or use a sharper, evenly lit photo.`;
    });
    return { text: blocks.join('\n\n') };
  },
};

// ---------- batch ----------
const batch = each([['Max width px (0 = keep)', '1600', 'number'], ['Max height px (0 = keep)', '0', 'number'], ['Crop to', 'Original', `select:${RATIOS}`], ROT, FLIP, FMT, QUAL, ['Add to file names', '', 'text']],
  (c, o) => fitMax(rotate(cropTo(c, o.args[2]), TURN[o.args[3]] ?? 0, o.args[4]), num(o.args[0], 0), num(o.args[1], 0)), fmtAt(5), {
    run: async (files, o) => ({
      files: await seq(files, async (f) => {
        const a = o.args, c = fitMax(rotate(cropTo(await load(f), a[2]), TURN[a[3]] ?? 0, a[4]), num(a[0], 0), num(a[1], 0));
        return out(c, base(f.name) + a[7].replace(/[\\/:*?"<>|]/g, ''), mimeFor(a[5], f), num(a[6], 90) / 100);
      }),
    }),
  });

// ---------- social & memes ----------
/** Common post, cover and profile sizes (2025 guidance from each platform). */
export const SOCIAL: Record<string, [number, number]> = {
  'Instagram post (1080 × 1080)': [1080, 1080], 'Instagram portrait (1080 × 1350)': [1080, 1350], 'Instagram / TikTok story (1080 × 1920)': [1080, 1920],
  'Facebook post (1200 × 630)': [1200, 630], 'Facebook cover (1640 × 624)': [1640, 624], 'X / Twitter post (1600 × 900)': [1600, 900], 'X / Twitter header (1500 × 500)': [1500, 500],
  'LinkedIn post (1200 × 627)': [1200, 627], 'LinkedIn banner (1584 × 396)': [1584, 396], 'YouTube thumbnail (1280 × 720)': [1280, 720], 'YouTube banner (2560 × 1440)': [2560, 1440],
  'Pinterest pin (1000 × 1500)': [1000, 1500], 'Open Graph / link preview (1200 × 630)': [1200, 630],
};
const SOCIAL_SEL = `select:${Object.keys(SOCIAL).join('|')}` as const;
const meme = each([['Top text', 'When the build passes', 'textarea'], ['Bottom text', 'on the first try', 'textarea'], ['Size % of width', '10', 'range:4:20'], ['Capitals', '1', 'check']], (c, o) => {
  const x = ctx(c), s = (c.width * num(o.args[2], 10)) / 100, up = (t: string) => (o.args[3] === '1' ? t.toUpperCase() : t);
  x.font = `900 ${Math.round(s)}px Impact, "Anton", "Arial Black", "Helvetica Neue", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'top'; x.lineJoin = 'round';
  const draw = (ls: string[], y: number) => ls.forEach((l, i) => { x.strokeStyle = '#000'; x.lineWidth = s / 7; x.strokeText(l, c.width / 2, y + i * s * 1.1); x.fillStyle = '#fff'; x.fillText(l, c.width / 2, y + i * s * 1.1); });
  const top = lines(x, up(o.args[0]), c.width * 0.94), bottom = lines(x, up(o.args[1]), c.width * 0.94);
  draw(top.filter(Boolean).length ? top : [], s * 0.3);
  if (bottom.filter(Boolean).length) draw(bottom, c.height - bottom.length * s * 1.1 - s * 0.3);
  return c;
});
const socialResize = each([['Size', 'Instagram post (1080 × 1080)', SOCIAL_SEL], ['Fit', 'Fill (crop the edges)', 'select:Fill (crop the edges)|Fit (blurred background)|Fit (solid background)'], ['Background', '#ffffff', 'color']], (c, o) => {
  const [W, H] = SOCIAL[o.args[0]] ?? [1080, 1080], res = canvas(W, H), x = ctx(res);
  if (o.args[1].startsWith('Fill')) { cover(x, c, 0, 0, W, H); return res; }
  if (o.args[1].includes('blurred')) { x.filter = `blur(${Math.round(Math.max(W, H) / 40)}px) brightness(0.85)`; cover(x, c, -W * 0.05, -H * 0.05, W * 1.1, H * 1.1); x.filter = 'none'; }
  else { x.fillStyle = o.args[2]; x.fillRect(0, 0, W, H); }
  contain(x, c, 0, 0, W, H);
  return res;
}, (o, f) => [f.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9]);
const profilePic = each([['Size (px)', '800', 'number'], ['Zoom %', '100', 'range:100:300'], ['Ring width % ', '4', 'range:0:15'], ['Ring color', '#6366f1', 'color'], ['Background', 'Transparent', 'select:Transparent|White|Ring color']], (c, o) => {
  const S = Math.min(4096, Math.max(64, Math.round(num(o.args[0], 800)))), z = num(o.args[1], 100) / 100, ring = (S * num(o.args[2], 4)) / 100;
  const res = canvas(S, S), x = ctx(res), side = Math.min(c.width, c.height) / z;
  if (o.args[4] !== 'Transparent') { x.fillStyle = o.args[4] === 'White' ? '#ffffff' : o.args[3]; x.fillRect(0, 0, S, S); }
  x.save(); x.beginPath(); x.arc(S / 2, S / 2, S / 2 - ring, 0, Math.PI * 2); x.clip();
  x.drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, ring, ring, S - 2 * ring, S - 2 * ring); x.restore();
  if (ring > 0) { x.beginPath(); x.arc(S / 2, S / 2, S / 2 - ring / 2, 0, Math.PI * 2); x.lineWidth = ring; x.strokeStyle = o.args[3]; x.stroke(); }
  return res;
}, () => ['image/png', 1]);
const socialMaker: FileTool = {
  accept: '', min: 0,
  args: [['Text', 'Ship faster with\nbetter tools', 'textarea'], ['Size', 'Open Graph / link preview (1200 × 630)', SOCIAL_SEL], ['Background', '#4f46e5', 'color'], ['Second color (gradient)', '#db2777', 'color'], ['Text color', '#ffffff', 'color'], ['Font', 'Sans bold', `select:${Object.keys(FONTS).join('|')}`], ['Small print', 'devswifttools.com', 'text']],
  run: async (_, o) => {
    const [W, H] = SOCIAL[o.args[1]] ?? [1200, 630], c = canvas(W, H), x = ctx(c), g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, o.args[2]); g.addColorStop(1, o.args[3] || o.args[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const m = Math.min(W, H) * 0.09;
    let s = Math.min(W, H) * 0.16, ls: string[] = [];
    for (; s > 12; s *= 0.92) { x.font = font(o.args[5], s); ls = lines(x, o.args[0], W - 2 * m); if (ls.length * s * 1.15 <= H - 2.6 * m) break; } // largest size that fits
    x.fillStyle = o.args[4]; x.textAlign = 'left'; x.textBaseline = 'top';
    const y0 = (H - ls.length * s * 1.15) / 2;
    ls.forEach((l, i) => x.fillText(l, m, y0 + i * s * 1.15));
    if (o.args[6].trim()) { x.font = font('Sans', Math.max(12, s * 0.32)); x.globalAlpha = 0.8; x.textBaseline = 'bottom'; x.fillText(o.args[6], m, H - m * 0.6); x.globalAlpha = 1; }
    return { files: [await out(c, 'social-image', 'image/png')] };
  },
};

// ---------- HEIC, OCR, AI cut-out: heavy libraries, loaded with import() on Run only ----------
/** An ISO-BMFF `ftyp` box whose brand is a HEIF one, in bytes 4–11. */
export function isHeic(head: Uint8Array): boolean {
  if (head.length < 12) return false;
  const t = String.fromCharCode(...head.slice(4, 12));
  return t.startsWith('ftyp') && ['heic', 'heix', 'mif1', 'msf1'].includes(t.slice(4));
}
/** Libraries throw strings, plain objects or Errors; turn any of them into one readable line. */
const why = (e: unknown) => (e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e));
const netHint = ' If you are offline, connect and try again: the first run downloads its files from a CDN. Your image is not uploaded.';

const heic: FileTool = {
  accept: '.heic,.heif,image/heic,image/heif', multiple: true, hint: 'HEIC or HEIF photos from an iPhone · add as many as you like',
  modes: ['JPG', 'PNG'], args: [['Quality (JPG)', '90', 'range:10:100:5']],
  run: async (files, o) => {
    const png = o.mode === 'PNG', outs: FileOut[] = [];
    for (const f of files) {
      if (!isHeic(new Uint8Array(await f.slice(0, 12).arrayBuffer()))) throw new Error(`Not a HEIC/HEIF file: ${f.name}`);
      let r: Blob | Blob[];
      try {
        const heic2any = (await import('heic2any')).default;
        r = await heic2any({ blob: f, toType: png ? 'image/png' : 'image/jpeg', quality: num(o.args[0], 90) / 100, multiple: true });
      } catch (e) { throw new Error(`${f.name}: could not decode this HEIC file (${why(e)}).`); }
      const all = Array.isArray(r) ? r : [r];
      outs.push({ name: `${base(f.name)}.${png ? 'png' : 'jpg'}`, blob: all[0], note: all.length > 1 ? `first of ${all.length} images in this file` : undefined });
    }
    return { files: outs };
  },
};

const ocr: FileTool = {
  accept: 'image/*', manual: true, hint: 'A screenshot or photo of text · the first run downloads the language data from a CDN',
  args: [['Language', 'eng', 'select:eng|hin|spa|fra|deu|por|ita']],
  run: async ([f], o) => {
    let worker: { recognize: (i: Blob) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> } | undefined;
    try {
      const { createWorker } = await import('tesseract.js');
      worker = await createWorker(o.args[0] || 'eng');
      return { text: (await worker.recognize(f)).data.text.trim() };
    } catch (e) { throw new Error(`Could not read text from ${f.name}: ${why(e)}.${netHint}`); }
    finally { await worker?.terminate().catch(() => {}); }
  },
};

const aiCutout: FileTool = {
  accept: 'image/*', manual: true, hint: 'Downloads a ~40 MB model the first time · the photo itself stays in this tab',
  run: async ([f]) => {
    try {
      const { removeBackground } = await import('@imgly/background-removal');
      const blob = await removeBackground(f, { output: { format: 'image/png' } });
      return { files: [{ name: `${base(f.name)}-cutout.png`, blob, note: 'transparent PNG' }] };
    } catch (e) { throw new Error(`Could not remove the background of ${f.name}: ${why(e)}.${netHint}`); }
  },
};

export const TOOLS: Record<string, FileTool | Micro> = {
  'image-convert': convert('WebP'),
  'jpg-to-png': convert('PNG', 'JPEG photos'), 'png-to-jpg': convert('JPEG', 'PNG images'), 'jpg-to-webp': convert('WebP', 'JPEG photos'),
  'png-to-webp': convert('WebP', 'PNG images'), 'webp-to-jpg': convert('JPEG', 'WebP images'), 'webp-to-png': convert('PNG', 'WebP images'),
  'avif-to-jpg': convert('JPEG', 'AVIF images'), 'avif-to-png': convert('PNG', 'AVIF images'), 'bmp-to-png': convert('PNG', 'BMP images'),
  'gif-to-png': convert('PNG', 'GIF images (the first frame; use GIF Frame Extractor for all of them)'),
  'image-compress': compress, 'image-optimizer': compress,
  'image-resize': resize,
  'image-crop': crop, 'circle-crop': preset(crop, { 0: 'Circle' }),
  'image-rotate': rotateTool, 'image-flip': preset(rotateTool, { 0: 'None', 2: 'Horizontal (mirror)' }),
  'batch-images': batch,
  'batch-resize': preset(batch, { 0: '1200' }), 'batch-convert': preset(batch, { 0: '0', 5: 'WebP' }), 'batch-compress': preset(batch, { 0: '0', 5: 'JPEG', 6: '75' }),
  'batch-rotate': preset(batch, { 0: '0', 3: '90° clockwise' }), 'batch-crop': preset(batch, { 0: '0', 2: '1:1' }), 'image-transform': preset(batch, { 0: '0', 3: '90° clockwise' }),
  'photo-editor': { ...photoEditor, multiple: false },
  'image-filters': filters,
  'image-effects': effects,
  ...Object.fromEntries(FX.map(([slug, , args, fn]) => [slug, each(args, pxEdit((p, a) => fn(p, a)))])),
  'image-to-ascii': toAscii,
  'color-extractor': palette, 'image-palette': palette,
  'image-color-blindness': cvdImage,
  'image-redact': redact, 'image-pixelate': preset(redact, { 2: 'Whole image' }),
  'image-split': split,
  'image-combine': combine,
  'screenshot-stitch-vertical': preset(combine, { 0: 'Vertical' }), 'screenshot-stitch-horizontal': preset(combine, { 0: 'Horizontal' }),
  'contact-sheet': contactSheet,
  'sprite-sheet-generator': sprite,
  'image-compare': compare,
  'image-watermark': watermark,
  'add-text-to-image': addText,
  'meme-generator': meme, 'social-image-resizer': socialResize, 'profile-picture-maker': profilePic, 'social-image-maker': socialMaker,
  'instagram-post-image': preset(socialMaker, { 1: 'Instagram post (1080 × 1080)' }), 'instagram-story-image': preset(socialMaker, { 1: 'Instagram / TikTok story (1080 × 1920)' }),
  'x-post-image': preset(socialMaker, { 1: 'X / Twitter post (1600 × 900)' }), 'x-header-image': preset(socialMaker, { 1: 'X / Twitter header (1500 × 500)' }),
  'linkedin-post-image': preset(socialMaker, { 1: 'LinkedIn post (1200 × 627)' }), 'linkedin-banner-image': preset(socialMaker, { 1: 'LinkedIn banner (1584 × 396)' }),
  'youtube-thumbnail-image': preset(socialMaker, { 1: 'YouTube thumbnail (1280 × 720)' }), 'youtube-banner-image': preset(socialMaker, { 1: 'YouTube banner (2560 × 1440)' }),
  'add-caption': caption,
  'image-border': border,
  'rounded-corners': rounded,
  'screenshot-studio': studio,
  'browser-mockup': browser, 'macos-window-frame': preset(browser, { 1: '' }), 'windows-window-frame': preset(frameTool(true), { 1: '' }),
  'phone-mockup': phone,
  'laptop-mockup': laptop,
  'remove-background': removeBg,
  'remove-white-background': removeWhite,
  'green-screen-remover': greenScreen,
  'signature-extractor': signature,
  'favicon-generator': favicon,
  'app-icon-generator': appIcon,
  'image-to-ico': toIco,
  'text-favicon': textFavicon,
  'placeholder-image': placeholder,
  'image-to-base64': toBase64,
  'gif-maker': gifMaker, 'gif-maker-media': gifMaker,
  'gif-frames': gifFrames,
  'image-viewer': viewer,
  'exif-viewer': exif, 'image-metadata': exif, 'image-dimensions': exif,
  'exif-remover': stripMeta, 'remove-metadata': stripMeta,
  'qr-scanner': qrScan,
  'heic-to-jpg': heic, 'heic-to-png': preset(heic, {}, { modes: ['PNG', 'JPG'] }),
  'image-to-text': ocr,
  'ai-background-remover': aiCutout,
};
