/** Design tools: CSS generators with a live preview, color and type tools, SVG, Open Graph images and sizing calculators. */
import type { Micro, FileTool, Opts, AnyTool } from './types.ts';
import { lines, each, fmt, randInt } from './micro.ts';
import { CVD } from './pixels.ts';
import { parseColor, rgbToHsl, hslToRgb, toHex, contrast, type Rgb } from './devtools.ts';

// ---------- helpers ----------
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (s: string | undefined, d: number) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : d; };
const r = (n: number, p = 4) => String(+n.toFixed(p));
/** A preview document: the generated CSS plus some markup, centred on a neutral background. */
const page = (css: string, body: string, bg = '#f4f4f5') =>
  `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;min-height:100vh}body{display:grid;place-items:center;align-content:center;gap:16px;padding:24px;background:${bg};font:16px/1.5 system-ui,sans-serif;color:#18181b}${css}</style>${body}`;
const svgPage = (svg: string) => page('svg{max-width:92vw;max-height:80vh;height:auto}', svg, '#fff');
const rgba = (hex: string, alpha: number) => { const c = parseColor(hex); return alpha >= 1 ? toHex(c).toLowerCase() : `rgba(${c.r}, ${c.g}, ${c.b}, ${r(alpha, 2)})`; };
/** The same hue with a new HSL lightness (0–100). */
const withL = (c: Rgb, l: number) => { const h = rgbToHsl(c); return toHex({ ...hslToRgb(h.h, h.s, Math.max(0, Math.min(100, l))), a: 1 }).toLowerCase(); };
const shift = (hex: string, dl: number) => { const c = parseColor(hex); return withL(c, rgbToHsl(c).l + dl); };
/** Black or white, whichever reads better on the color. */
const ink = (hex: string) => { const c = parseColor(hex); return contrast(c, { r: 0, g: 0, b: 0, a: 1 }) >= contrast(c, { r: 255, g: 255, b: 255, a: 1 }) ? '#000' : '#fff'; };
const ratioOf = (opt: string) => parseFloat(opt.match(/([\d.]+)\s*$/)?.[1] ?? '1.25');

// ---------- sizing ----------
export function clampCss(minPx: number, maxPx: number, minVw: number, maxVw: number, root = 16, prop = 'font-size'): string {
  if (!(maxVw > minVw)) throw new Error('Max viewport must be wider than min viewport.');
  if (!(root > 0)) throw new Error('Root font size must be above 0.');
  const slope = (maxPx - minPx) / (maxVw - minVw), base = minPx - slope * minVw;
  const lo = Math.min(minPx, maxPx), hi = Math.max(minPx, maxPx);
  const pref = `${r(base / root)}rem ${slope < 0 ? '-' : '+'} ${r(Math.abs(slope) * 100)}vw`;
  return [
    `${prop}: clamp(${r(lo / root)}rem, ${pref}, ${r(hi / root)}rem);`,
    '',
    `/* ${fmt(minPx)}px at ${fmt(minVw)}px wide → ${fmt(maxPx)}px at ${fmt(maxVw)}px wide, scaling linearly in between.`,
    `   rem values assume a root font size of ${fmt(root)}px. Using rem keeps the size responsive to browser zoom. */`,
  ].join('\n');
}

export const pxRem = (s: string, o: Opts) => {
  const root = num(o.args[0], 16);
  if (!(root > 0)) throw new Error('Root font size must be above 0.');
  const toRem = o.mode !== 'rem → px';
  return lines(s).map((l) => {
    if (/^\s*-?\d*\.?\d+\s*$/.test(l)) return toRem ? `${r(+l / root)}rem` : `${r(+l * root)}px`;
    return toRem ? l.replace(/(-?\d*\.?\d+)px\b/g, (_, n) => `${r(+n / root)}rem`) : l.replace(/(-?\d*\.?\d+)rem\b/g, (_, n) => `${r(+n * root)}px`);
  }).join('\n');
};

export const viewport = (s: string, o: Opts) => {
  const w = num(o.args[0], 1440), h = num(o.args[1], 900);
  if (!(w > 0 && h > 0)) throw new Error('Viewport width and height must be above 0.');
  return each(s, (l) => {
    const m = l.match(/^(-?\d*\.?\d+)\s*(px|vw|vh|vmin|vmax)?$/i);
    if (!m) throw new Error('Write a number with px, vw, vh, vmin or vmax.');
    const v = +m[1], unit = (m[2] ?? (o.mode === 'vw/vh → px' ? 'vw' : 'px')).toLowerCase();
    const base: Record<string, number> = { vw: w, vh: h, vmin: Math.min(w, h), vmax: Math.max(w, h) };
    if (unit === 'px') return `${fmt(v)}px = ${r((v / w) * 100, 3)}vw = ${r((v / h) * 100, 3)}vh`;
    return `${fmt(v)}${unit} = ${r((v / 100) * base[unit], 2)}px  (at ${fmt(w)}×${fmt(h)})`;
  });
};

export const grid = (s: string, o: Opts) => {
  const u = num(o.args[0], 8);
  if (!(u > 0)) throw new Error('Grid unit must be above 0.');
  return each(s, (l) => {
    const v = parseFloat(l);
    if (!Number.isFinite(v)) throw new Error('Not a number.');
    const lo = Math.floor(v / u) * u, hi = Math.ceil(v / u) * u, near = v - lo < hi - v ? lo : hi;
    return `${fmt(v)} → ${fmt(near)}  (${fmt(near / u)} × ${fmt(u)})   below ${fmt(lo)} · above ${fmt(hi)}`;
  });
};

const PHI = (1 + Math.sqrt(5)) / 2;
const golden = (_: string, o: Opts) => {
  const v = num(o.args[0], 16), d = (n: number) => r(n, 3);
  return [
    `Value      ${d(v)}`,
    `× φ        ${d(v * PHI)}`,
    `÷ φ        ${d(v / PHI)}`,
    `Split      ${d(v / PHI)} + ${d(v - v / PHI)}   (larger : smaller = whole : larger = φ)`,
    `Sequence   ${[-3, -2, -1, 0, 1, 2, 3].map((k) => d(v * PHI ** k)).join(' · ')}`,
    '',
    `φ = ${PHI.toFixed(10)}`,
  ].join('\n');
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const COMMON: [string, number][] = [['1:1', 1], ['5:4', 1.25], ['4:3', 4 / 3], ['3:2', 1.5], ['16:10', 1.6], ['16:9', 16 / 9], ['1.85:1', 1.85], ['2:1', 2], ['21:9', 21 / 9], ['2.39:1', 2.39], ['9:16', 9 / 16], ['4:5', 0.8], ['2:3', 2 / 3], ['3:4', 0.75]];
export function aspect(w: number, h: number, nw?: number, nh?: number): string {
  if (!(w > 0 && h > 0)) throw new Error('Width and height must be above 0.');
  const ok = Number.isInteger(w) && Number.isInteger(h), g = ok ? gcd(w, h) : 1, q = w / h;
  const near = COMMON.reduce((a, b) => (Math.abs(b[1] - q) < Math.abs(a[1] - q) ? b : a));
  const out = [
    `Ratio         ${ok ? `${w / g}:${h / g}` : r(q, 4) + ':1'}`,
    `Decimal       ${r(q, 4)}`,
    `Closest       ${near[0]}${Math.abs(near[1] - q) < 1e-9 ? ' (exact)' : ' (approx.)'}`,
    `CSS           aspect-ratio: ${ok ? `${w / g} / ${h / g}` : r(q, 4)};`,
    `Padding hack  padding-top: ${r((h / w) * 100, 4)}%;`,
  ];
  if (nw || nh) out.push('');
  if (nw) out.push(`Width ${fmt(nw)} → height ${r(nw / q, 2)}`);
  if (nh) out.push(`Height ${fmt(nh)} → width ${r(nh * q, 2)}`);
  return out.join('\n');
}

const dpi = (_: string, o: Opts) => {
  const w = num(o.args[0], 3000), h = num(o.args[1], 2000), d = num(o.args[2], 300);
  if (!(w > 0 && h > 0 && d > 0)) throw new Error('Width, height and DPI must be above 0.');
  const size = (dd: number) => `${r(w / dd, 2)} × ${r(h / dd, 2)} in  =  ${r((w / dd) * 2.54, 1)} × ${r((h / dd) * 2.54, 1)} cm`;
  const paper: [string, number, number][] = [['A5', 148, 210], ['A4', 210, 297], ['A3', 297, 420], ['Letter', 215.9, 279.4], ['4×6 in photo', 101.6, 152.4], ['8×10 in photo', 203.2, 254]];
  const px = (mm: number) => Math.round((mm / 25.4) * d);
  const fits = (a: number, b: number) => (w >= px(a) && h >= px(b)) || (w >= px(b) && h >= px(a));
  return [
    `At ${fmt(d)} DPI    ${size(d)}`,
    '',
    ...[72, 150, 300, 600].map((x) => `At ${String(x).padEnd(4)} DPI   ${size(x)}`),
    '',
    `Pixels needed at ${fmt(d)} DPI:`,
    ...paper.map(([n, a, b]) => `  ${n.padEnd(14)} ${px(a)} × ${px(b)} px${fits(a, b) ? '  ✓ your image is big enough' : ''}`),
  ].join('\n');
};

const NAMES: [number, number, string][] = [[640, 480, 'VGA'], [1280, 720, 'HD (720p)'], [1366, 768, 'WXGA'], [1600, 900, 'HD+'], [1920, 1080, 'Full HD (1080p)'], [1920, 1200, 'WUXGA'], [2560, 1080, 'UW-FHD'], [2560, 1440, 'QHD (1440p)'], [2560, 1600, 'WQXGA'], [3440, 1440, 'UWQHD'], [3840, 2160, '4K UHD'], [4096, 2160, 'DCI 4K'], [5120, 2880, '5K'], [7680, 4320, '8K UHD']];
const resolution = (_: string, o: Opts) => {
  const w = num(o.args[0], 1920), h = num(o.args[1], 1080), diag = num(o.args[2], 0);
  if (!(w > 0 && h > 0)) throw new Error('Width and height must be above 0.');
  const name = NAMES.find(([a, b]) => (a === w && b === h) || (a === h && b === w))?.[2];
  const out = [
    `Resolution    ${fmt(w)} × ${fmt(h)}${name ? `  (${name})` : ''}`,
    `Pixels        ${Math.round(w * h).toLocaleString('en-US')}  =  ${r((w * h) / 1e6, 2)} MP`,
    `Aspect ratio  ${aspect(w, h).split('\n')[0].slice(14)}`,
    `Half / double ${fmt(Math.round(w / 2))} × ${fmt(Math.round(h / 2))}  ·  ${fmt(w * 2)} × ${fmt(h * 2)}`,
    `Uncompressed  ${r((w * h * 4) / 1048576, 1)} MB as 32-bit RGBA`,
  ];
  if (diag > 0) {
    const ppi = Math.hypot(w, h) / diag;
    out.push('', `On a ${fmt(diag)}" screen`, `  Density     ${r(ppi, 1)} PPI  (dot pitch ${r(25.4 / ppi, 4)} mm)`, `  Size        ${r((w / ppi) * 2.54, 1)} × ${r((h / ppi) * 2.54, 1)} cm`, `  Retina at   ${r(3438 / ppi, 1)} in viewing distance or farther`);
  }
  return out.join('\n');
};

const SCALES: Record<string, (b: number, n: number) => number[]> = {
  Linear: (b, n) => Array.from({ length: n }, (_, i) => b * (i + 1)),
  'Tailwind-like': (b, n) => [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64].slice(0, n).map((k) => b * k),
  Fibonacci: (b, n) => { const f = [1, 2]; while (f.length < n) f.push(f.at(-1)! + f.at(-2)!); return f.slice(0, n).map((k) => b * k); },
  Doubling: (b, n) => Array.from({ length: n }, (_, i) => b * 2 ** i),
};
const spaceVals = (o: Opts) => {
  const b = num(o.args[0], 4), n = Math.max(1, Math.min(19, Math.round(num(o.args[1], 10))));
  if (!(b > 0)) throw new Error('Base unit must be above 0.');
  return (SCALES[o.args[2]] ?? SCALES.Linear)(b, n);
};
const spacing = (_: string, o: Opts) => {
  const vals = spaceVals(o), f = o.args[3];
  if (f === 'Tailwind') return `// tailwind.config.js → theme.extend.spacing\nspacing: {\n${vals.map((v, i) => `  '${i + 1}': '${r(v / 16)}rem', // ${fmt(v)}px`).join('\n')}\n}`;
  if (f === 'JSON') return JSON.stringify(Object.fromEntries(vals.map((v, i) => [`space-${i + 1}`, `${fmt(v)}px`])), null, 2);
  return `:root {\n${vals.map((v, i) => `  --space-${i + 1}: ${r(v / 16)}rem; /* ${fmt(v)}px */`).join('\n')}\n}`;
};

// ---------- type ----------
const STEP_NAMES = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', '9xl'];
export function typeScale(o: Opts): [name: string, px: number][] {
  const base = num(o.args[0], 16), ratio = ratioOf(o.args[1]), up = Math.max(0, Math.min(10, Math.round(num(o.args[2], 6)))), down = Math.max(0, Math.min(2, Math.round(num(o.args[3], 2))));
  if (!(base > 0)) throw new Error('Base size must be above 0.');
  return Array.from({ length: down + 1 + up }, (_, i) => i - down).map((k) => [STEP_NAMES[k + 2], base * ratio ** k]);
}
const TYPE_RATIOS = 'Minor second 1.067|Major second 1.125|Minor third 1.2|Major third 1.25|Perfect fourth 1.333|Augmented fourth 1.414|Perfect fifth 1.5|Golden ratio 1.618';

const FONTS: [heading: string, hw: string, body: string, bw: string, note: string][] = [
  ['Playfair Display', '700', 'Source Sans 3', '400;600', 'Editorial: a high-contrast serif over a calm sans.'],
  ['Montserrat', '700', 'Merriweather', '400;700', 'Geometric headings over a sturdy reading serif.'],
  ['DM Serif Display', '400', 'DM Sans', '400;500', 'Elegant display serif over a clean geometric sans.'],
  ['Space Grotesk', '700', 'Inter', '400;500', 'Technical and modern; good for developer products.'],
  ['Fraunces', '700', 'Inter', '400;500', 'Warm, soft serif headings with a neutral UI sans.'],
  ['Oswald', '600', 'Open Sans', '400;600', 'Condensed, punchy headlines for news and sport.'],
  ['Bebas Neue', '400', 'Montserrat', '400;500', 'All-caps poster headings with a geometric body.'],
  ['Poppins', '700', 'Lora', '400;500', 'Friendly rounded sans over a gentle serif.'],
  ['Raleway', '700', 'Roboto', '400;500', 'Light, elegant sans headings with a workhorse body.'],
  ['Libre Baskerville', '700', 'Source Sans 3', '400;600', 'Classic book serif with a readable sans.'],
  ['IBM Plex Serif', '600', 'IBM Plex Sans', '400;500', 'A superfamily: serif and sans designed together.'],
  ['Archivo Black', '400', 'Roboto', '400;500', 'Heavy grotesque headings for bold landing pages.'],
  ['Work Sans', '700', 'Crimson Pro', '400;600', 'Sans headings over a literary serif body.'],
  ['Syne', '700', 'Inter', '400;500', 'Expressive, wide display face for portfolios.'],
  ['Josefin Sans', '700', 'Libre Baskerville', '400;700', 'Vintage geometric headings over a book serif.'],
  ['Merriweather', '900', 'Open Sans', '400;600', 'A safe, very legible pair for long reads.'],
];
const fontUrl = (fams: [string, string][]) => `https://fonts.googleapis.com/css2?${fams.map(([f, w]) => `family=${f.replace(/ /g, '+')}:wght@${w}`).join('&')}&display=swap`;
const pairing = (o: Opts) => FONTS.find((f) => `${f[0]} + ${f[2]}` === o.args[0]) ?? FONTS[0];
const SERIF = /playfair|merriweather|lora|baskerville|crimson|fraunces|serif display|plex serif/i;
const stack = (f: string) => `'${f}', ${SERIF.test(f) ? 'Georgia, serif' : 'system-ui, sans-serif'}`;

// ---------- color ----------
const SCALE_L = [97, 94, 86, 77, 66, 56, 47, 39, 32, 26, 16], SCALE_N = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export function palette(base: string, scheme: string): [name: string, hex: string][] {
  const c = parseColor(base), { h, s, l } = rgbToHsl(c);
  // the base itself is returned as given: an HSL round trip would shift it by a unit
  const at = (dh: number, dl = 0) => toHex(dh || dl ? { ...hslToRgb((h + dh + 360) % 360, s, Math.max(0, Math.min(100, l + dl))), a: 1 } : { ...c, a: 1 }).toLowerCase();
  switch (scheme) {
    case 'Complementary': return [['base', at(0)], ['base-light', at(0, 15)], ['complement', at(180)], ['complement-light', at(180, 15)], ['complement-dark', at(180, -15)]];
    case 'Analogous': return [['analogous-1', at(-30)], ['analogous-2', at(-15)], ['base', at(0)], ['analogous-3', at(15)], ['analogous-4', at(30)]];
    case 'Triadic': return [['base', at(0)], ['triad-1', at(120)], ['triad-2', at(240)]];
    case 'Split complementary': return [['base', at(0)], ['split-1', at(150)], ['split-2', at(210)]];
    case 'Tetradic': return [['base', at(0)], ['tetrad-1', at(90)], ['tetrad-2', at(180)], ['tetrad-3', at(270)]];
    case 'Monochromatic': return [-30, -15, 0, 15, 30].map((d, i) => [`mono-${i + 1}`, at(0, d)]);
    default: return SCALE_L.map((L, i) => [String(SCALE_N[i]), withL(c, L)]);
  }
}
const paletteOut = (pairs: [string, string][], f: string, name: string) => {
  if (f === 'Tailwind') return `// tailwind.config.js → theme.extend.colors\n'${name}': {\n${pairs.map(([k, v]) => `  ${/^\d+$/.test(k) ? k : `'${k}'`}: '${v}',`).join('\n')}\n}`;
  if (f === 'JSON') return JSON.stringify(Object.fromEntries(pairs), null, 2);
  if (f === 'HEX list') return pairs.map(([, v]) => v).join('\n');
  return `:root {\n${pairs.map(([k, v]) => `  --${name}-${k}: ${v};`).join('\n')}\n}`;
};
const swatches = (pairs: [string, string][]) => page('.sw{display:flex;flex-wrap:wrap;gap:8px;max-width:720px}.c{width:120px;height:84px;border-radius:10px;padding:8px;font:12px ui-monospace,monospace;display:flex;flex-direction:column;justify-content:flex-end}',
  `<div class="sw">${pairs.map(([k, v]) => `<div class="c" style="background:${v};color:${ink(v)}"><b>${esc(k)}</b>${v}</div>`).join('')}</div>`, '#fff');

const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const gam = (v: number) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
/** Machado et al. (2009) dichromacy matrices, applied in linear RGB; achromatopsia keeps only luminance. */
export { CVD };
/** Simulate color vision deficiency on one sRGB pixel. Exported for the image version. */
export function simulate(m: number[], r8: number, g8: number, b8: number): [number, number, number] {
  const R = lin(r8), G = lin(g8), B = lin(b8);
  return [gam(m[0] * R + m[1] * G + m[2] * B), gam(m[3] * R + m[4] * G + m[5] * B), gam(m[6] * R + m[7] * G + m[8] * B)];
}
export const cvdRows = (s: string) => lines(s).map((l) => l.trim()).filter(Boolean).map((l) => {
  const c = parseColor(l);
  return [toHex({ ...c, a: 1 }), ...Object.values(CVD).map((m) => { const [r8, g8, b8] = simulate(m, c.r, c.g, c.b); return toHex({ r: r8, g: g8, b: b8, a: 1 }); })].map((h) => h.toLowerCase());
});

// ---------- CSS generators ----------
function boxShadow(o: Opts) {
  const [x, y, blur, spread, color, op, inset, layers] = o.args;
  const n = Math.max(1, Math.min(5, Math.round(num(layers, 1)))), a = num(op, 20) / 100;
  const one = (f: number, alpha: number) => `${inset ? 'inset ' : ''}${r(num(x, 0) * f, 1)}px ${r(num(y, 8) * f, 1)}px ${r(num(blur, 24) * f, 1)}px ${r(num(spread, 0) * f, 1)}px ${rgba(color || '#000000', alpha)}`;
  // Layered shadows double in size each step and share the opacity, which reads softer than one big blur.
  return n === 1 ? one(1, a) : Array.from({ length: n }, (_, i) => one(2 ** i / 2 ** (n - 1), Math.min(1, (a / n) * 1.5))).join(',\n    ');
}

const TEXT_SHADOWS: Record<string, (c: string) => string> = {
  Soft: (c) => `0 2px 8px ${rgba(c, 0.35)}`,
  Hard: (c) => `3px 3px 0 ${c}`,
  Glow: (c) => `0 0 6px ${rgba(c, 0.8)}, 0 0 18px ${rgba(c, 0.6)}`,
  Neon: (c) => `0 0 4px #fff, 0 0 10px #fff, 0 0 18px ${c}, 0 0 32px ${c}, 0 0 52px ${c}`,
  Outline: (c) => `-1px -1px 0 ${c}, 1px -1px 0 ${c}, -1px 1px 0 ${c}, 1px 1px 0 ${c}`,
  '3D': (c) => [1, 2, 3, 4, 5].map((i) => `${i}px ${i}px 0 ${shift(c, -i * 4)}`).join(', '),
  Retro: (c) => `3px 3px 0 ${c}, 6px 6px 0 ${shift(c, 25)}`,
};

function neumorph(o: Opts): string {
  const [color, size, radius, dist, intensity, blur, shape] = o.args;
  const c = color || '#e0e5ec', d = num(dist, 12), b = num(blur, 24), k = num(intensity, 15);
  const light = shift(c, k), dark = shift(c, -k);
  const bg = shape === 'Concave' ? `linear-gradient(145deg, ${shift(c, -k / 3)}, ${shift(c, k / 3)})` : shape === 'Convex' ? `linear-gradient(145deg, ${shift(c, k / 3)}, ${shift(c, -k / 3)})` : c;
  const sh = shape === 'Pressed' ? `inset ${d}px ${d}px ${b}px ${dark},\n    inset -${d}px -${d}px ${b}px ${light}` : `${d}px ${d}px ${b}px ${dark},\n    -${d}px -${d}px ${b}px ${light}`;
  return `.neumorphic {\n  width: ${num(size, 200)}px;\n  height: ${num(size, 200)}px;\n  border-radius: ${num(radius, 24)}px;\n  background: ${bg};\n  box-shadow: ${sh};\n}\n\n/* The surface behind it must be the same color: */\nbody { background: ${c}; }`;
}

const noiseSvg = (freq: number, octaves: number, opacity: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${r(freq, 3)}" numOctaves="${octaves}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="${r(opacity, 2)}"/></svg>`;
/** An SVG as a CSS url(): quotes swapped and only the characters CSS and URLs choke on escaped, which beats Base64 for size. */
export const dataUri = (svg: string) => `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[<>#%{}]/g, encodeURIComponent)}")`;

export function pattern(o: Opts): string {
  const [kind, fg, bg, sz, th] = o.args, s = num(sz, 24), t = num(th, 2), F = fg || '#6366f1', B = bg || '#ffffff';
  const layered = (layers: string[]) => `.pattern {\n  background:\n    ${layers.join(',\n    ')};\n  background-size: ${s}px ${s}px;\n  background-color: ${B};\n}`;
  const simple = (img: string, size = `${s}px ${s}px`) => `.pattern {\n  background-color: ${B};\n  background-image: ${img};\n  background-size: ${size};\n}`;
  switch (kind) {
    case 'Grid': return simple(`linear-gradient(${F} ${t}px, transparent ${t}px),\n    linear-gradient(90deg, ${F} ${t}px, transparent ${t}px)`);
    case 'Lines': return simple(`linear-gradient(${F} ${t}px, transparent ${t}px)`, `100% ${s}px`);
    case 'Diagonal stripes': return simple(`repeating-linear-gradient(45deg, ${F} 0 ${t}px, transparent ${t}px ${s / 2}px)`, 'auto');
    case 'Checkerboard': return simple(`conic-gradient(${F} 25%, transparent 0 50%, ${F} 0 75%, transparent 0)`);
    case 'Zigzag': return layered([135, 225, 315, 45].map((a, i) => `linear-gradient(${a}deg, ${F} 25%, transparent 25%)${i < 2 ? ` -${s / 2}px 0` : ''}`));
    case 'Cross': return layered([`linear-gradient(${F} ${t}px, transparent ${t}px) 0 ${(s - t) / 2}px`, `linear-gradient(90deg, ${F} ${t}px, transparent ${t}px) ${(s - t) / 2}px 0`]);
    case 'Polka': return layered([`radial-gradient(${F} ${t * 1.5}px, transparent ${t * 1.5 + 0.5}px)`, `radial-gradient(${F} ${t * 1.5}px, transparent ${t * 1.5 + 0.5}px) ${s / 2}px ${s / 2}px`]);
    default: return simple(`radial-gradient(${F} ${t}px, transparent ${t + 0.5}px)`);
  }
}

const blobRadius = (rand: number) => {
  const p = () => 50 + (randInt(2 * rand + 1) - rand);
  const [a, b, c, d] = [p(), p(), p(), p()];
  return `${a}% ${100 - a}% ${b}% ${100 - b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`;
};

const cssPreview = (cls: string, inner = '') => (out: string) => page(out, `<div class="${cls}">${inner}</div>`);
const asBody = (sel: string) => (out: string) => page(out.replace(sel, 'body'), '');

// ---------- Open Graph image ----------
export function wrap(text: string, max: number, maxLines: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] += '…'; }
  return out;
}
export function ogImage(o: Opts): string {
  const [title, sub, brand, bg, accent, fg, layout, size] = o.args;
  const center = layout === 'Center', fs = num(size, 68), W = 1200, H = 630, x = center ? W / 2 : 80, anchor = center ? 'middle' : 'start';
  // shortcut: line breaks estimate glyph width as 0.52em, so very wide fonts can overflow; measuring needs a canvas.
  const tl = wrap(title || 'Untitled', Math.floor(1040 / (fs * 0.52)), 3), sl = wrap(sub, 60, 2);
  const block = tl.length * fs * 1.15 + (sl.length ? 24 + sl.length * 40 : 0);
  let y = (H - block) / 2 + fs * 0.85;
  const font = `font-family="Inter, 'Segoe UI', Helvetica, Arial, sans-serif"`;
  const parts = tl.map((t) => { const e = `<text x="${x}" y="${r(y, 1)}" text-anchor="${anchor}" ${font} font-size="${fs}" font-weight="800" fill="${fg}">${esc(t)}</text>`; y += fs * 1.15; return e; });
  y += 24 - fs * 0.15;
  for (const t of sl) { parts.push(`<text x="${x}" y="${r(y, 1)}" text-anchor="${anchor}" ${font} font-size="32" fill="${fg}" opacity=".75">${esc(t)}</text>`); y += 40; }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="${bg}"/>`,
    `<rect width="${center ? W : 16}" height="${center ? 12 : H}" fill="${accent}"/>`,
    `<circle cx="${W - 60}" cy="60" r="220" fill="${accent}" opacity=".12"/>`,
    ...parts,
    brand ? `<text x="${x}" y="${H - 56}" text-anchor="${anchor}" ${font} font-size="28" font-weight="700" fill="${accent}">${esc(brand)}</text>` : '',
    '</svg>',
  ].filter(Boolean).join('\n');
}

// ---------- SVG ----------
export function svgStats(svg: string): string[] {
  const s = svg.trim();
  if (!/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(s)) throw new Error('This does not look like an SVG (it should start with <svg).');
  const root = s.match(/<svg[^>]*>/i)![0], attr = (n: string) => root.match(new RegExp(`\\s${n}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
  const tags: Record<string, number> = {};
  for (const m of s.matchAll(/<([a-zA-Z][\w:-]*)/g)) tags[m[1]] = (tags[m[1]] ?? 0) + 1;
  const warn = [/<script/i.test(s) && 'contains <script>', /\son\w+\s*=/i.test(s) && 'has inline event handlers', /<foreignObject/i.test(s) && 'has <foreignObject>', /href\s*=\s*["']\s*(https?:|\/\/)/i.test(s) && 'loads external resources'].filter(Boolean);
  return [
    `Size       ${new TextEncoder().encode(s).length.toLocaleString('en-US')} bytes`,
    `width      ${attr('width') ?? '(not set)'}`,
    `height     ${attr('height') ?? '(not set)'}`,
    `viewBox    ${attr('viewBox') ?? '(not set: the SVG will not scale cleanly)'}`,
    `Elements   ${Object.values(tags).reduce((a, b) => a + b, 0)}: ${Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`,
    warn.length ? `⚠ Security  ${warn.join(', ')}. Don't inline this SVG on a page that shows other people's content.` : 'Security   no scripts, event handlers or external references found',
  ];
}
const svgReport = (out: string, o: Opts) => {
  let stats = '';
  try { stats = svgStats(o.input ?? out).map(esc).join('\n'); } catch { /* the output pane already shows the error */ }
  return page('.ck{background:repeating-conic-gradient(#e4e4e7 0 25%,#fff 0 50%) 0 0/20px 20px;padding:16px;border-radius:8px;display:grid;place-items:center}.ck svg{max-width:80vw;max-height:60vh;height:auto}pre{font:12px/1.6 ui-monospace,monospace;white-space:pre-wrap;max-width:90vw}',
    `<div class="ck">${out}</div><pre>${stats}</pre>`, '#fff');
};

async function optimizeSvg(s: string, o: Opts): Promise<string> {
  svgStats(s);
  const { optimize } = await import('svgo/browser');
  return optimize(s, { multipass: o.args[1] === '1', floatPrecision: Math.round(num(o.args[0], 3)), js2svg: { pretty: o.args[2] === '1', indent: 2 } }).data;
}

const svgToPng: FileTool = {
  accept: '.svg,image/svg+xml', multiple: true, hint: 'Drop SVG files',
  args: [['Width (px)', '1024', 'number'], ['Background', 'Transparent', 'select:Transparent|White|Black']],
  async run(files, o) {
    const width = Math.max(1, Math.min(8192, Math.round(num(o.args[0], 1024))));
    const out = await Promise.all(files.map(async (f) => {
      let svg = await f.text();
      svgStats(svg);
      // An SVG without width/height decodes at 300×150 in some browsers; give it its viewBox size so the ratio is right.
      const vb = svg.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
      if (vb && !/<svg[^>]*\swidth\s*=/i.test(svg)) svg = svg.replace(/<svg/i, `<svg width="${vb[1]}" height="${vb[2]}"`);
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const ratio = img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1;
        const c = Object.assign(document.createElement('canvas'), { width, height: Math.max(1, Math.round(width * ratio)) });
        const ctx = c.getContext('2d')!;
        if (o.args[1] !== 'Transparent') { ctx.fillStyle = o.args[1] === 'White' ? '#fff' : '#000'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('PNG export failed'))), 'image/png'));
        return { name: f.name.replace(/\.svg$/i, '') + '.png', blob, note: `${c.width} × ${c.height}` };
      } finally { URL.revokeObjectURL(url); }
    }));
    return { files: out };
  },
};

// ---------- layout tools ----------
/** Run a tool body; a thrown message becomes a readable "Error:" result. */
const safe = <T extends unknown[]>(f: (...a: T) => string) => (...a: T): string => { try { return f(...a); } catch (e) { return `Error: ${(e as Error).message}`; } };
const bound = (s: string | undefined, name: string, lo: number, hi: number, int = false) => {
  const n = Number((s ?? '').trim());
  if (!(s ?? '').trim() || !Number.isFinite(n) || n < lo || n > hi || (int && !Number.isInteger(n))) throw new Error(`${name} must be ${int ? 'a whole number' : 'a number'} from ${lo} to ${hi}.`);
  return n;
};
const oneOf = (s: string | undefined, name: string, allowed: string[]) => {
  const v = (s ?? '').trim();
  if (!allowed.includes(v)) throw new Error(`${name} must be one of: ${allowed.join(', ')}.`);
  return v;
};
const FLEX = {
  dir: ['row', 'row-reverse', 'column', 'column-reverse'],
  justify: ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'],
  align: ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'],
  wrap: ['nowrap', 'wrap', 'wrap-reverse'],
};
const flexbox = safe((o: Opts) => {
  const [d, j, a, w] = [oneOf(o.args[0], 'Direction', FLEX.dir), oneOf(o.args[1], 'Justify', FLEX.justify), oneOf(o.args[2], 'Align', FLEX.align), oneOf(o.args[3], 'Wrap', FLEX.wrap)];
  bound(o.args[5], 'Items', 1, 12, true);
  return `.container {\n  display: flex;\n  flex-direction: ${d};\n  justify-content: ${j};\n  align-items: ${a};\n  flex-wrap: ${w};\n  gap: ${r(bound(o.args[4], 'Gap', 0, 200))}px;\n}`;
});
/** Numbered boxes of uneven size, so alignment and wrapping are visible. */
const boxes = (n: number) => Array.from({ length: n }, (_, i) => `<i style="height:${36 + (i % 3) * 18}px">${i + 1}</i>`).join('');
const FRAME = '.container{width:min(92vw,380px);height:230px;padding:10px;background:#fff;border:1px dashed #a1a1aa;border-radius:12px}.container>i{min-width:40px;padding:0 10px;display:grid;place-items:center;background:#6366f1;color:#fff;border-radius:8px;font:600 13px ui-monospace,monospace;font-style:normal}';

const gridCss = safe((o: Opts) => {
  const c = bound(o.args[0], 'Columns', 1, 12, true), rw = bound(o.args[1], 'Rows', 1, 12, true), g = bound(o.args[2], 'Gap', 0, 100);
  return `.grid {\n  display: grid;\n  grid-template-columns: repeat(${c}, 1fr);\n  grid-template-rows: repeat(${rw}, 1fr);\n  gap: ${r(g)}px;\n}`;
});

const bezier = safe((o: Opts) => {
  const [x1, y1, x2, y2] = [bound(o.args[0], 'x1', 0, 1), bound(o.args[1], 'y1', -2, 3), bound(o.args[2], 'x2', 0, 1), bound(o.args[3], 'y2', -2, 3)];
  return `transition-timing-function: cubic-bezier(${r(x1, 3)}, ${r(y1, 3)}, ${r(x2, 3)}, ${r(y2, 3)});`;
});
const bezierPreview = (out: string) => {
  const m = out.match(/cubic-bezier\(([^)]+)\)/);
  if (!m) return '';
  const [x1, y1, x2, y2] = m[1].split(',').map(Number);
  const px = (x: number) => 20 + 180 * x, py = (y: number) => 200 - 180 * y;
  const top = py(Math.max(1, y1, y2)) - 14, bottom = py(Math.min(0, y1, y2)) + 14;
  const svg = `<svg viewBox="0 ${top} 220 ${bottom - top}" width="220" role="img" aria-label="Easing curve"><path d="M20 200H200M20 20V200" stroke="#d4d4d8" fill="none"/><path d="M${px(0)} ${py(0)}L${px(x1)} ${py(y1)}M${px(1)} ${py(1)}L${px(x2)} ${py(y2)}" stroke="#a1a1aa" stroke-dasharray="3 3" fill="none"/><path d="M${px(0)} ${py(0)}C${px(x1)} ${py(y1)} ${px(x2)} ${py(y2)} ${px(1)} ${py(1)}" stroke="#6366f1" stroke-width="3" fill="none"/><circle cx="${px(x1)}" cy="${py(y1)}" r="5" fill="#ec4899"/><circle cx="${px(x2)}" cy="${py(y2)}" r="5" fill="#ec4899"/></svg>`;
  return page(
    `.rail{position:relative;width:260px;height:28px;border-radius:14px;background:#e4e4e7}.ball{position:absolute;top:4px;left:4px;width:20px;height:20px;border-radius:50%;background:#6366f1;animation:go 1.6s cubic-bezier(${m[1]}) infinite alternate}@keyframes go{to{transform:translateX(232px)}}small{color:#52525b}@media (prefers-reduced-motion:reduce){.ball{animation:none}}`,
    `${svg}<div class="rail"><div class="ball"></div></div><small>Time runs left to right, progress bottom to top.</small>`);
};

const CLIPS: Record<string, string> = {
  Triangle: 'polygon(50% 0%, 0% 100%, 100% 100%)',
  Trapezoid: 'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)',
  Pentagon: 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)',
  Hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
  Star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
  Arrow: 'polygon(0% 20%, 60% 20%, 60% 0%, 100% 50%, 60% 100%, 60% 80%, 0% 80%)',
  Circle: 'circle(50% at 50% 50%)',
  Ellipse: 'ellipse(50% 35% at 50% 50%)',
  Inset: 'inset(10% round 16px)',
};

// ---------- registry ----------
const CLAMP: Micro = {
  noInput: true, outLabel: 'CSS', form: true,
  args: [['Min size (px)', '16', 'number'], ['Max size (px)', '32', 'number'], ['Min viewport (px)', '360', 'number'], ['Max viewport (px)', '1280', 'number'], ['Root font size (px)', '16', 'number'], ['Property', 'font-size']],
  run: (_, o) => clampCss(num(o.args[0], 16), num(o.args[1], 32), num(o.args[2], 360), num(o.args[3], 1280), num(o.args[4], 16), o.args[5].trim() || 'font-size'),
  preview: (out) => page(`.t{${out.split('\n')[0].replace(/^[\w-]+:/, 'font-size:')}font-weight:700;line-height:1.15;max-width:90vw}`, '<div class="t">Resize the window: this heading scales smoothly.</div><small>The preview frame is the viewport here.</small>'),
};
const noiseArgs = (o: Opts): [number, number, number] => [num(o.args[0], 65) / 100, Math.round(num(o.args[1], 3)), num(o.args[2], 35) / 100];
const NOISE: Micro = {
  noInput: true, outLabel: 'CSS',
  args: [['Frequency', '65', 'range:5:200'], ['Octaves', '3', 'range:1:6'], ['Opacity', '35', 'range:0:100'], ['Background', '#6366f1', 'color']],
  run: (_, o) => `.noise {\n  background-color: ${o.args[3]};\n  background-image: ${dataUri(noiseSvg(...noiseArgs(o)))};\n}\n\n/* The same texture as an SVG file:\n${noiseSvg(...noiseArgs(o))}\n*/`,
  preview: asBody('.noise'),
};
const PATTERN: Micro = {
  noInput: true, outLabel: 'CSS',
  args: [['Pattern', 'Dots', 'select:Dots|Grid|Lines|Diagonal stripes|Checkerboard|Zigzag|Cross|Polka'], ['Foreground', '#6366f1', 'color'], ['Background', '#ffffff', 'color'], ['Size', '24', 'range:6:120'], ['Thickness', '2', 'range:1:24']],
  run: (_, o) => pattern(o), preview: asBody('.pattern'),
};
const SVG_SAMPLE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="240" height="240">\n  <circle cx="60" cy="60" r="50" fill="#6366f1"/>\n  <path d="M38 62l15 15 30-34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>\n</svg>';
const SVG_VIEW: Micro = {
  sample: SVG_SAMPLE, placeholder: 'Paste SVG markup', outLabel: 'SVG', inLabel: 'SVG',
  run: (s) => { svgStats(s); return s.trim(); },
  preview: svgReport, png: 1024, download: ['image.svg', 'image/svg+xml'],
};

export const TOOLS: Record<string, AnyTool> = {
  'flexbox-playground': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Direction', 'row', `select:${FLEX.dir.join('|')}`], ['Justify content', 'flex-start', `select:${FLEX.justify.join('|')}`], ['Align items', 'stretch', `select:${FLEX.align.join('|')}`], ['Wrap', 'nowrap', `select:${FLEX.wrap.join('|')}`], ['Gap (px)', '12', 'range:0:60'], ['Items', '4', 'range:1:12']],
    run: (_, o) => flexbox(o),
    preview: (out, o) => out.startsWith('Error') ? '' : page(`${out}${FRAME}.container{align-content:flex-start}`, `<div class="container">${boxes(Math.round(num(o.args[5], 4)))}</div>`),
  },
  'css-grid-generator': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Columns', '3', 'range:1:12'], ['Rows', '2', 'range:1:12'], ['Gap (px)', '16', 'range:0:60']],
    run: (_, o) => gridCss(o),
    preview: (out, o) => out.startsWith('Error') ? '' : page(`${out.replace('.grid', '.container')}${FRAME}.container>i{height:auto;min-width:0;padding:0}`, `<div class="container">${Array.from({ length: Math.round(num(o.args[0], 3) * num(o.args[1], 2)) }, (_, i) => `<i>${i + 1}</i>`).join('')}</div>`),
  },
  'cubic-bezier-generator': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['x1', '0.25', 'range:0:1:0.01'], ['y1', '0.1', 'range:-2:3:0.01'], ['x2', '0.25', 'range:0:1:0.01'], ['y2', '1', 'range:-2:3:0.01']],
    run: (_, o) => bezier(o), preview: bezierPreview,
  },
  'clip-path-generator': {
    noInput: true, outLabel: 'CSS', modes: Object.keys(CLIPS),
    run: (_, o) => CLIPS[o.mode] ? `.shape {\n  clip-path: ${CLIPS[o.mode]};\n}` : `Error: pick one of ${Object.keys(CLIPS).join(', ')}.`,
    preview: (out) => out.startsWith('Error') ? '' : page(`.frame{width:260px;height:260px;border:1px dashed #a1a1aa;border-radius:4px}${out}.shape{width:100%;height:100%;background:linear-gradient(135deg,#6366f1,#ec4899)}`, '<div class="frame"><div class="shape"></div></div>'),
  },
  // sizing
  'clamp-generator': CLAMP,
  'responsive-font-calculator': CLAMP,
  'px-to-rem': {
    modes: ['px → rem', 'rem → px'], twoWay: true, args: [['Root font size (px)', '16', 'number']],
    sample: 'font-size: 18px;\nmargin: 24px 12px;\nborder: 1px solid;\n40',
    placeholder: 'Numbers, one per line, or CSS. Every px (or rem) value is converted.',
    run: pxRem,
  },
  'viewport-calculator': {
    modes: ['px → vw/vh', 'vw/vh → px'], args: [['Viewport width', '1440', 'number'], ['Viewport height', '900', 'number']],
    sample: '24\n320px\n1200', placeholder: 'One value per line: 320, 320px, 5vw, 50vh',
    run: viewport,
  },
  'grid-calculator': { args: [['Grid unit (px)', '8', 'number']], sample: '13\n27\n100\n4\n250', placeholder: 'Sizes in px, one per line', run: grid },
  'golden-ratio': { noInput: true, args: [['Value', '16', 'number']], run: golden },
  'spacing-calculator': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Base unit (px)', '4', 'number'], ['Steps', '10', 'range:1:19'], ['Scale', 'Tailwind-like', 'select:Tailwind-like|Linear|Fibonacci|Doubling'], ['Format', 'CSS variables', 'select:CSS variables|Tailwind|JSON']],
    run: spacing,
    preview: (_, o) => page('.row{display:flex;align-items:center;gap:12px;font:12px ui-monospace,monospace}.bar{height:14px;background:#6366f1;border-radius:3px}', `<div>${spaceVals(o).map((v, i) => `<div class="row"><span style="width:84px">space-${i + 1}</span><div class="bar" style="width:${Math.min(v, 640)}px"></div><span>${fmt(v)}px</span></div>`).join('')}</div>`),
  },
  'aspect-ratio': {
    noInput: true, form: true,
    args: [['Width', '1920', 'number'], ['Height', '1080', 'number'], ['New width', '1280', 'number'], ['New height', '', 'number']],
    run: (_, o) => aspect(num(o.args[0], 0), num(o.args[1], 0), num(o.args[2], 0) || undefined, num(o.args[3], 0) || undefined),
  },
  'dpi-calculator': { noInput: true, args: [['Width (px)', '3000', 'number'], ['Height (px)', '2000', 'number'], ['DPI', '300', 'number']], run: dpi },
  'resolution-calculator': { noInput: true, args: [['Width (px)', '1920', 'number'], ['Height (px)', '1080', 'number'], ['Screen diagonal (in)', '27', 'number']], run: resolution },

  // type
  'type-scale': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Base size (px)', '16', 'number'], ['Ratio', 'Major third 1.25', `select:${TYPE_RATIOS}`], ['Steps up', '6', 'range:0:10'], ['Steps down', '2', 'range:0:2'], ['Format', 'CSS variables', 'select:CSS variables|Tailwind|SCSS']],
    run: (_, o) => {
      const s = typeScale(o), f = o.args[4];
      if (f === 'Tailwind') return `// tailwind.config.js → theme.extend.fontSize\nfontSize: {\n${s.map(([n, px]) => `  '${n}': '${r(px / 16, 3)}rem', // ${r(px, 2)}px`).join('\n')}\n}`;
      if (f === 'SCSS') return s.map(([n, px]) => `$text-${n}: ${r(px / 16, 3)}rem; // ${r(px, 2)}px`).join('\n');
      return `:root {\n${s.map(([n, px]) => `  --text-${n}: ${r(px / 16, 3)}rem; /* ${r(px, 2)}px */`).join('\n')}\n}`;
    },
    preview: (_, o) => page('.s{display:flex;align-items:baseline;gap:16px;white-space:nowrap;overflow:hidden}.s small{font:12px ui-monospace,monospace;width:110px;flex:none;color:#71717a}', `<div style="width:min(900px,95vw)">${typeScale(o).reverse().map(([n, px]) => `<div class="s"><small>${n} · ${r(px, 1)}px</small><span style="font-size:${px}px;line-height:1.2">The quick brown fox</span></div>`).join('')}</div>`, '#fff'),
  },
  'font-pairing': {
    noInput: true, outLabel: 'HTML + CSS', form: true,
    args: [['Pairing', `${FONTS[0][0]} + ${FONTS[0][2]}`, `select:${FONTS.map((f) => `${f[0]} + ${f[2]}`).join('|')}`], ['Heading', 'Design that reads well'], ['Body', 'Good type pairs a distinctive heading face with a calm, legible body face. Contrast in style, harmony in proportion.', 'textarea']],
    run: (_, o) => {
      const [h, hw, b, bw, note] = pairing(o);
      return `<!-- ${note} -->\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="${fontUrl([[h, hw], [b, bw]])}" rel="stylesheet">\n\n<style>\n  h1, h2, h3 { font-family: ${stack(h)}; font-weight: ${hw.split(';').at(-1)}; }\n  body { font-family: ${stack(b)}; font-weight: ${bw.split(';')[0]}; }\n</style>`;
    },
    preview: (out, o) => page('', `${out}<div style="max-width:640px"><h1 style="font-size:44px;line-height:1.1;margin:0 0 12px">${esc(o.args[1])}</h1><p style="font-size:18px;line-height:1.6;margin:0">${esc(o.args[2])}</p></div>`, '#fff'),
  },
  'font-inspector': {
    sample: 'Sphinx of black quartz, judge my vow. 0123456789', inLabel: 'Sample text', outLabel: 'CSS',
    args: [['Font family', 'Inter'], ['Source', 'Google Fonts', 'select:Google Fonts|Installed on this device'], ['Size', '40', 'range:8:120'], ['Weight', '400', 'select:100|200|300|400|500|600|700|800|900'], ['Italic', '', 'check'], ['Letter spacing', '0', 'range:-10:20']],
    run: (_, o) => {
      const [fam, src, size, w, it, ls] = o.args, f = fam.trim();
      if (!f || /["'<>;{}\\]/.test(f)) throw new Error('Enter a font family name, like Inter or Roboto Mono.');
      const css = `.sample {\n  font-family: '${f}', system-ui, sans-serif;\n  font-size: ${size}px;\n  font-weight: ${w};\n  font-style: ${it ? 'italic' : 'normal'};\n  letter-spacing: ${r(num(ls, 0) / 100, 2)}em;\n}`;
      return src === 'Google Fonts' ? `<link href="https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:ital,wght@${it ? 1 : 0},${w}&display=swap" rel="stylesheet">\n\n<style>\n${css}\n</style>` : css;
    },
    preview: (out, o) => {
      const text = esc(o.input ?? '');
      return page('', `${out.includes('<style>') ? out : `<style>${out}</style>`}<div style="width:min(900px,95vw)"><div class="sample">${text}</div><hr>${[12, 16, 24, 32, 48].map((s) => `<div class="sample" style="font-size:${s}px">${s}px · ${text}</div>`).join('')}</div>`, '#fff');
    },
  },

  // color
  'palette-generator': {
    noInput: true, outLabel: 'Palette', form: true,
    args: [['Base color', '#3b82f6', 'color'], ['Scheme', 'Shades 50–950', 'select:Shades 50–950|Complementary|Analogous|Triadic|Split complementary|Tetradic|Monochromatic'], ['Format', 'CSS variables', 'select:CSS variables|Tailwind|JSON|HEX list'], ['Name', 'brand']],
    run: (_, o) => paletteOut(palette(o.args[0], o.args[1]), o.args[2], (o.args[3].trim() || 'brand').replace(/[^\w-]+/g, '-')),
    preview: (_, o) => swatches(palette(o.args[0], o.args[1])),
  },
  'color-blindness-simulator': {
    sample: '#e11d48\n#16a34a\n#2563eb\n#f59e0b\n#9333ea', placeholder: 'Colors, one per line (HEX, rgb() or hsl())', outLabel: 'Simulated colors',
    run: (s) => [['Original', ...Object.keys(CVD)], ...cvdRows(s)].map((row) => row.map((h) => h.padEnd(15)).join('').trimEnd()).join('\n'),
    preview: (_, o) => page('table{border-collapse:separate;border-spacing:6px;font:12px ui-monospace,monospace}td{width:110px;height:56px;border-radius:8px;vertical-align:bottom;padding:6px}th{font:600 12px system-ui;text-align:left}',
      `<table><tr>${['Original', ...Object.keys(CVD)].map((k) => `<th>${k}</th>`).join('')}</tr>${cvdRows(o.input ?? '').map((row) => `<tr>${row.map((h) => `<td style="background:${h};color:${ink(h)}">${h}</td>`).join('')}</tr>`).join('')}</table>`, '#fff'),
  },

  // CSS generators
  'gradient-generator': {
    noInput: true, outLabel: 'CSS',
    args: [['Type', 'linear', 'select:linear|radial|conic'], ['Angle', '135', 'range:0:360'], ['Color 1', '#6366f1', 'color'], ['Color 2', '#ec4899', 'color'], ['Color 3 (optional)', '']],
    run: (_, o) => {
      const [type, angle, a, b, c] = o.args, third = c.trim();
      if (third) parseColor(third);
      const stops = [a, b, ...(third ? [third] : [])].map((x, i, all) => `${x} ${Math.round((i / (all.length - 1)) * 100)}%`).join(', ');
      const head = type === 'radial' ? 'circle at center' : type === 'conic' ? `from ${angle}deg at 50% 50%` : `${angle}deg`;
      return `.gradient {\n  background-color: ${a}; /* fallback */\n  background-image: ${type}-gradient(${head}, ${stops});\n}`;
    },
    preview: asBody('.gradient'),
  },
  'css-shadow': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Offset X', '0', 'range:-60:60'], ['Offset Y', '12', 'range:-60:60'], ['Blur', '32', 'range:0:120'], ['Spread', '-4', 'range:-60:60'], ['Color', '#111318', 'color'], ['Opacity %', '25', 'range:0:100'], ['Inset', '', 'check'], ['Layers', '3', 'range:1:5']],
    run: (_, o) => `.card {\n  box-shadow: ${boxShadow(o)};\n}`,
    preview: (out) => page(`${out}.card{width:240px;height:160px;border-radius:16px;background:#fff}`, '<div class="card"></div>', '#eef0f4'),
  },
  'text-shadow-generator': {
    noInput: true, outLabel: 'CSS',
    args: [['Preset', 'Soft', `select:${Object.keys(TEXT_SHADOWS).join('|')}|Custom`], ['Color', '#6366f1', 'color'], ['X (Custom)', '2', 'range:-30:30'], ['Y (Custom)', '2', 'range:-30:30'], ['Blur (Custom)', '4', 'range:0:60'], ['Text', 'Shadow']],
    run: (_, o) => {
      const [p, c, x, y, b] = o.args;
      return `.headline {\n  text-shadow: ${TEXT_SHADOWS[p]?.(c) ?? `${x}px ${y}px ${b}px ${c}`};\n}`;
    },
    preview: (out, o) => page(`${out}.headline{font:800 88px/1 system-ui,sans-serif;color:${o.args[0] === 'Neon' ? '#fff' : '#18181b'}}`, `<div class="headline">${esc(o.args[5] || 'Shadow')}</div>`, o.args[0] === 'Neon' ? '#0b0b12' : '#fafafa'),
  },
  'border-radius': {
    noInput: true, outLabel: 'CSS',
    args: [['Top left', '24', 'range:0:200'], ['Top right', '24', 'range:0:200'], ['Bottom right', '24', 'range:0:200'], ['Bottom left', '24', 'range:0:200'], ['Unit', 'px', 'select:px|%']],
    run: (_, o) => `.box {\n  border-radius: ${radius(o.args.slice(0, 4), o.args[4])};\n}`,
    preview: (out) => page(`${out}.box{width:260px;height:180px;background:linear-gradient(135deg,#6366f1,#ec4899)}`, '<div class="box"></div>'),
  },
  'glassmorphism-generator': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Blur', '14', 'range:0:40'], ['Transparency %', '20', 'range:0:100'], ['Tint', '#ffffff', 'color'], ['Border opacity %', '35', 'range:0:100'], ['Radius', '20', 'range:0:48'], ['Saturation %', '160', 'range:100:200']],
    run: (_, o) => {
      const [blur, t, tint, bo, rad, sat] = o.args;
      return `.glass {\n  background: ${rgba(tint, num(t, 20) / 100)};\n  -webkit-backdrop-filter: blur(${blur}px) saturate(${sat}%);\n  backdrop-filter: blur(${blur}px) saturate(${sat}%);\n  border: 1px solid ${rgba(tint, num(bo, 35) / 100)};\n  border-radius: ${rad}px;\n  box-shadow: 0 8px 32px rgba(15, 23, 42, 0.18);\n}`;
    },
    preview: (out) => page(`${out}body{background:radial-gradient(circle at 20% 25%,#f472b6 0 18%,transparent 19%),radial-gradient(circle at 80% 70%,#38bdf8 0 22%,transparent 23%),linear-gradient(135deg,#6366f1,#a855f7)}.glass{width:300px;padding:28px;color:#fff}`, '<div class="glass"><b style="font-size:20px">Frosted glass</b><p style="margin:.5em 0 0">The blur only shows over a colorful background.</p></div>'),
  },
  'neumorphism-generator': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Color', '#e0e5ec', 'color'], ['Size', '200', 'range:60:320'], ['Radius', '32', 'range:0:160'], ['Distance', '14', 'range:2:50'], ['Intensity', '12', 'range:2:40'], ['Blur', '28', 'range:0:100'], ['Shape', 'Flat', 'select:Flat|Concave|Convex|Pressed']],
    run: (_, o) => neumorph(o), preview: cssPreview('neumorphic'),
  },
  'neo-brutalism-generator': {
    noInput: true, outLabel: 'CSS', form: true,
    args: [['Background', '#fde047', 'color'], ['Border color', '#000000', 'color'], ['Border width', '3', 'range:1:8'], ['Shadow offset', '6', 'range:0:16'], ['Radius', '6', 'range:0:24']],
    run: (_, o) => {
      const [bg, bc, bw, off, rad] = o.args, h = r(num(off, 6) / 2, 1);
      return `.brutal {\n  background: ${bg};\n  color: ${ink(bg)};\n  border: ${bw}px solid ${bc};\n  border-radius: ${rad}px;\n  box-shadow: ${off}px ${off}px 0 ${bc};\n  transition: transform .1s, box-shadow .1s;\n}\n.brutal:hover {\n  transform: translate(${h}px, ${h}px);\n  box-shadow: ${h}px ${h}px 0 ${bc};\n}`;
    },
    preview: (out) => page(`${out}.brutal{padding:24px 28px;font:600 18px system-ui;max-width:320px}button.brutal{cursor:pointer;padding:12px 20px}`, '<div class="brutal">Bold borders, hard shadows, flat color.</div><button class="brutal">Hover me</button>', '#fff'),
  },
  'css-button-generator': {
    noInput: true, outLabel: 'HTML + CSS', form: true,
    args: [['Label', 'Get started'], ['Background', '#4f46e5', 'color'], ['Text color', '#ffffff', 'color'], ['Padding Y', '12', 'range:4:32'], ['Padding X', '24', 'range:8:64'], ['Radius', '10', 'range:0:40'], ['Font size', '16', 'range:12:28'], ['Border', '0', 'range:0:6'], ['Hover effect', 'Darken', 'select:Darken|Lift|Glow|Outline|None']],
    run: (_, o) => {
      const [label, bg, fg, py, px, rad, fs, bw, hover] = o.args;
      const border = hover === 'Outline' ? `2px solid ${bg}` : `${bw}px solid ${+bw ? shift(bg, -15) : 'transparent'}`;
      const hov = ({ Darken: `background: ${shift(bg, -8)};`, Lift: `transform: translateY(-2px);\n  box-shadow: 0 8px 20px ${rgba(bg, 0.35)};`, Glow: `box-shadow: 0 0 0 4px ${rgba(bg, 0.25)}, 0 0 24px ${rgba(bg, 0.55)};`, Outline: `background: transparent;\n  color: ${bg};` } as Record<string, string>)[hover];
      return `<button class="btn">${esc(label)}</button>\n\n<style>\n.btn {\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  padding: ${py}px ${px}px;\n  font: 600 ${fs}px/1.2 system-ui, sans-serif;\n  color: ${fg};\n  background: ${bg};\n  border: ${border};\n  border-radius: ${rad}px;\n  cursor: pointer;\n  transition: background .15s, transform .15s, box-shadow .15s, color .15s;\n}\n${hov ? `.btn:hover {\n  ${hov}\n}\n` : ''}.btn:focus-visible {\n  outline: 2px solid ${bg};\n  outline-offset: 2px;\n}\n</style>`;
    },
    preview: (out) => page('', out, '#fff'),
  },
  'css-blob-generator': {
    noInput: true, random: true, outLabel: 'CSS',
    args: [['Color', '#8b5cf6', 'color'], ['Size', '260', 'range:80:480'], ['Randomness', '25', 'range:5:45'], ['Morph animation', '1', 'check']],
    run: (_, o) => {
      const [c, size, rand, anim] = o.args, n = Math.round(num(rand, 25));
      const base = `.blob {\n  width: ${size}px;\n  aspect-ratio: 1;\n  background: linear-gradient(135deg, ${c}, ${shift(c, 18)});\n  border-radius: ${blobRadius(n)};\n${anim ? '  animation: morph 8s ease-in-out infinite;\n' : ''}}`;
      return anim ? `${base}\n@keyframes morph {\n  0%, 100% { border-radius: ${blobRadius(n)}; }\n  33% { border-radius: ${blobRadius(n)}; }\n  66% { border-radius: ${blobRadius(n)}; }\n}\n@media (prefers-reduced-motion: reduce) {\n  .blob { animation: none; }\n}` : base;
    },
    preview: cssPreview('blob'),
  },
  'css-noise-generator': NOISE,
  'noise-texture-generator': NOISE,
  'pattern-generator': PATTERN,
  'css-pattern-generator': PATTERN,
  'background-generator': {
    noInput: true, outLabel: 'CSS',
    args: [['Style', 'Aurora', 'select:Aurora|Radial glow|Spotlight|Diagonal split|Vignette'], ['Color 1', '#6366f1', 'color'], ['Color 2', '#22d3ee', 'color'], ['Base', '#111318', 'color']],
    run: (_, o) => {
      const [style, a, b, base] = o.args;
      const bg = ({
        Aurora: `radial-gradient(ellipse 80% 60% at 20% 10%, ${rgba(a, 0.55)}, transparent 60%),\n    radial-gradient(ellipse 70% 50% at 80% 30%, ${rgba(b, 0.45)}, transparent 60%),\n    radial-gradient(ellipse 60% 50% at 50% 100%, ${rgba(a, 0.3)}, transparent 70%),\n    ${base}`,
        'Radial glow': `radial-gradient(circle at 50% 40%, ${rgba(a, 0.6)}, transparent 55%),\n    radial-gradient(circle at 50% 120%, ${rgba(b, 0.5)}, transparent 60%),\n    ${base}`,
        Spotlight: `radial-gradient(ellipse 50% 70% at 50% -10%, ${rgba(a, 0.7)}, transparent 70%),\n    ${base}`,
        'Diagonal split': `linear-gradient(160deg, ${a} 0 50%, ${b} 50% 100%)`,
        Vignette: `radial-gradient(ellipse at center, ${a} 0%, ${base} 85%)`,
      } as Record<string, string>)[style] ?? base;
      return `.hero {\n  min-height: 100vh;\n  background:\n    ${bg};\n}`;
    },
    preview: (out) => page(out.replace('.hero', 'body'), '<h1 style="color:#fff;font:800 48px system-ui;text-align:center;margin:0">Your headline</h1>'),
  },
  'mesh-gradient-generator': {
    noInput: true, random: true, outLabel: 'CSS',
    args: [['Colors', '#f472b6, #818cf8, #22d3ee, #facc15'], ['Base', '#ffffff', 'color'], ['Blend', '55', 'range:20:90']],
    run: (_, o) => {
      const cols = o.args[0].split(/[,\s]+/).filter(Boolean);
      if (!cols.length) throw new Error('Enter at least one color.');
      cols.forEach(parseColor);
      const spread = Math.round(num(o.args[2], 55));
      return `.mesh {\n  background-color: ${o.args[1]};\n  background-image:\n${cols.map((c) => `    radial-gradient(at ${randInt(101)}% ${randInt(101)}%, ${c} 0, transparent ${spread}%)`).join(',\n')};\n}`;
    },
    preview: asBody('.mesh'),
  },

  // images and SVG
  'og-image-maker': {
    noInput: true, outLabel: 'SVG', form: true, png: 1200, download: ['og-image.svg', 'image/svg+xml'],
    args: [['Title', 'How we cut our build time in half'], ['Subtitle', 'Caching, parallel jobs and fewer dependencies'], ['Brand', 'example.com'], ['Background', '#111318', 'color'], ['Accent', '#38bdf8', 'color'], ['Text color', '#ffffff', 'color'], ['Layout', 'Left', 'select:Left|Center'], ['Title size', '68', 'range:40:96']],
    run: (_, o) => ogImage(o), preview: (out) => svgPage(out),
  },
  'svg-tools': SVG_VIEW,
  'svg-inspector': SVG_VIEW,
  'svg-optimizer': {
    sample: `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generator: Some Editor 1.0 -->\n${SVG_SAMPLE.replace('<circle', '<g id="Layer_1">\n    <circle').replace('cx="60"', 'cx="60.00000"').replace('</svg>', '  </g>\n</svg>')}`,
    placeholder: 'Paste SVG markup', inLabel: 'SVG', outLabel: 'Optimized SVG', slow: true,
    args: [['Precision', '3', 'select:0|1|2|3|4|5'], ['Multipass', '1', 'check'], ['Pretty print', '', 'check']],
    run: optimizeSvg, png: 1024, download: ['optimized.svg', 'image/svg+xml'],
    preview: (out, o) => {
      const a = new TextEncoder().encode(o.input ?? '').length, b = new TextEncoder().encode(out).length;
      return page('svg{max-width:70vw;max-height:60vh;height:auto}', `${out}<p style="font:14px ui-monospace,monospace">${a.toLocaleString('en-US')} → ${b.toLocaleString('en-US')} bytes · ${a ? Math.round((1 - b / a) * 100) : 0}% smaller</p>`, '#fff');
    },
  },
  'svg-to-png': svgToPng,
};

/** Shortest border-radius shorthand for four corners (top-left, top-right, bottom-right, bottom-left). */
export function radius(corners: string[], unit: string): string {
  const v = corners.map((x) => `${x}${+x ? unit : ''}`);
  if (v.every((x) => x === v[0])) return v[0];
  if (v[0] === v[2] && v[1] === v[3]) return `${v[0]} ${v[1]}`;
  if (v[1] === v[3]) return `${v[0]} ${v[1]} ${v[2]}`;
  return v.join(' ');
}
