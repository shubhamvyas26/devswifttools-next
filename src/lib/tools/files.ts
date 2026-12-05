/**
 * File tools: hex view, checksums, type detection, encryption, ZIP, folder sizes, renaming, duplicates, compare.
 * Files are read with File.arrayBuffer() in this tab; nothing is uploaded. The byte logic is exported and tested in Node.
 */
import type { FileOut, FileTool, Opts } from './types.ts';
import { concat, fmtBytes } from './pixels.ts';

const num = (s: string | undefined, d: number) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : d; };
const bytesOf = async (f: File) => new Uint8Array(await f.arrayBuffer());
const pathOf = (f: File) => f.webkitRelativePath || f.name;
const buf = (u: Uint8Array) => u as Uint8Array<ArrayBuffer>;
const ANY = '*/*';
const hex = (b: Uint8Array | number[]) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

// ---------- hex ----------
export function hexdump(b: Uint8Array, start = 0): string {
  const out: string[] = [];
  for (let i = 0; i < b.length; i += 16) {
    const row = b.subarray(i, i + 16), h = Array.from(row, (x) => x.toString(16).padStart(2, '0'));
    const left = h.slice(0, 8).join(' '), right = h.slice(8).join(' ');
    out.push(`${(start + i).toString(16).padStart(8, '0')}  ${left.padEnd(23)}  ${right.padEnd(23)}  |${Array.from(row, (x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '.')).join('')}|`);
  }
  return out.join('\n');
}
const SPAN: Record<string, number> = { '4 KB': 4096, '16 KB': 16384, '64 KB': 65536, '256 KB': 262144 };
const hexView: FileTool = {
  accept: ANY, hint: 'Any file',
  args: [['Start offset (decimal or 0x hex)', '0', 'text'], ['Show', '4 KB', `select:${Object.keys(SPAN).join('|')}`]],
  run: async (files, o) => {
    const f = files[0], s = o.args[0].trim(), start = /^0x/i.test(s) ? parseInt(s, 16) : Math.floor(num(s, 0));
    if (!Number.isFinite(start) || start < 0) throw new Error('The offset must be a positive number, like 512 or 0x200.');
    if (start >= f.size && f.size) throw new Error(`The file is only ${f.size.toLocaleString()} bytes long.`);
    const len = SPAN[o.args[1]] ?? 4096, b = new Uint8Array(await f.slice(start, start + len).arrayBuffer());
    const more = start + len < f.size ? `\n… ${(f.size - start - len).toLocaleString()} more bytes. Raise the offset to keep reading.` : '';
    return { text: `${f.name} · ${f.size.toLocaleString()} bytes · showing 0x${start.toString(16)}–0x${(start + b.length).toString(16)}\n\n${hexdump(b, start)}${more}` };
  },
};

// ---------- checksums ----------
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** Minimal RGBA → PNG encoder (lossless, no canvas needed): zlib via the built-in CompressionStream, so Node can test it. */
export async function png(w: number, h: number, rgba: Uint8Array): Promise<Uint8Array> {
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  const z = new Uint8Array(await new Response(new Blob([raw as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const be = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const chunk = (type: string, data: Uint8Array) => {
    const td = new Uint8Array(4 + data.length); td.set([...type].map((c) => c.charCodeAt(0))); td.set(data, 4);
    return [new Uint8Array(be(data.length)), td, new Uint8Array(be(parseInt(crc32(td), 16)))];
  };
  return concat([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), ...chunk('IHDR', new Uint8Array([...be(w), ...be(h), 8, 6, 0, 0, 0])), ...chunk('IDAT', z), ...chunk('IEND', new Uint8Array())]);
}

export function crc32(b: Uint8Array): string {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}
/** MD5 (RFC 1321). Broken for security, still the most common download checksum, and WebCrypto doesn't offer it. */
const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const MD5_K = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
export function md5(b: Uint8Array): string {
  const n = (((b.length + 8) >>> 6) + 1) * 16, w = new Int32Array(n);
  for (let i = 0; i < b.length; i++) w[i >> 2] |= b[i] << ((i % 4) * 8);
  w[b.length >> 2] |= 0x80 << ((b.length % 4) * 8);
  w[n - 2] = (b.length * 8) | 0; w[n - 1] = Math.floor(b.length / 0x20000000);
  let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
  for (let j = 0; j < n; j += 16) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4;
      let F: number, g: number;
      if (r === 0) { F = (B & C) | (~B & D); g = i; } else if (r === 1) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; } else if (r === 2) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const s = MD5_S[r * 4 + (i % 4)], t = (A + F + MD5_K[i] + w[j + g]) | 0;
      A = D; D = C; C = B; B = (B + ((t << s) | (t >>> (32 - s)))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  return [a0, b0, c0, d0].map((v) => hex([v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255])).join('');
}
const sha = async (alg: string, b: Uint8Array) => hex(new Uint8Array(await crypto.subtle.digest(alg, buf(b))));
export async function hashes(b: Uint8Array): Promise<[string, string][]> {
  return [['MD5', md5(b)], ['SHA-1', await sha('SHA-1', b)], ['SHA-256', await sha('SHA-256', b)], ['SHA-384', await sha('SHA-384', b)], ['SHA-512', await sha('SHA-512', b)], ['CRC32', crc32(b)]];
}
const fileHash: FileTool = {
  accept: ANY, multiple: true, hint: 'Any files (read fully into memory, so keep each under ~1 GB)',
  args: [['Compare with (optional)', '', 'text']],
  run: async (files, o) => {
    const want = o.args[0].trim().toLowerCase().replace(/^[a-z0-9-]+[:=]\s*/, '').replace(/\s+/g, '');
    const blocks: string[] = [];
    for (const f of files) {
      const hs = await hashes(await bytesOf(f)), hit = want && hs.find(([, v]) => v === want);
      blocks.push([`${f.name} (${fmtBytes(f.size)})`, ...hs.map(([k, v]) => `  ${k.padEnd(8)} ${v}`), want ? (hit ? `  ✓ Matches the ${hit[0]} you pasted.` : '  ✗ No checksum matches what you pasted.') : ''].filter(Boolean).join('\n'));
    }
    return { text: blocks.join('\n\n') };
  },
};

// ---------- type detection ----------
type Sig = [desc: string, ext: string, mime: string, hexSig: string, offset?: number];
const SIGS: Sig[] = [
  ['PNG image', 'png', 'image/png', '89504e470d0a1a0a'], ['JPEG image', 'jpg', 'image/jpeg', 'ffd8ff'], ['GIF image', 'gif', 'image/gif', '47494638'],
  ['WebP image', 'webp', 'image/webp', '52494646????????57454250'], ['WAV audio', 'wav', 'audio/wav', '52494646????????57415645'], ['AVI video', 'avi', 'video/x-msvideo', '52494646????????41564920'],
  ['BMP image', 'bmp', 'image/bmp', '424d'], ['TIFF image', 'tif', 'image/tiff', '49492a00'], ['TIFF image', 'tif', 'image/tiff', '4d4d002a'], ['Icon', 'ico', 'image/x-icon', '00000100'],
  ['Photoshop document', 'psd', 'image/vnd.adobe.photoshop', '38425053'], ['PDF document', 'pdf', 'application/pdf', '25504446'],
  ['ZIP archive (also DOCX, XLSX, PPTX, JAR, APK, EPUB)', 'zip', 'application/zip', '504b0304'], ['ZIP archive (empty)', 'zip', 'application/zip', '504b0506'],
  ['GZIP archive', 'gz', 'application/gzip', '1f8b'], ['BZIP2 archive', 'bz2', 'application/x-bzip2', '425a68'], ['7-Zip archive', '7z', 'application/x-7z-compressed', '377abcaf271c'],
  ['RAR archive', 'rar', 'application/vnd.rar', '526172211a07'], ['XZ archive', 'xz', 'application/x-xz', 'fd377a585a00'], ['Zstandard archive', 'zst', 'application/zstd', '28b52ffd'],
  ['TAR archive', 'tar', 'application/x-tar', '7573746172', 257],
  ['Windows executable or DLL', 'exe', 'application/vnd.microsoft.portable-executable', '4d5a'], ['ELF executable (Linux)', 'elf', 'application/x-elf', '7f454c46'],
  ['Mach-O binary (macOS)', 'macho', 'application/x-mach-binary', 'cffaedfe'], ['Mach-O binary (macOS)', 'macho', 'application/x-mach-binary', 'cefaedfe'], ['Java class or Mach-O universal binary', 'class', 'application/java-vm', 'cafebabe'],
  ['WebAssembly module', 'wasm', 'application/wasm', '0061736d'], ['SQLite database', 'sqlite', 'application/vnd.sqlite3', '53514c69746520666f726d6174203300'],
  ['MP3 audio', 'mp3', 'audio/mpeg', '494433'], ['MP3 audio', 'mp3', 'audio/mpeg', 'fffb'], ['MP3 audio', 'mp3', 'audio/mpeg', 'fff3'], ['Ogg media', 'ogg', 'audio/ogg', '4f676753'], ['FLAC audio', 'flac', 'audio/flac', '664c6143'],
  ['Matroska or WebM video', 'webm', 'video/webm', '1a45dfa3'], ['MIDI audio', 'mid', 'audio/midi', '4d546864'],
  ['WOFF font', 'woff', 'font/woff', '774f4646'], ['WOFF2 font', 'woff2', 'font/woff2', '774f4632'], ['TrueType font', 'ttf', 'font/ttf', '0001000000'], ['OpenType font', 'otf', 'font/otf', '4f54544f'],
  ['Rich Text document', 'rtf', 'application/rtf', '7b5c727466'], ['Legacy Office document (DOC, XLS, PPT, MSI)', 'doc', 'application/x-ole-storage', 'd0cf11e0a1b11ae1'],
  ['PostScript', 'ps', 'application/postscript', '25210'], ['Java KeyStore', 'jks', 'application/x-java-keystore', 'feedfeed'], ['DER certificate or key', 'der', 'application/pkix-cert', '3082'],
];
const FTYP: Record<string, [string, string, string]> = { heic: ['HEIC image', 'heic', 'image/heic'], heix: ['HEIC image', 'heic', 'image/heic'], mif1: ['HEIF image', 'heif', 'image/heif'], avif: ['AVIF image', 'avif', 'image/avif'], avis: ['AVIF image sequence', 'avif', 'image/avif'], qt: ['QuickTime video', 'mov', 'video/quicktime'], 'M4A ': ['M4A audio', 'm4a', 'audio/mp4'], 'M4V ': ['MP4 video', 'm4v', 'video/mp4'], '3gp4': ['3GP video', '3gp', 'video/3gpp'] };
const match = (b: Uint8Array, sig: string, off = 0) => { for (let i = 0; i < sig.length / 2; i++) { const h = sig.slice(i * 2, i * 2 + 2); if (h !== '??' && b[off + i] !== parseInt(h, 16)) return false; } return b.length >= off + sig.length / 2; };
/** What the bytes say the file is, ignoring its name. */
export function sniff(b: Uint8Array): { desc: string; ext: string; mime: string } {
  if (match(b, '????????66747970')) {
    const brand = String.fromCharCode(...b.subarray(8, 12)), t = FTYP[brand] ?? FTYP[brand.trim()];
    return t ? { desc: t[0], ext: t[1], mime: t[2] } : { desc: `MP4 / ISO media (brand "${brand.trim()}")`, ext: 'mp4', mime: 'video/mp4' };
  }
  for (const [desc, ext, mime, sig, off] of SIGS) if (match(b, sig, off)) return { desc, ext, mime };
  const text = asText(b.subarray(0, 8192));
  if (text === null) return { desc: 'Unknown binary data', ext: 'bin', mime: 'application/octet-stream' };
  const t = text.replace(/^﻿/, '').trimStart();
  if (/^<svg[\s>]|^<\?xml[^>]*>\s*(<!--[\s\S]*?-->\s*)*<svg/i.test(t)) return { desc: 'SVG image', ext: 'svg', mime: 'image/svg+xml' };
  if (/^<\?xml/i.test(t)) return { desc: 'XML document', ext: 'xml', mime: 'application/xml' };
  if (/^<!doctype html|^<html/i.test(t)) return { desc: 'HTML document', ext: 'html', mime: 'text/html' };
  if (/^-----BEGIN [A-Z ]+-----/.test(t)) return { desc: `PEM ${t.match(/^-----BEGIN ([A-Z ]+)-----/)![1].toLowerCase()}`, ext: 'pem', mime: 'application/x-pem-file' };
  if (/^#!/.test(t)) return { desc: `Script (${t.slice(2, t.indexOf('\n') >>> 0).trim()})`, ext: 'sh', mime: 'text/x-shellscript' };
  if (/^[[{]/.test(t)) { try { JSON.parse(text.replace(/^﻿/, '')); return { desc: 'JSON', ext: 'json', mime: 'application/json' }; } catch { /* maybe truncated or not JSON */ } }
  return { desc: 'Plain text', ext: 'txt', mime: 'text/plain' };
}
/** UTF-8 text without NUL bytes, or null for binary. A multi-byte character cut at the end is fine. */
function asText(b: Uint8Array): string | null {
  if (b.includes(0)) return null;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { try { return new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, Math.max(0, b.length - 3))); } catch { return null; } }
}
export function entropy(b: Uint8Array): number {
  if (!b.length) return 0;
  const c = new Array(256).fill(0);
  for (const x of b) c[x]++;
  const h = c.reduce((s, v) => (v ? s - (v / b.length) * Math.log2(v / b.length) : s), 0);
  return h || 0; // not -0 for a single repeated byte
}
const inspector: FileTool = {
  accept: ANY, multiple: true, hint: 'Any files',
  run: async (files) => {
    const blocks = await Promise.all(files.map(async (f) => {
      const head = new Uint8Array(await f.slice(0, 1 << 20).arrayBuffer()), t = sniff(head), ext = (f.name.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase();
      const okExt = !ext || ext === t.ext || (t.ext === 'jpg' && /^jpe?g|jfif$/.test(ext)) || (t.ext === 'tif' && ext === 'tiff') || (t.ext === 'zip' && /^(docx|xlsx|pptx|jar|apk|epub|odt|ods|xpi|ipa|aab|whl)$/.test(ext)) || (t.ext === 'txt' && !/^(png|jpe?g|gif|webp|pdf|zip|exe|dll|mp[34]|mov)$/.test(ext)) || (t.ext === 'doc' && /^(xls|ppt|msi|msg)$/.test(ext)) || (t.ext === 'mp4' && /^(m4a|m4v|mov|3gp)$/.test(ext)) || (t.ext === 'webm' && ext === 'mkv') || (t.ext === 'ogg' && /^(oga|ogv|opus)$/.test(ext)) || (t.ext === 'heic' && ext === 'heif') || (t.ext === 'der' && /^(cer|crt|p12|pfx|key)$/.test(ext));
      const text = asText(head.subarray(0, 65536)), e = entropy(head);
      const lines = [
        `${f.name}`,
        `  Detected     ${t.desc} (.${t.ext}, ${t.mime})`,
        `  Extension    .${ext || '(none)'}${okExt ? '' : `  ⚠ doesn't match the content; expected .${t.ext}`}`,
        `  Browser type ${f.type || '(unknown)'}`,
        `  Size         ${f.size.toLocaleString()} bytes (${fmtBytes(f.size)})`,
        `  Modified     ${new Date(f.lastModified).toLocaleString()}`,
        `  First bytes  ${hex(head.subarray(0, 16)).replace(/(..)/g, '$1 ').trim()}`,
        `  Entropy      ${e.toFixed(2)} bits/byte${e > 7.5 ? ' (compressed or encrypted)' : e < 5 && text !== null ? ' (text-like)' : ''}`,
      ];
      if (text !== null) {
        const crlf = (text.match(/\r\n/g) ?? []).length, lf = (text.match(/\n/g) ?? []).length - crlf;
        lines.push(`  Text         UTF-8${head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf ? ' with BOM' : ''} · line endings: ${crlf && lf ? 'mixed' : crlf ? 'CRLF (Windows)' : lf ? 'LF (Unix)' : 'single line'}`);
      }
      if (f.size <= 64 << 20) lines.push(`  SHA-256      ${await sha('SHA-256', await bytesOf(f))}`);
      return lines.join('\n');
    }));
    return { text: blocks.join('\n\n') };
  },
};

// ---------- encryption: AES-256-GCM, key from PBKDF2-SHA-256 (600k), same as the text tool ----------
// Copied from crypto.ts rather than imported: importing would pull the whole core tool chunk into this page.
const ITER = 600_000;
async function aesKey(password: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: buf(salt), iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const MAGIC = [0x44, 0x53, 0x54, 0x46, 0x01]; // "DSTF" + version 1
export async function encryptBytes(data: Uint8Array, password: string): Promise<Uint8Array> {
  if (!password) throw new Error('Enter a password.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(password, salt, ITER), buf(data)));
  return concat([Uint8Array.from(MAGIC), salt, iv, ct]);
}
export async function decryptBytes(all: Uint8Array, password: string): Promise<Uint8Array> {
  if (!password) throw new Error('Enter the password.');
  if (!MAGIC.every((v, i) => all[i] === v)) throw new Error('This file was not encrypted with this tool (it has no DSTF header).');
  if (all.length < 5 + 28 + 16) throw new Error('The encrypted file is truncated.');
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf(all.slice(21, 33)) }, await aesKey(password, all.slice(5, 21), ITER), buf(all.slice(33))));
  } catch {
    throw new Error('Wrong password, or the file was changed or damaged.');
  }
}
const encrypt: FileTool = {
  accept: ANY, multiple: true, manual: true, hint: 'Any files · encrypted with a password you choose',
  modes: ['Encrypt', 'Decrypt'],
  args: [['Password', '', 'text']],
  run: async (files, o: Opts) => {
    const pw = o.args[0], dec = o.mode === 'Decrypt';
    if (!dec && pw.length < 8) throw new Error('Use a password of at least 8 characters; a long passphrase is best.');
    const res: FileOut[] = [];
    for (const f of files) {
      const b = await bytesOf(f);
      if (dec) res.push({ name: f.name.replace(/\.dstenc$/i, '') || 'decrypted', blob: new Blob([buf(await decryptBytes(b, pw))]), note: 'decrypted' });
      else res.push({ name: `${f.name}.dstenc`, blob: new Blob([buf(await encryptBytes(b, pw))], { type: 'application/octet-stream' }), note: 'AES-256-GCM' });
    }
    return { files: res, text: dec ? undefined : 'Keep the password safe: without it the files cannot be recovered. Decrypt them here with the same password.' };
  },
};

// ---------- ZIP ----------
const MAX_UNZIP = 1 << 30;
const unzip: FileTool = {
  accept: '.zip,application/zip,application/x-zip-compressed', hint: 'A .zip file',
  run: async (files) => {
    const { unzipSync } = await import('fflate');
    let total = 0, count = 0;
    const listing: string[] = [];
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(await bytesOf(files[0]), {
        filter: (e) => {
          if (e.name.endsWith('/')) return false;
          total += e.originalSize; count++;
          // a zip bomb declares huge sizes; refuse before inflating anything
          if (total > MAX_UNZIP || count > 10000) throw new Error('The archive expands to more than 1 GB or 10,000 files, too much to open in a browser tab.');
          listing.push(`${fmtBytes(e.originalSize).padStart(10)}  ${e.originalSize ? `${Math.round((1 - e.size / e.originalSize) * 100)}%`.padStart(4) : '   -'}  ${e.name}`);
          return true;
        },
      });
    } catch (e) {
      const m = (e as Error).message;
      throw new Error(/compression|invalid|unexpected/i.test(m) ? `Can't open this ZIP: ${m}. Password-protected and ZIP64-split archives aren't supported.` : m);
    }
    const out = Object.entries(entries).map(([name, data]) => ({ name, blob: new Blob([buf(data)]) }));
    return { files: out, text: `${out.length} files · ${fmtBytes(total)} uncompressed\n\n      Size  Saved  Path\n${listing.join('\n')}` };
  },
};
const LEVEL: Record<string, 0 | 1 | 6 | 9> = { 'Store (no compression)': 0, Fast: 1, Normal: 6, Maximum: 9 };
const PRECOMPRESSED = /\.(jpe?g|png|gif|webp|avif|heic|mp[34]|m4a|mov|mkv|webm|zip|gz|7z|rar|xz|zst|woff2?|pdf|docx|xlsx|pptx)$/i;
const zipCreate: FileTool = {
  accept: ANY, multiple: true, directory: true, hint: 'Files or a whole folder',
  args: [['Archive name', 'archive', 'text'], ['Compression', 'Normal', `select:${Object.keys(LEVEL).join('|')}`]],
  run: async (files, o) => {
    const { zipSync } = await import('fflate');
    const level = LEVEL[o.args[1]] ?? 6, entries: Record<string, [Uint8Array, { level: 0 | 1 | 6 | 9; mtime: number }]> = {};
    let raw = 0;
    for (const f of files) {
      let p = pathOf(f), k = 1;
      while (p in entries) p = pathOf(f).replace(/(\.[^./]+)?$/, `-${++k}$1`);
      // already-compressed formats only get bigger and slower with deflate
      entries[p] = [await bytesOf(f), { level: PRECOMPRESSED.test(p) ? 0 : level, mtime: f.lastModified }];
      raw += f.size;
    }
    const z = zipSync(entries);
    const name = (o.args[0].trim() || 'archive').replace(/[\\/:*?"<>|]/g, '').replace(/\.zip$/i, '');
    return { files: [{ name: `${name}.zip`, blob: new Blob([z], { type: 'application/zip' }), note: `${files.length} files · ${fmtBytes(raw)} → ${fmtBytes(z.length)}` }] };
  },
};

// ---------- folders ----------
export function sizeReport(items: { path: string; size: number }[]): string {
  const total = items.reduce((s, x) => s + x.size, 0), pct = (n: number) => `${total ? ((n / total) * 100).toFixed(1) : '0'}%`.padStart(6);
  const group = (key: (p: string) => string) => {
    const m = new Map<string, [number, number]>();
    for (const x of items) { const k = key(x.path), v = m.get(k) ?? [0, 0]; v[0]++; v[1] += x.size; m.set(k, v); }
    return [...m].sort((a, b) => b[1][1] - a[1][1]);
  };
  const ext = group((p) => (p.match(/\.([^./]+)$/)?.[1].toLowerCase() ?? '(none)'));
  const dirs = group((p) => { const parts = p.split('/'); return parts.length > 2 ? parts.slice(0, 2).join('/') + '/' : parts.length === 2 ? parts[0] + '/' : '(top level)'; });
  const big = [...items].sort((a, b) => b.size - a.size).slice(0, 20);
  return [
    `${items.length.toLocaleString()} files · ${fmtBytes(total)}`, '',
    'By folder', ...dirs.slice(0, 25).map(([k, [c, s]]) => `  ${fmtBytes(s).padStart(10)} ${pct(s)}  ${String(c).padStart(6)} files  ${k}`), '',
    'By type', ...ext.slice(0, 25).map(([k, [c, s]]) => `  ${fmtBytes(s).padStart(10)} ${pct(s)}  ${String(c).padStart(6)} files  .${k}`), '',
    'Largest files', ...big.map((x) => `  ${fmtBytes(x.size).padStart(10)} ${pct(x.size)}  ${x.path}`),
  ].join('\n');
}
const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const sizes: FileTool = {
  accept: ANY, multiple: true, directory: true, hint: 'Choose or drop a folder (files are only measured, not read)',
  run: async (files) => {
    const items = files.map((f) => ({ path: pathOf(f), size: f.size }));
    const csv = ['path,bytes,modified', ...files.map((f) => `${csvCell(pathOf(f))},${f.size},${new Date(f.lastModified).toISOString()}`)].join('\n');
    return { text: sizeReport(items), files: [{ name: 'file-sizes.csv', blob: new Blob([csv], { type: 'text/csv' }), note: 'every file, for a spreadsheet' }] };
  },
};

const CASES: Record<string, (s: string) => string> = {
  Keep: (s) => s, lowercase: (s) => s.toLowerCase(), UPPERCASE: (s) => s.toUpperCase(),
  'kebab-case': (s) => s.trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/[^\p{L}\p{N}.-]+/gu, '').replace(/-+/g, '-'),
  snake_case: (s) => s.trim().toLowerCase().replace(/[\s-]+/g, '_').replace(/[^\p{L}\p{N}._]+/gu, '').replace(/_+/g, '_'),
};
/** pattern tokens: {name} original name without extension, {n} counter, {date} file date (YYYY-MM-DD), {ext} extension. */
export function renameOne(name: string, i: number, a: string[], modified = 0): string {
  const [pattern, start, digits, find, repl, kase] = a, dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot + 1) : '';
  const counter = String(Math.floor(num(start, 1)) + i).padStart(Math.floor(num(digits, 2)), '0');
  let s = (pattern || '{name}').replace(/\{name\}/g, stem).replace(/\{n\}/g, counter).replace(/\{ext\}/g, ext).replace(/\{date\}/g, new Date(modified).toISOString().slice(0, 10));
  if (find) s = s.split(find).join(repl ?? '');
  s = (CASES[kase] ?? CASES.Keep)(s).replace(/[\\/:*?"<>|]/g, '_');
  return ext && !/\{ext\}/.test(pattern) ? `${s}.${kase === 'UPPERCASE' ? ext.toUpperCase() : kase === 'Keep' ? ext : ext.toLowerCase()}` : s;
}
const rename: FileTool = {
  accept: ANY, multiple: true, hint: 'The files to rename, in order (use ↑ to reorder)',
  args: [['Pattern', '{name}-{n}', 'text'], ['Start at', '1', 'number'], ['Digits', '2', 'range:1:6'], ['Find', '', 'text'], ['Replace with', '', 'text'], ['Case', 'Keep', `select:${Object.keys(CASES).join('|')}`]],
  run: async (files, o) => {
    const names = files.map((f, i) => renameOne(f.name, i, o.args, f.lastModified)), seen = new Map<string, number>();
    const final = names.map((n) => { const k = seen.get(n) ?? 0; seen.set(n, k + 1); return k ? n.replace(/(\.[^.]+)?$/, `-${k + 1}$1`) : n; });
    return { files: files.map((f, i) => ({ name: final[i], blob: f })), text: files.map((f, i) => `${f.name}  →  ${final[i]}`).join('\n') + '\n\nTokens: {name} {n} {date} {ext}. "Download all" saves them renamed in one ZIP.' };
  },
};

const dupes: FileTool = {
  accept: ANY, multiple: true, directory: true, hint: 'Choose or drop a folder, or many files',
  run: async (files) => {
    const bySize = new Map<number, File[]>();
    for (const f of files) bySize.set(f.size, [...(bySize.get(f.size) ?? []), f]);
    const groups: File[][] = [];
    // only files of equal size can be equal, so most files are never read
    for (const same of bySize.values()) {
      if (same.length < 2) continue;
      const byHash = new Map<string, File[]>();
      for (const f of same) { const h = await sha('SHA-256', await bytesOf(f)); byHash.set(h, [...(byHash.get(h) ?? []), f]); }
      for (const g of byHash.values()) if (g.length > 1) groups.push(g);
    }
    if (!groups.length) return { text: `No duplicates among ${files.length.toLocaleString()} files.` };
    groups.sort((a, b) => b[0].size * (b.length - 1) - a[0].size * (a.length - 1));
    const wasted = groups.reduce((s, g) => s + g[0].size * (g.length - 1), 0);
    return { text: [`${groups.length} sets of identical files · ${fmtBytes(wasted)} could be freed by keeping one of each.`, '', ...groups.map((g, i) => [`Set ${i + 1}: ${g.length} copies × ${fmtBytes(g[0].size)}`, ...g.map((f) => `  ${pathOf(f)}`)].join('\n'))].join('\n') };
  },
};

export function compareBytes(a: Uint8Array, b: Uint8Array): { first: number; differing: number } {
  let first = -1, differing = Math.abs(a.length - b.length);
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) { if (first < 0) first = i; differing++; }
  if (first < 0 && a.length !== b.length) first = Math.min(a.length, b.length);
  return { first, differing };
}
const compare: FileTool = {
  accept: ANY, multiple: true, min: 2, hint: 'Two files',
  run: async (files) => {
    const [fa, fb] = files, a = await bytesOf(fa), b = await bytesOf(fb), [ha, hb] = [await sha('SHA-256', a), await sha('SHA-256', b)];
    const lines = [`A  ${fa.name}  ${a.length.toLocaleString()} bytes  SHA-256 ${ha}`, `B  ${fb.name}  ${b.length.toLocaleString()} bytes  SHA-256 ${hb}`, ''];
    if (ha === hb) return { text: [...lines, '✓ The files are byte-for-byte identical.'].join('\n') };
    const { first, differing } = compareBytes(a, b), from = Math.max(0, first - 16);
    lines.push(`✗ The files differ: ${differing.toLocaleString()} byte${differing === 1 ? '' : 's'}${a.length !== b.length ? ' (including the length difference)' : ''}. First difference at offset ${first.toLocaleString()} (0x${first.toString(16)}).`, '', 'A around it:', hexdump(a.subarray(from, from + 48), from), '', 'B around it:', hexdump(b.subarray(from, from + 48), from));
    const ta = a.length < 4 << 20 ? asText(a) : null, tb = b.length < 4 << 20 ? asText(b) : null;
    if (ta !== null && tb !== null) {
      const la = ta.split(/\r?\n/), lb = tb.split(/\r?\n/), i = la.findIndex((l, k) => l !== lb[k]), line = i < 0 ? Math.min(la.length, lb.length) : i;
      lines.push('', `Both are text: ${la.length} vs ${lb.length} lines. The first different line is line ${line + 1}:`, `  A: ${la[line] ?? '(end of file)'}`, `  B: ${lb[line] ?? '(end of file)'}`, 'For a full line-by-line diff, paste both into the Diff Checker.');
    }
    return { text: lines.join('\n') };
  },
};

export const TOOLS: Record<string, FileTool> = {
  'hex-viewer': hexView,
  'file-hash': fileHash,
  'file-inspector': inspector, 'file-type-detector': inspector,
  'encrypt-file': encrypt, 'decrypt-file': { ...encrypt, modes: ['Decrypt', 'Encrypt'] },
  'zip-tool': unzip, 'zip-browser': unzip,
  'zip-create': zipCreate,
  'file-size-analyzer': sizes, 'folder-inspector': sizes,
  'batch-rename': rename,
  'duplicate-files': dupes,
  'file-compare': compare,
};
