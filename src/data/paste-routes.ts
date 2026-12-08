import { accepts } from '../lib/tools/handoff.ts';
/**
 * What the landing paste box suggests for what was pasted or dropped: each kind lists tool slugs, best first.
 * The self-check (micro.check.ts) asserts every slug is in the catalogue.
 */
export type Kind =
  | 'popular' | 'json' | 'yaml' | 'xml' | 'html' | 'sql' | 'csv' | 'md' | 'b64' | 'b64img' | 'text'
  | 'jwt' | 'url' | 'timestamp' | 'date' | 'uuid' | 'color'
  | 'excel' | 'pdf' | 'image' | 'svg' | 'audio' | 'video' | 'archive' | 'font' | 'file';

export const KIND_LABEL: Record<Kind, string> = {
  popular: 'Most used', json: 'JSON', yaml: 'YAML', xml: 'XML', html: 'HTML', sql: 'SQL', csv: 'CSV', md: 'Markdown', b64: 'Base64',
  b64img: 'Base64 images', text: 'text', jwt: 'JWTs', url: 'URLs', timestamp: 'timestamps', date: 'dates', uuid: 'UUIDs', color: 'colors',
  excel: 'Excel', pdf: 'PDF', image: 'images', svg: 'SVG', audio: 'audio', video: 'video', archive: 'archives', font: 'fonts', file: 'any file',
};

export const ROUTES: Record<Kind, string[]> = {
  popular: ['json-formatter', 'pdf-merge', 'image-compress', 'diffchecker', 'base64-generator', 'jwt-decoder', 'pdf-compress', 'uuid-generator', 'timestamp-converter', 'word-counter', 'qr-generator', 'password-generator'],
  json: ['json-formatter', 'json-validator', 'json-to-yaml', 'json-to-csv', 'json-to-typescript', 'json-sort-keys', 'json-to-sql', 'json-diff', 'json-minifier'],
  yaml: ['yaml-to-json', 'yaml-formatter', 'json-to-yaml'],
  xml: ['xml-formatter', 'xml-validator'],
  html: ['html-formatter', 'html-to-markdown', 'html-to-pdf'],
  sql: ['sql-formatter'],
  csv: ['csv-to-json', 'csv-studio', 'csv-validator', 'csv-formatter', 'csv-analyzer', 'csv-cleaner', 'csv-chart', 'csv-to-sql', 'csv-duplicates', 'csv-sort-filter'],
  md: ['md-to-html', 'markdown-editor', 'markdown-preview', 'markdown-toc', 'markdown-formatter', 'markdown-to-pdf'],
  b64: ['base64-decode', 'base64-generator'],
  b64img: ['base64-to-image', 'image-to-base64'],
  text: ['word-counter', 'case-converter', 'text-diff', 'text-cleaner', 'remove-duplicate-lines', 'sort-lines', 'slug-generator', 'hash-generator', 'text-to-pdf', 'fancy-text-generator'],
  jwt: ['jwt-decoder', 'jwt-generator'],
  url: ['url-parser', 'url-decoder', 'url-cleaner', 'url-encoder', 'qr-generator'],
  timestamp: ['timestamp-converter', 'unix-timestamp', 'iso-8601-formatter', 'relative-time', 'timezone-converter', 'date-difference', 'add-days'],
  date: ['timestamp-converter', 'iso-8601-formatter', 'relative-time', 'date-difference', 'add-days', 'week-number', 'working-days', 'timezone-converter', 'unix-timestamp', 'world-clock'],
  uuid: ['uuid-generator'],
  color: ['color-converter', 'palette-generator'],
  excel: ['excel-viewer', 'excel-to-csv', 'excel-to-json', 'excel-to-sql', 'csv-studio', 'csv-analyzer', 'csv-cleaner', 'csv-sort-filter', 'csv-chart'],
  pdf: ['pdf-merge', 'pdf-compress', 'pdf-split', 'pdf-to-images', 'pdf-viewer', 'pdf-editor', 'pdf-sign', 'pdf-protect', 'pdf-rotate', 'pdf-to-text', 'pdf-page-numbers', 'pdf-watermark'],
  image: ['image-compress', 'image-convert', 'image-resize', 'image-crop', 'remove-background', 'exif-remover', 'images-to-pdf', 'image-to-base64', 'image-watermark', 'image-metadata'],
  svg: ['svg-optimizer', 'svg-to-png', 'svg-inspector'],
  audio: ['audio-trimmer', 'audio-converter', 'normalize-audio', 'audio-volume', 'audio-speed', 'audio-inspector', 'audio-waveform'],
  video: ['video-trim', 'video-compress', 'video-to-gif', 'extract-audio', 'video-converter', 'video-resize', 'video-thumbnails', 'video-inspector'],
  archive: ['zip-browser', 'zip-tool', 'file-hash'],
  font: ['font-inspector'],
  file: ['file-hash', 'file-inspector', 'hex-viewer', 'encrypt-file', 'zip-create'],
};

/** Which kind a dropped or chosen file is, from its MIME type and then its extension. */
export function fileKind(f: { name: string; type: string }): Kind {
  const ext = f.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '', t = f.type;
  if (t === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (t === 'image/svg+xml' || ext === 'svg') return 'svg';
  if (/^(xlsx|xlsm|xls|ods)$/.test(ext) || /spreadsheet|ms-excel/.test(t)) return 'excel';
  if (/^(csv|tsv|tab)$/.test(ext) || /^text\/(csv|tab-separated-values)$/.test(t)) return 'csv';
  if (t.startsWith('image/') || /^(png|jpe?g|webp|gif|avif|bmp|heic|ico|tiff?)$/.test(ext)) return 'image';
  if (t.startsWith('audio/') || /^(mp3|wav|m4a|aac|ogg|oga|flac|opus)$/.test(ext)) return 'audio';
  if (t.startsWith('video/') || /^(mp4|webm|mov|mkv|m4v|avi)$/.test(ext)) return 'video';
  if (/^(zip|tar|gz|tgz|7z|rar)$/.test(ext) || /zip|tar|gzip/.test(t)) return 'archive';
  if (/^(ttf|otf|woff2?)$/.test(ext) || t.startsWith('font/')) return 'font';
  return 'file';
}

/** Text files are read into the paste box instead, where the text detector takes over. */
export const isTextFile = (f: { name: string; type: string }) =>
  /\.(json|json5|ya?ml|xml|html?|sql|csv|tsv|md|markdown|txt|log|env|ini|toml)$/i.test(f.name) || (f.type.startsWith('text/') && !/\.svg$/i.test(f.name)) || f.type === 'application/json';

/** Narrower kinds hiding inside plain text: a token, a link, an epoch time, an id, a color. */
export function textKind(raw: string): Kind | null {
  const s = raw.trim();
  if (/^eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]*$/.test(s)) return 'jwt';
  if (/^https?:\/\/\S+$/i.test(s)) return 'url';
  if (/^\d{10}(\d{3})?$/.test(s)) return 'timestamp';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return 'uuid';
  if (/^(#[0-9a-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\))$/i.test(s)) return 'color';
  return null;
}

/**
 * Slugs of the tools that open these files: the hand-picked list for the kind first, then every other tool whose
 * accept takes all of them. `index` is FILE_ACCEPT, passed in from the server so the page doesn't load the registry.
 */
export function opensWith(files: { name: string; type: string }[], kind: Kind, index: [string, string][]): string[] {
  const ok = (accept: string) => files.every((f) => accepts(accept, f));
  const own = new Map(index);
  const picked = (ROUTES[kind] ?? []).filter((s) => !own.has(s) || ok(own.get(s)!));
  return [...new Set([...picked, ...index.filter(([, a]) => a && ok(a)).map(([s]) => s)])];
}
