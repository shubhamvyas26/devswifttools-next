/**
 * Audio and video tools. Audio is decoded to raw samples (WAV is parsed here; anything else by the browser's
 * decodeAudioData), edited with the pure DSP below, and saved as 16-bit WAV. Video tools seek a <video> element and
 * draw frames to a canvas. Everything runs in this tab; nothing is uploaded. The DSP and the WAV codec are pure, so
 * the self-check runs the audio tools end to end in Node on WAV input.
 */
import type { Arg, FileOut, FileTool, Opts } from './types.ts';
import { fmtBytes } from './pixels.ts';
import { png, sniff } from './files.ts';

export interface Audio { rate: number; ch: Float32Array[] }
const num = (s: string | undefined, d: number) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : d; };
const base = (n: string) => n.replace(/\.[^.]+$/, '') || 'audio';
const len = (a: Audio) => a.ch[0]?.length ?? 0;
const secs = (a: Audio) => len(a) / a.rate;
export const fmtTime = (s: number) => { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(2).padStart(5, '0')}`; };
const db = (v: number) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
const dbStr = (v: number) => (v > 0 ? `${db(v).toFixed(1)} dBFS` : 'silent');
const map = (a: Audio, f: (x: Float32Array, c: number) => Float32Array): Audio => ({ rate: a.rate, ch: a.ch.map(f) });

// ---------- WAV ----------
/** 16-bit PCM WAV, channels interleaved, samples clamped. */
export function wav(a: Audio): Uint8Array {
  const n = len(a), c = a.ch.length, out = new Uint8Array(44 + n * c * 2), v = new DataView(out.buffer);
  const str = (o: number, s: string) => [...s].forEach((ch, i) => (out[o + i] = ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * c * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true); v.setUint32(24, a.rate, true);
  v.setUint32(28, a.rate * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * c * 2, true);
  for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) { const s = Math.max(-1, Math.min(1, a.ch[k][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return out;
}
/** Read PCM (8/16/24/32-bit) and 32-bit float WAV. Returns null for other files. */
export function parseWav(b: Uint8Array): Audio | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  if (b.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  let fmt = 0, c = 0, rate = 0, bits = 0, data: [number, number] | null = null;
  for (let o = 12; o + 8 <= b.length;) {
    const id = tag(o), size = v.getUint32(o + 4, true);
    if (id === 'fmt ') { fmt = v.getUint16(o + 8, true); c = v.getUint16(o + 10, true); rate = v.getUint32(o + 12, true); bits = v.getUint16(o + 22, true); if (fmt === 0xfffe) fmt = v.getUint16(o + 32, true); }
    if (id === 'data') data = [o + 8, Math.min(size, b.length - o - 8)];
    o += 8 + size + (size & 1);
  }
  if (!data || !c || !rate || ![1, 3].includes(fmt)) return null;
  const bps = bits / 8, n = Math.floor(data[1] / (bps * c)), ch = Array.from({ length: c }, () => new Float32Array(n));
  for (let i = 0, o = data[0]; i < n; i++) for (let k = 0; k < c; k++, o += bps) {
    ch[k][i] = fmt === 3 ? (bits === 64 ? v.getFloat64(o, true) : v.getFloat32(o, true))
      : bits === 8 ? (b[o] - 128) / 128 : bits === 16 ? v.getInt16(o, true) / 32768
      : bits === 24 ? (((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) << 8) >> 8) / 8388608 : v.getInt32(o, true) / 2147483648;
  }
  return { rate, ch };
}

// ---------- DSP ----------
export const slice = (a: Audio, s0: number, s1: number): Audio => { const i0 = Math.max(0, Math.round(s0 * a.rate)), i1 = Math.min(len(a), Math.round(s1 * a.rate)); return map(a, (x) => x.slice(i0, Math.max(i0, i1))); };
export const gain = (a: Audio, dB: number): Audio => { const g = 10 ** (dB / 20); return map(a, (x) => x.map((s) => s * g)); };
export function peak(a: Audio) { let p = 0; for (const x of a.ch) for (const s of x) { const v = Math.abs(s); if (v > p) p = v; } return p; }
export function rms(a: Audio) { let s2 = 0, n = 0; for (const x of a.ch) for (const s of x) { s2 += s * s; n++; } return n ? Math.sqrt(s2 / n) : 0; }
export const normalize = (a: Audio, targetDb: number): Audio => { const p = peak(a); return p ? gain(a, targetDb - db(p)) : a; };
export const reverse = (a: Audio): Audio => map(a, (x) => x.slice().reverse());
export function fade(a: Audio, inS: number, outS: number, curve = 'Smooth'): Audio {
  const n = len(a), fi = Math.min(n, Math.round(inS * a.rate)), fo = Math.min(n, Math.round(outS * a.rate));
  const shape = (t: number) => (curve === 'Linear' ? t : Math.sin((t * Math.PI) / 2) ** 2);
  return map(a, (x) => { const y = x.slice(); for (let i = 0; i < fi; i++) y[i] *= shape(i / fi); for (let i = 0; i < fo; i++) y[n - 1 - i] *= shape(i / fo); return y; });
}
/** Resample by reading every `step` samples (step 2 = twice as fast, an octave up). Linear interpolation. */
export function resample(a: Audio, step: number, rate = a.rate): Audio {
  const n = Math.max(1, Math.floor((len(a) - 1) / step) + 1);
  return { rate, ch: a.ch.map((x) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * step, k = Math.floor(p), f = p - k; y[i] = x[k] + ((x[k + 1] ?? x[k]) - x[k]) * f; } return y; }) };
}
export const toRate = (a: Audio, rate: number) => (a.rate === rate ? a : resample(a, a.rate / rate, rate));

/** Change tempo without changing pitch: WSOLA (overlap-add of 50 ms windows, each aligned to the best match nearby). */
export function stretch(a: Audio, tempo: number): Audio {
  if (Math.abs(tempo - 1) < 1e-3) return a;
  const N = Math.round(a.rate * 0.05) & ~1, Hs = N / 2, Ha = Hs * tempo, tol = Math.round(a.rate * 0.012), n = len(a);
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const D = 4, mono = new Float32Array(Math.ceil(n / D)); // the alignment search runs on a 4× decimated mix, for speed
  for (let i = 0; i < mono.length; i++) { let s = 0; for (const x of a.ch) s += x[i * D] ?? 0; mono[i] = s; }
  const frames = Math.max(1, Math.floor((n - N) / Ha) + 1), outN = frames * Hs + N, out = a.ch.map(() => new Float32Array(outN));
  let prev = 0;
  for (let k = 0; k < frames; k++) {
    let best = Math.round(k * Ha);
    if (k > 0) {
      const nat = prev + Hs, target = Math.round(k * Ha);
      let bestC = -Infinity;
      for (let d = -tol; d <= tol; d += D) {
        const p = target + d; if (p < 0 || p + N >= n) continue;
        let c = 0; for (let j = 0; j < Hs; j += D) c += mono[(p + j) / D | 0] * mono[(nat + j) / D | 0];
        if (c > bestC) { bestC = c; best = p; }
      }
    }
    best = Math.max(0, Math.min(n - N, best)); prev = best;
    const o = k * Hs;
    a.ch.forEach((x, c) => { const y = out[c]; for (let j = 0; j < N; j++) y[o + j] += (x[best + j] ?? 0) * win[j]; });
  }
  const want = Math.round(n / tempo);
  return { rate: a.rate, ch: out.map((y) => y.subarray(0, Math.min(outN, want)).slice()) };
}
/** Shift pitch by semitones, keeping the length: stretch the tempo, then resample back. */
export const pitch = (a: Audio, semi: number): Audio => { const f = 2 ** (semi / 12); const r = resample(stretch(a, 1 / f), f); return r; };

/** Cut pauses longer than minSil seconds that stay under thrDb, keeping `keep` seconds of each edge. */
export function removeSilence(a: Audio, thrDb: number, minSil: number, keep: number): { audio: Audio; removed: number } {
  const B = Math.max(1, Math.round(a.rate * 0.01)), n = len(a), blocks = Math.ceil(n / B), thr = 10 ** (thrDb / 20), quiet: boolean[] = [];
  for (let b = 0; b < blocks; b++) { let m = 0; for (const x of a.ch) for (let i = b * B; i < Math.min(n, (b + 1) * B); i++) m = Math.max(m, Math.abs(x[i])); quiet.push(m < thr); }
  const cuts: [number, number][] = [], minB = Math.round(minSil / 0.01), keepS = Math.round(keep * a.rate);
  for (let b = 0; b < blocks;) {
    if (!quiet[b]) { b++; continue; }
    let e = b; while (e < blocks && quiet[e]) e++;
    if (e - b >= minB) { const s0 = b * B + (b ? keepS : 0), s1 = Math.min(n, e * B) - (e < blocks ? keepS : 0); if (s1 > s0) cuts.push([s0, s1]); }
    b = e;
  }
  const keepLen = n - cuts.reduce((s, [x, y]) => s + y - x, 0);
  const ch = a.ch.map((x) => { const y = new Float32Array(keepLen); let o = 0, from = 0; for (const [s0, s1] of [...cuts, [n, n] as [number, number]]) { y.set(x.subarray(from, s0), o); o += s0 - from; from = s1; } return y; });
  return { audio: { rate: a.rate, ch }, removed: (n - keepLen) / a.rate };
}

export function channels(a: Audio, how: string): Audio {
  const [L, R = L] = a.ch;
  if (how.startsWith('Mono')) { const m = new Float32Array(L.length); for (let i = 0; i < m.length; i++) m[i] = a.ch.reduce((s, x) => s + x[i], 0) / a.ch.length; return { rate: a.rate, ch: [m] }; }
  if (how === 'Left channel only') return { rate: a.rate, ch: [L.slice()] };
  if (how === 'Right channel only') return { rate: a.rate, ch: [R.slice()] };
  if (how === 'Swap left and right') return { rate: a.rate, ch: [R.slice(), L.slice()] };
  return { rate: a.rate, ch: [L.slice(), a.ch.length > 1 ? R.slice() : L.slice()] }; // Stereo (copy mono to both sides)
}
export function join(list: Audio[], gapS = 0): Audio {
  const rate = list[0].rate, c = Math.max(...list.map((x) => x.ch.length)), parts = list.map((x) => toRate(x, rate)), gap = Math.round(gapS * rate);
  const n = parts.reduce((s, x) => s + len(x), 0) + gap * (parts.length - 1), ch = Array.from({ length: c }, () => new Float32Array(n));
  let o = 0;
  parts.forEach((x, i) => { ch.forEach((y, k) => y.set(x.ch[Math.min(k, x.ch.length - 1)], o)); o += len(x) + (i < parts.length - 1 ? gap : 0); });
  return { rate, ch };
}

// ---------- generators ----------
const RATE = 44100;
const env = (y: Float32Array, rate: number, ms = 10) => { const f = Math.min(y.length / 2, Math.round((rate * ms) / 1000)); for (let i = 0; i < f; i++) { const g = i / f; y[i] *= g; y[y.length - 1 - i] *= g; } return y; };
const osc = (wave: string, ph: number) => { const t = ph - Math.floor(ph); return wave === 'Square' ? (t < 0.5 ? 1 : -1) : wave === 'Sawtooth' ? 2 * t - 1 : wave === 'Triangle' ? 1 - 4 * Math.abs(t - 0.5) : Math.sin(2 * Math.PI * t); };
// shortcut: square, sawtooth and triangle are not band-limited, so high notes alias; fine for test tones
export function tone(freq: number, dur: number, wave = 'Sine', vol = -6): Audio {
  const n = Math.round(dur * RATE), g = 10 ** (vol / 20), y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = osc(wave, (freq * i) / RATE) * g;
  return { rate: RATE, ch: [env(y, RATE)] };
}
export function sweep(f0: number, f1: number, dur: number, log = true, vol = -6): Audio {
  const n = Math.round(dur * RATE), g = 10 ** (vol / 20), y = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / n, f = log ? f0 * (f1 / f0) ** t : f0 + (f1 - f0) * t; ph += f / RATE; y[i] = Math.sin(2 * Math.PI * ph) * g; }
  return { rate: RATE, ch: [env(y, RATE)] };
}
export function noise(color: string, dur: number, vol = -12, rand = Math.random): Audio {
  const n = Math.round(dur * RATE), y = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0;
  for (let i = 0; i < n; i++) {
    const w = rand() * 2 - 1;
    if (color === 'Pink') { // Paul Kellet's filter
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      y[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    } else if (color === 'Brown') { br = (br + 0.02 * w) / 1.02; y[i] = br * 3.5; } else y[i] = w;
  }
  const p = y.reduce((m, s) => Math.max(m, Math.abs(s)), 0) || 1, g = 10 ** (vol / 20) / p;
  for (let i = 0; i < n; i++) y[i] *= g;
  return { rate: RATE, ch: [env(y, RATE, 30)] };
}
export function binaural(carrier: number, beat: number, dur: number, vol = -12): Audio {
  const l = tone(carrier - beat / 2, dur, 'Sine', vol), r = tone(carrier + beat / 2, dur, 'Sine', vol);
  return { rate: RATE, ch: [env(l.ch[0], RATE, 500), env(r.ch[0], RATE, 500)] };
}
export const DTMF: Record<string, [number, number]> = Object.fromEntries('123A456B789C*0#D'.split('').map((k, i) => [k, [[697, 770, 852, 941][i >> 2], [1209, 1336, 1477, 1633][i & 3]]]));
export function dtmf(digits: string, toneMs = 120, gapMs = 80, vol = -8): Audio {
  const keys = digits.toUpperCase().replace(/[^0-9A-D*#,]/g, '').split('');
  const parts: Float32Array[] = [], g = 10 ** (vol / 20) / 2;
  for (const k of keys) {
    if (k === ',') { parts.push(new Float32Array(Math.round(RATE * 0.5))); continue; }
    const [lo, hi] = DTMF[k], y = new Float32Array(Math.round((RATE * toneMs) / 1000));
    for (let i = 0; i < y.length; i++) y[i] = (Math.sin((2 * Math.PI * lo * i) / RATE) + Math.sin((2 * Math.PI * hi * i) / RATE)) * g;
    parts.push(env(y, RATE, 4), new Float32Array(Math.round((RATE * gapMs) / 1000)));
  }
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return { rate: RATE, ch: [out] };
}

// ---------- pictures of sound ----------
const hexRgb = (h: string) => { const n = parseInt(h.replace('#', ''), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Min/max waveform per pixel column, one lane per channel. */
export function waveform(a: Audio, W: number, H: number, color = '#3b82f6', bg = '#ffffff'): Uint8Array {
  const px = new Uint8Array(W * H * 4), [r, g, b] = hexRgb(color), bgc = hexRgb(bg), n = len(a), lane = H / a.ch.length;
  for (let i = 0; i < W * H; i++) px.set([...bgc, 255], i * 4);
  a.ch.forEach((x, c) => {
    const mid = lane * c + lane / 2;
    for (let col = 0; col < W; col++) {
      let lo = 0, hi = 0;
      for (let i = Math.floor((col * n) / W); i < Math.floor(((col + 1) * n) / W); i++) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
      const y0 = Math.floor(mid - hi * (lane / 2 - 1)), y1 = Math.ceil(mid - lo * (lane / 2 - 1));
      for (let y = Math.max(0, y0); y <= Math.min(H - 1, Math.max(y1, y0)); y++) px.set([r, g, b, 255], (y * W + col) * 4);
    }
  });
  return px;
}
/** In-place radix-2 FFT. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let size = 2; size <= n; size <<= 1) {
    const ang = (-2 * Math.PI) / size;
    for (let i = 0; i < n; i += size) for (let k = 0; k < size / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k), a = i + k, b = a + size / 2;
      const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
}
const HEAT: [number, number, number][] = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]];
const heat = (t: number) => { const x = Math.max(0, Math.min(1, t)) * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(x)), f = x - i; return HEAT[i].map((v, k) => Math.round(v + (HEAT[i + 1][k] - v) * f)); };
/** Spectrogram: time left to right, frequency bottom to top (log scale), loudness as color over an 80 dB range. */
export function spectrogram(a: Audio, W: number, H: number, size = 2048): Uint8Array {
  const n = len(a), px = new Uint8Array(W * H * 4), mono = channels(a, 'Mono').ch[0], win = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const fMin = 20, fMax = a.rate / 2, binOf = (y: number) => Math.min(size / 2 - 1, Math.round(((fMin * (fMax / fMin) ** (1 - y / (H - 1))) / a.rate) * size));
  const rows = Array.from({ length: H }, (_, y) => binOf(y));
  for (let col = 0; col < W; col++) {
    const start = Math.round((col / W) * Math.max(0, n - size)), re = new Float64Array(size), im = new Float64Array(size);
    for (let i = 0; i < size; i++) re[i] = (mono[start + i] ?? 0) * win[i];
    fft(re, im);
    for (let y = 0; y < H; y++) { const k = rows[y], mag = Math.hypot(re[k], im[k]) / (size / 4), d = mag > 0 ? 20 * Math.log10(mag) : -120; px.set([...heat((d + 80) / 80), 255], (y * W + col) * 4); }
  }
  return px;
}

// ---------- browser glue ----------
async function decode(f: File): Promise<Audio> {
  const b = new Uint8Array(await f.arrayBuffer()), w = parseWav(b);
  if (w) return w;
  if (typeof AudioContext === 'undefined') throw new Error(`${f.name}: only WAV can be read here.`);
  const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  try {
    const buf = await ctx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    return { rate: buf.sampleRate, ch: Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i).slice()) };
  } catch {
    throw new Error(`${f.name}: this browser can't decode ${sniff(b.subarray(0, 64)).desc || 'this file'}. Try WAV, MP3, AAC/M4A, OGG or WebM.`);
  } finally { ctx.close(); }
}
const wavOut = (a: Audio, name: string, note = ''): FileOut => ({ name: `${name}.wav`, blob: new Blob([wav(a) as BlobPart], { type: 'audio/wav' }), note: [`${fmtTime(secs(a))}`, `${a.ch.length === 1 ? 'mono' : `${a.ch.length} channels`}`, `${a.rate / 1000} kHz`, note].filter(Boolean).join(' · ') });
const pngOut = async (px: Uint8Array, W: number, H: number, name: string, note = ''): Promise<FileOut> => ({ name: `${name}.png`, blob: new Blob([await png(W, H, px) as BlobPart], { type: 'image/png' }), note: `${W} × ${H}${note ? ` · ${note}` : ''}` });

const AUDIO = 'audio/*,.wav,.mp3,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,.weba';
const HINT = 'WAV, MP3, M4A, OGG, FLAC or WebM audio · add as many as you like';
/** Each audio file in, edited, out as WAV. */
const each = (tag: string, args: Arg[], edit: (a: Audio, o: Opts) => Audio | { audio: Audio; note: string }, more: Partial<FileTool> = {}): FileTool => ({
  accept: AUDIO, multiple: true, hint: HINT, args,
  run: async (files, o) => {
    const out: FileOut[] = [];
    for (const f of files) { const r = edit(await decode(f), o), x = 'audio' in r ? r : { audio: r, note: '' }; out.push(wavOut(x.audio, `${base(f.name)}${tag}`, x.note)); }
    return { files: out };
  },
  ...more,
});
/** No input: the options make the sound. */
const gen = (name: string, args: Arg[], make: (o: Opts) => Audio): FileTool => ({ accept: '', min: 0, args, run: async (_, o) => ({ files: [wavOut(make(o), name)] }) });

const trimmer = each('-trimmed', [['Start (seconds or m:ss)', '0', 'text'], ['End (empty = to the end)', '', 'text'], ['Fade in/out (seconds)', '0', 'number']], (a, o) => {
  const t = (s: string, d: number) => { if (!s.trim()) return d; const p = s.split(':').map(Number); if (p.some(isNaN)) throw new Error(`"${s}" is not a time. Write seconds (12.5) or minutes and seconds (1:05).`); return p.reduce((x, y) => x * 60 + y, 0); };
  const s0 = t(o.args[0], 0), s1 = t(o.args[1], secs(a));
  if (s0 >= secs(a)) throw new Error(`The audio is only ${fmtTime(secs(a))} long.`);
  if (s1 <= s0) throw new Error('The end must come after the start.');
  const f = num(o.args[2], 0);
  return { audio: fade(slice(a, s0, s1), f, f), note: `${fmtTime(s0)} to ${fmtTime(Math.min(s1, secs(a)))}` };
});
const volume = each('-volume', [['Change (dB)', '6', 'range:-30:30'], ['Prevent clipping', '1', 'check']], (a, o) => {
  let r = gain(a, num(o.args[0], 0)); const p = peak(r);
  if (o.args[1] === '1' && p > 0.999) { r = normalize(r, -0.1); return { audio: r, note: 'limited to avoid clipping' }; }
  return { audio: r, note: `${num(o.args[0], 0) > 0 ? '+' : ''}${num(o.args[0], 0)} dB${p > 1 ? ' · clipped: turn on Prevent clipping' : ''}` };
});
const fader = each('-faded', [['Fade in (seconds)', '2', 'number'], ['Fade out (seconds)', '3', 'number'], ['Curve', 'Smooth', 'select:Smooth|Linear']], (a, o) => fade(a, num(o.args[0], 0), num(o.args[1], 0), o.args[2]));
const speed = each('-speed', [['Speed', '1.25', 'range:0.25:4:0.05']], (a, o) => { const s = num(o.args[0], 1); return { audio: resample(a, s), note: `${s}× (pitch changes with it)` }; });
const tempo = each('-tempo', [['Tempo', '1.25', 'range:0.5:2:0.05']], (a, o) => { const s = num(o.args[0], 1); return { audio: stretch(a, s), note: `${s}× tempo, same pitch` }; });
const shift = each('-pitch', [['Semitones', '2', 'range:-12:12:1']], (a, o) => { const s = num(o.args[0], 0); return { audio: pitch(a, s), note: `${s > 0 ? '+' : ''}${s} semitones` }; });
const rev = each('-reversed', [], reverse);
const norm = each('-normalized', [['Peak level (dBFS)', '-1', 'range:-20:0:0.5']], (a, o) => { const before = peak(a); return { audio: normalize(a, num(o.args[0], -1)), note: `peak ${dbStr(before)} → ${num(o.args[0], -1)} dBFS` }; });
const silence = each('-trimmed', [['Silence below (dB)', '-45', 'range:-80:-10'], ['Shortest pause to cut (seconds)', '0.6', 'number'], ['Keep at each edge (seconds)', '0.15', 'number']], (a, o) => {
  const r = removeSilence(a, num(o.args[0], -45), Math.max(0.05, num(o.args[1], 0.6)), Math.max(0, num(o.args[2], 0.15)));
  return { audio: r.audio, note: r.removed > 0.01 ? `cut ${r.removed.toFixed(1)} s of silence` : 'no long pauses found' };
});
const stereo = each('', [['Output', 'Mono (mix both channels)', 'select:Mono (mix both channels)|Stereo (copy mono to both sides)|Left channel only|Right channel only|Swap left and right']], (a, o) => channels(a, o.args[0]),
  { run: async (files, o) => ({ files: await Promise.all(files.map(async (f) => wavOut(channels(await decode(f), o.args[0]), `${base(f.name)}-${o.args[0].split(' ')[0].toLowerCase()}`))) }) });
const converter = each('', [['Sample rate', 'Keep', 'select:Keep|48000|44100|22050|16000|8000'], ['Channels', 'Keep', 'select:Keep|Mono|Stereo']], (a, o) => {
  let r = o.args[0] === 'Keep' ? a : toRate(a, +o.args[0]);
  if (o.args[1] !== 'Keep') r = channels(r, o.args[1] === 'Mono' ? 'Mono' : 'Stereo');
  return r;
});
const joiner: FileTool = {
  accept: AUDIO, multiple: true, min: 2, hint: 'Two or more audio files, in order · use ↑ to reorder', args: [['Gap between files (seconds)', '0', 'number'], ['Crossfade each join (seconds)', '0', 'number']],
  run: async (files, o) => {
    const xf = Math.max(0, num(o.args[1], 0)), list: Audio[] = [];
    for (const f of files) list.push(xf ? fade(await decode(f), xf, xf) : await decode(f));
    return { files: [wavOut(join(list, num(o.args[0], 0)), 'joined', `${files.length} files`)] };
  },
};

const inspector: FileTool = {
  accept: `${AUDIO},video/*`, multiple: true, hint: 'Audio files (or a video, for its sound)',
  run: async (files) => {
    const rep: string[] = [];
    for (const f of files) {
      const b = new Uint8Array(await f.slice(0, 64).arrayBuffer()), a = await decode(f), p = peak(a), r = rms(a);
      let clip = 0, quiet = 0; const B = Math.round(a.rate * 0.05);
      for (const x of a.ch) for (const s of x) if (Math.abs(s) >= 0.999) clip++;
      for (let i = 0; i < len(a); i += B) { let m = 0; for (const x of a.ch) for (let k = i; k < Math.min(len(a), i + B); k++) m = Math.max(m, Math.abs(x[k])); if (m < 0.003) quiet++; }
      const dc = a.ch.map((x) => x.reduce((s, v) => s + v, 0) / (x.length || 1));
      const rows = [['Format', sniff(b).desc], ['Duration', `${fmtTime(secs(a))} (${secs(a).toFixed(3)} s)`], ['Sample rate', `${a.rate.toLocaleString('en-US')} Hz`], ['Channels', a.ch.length === 1 ? '1 (mono)' : a.ch.length === 2 ? '2 (stereo)' : String(a.ch.length)],
        ['File size', fmtBytes(f.size)], ['Average bitrate', `${Math.round((f.size * 8) / secs(a) / 1000)} kbps`], ['Peak level', dbStr(p)], ['RMS loudness', dbStr(r)], ['Headroom', p > 0 ? `${(-db(p)).toFixed(1)} dB` : '—'],
        ['Clipped samples', clip ? `${clip.toLocaleString('en-US')} (distortion likely)` : 'None'], ['Silence', `${Math.round((quiet * 100 * B) / Math.max(1, len(a)))}% of the time`], ['DC offset', dc.map((v) => v.toFixed(4)).join(' / ')]];
      const w = Math.max(...rows.map((x) => x[0].length));
      rep.push(`${f.name}\n${rows.map(([k, v]) => `${k.padEnd(w)}  ${v}`).join('\n')}`);
    }
    return { text: rep.join('\n\n') };
  },
};
const waveTool: FileTool = {
  accept: `${AUDIO},video/*`, multiple: true, hint: HINT, args: [['Width', '1600', 'number'], ['Height', '300', 'number'], ['Color', '#3b82f6', 'color'], ['Background', '#ffffff', 'color']],
  run: async (files, o) => {
    const W = Math.min(8000, Math.max(100, Math.round(num(o.args[0], 1600)))), H = Math.min(2000, Math.max(40, Math.round(num(o.args[1], 300)))), out: FileOut[] = [];
    for (const f of files) { const a = await decode(f); out.push(await pngOut(waveform(a, W, H, o.args[2], o.args[3]), W, H, `${base(f.name)}-waveform`, fmtTime(secs(a)))); }
    return { files: out };
  },
};
const specTool: FileTool = {
  accept: `${AUDIO},video/*`, multiple: true, hint: HINT, args: [['Width', '1200', 'number'], ['Height', '400', 'number'], ['Detail', 'Normal (2048)', 'select:Fast (1024)|Normal (2048)|Fine (4096)']],
  run: async (files, o) => {
    const W = Math.min(4000, Math.max(100, Math.round(num(o.args[0], 1200)))), H = Math.min(1500, Math.max(50, Math.round(num(o.args[1], 400)))), size = num(o.args[2].match(/\d+/)?.[0], 2048), out: FileOut[] = [];
    for (const f of files) { const a = await decode(f); out.push(await pngOut(spectrogram(a, W, H, size), W, H, `${base(f.name)}-spectrogram`, `20 Hz–${Math.round(a.rate / 2000)} kHz, log scale`)); }
    return { files: out };
  },
};

const WAVES = 'select:Sine|Square|Sawtooth|Triangle';
const toneGen = gen('tone', [['Frequency (Hz)', '440', 'number'], ['Waveform', 'Sine', WAVES], ['Duration (seconds)', '3', 'number'], ['Volume (dB)', '-6', 'range:-40:0']], (o) => {
  const f = num(o.args[0], 440); if (f <= 0 || f > 22000) throw new Error('Pick a frequency between 1 and 22,000 Hz.');
  return tone(f, Math.min(600, Math.max(0.05, num(o.args[2], 3))), o.args[1], num(o.args[3], -6));
});
const noiseGen = gen('noise', [['Color', 'Pink', 'select:White|Pink|Brown'], ['Duration (seconds)', '30', 'number'], ['Volume (dB)', '-12', 'range:-40:0']], (o) => noise(o.args[0], Math.min(600, Math.max(0.1, num(o.args[1], 30))), num(o.args[2], -12)));
const sweepGen = gen('sweep', [['From (Hz)', '20', 'number'], ['To (Hz)', '20000', 'number'], ['Duration (seconds)', '10', 'number'], ['Scale', 'Logarithmic', 'select:Logarithmic|Linear'], ['Volume (dB)', '-12', 'range:-40:0']], (o) => {
  const a = num(o.args[0], 20), b = num(o.args[1], 20000); if (a <= 0 || b <= 0 || a > 22000 || b > 22000) throw new Error('Frequencies must be between 1 and 22,000 Hz.');
  return sweep(a, b, Math.min(600, Math.max(0.1, num(o.args[2], 10))), o.args[3] === 'Logarithmic', num(o.args[4], -12));
});
const binauralGen = gen('binaural', [['Carrier (Hz)', '200', 'number'], ['Beat (Hz)', '10', 'range:1:40'], ['Duration (minutes)', '5', 'number'], ['Volume (dB)', '-15', 'range:-40:0']], (o) => binaural(num(o.args[0], 200), num(o.args[1], 10), Math.min(60, Math.max(0.1, num(o.args[2], 5))) * 60, num(o.args[3], -15)));
const dtmfGen = gen('dtmf', [['Keys (0-9, *, #, A-D; comma = pause)', '555-0134', 'text'], ['Tone length (ms)', '120', 'number'], ['Gap (ms)', '80', 'number']], (o) => {
  const a = dtmf(o.args[0], Math.max(20, num(o.args[1], 120)), Math.max(0, num(o.args[2], 80)));
  if (!len(a)) throw new Error('Type some keys: digits 0–9, *, #, or A–D.');
  return a;
});

// ---------- video (frames via a <video> element) ----------
const VIDEO = 'video/*,.mp4,.webm,.mov,.m4v,.mkv,.ogv';
const VHINT = 'MP4, WebM or MOV video · whatever this browser can play';
async function openVideo(f: File): Promise<HTMLVideoElement> {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(f);
  await new Promise<void>((ok, bad) => { v.onloadeddata = () => ok(); v.onerror = () => bad(new Error(`${f.name}: this browser can't play ${f.type || 'this video'}. Try MP4 (H.264) or WebM.`)); });
  if (!isFinite(v.duration)) { v.currentTime = 1e9; await new Promise((ok) => (v.ontimeupdate = ok)); v.ontimeupdate = null; } // WebM from recorders has no duration until the end is seen
  return v;
}
const seek = (v: HTMLVideoElement, t: number) => new Promise<void>((ok) => { v.onseeked = () => ok(); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001)); });
const frameOf = (v: HTMLVideoElement, w = v.videoWidth, h = v.videoHeight) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(v, 0, 0, w, h); return c; };
const close = (v: HTMLVideoElement) => { URL.revokeObjectURL(v.src); v.removeAttribute('src'); v.load(); };
const blobOf = (c: HTMLCanvasElement, mime: string, q = 0.9) => new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('The browser could not encode the frame.'))), mime, q));

/** MP4/MOV: track kinds, codecs and timing from the box tree. */
export function mp4Info(b: Uint8Array): { brand: string; duration?: number; tracks: { kind: string; codec: string; w?: number; h?: number }[] } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  if (b.length < 12 || tag(4) !== 'ftyp') return null;
  const res: { brand: string; duration?: number; tracks: { kind: string; codec: string; w?: number; h?: number }[] } = { brand: tag(8).trim(), tracks: [] };
  const walk = (s: number, e: number, path: string) => {
    for (let o = s; o + 8 <= e;) {
      let size = v.getUint32(o), hdr = 8; const t = tag(o + 4);
      if (size === 1) { size = Number(v.getBigUint64(o + 8)); hdr = 16; } else if (size === 0) size = e - o;
      if (size < hdr) break;
      const p = `${path}/${t}`;
      if (t === 'mvhd') { const ver = b[o + hdr], ts = v.getUint32(o + hdr + (ver ? 20 : 12)), d = ver ? Number(v.getBigUint64(o + hdr + 24)) : v.getUint32(o + hdr + 16); if (ts) res.duration = d / ts; }
      if (t === 'trak') res.tracks.push({ kind: '?', codec: '?' });
      if (t === 'tkhd') { const ver = b[o + hdr], at = o + hdr + (ver ? 88 : 76), tr = res.tracks[res.tracks.length - 1]; if (tr && at + 8 <= e) { tr.w = v.getUint32(at) / 65536; tr.h = v.getUint32(at + 4) / 65536; } }
      if (t === 'hdlr') { const tr = res.tracks[res.tracks.length - 1], h = tag(o + hdr + 8); if (tr) tr.kind = h === 'vide' ? 'Video' : h === 'soun' ? 'Audio' : h === 'text' || h === 'sbtl' || h === 'subt' ? 'Subtitles' : h; }
      if (t === 'stsd') { const tr = res.tracks[res.tracks.length - 1]; if (tr) tr.codec = tag(o + hdr + 12); }
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(t)) walk(o + hdr, Math.min(e, o + size), p);
      o += size;
    }
  };
  walk(0, b.length, '');
  return res;
}
const CODECS: Record<string, string> = { avc1: 'H.264 (AVC)', avc3: 'H.264 (AVC)', hvc1: 'H.265 (HEVC)', hev1: 'H.265 (HEVC)', av01: 'AV1', vp09: 'VP9', mp4a: 'AAC', 'ac-3': 'Dolby Digital (AC-3)', 'ec-3': 'Dolby Digital Plus', Opus: 'Opus', fLaC: 'FLAC', alac: 'Apple Lossless', apcn: 'ProRes 422', apch: 'ProRes 422 HQ', tx3g: 'Timed text' };

const videoInspector: FileTool = {
  accept: VIDEO, multiple: true, hint: VHINT,
  run: async (files) => {
    const rep: string[] = [];
    for (const f of files) {
      const head = new Uint8Array(await f.slice(0, Math.min(f.size, 64 * 1024 * 1024)).arrayBuffer()), info = mp4Info(head), rows: [string, string][] = [['Format', sniff(head.subarray(0, 64)).desc], ['File size', fmtBytes(f.size)]];
      let v: HTMLVideoElement | null = null;
      try { v = await openVideo(f); } catch { /* not playable here: report what the container says */ }
      const dur = v?.duration ?? info?.duration;
      if (dur) rows.push(['Duration', `${fmtTime(dur)} (${dur.toFixed(2)} s)`], ['Average bitrate', `${((f.size * 8) / dur / 1e6).toFixed(2)} Mbps`]);
      if (v) rows.push(['Resolution', `${v.videoWidth} × ${v.videoHeight}${v.videoHeight ? ` (${(v.videoWidth / v.videoHeight).toFixed(3)}:1)` : ''}`]);
      if (info) for (const [i, t] of info.tracks.entries()) rows.push([`Track ${i + 1}`, `${t.kind} · ${CODECS[t.codec] ?? CODECS[t.codec.trim()] ?? t.codec}${t.kind === 'Video' && t.w ? ` · ${t.w} × ${t.h}` : ''}`]);
      if (!v) rows.push(['Playback', 'This browser can\'t play it, so only the container was read.']);
      if (v) close(v);
      const w = Math.max(...rows.map((x) => x[0].length));
      rep.push(`${f.name}\n${rows.map(([k, val]) => `${k.padEnd(w)}  ${val}`).join('\n')}`);
    }
    return { text: rep.join('\n\n') };
  },
};

const frames: FileTool = {
  accept: VIDEO, hint: VHINT, args: [['Take', 'Every N seconds', 'select:Every N seconds|N frames, evenly spaced|At these times'], ['N, or times (0:05, 0:12…)', '2', 'text'], ['Format', 'JPEG', 'select:JPEG|PNG|WebP'], ['Max frames', '200', 'number']],
  run: async (files, o) => {
    const f = files[0], v = await openVideo(f), d = v.duration, max = Math.min(1000, Math.max(1, num(o.args[3], 200)));
    let times: number[];
    if (o.args[0] === 'At these times') times = o.args[1].split(/[,\s]+/).filter(Boolean).map((s) => s.split(':').map(Number).reduce((x, y) => x * 60 + y, 0)).filter((t) => t >= 0 && t <= d);
    else if (o.args[0].startsWith('N frames')) { const n = Math.max(1, Math.round(num(o.args[1], 10))); times = Array.from({ length: n }, (_, i) => ((i + 0.5) * d) / n); }
    else { const s = Math.max(0.04, num(o.args[1], 2)); times = []; for (let t = 0; t < d; t += s) times.push(t); }
    times = times.slice(0, max);
    if (!times.length) { close(v); throw new Error(`No frames at those times: the video is ${fmtTime(d)} long.`); }
    const [mime, ext] = o.args[2] === 'PNG' ? ['image/png', 'png'] : o.args[2] === 'WebP' ? ['image/webp', 'webp'] : ['image/jpeg', 'jpg'], out: FileOut[] = [];
    try { for (const t of times) { await seek(v, t); out.push({ name: `${base(f.name)}-${fmtTime(t).replace(/[:.]/g, '-')}.${ext}`, blob: await blobOf(frameOf(v), mime), note: `at ${fmtTime(t)}` }); } } finally { close(v); }
    return { files: out };
  },
};

const thumbs: FileTool = {
  accept: VIDEO, multiple: true, hint: VHINT, args: [['Columns', '4', 'range:1:10'], ['Rows', '4', 'range:1:10'], ['Thumbnail width', '320', 'number'], ['Show times', '1', 'check']],
  run: async (files, o) => {
    const out: FileOut[] = [];
    for (const f of files) {
      const v = await openVideo(f), C = Math.round(num(o.args[0], 4)), R = Math.round(num(o.args[1], 4)), tw = Math.max(40, Math.round(num(o.args[2], 320))), th = Math.round((tw * v.videoHeight) / (v.videoWidth || 1)), g = 8;
      const sheet = document.createElement('canvas'); sheet.width = C * tw + (C + 1) * g; sheet.height = R * th + (R + 1) * g + 36;
      const x = sheet.getContext('2d')!;
      x.fillStyle = '#111'; x.fillRect(0, 0, sheet.width, sheet.height);
      x.fillStyle = '#ddd'; x.font = '600 16px system-ui, sans-serif'; x.fillText(`${f.name} · ${fmtTime(v.duration)} · ${v.videoWidth} × ${v.videoHeight}`, g, 24);
      try {
        for (let i = 0; i < C * R; i++) {
          const t = ((i + 0.5) * v.duration) / (C * R), X = g + (i % C) * (tw + g), Y = 36 + g + Math.floor(i / C) * (th + g);
          await seek(v, t); x.drawImage(v, X, Y, tw, th);
          if (o.args[3] === '1') { x.font = '600 13px ui-monospace, monospace'; const s = fmtTime(t).replace(/\.\d+$/, ''), w = x.measureText(s).width; x.fillStyle = 'rgb(0 0 0 / .65)'; x.fillRect(X + tw - w - 10, Y + th - 22, w + 8, 18); x.fillStyle = '#fff'; x.fillText(s, X + tw - w - 6, Y + th - 8); }
        }
      } finally { close(v); }
      out.push({ name: `${base(f.name)}-thumbnails.jpg`, blob: await blobOf(sheet, 'image/jpeg', 0.88), note: `${C * R} frames · ${sheet.width} × ${sheet.height}` });
    }
    return { files: out };
  },
};

const toGif: FileTool = {
  accept: VIDEO, hint: VHINT, manual: true, args: [['Start (seconds)', '0', 'number'], ['Length (seconds)', '4', 'number'], ['Frames per second', '12', 'range:2:30'], ['Width', '480', 'number']],
  run: async (files, o) => {
    const f = files[0], v = await openVideo(f), { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    const s0 = Math.max(0, num(o.args[0], 0)), dur = Math.min(Math.max(0.1, num(o.args[1], 4)), 30, v.duration - s0), fps = Math.min(30, Math.max(1, num(o.args[2], 12)));
    if (dur <= 0) { close(v); throw new Error(`The video is only ${fmtTime(v.duration)} long.`); }
    const W = Math.min(v.videoWidth, Math.max(16, Math.round(num(o.args[3], 480)))), H = Math.max(1, Math.round((W * v.videoHeight) / v.videoWidth)), gif = GIFEncoder(), n = Math.max(1, Math.round(dur * fps));
    try {
      for (let i = 0; i < n; i++) {
        await seek(v, s0 + i / fps);
        const data = frameOf(v, W, H).getContext('2d')!.getImageData(0, 0, W, H).data, pal = quantize(data, 256);
        gif.writeFrame(applyPalette(data, pal), W, H, { palette: pal, delay: Math.round(1000 / fps) });
      }
    } finally { close(v); }
    gif.finish();
    return { files: [{ name: `${base(f.name)}.gif`, blob: new Blob([gif.bytes() as BlobPart], { type: 'image/gif' }), note: `${W} × ${H} · ${n} frames · ${dur.toFixed(1)} s at ${fps} fps` }] };
  },
};

const extractAudio: FileTool = {
  accept: VIDEO, multiple: true, hint: 'Videos whose sound you want (MP4, WebM, MOV)',
  run: async (files) => {
    const out: FileOut[] = [];
    for (const f of files) {
      const a = await decode(f).catch(() => { throw new Error(`${f.name}: no sound this browser can decode. The video may have no audio track.`); });
      out.push(wavOut(a, base(f.name)));
    }
    return { files: out };
  },
};

/**
 * Re-encode a video by playing it into a canvas and recording that with MediaRecorder: trim, crop, scale, rotate,
 * flip, speed, mute and bitrate all fall out of one draw loop.
 * shortcut: runs in real time (a 2-minute clip takes 2 minutes ÷ speed) and the tab must stay visible; move to
 * ffmpeg.wasm if people need faster-than-real-time or exact codec control.
 */
export interface Recode { start?: number; end?: number; crop?: [number, number, number, number]; width?: number; turn?: 0 | 90 | 180 | 270; flipX?: boolean; flipY?: boolean; speed?: number; audio?: boolean; bitrate?: number; want?: 'webm' | 'mp4' }
export function pickMime(want: 'webm' | 'mp4' = 'webm', audio = true): string {
  const list = want === 'mp4' ? ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'] : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  const m = list.find((x) => MediaRecorder.isTypeSupported(audio ? x : x.replace(/,(opus|mp4a)/, '')));
  if (!m) throw new Error('This browser cannot record video. Try a recent Chrome, Edge, Firefox or Safari.');
  return audio ? m : m.replace(/,(opus|mp4a)/, '');
}
async function recode(f: File, r: Recode): Promise<FileOut> {
  if (typeof MediaRecorder === 'undefined') throw new Error('This browser cannot record video.');
  const v = await openVideo(f); v.muted = false; v.volume = 1;
  const d = v.duration, s0 = Math.max(0, r.start ?? 0), s1 = Math.min(d, r.end ?? d), speed = r.speed ?? 1;
  if (s1 - s0 < 0.05) { close(v); throw new Error(`Nothing to keep: the video is ${fmtTime(d)} long.`); }
  const [cx, cy, cw, ch] = r.crop ?? [0, 0, v.videoWidth, v.videoHeight];
  const k = r.width ? r.width / cw : 1, ow = Math.max(2, Math.round((cw * k) / 2) * 2), oh = Math.max(2, Math.round((ch * k) / 2) * 2), side = r.turn === 90 || r.turn === 270;
  const c = document.createElement('canvas'); c.width = side ? oh : ow; c.height = side ? ow : oh;
  const x = c.getContext('2d')!, stream = c.captureStream(30);
  let ac: AudioContext | null = null;
  if (r.audio !== false) {
    try { // route the sound into the recording only, not the speakers
      ac = new AudioContext(); const src = ac.createMediaElementSource(v), dst = ac.createMediaStreamDestination(); src.connect(dst);
      dst.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch { /* no sound track: record video only */ }
  }
  const mime = pickMime(r.want, stream.getAudioTracks().length > 0), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: r.bitrate ?? 5e6 }), chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const draw = () => {
    x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(((r.turn ?? 0) * Math.PI) / 180); x.scale(r.flipX ? -1 : 1, r.flipY ? -1 : 1);
    x.drawImage(v, cx, cy, cw, ch, -ow / 2, -oh / 2, ow, oh); x.restore();
  };
  await seek(v, s0); draw();
  v.playbackRate = speed;
  const done = new Promise<void>((ok) => (rec.onstop = () => ok()));
  rec.start(1000);
  await v.play();
  await new Promise<void>((ok) => {
    v.onended = () => ok(); // no frame callback comes after the last frame
    const tick = () => { draw(); if (v.currentTime >= s1 || v.ended) ok(); else if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick); };
    tick();
  });
  v.pause(); rec.stop(); await done; ac?.close(); close(v);
  const type = mime.split(';')[0], blob = new Blob(chunks, { type });
  return { name: `${base(f.name)}-edited.${type === 'video/mp4' ? 'mp4' : 'webm'}`, blob, note: `${c.width} × ${c.height} · ${fmtTime((s1 - s0) / speed)} · ${type === 'video/mp4' ? 'MP4' : 'WebM'}` };
}
const RT = 'Plays the video through once to re-encode it, so a long clip takes a while';
const vtool = (args: Arg[], make: (o: Opts, v: { w: number; h: number; d: number }) => Recode, tag: string): FileTool => ({
  accept: VIDEO, hint: `${VHINT} · ${RT}`, manual: true, args,
  run: async (files, o) => {
    const v = await openVideo(files[0]), dims = { w: v.videoWidth, h: v.videoHeight, d: v.duration }; close(v);
    const out = await recode(files[0], make(o, dims));
    return { files: [{ ...out, name: out.name.replace('-edited', tag) }] };
  },
});
const clock = (s: string, d: number) => { if (!s.trim()) return d; const p = s.split(':').map(Number); if (p.some(isNaN)) throw new Error(`"${s}" is not a time. Write seconds (12.5) or minutes and seconds (1:05).`); return p.reduce((x, y) => x * 60 + y, 0); };
const vTrim = vtool([['Start (seconds or m:ss)', '0', 'text'], ['End (empty = to the end)', '', 'text']], (o, v) => {
  const a = clock(o.args[0], 0), b = clock(o.args[1], v.d); if (b <= a) throw new Error('The end must come after the start.'); return { start: a, end: b };
}, '-trimmed');
const ASPECTS: Record<string, number> = { 'Square 1:1': 1, 'Portrait 9:16': 9 / 16, 'Landscape 16:9': 16 / 9, 'Classic 4:3': 4 / 3, 'Portrait 4:5': 4 / 5 };
const vCrop = vtool([['Shape', 'Square 1:1', `select:${Object.keys(ASPECTS).join('|')}|Custom`], ['Custom x, y, width, height (px)', '', 'text']], (o, v) => {
  if (o.args[0] === 'Custom') {
    const n = o.args[1].split(/[,\s]+/).map(Number);
    if (n.length !== 4 || n.some((z) => !Number.isFinite(z) || z < 0) || n[2] < 2 || n[3] < 2 || n[0] + n[2] > v.w || n[1] + n[3] > v.h) throw new Error(`Write four numbers inside the ${v.w} × ${v.h} frame, such as 0, 0, ${Math.round(v.w / 2)}, ${Math.round(v.h / 2)}.`);
    return { crop: n as [number, number, number, number] };
  }
  const r = ASPECTS[o.args[0]], w = Math.min(v.w, v.h * r), h = w / r; // the largest centered box of that shape
  return { crop: [(v.w - w) / 2, (v.h - h) / 2, w, h] };
}, '-cropped');
const vResize = vtool([['Width (px; height follows)', '1280', 'number']], (o) => ({ width: Math.max(16, Math.round(num(o.args[0], 1280))) }), '-resized');
const vCompress = vtool([['Quality', 'Medium (2.5 Mbps)', 'select:Small (1 Mbps)|Medium (2.5 Mbps)|High (5 Mbps)'], ['Max width (px)', '1280', 'number']], (o, v) => ({
  bitrate: num(o.args[0].match(/[\d.]+/)?.[0], 2.5) * 1e6, width: Math.min(v.w, Math.max(16, num(o.args[1], 1280))),
}), '-compressed');
const vMute = vtool([], () => ({ audio: false }), '-muted');
const vRotate = vtool([['Turn', '90° clockwise', 'select:90° clockwise|180°|90° counter-clockwise|Flip horizontal|Flip vertical']], (o) => {
  const t = o.args[0]; return t === 'Flip horizontal' ? { flipX: true } : t === 'Flip vertical' ? { flipY: true } : { turn: t === '180°' ? 180 : t.includes('counter') ? 270 : 90 };
}, '-rotated');
const vSpeed = vtool([['Speed', '2', 'range:0.25:4:0.25']], (o) => ({ speed: num(o.args[0], 2) }), '-speed');
const vConvert = vtool([['Format', 'MP4', 'select:MP4|WebM']], (o) => ({ want: o.args[0] === 'MP4' ? 'mp4' : 'webm' }), '-converted');

export const TOOLS: Record<string, FileTool> = {
  'audio-trimmer': trimmer,
  'audio-volume': volume,
  'audio-fade': fader,
  'audio-speed': speed,
  'audio-tempo': tempo,
  'audio-pitch': shift,
  'reverse-audio': rev,
  'normalize-audio': norm,
  'remove-silence': silence,
  'stereo-to-mono': stereo,
  'audio-converter': converter,
  'audio-joiner': joiner,
  'audio-inspector': inspector,
  'audio-waveform': waveTool,
  'audio-spectrogram': specTool,
  'tone-generator': toneGen,
  'noise-generator': noiseGen,
  'frequency-sweep': sweepGen,
  'binaural-beats': binauralGen,
  'dtmf-generator': dtmfGen,
  'video-inspector': videoInspector,
  'video-frames': frames,
  'video-thumbnails': thumbs,
  'video-to-gif': toGif,
  'extract-audio': extractAudio,
  'video-trim': vTrim,
  'video-crop': vCrop,
  'video-resize': vResize,
  'video-compress': vCompress,
  'mute-video': vMute,
  'video-rotate': vRotate,
  'video-speed': vSpeed,
  'video-converter': vConvert,
};
