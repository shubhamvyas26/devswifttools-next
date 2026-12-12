import { accepts } from '../lib/tools/handoff.ts';
/**
 * What the landing paste box suggests for what was pasted or dropped: each kind lists tool slugs, best first.
 * The self-check (micro.check.ts) asserts every slug is in the catalogue.
 */
export type Kind =
  | 'popular' | 'json' | 'yaml' | 'xml' | 'html' | 'sql' | 'csv' | 'md' | 'b64' | 'b64img' | 'text'
  | 'jwt' | 'url' | 'timestamp' | 'date' | 'uuid' | 'color'
  | 'tsv' | 'toml' | 'ini' | 'jsonl' | 'css' | 'js' | 'code' | 'math'
  | 'excel' | 'pdf' | 'image' | 'heic' | 'svg' | 'audio' | 'video' | 'archive' | 'doc' | 'font' | 'file';

export const KIND_LABEL: Record<Kind, string> = {
  popular: 'Most used', json: 'JSON', yaml: 'YAML', xml: 'XML', html: 'HTML', sql: 'SQL', csv: 'CSV', md: 'Markdown', b64: 'Base64',
  b64img: 'Base64 images', text: 'text', jwt: 'JWTs', url: 'URLs', timestamp: 'timestamps', date: 'dates', uuid: 'UUIDs', color: 'colors',
  tsv: 'TSV', toml: 'TOML', ini: 'INI and .env', jsonl: 'JSON Lines', css: 'CSS', js: 'JavaScript', code: 'source code', math: 'math',
  excel: 'Excel', pdf: 'PDF', image: 'images', heic: 'HEIC photos', svg: 'SVG', audio: 'audio', video: 'video', archive: 'archives', doc: 'documents', font: 'fonts', file: 'any file',
};

export const ROUTES: Record<Kind, string[]> = {
  popular: ['json-formatter', 'pdf-merge', 'image-compress', 'diffchecker', 'base64-generator', 'jwt-decoder', 'pdf-compress', 'uuid-generator', 'timestamp-converter', 'word-counter', 'qr-generator', 'password-generator'],
  json: ['json-formatter', 'json-validator', 'json-to-yaml', 'json-to-csv', 'json-to-typescript', 'json-sort-keys', 'json-to-sql', 'json-diff', 'json-minifier'],
  yaml: ['yaml-to-json', 'yaml-formatter', 'json-to-yaml'],
  xml: ['xml-formatter', 'xml-validator'],
  html: ['html-formatter', 'html-to-markdown', 'html-to-pdf'],
  sql: ['sql-formatter'],
  csv: ['csv-studio', 'csv-to-json', 'csv-validator', 'csv-formatter', 'csv-analyzer', 'csv-cleaner', 'csv-chart', 'csv-to-sql', 'csv-duplicates', 'csv-sort-filter'],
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
  tsv: ['tsv-to-csv', 'csv-to-json', 'markdown-table-generator', 'remove-duplicate-lines', 'sort-lines', 'text-diff'],
  toml: ['toml-converter', 'text-diff'],
  ini: ['ini-converter', 'toml-converter', 'text-diff'],
  jsonl: ['jsonl-converter', 'text-diff', 'remove-duplicate-lines'],
  css: ['css-formatter', 'css-minifier', 'css-playground', 'code-to-image', 'text-diff'],
  js: ['javascript-playground', 'code-to-image', 'text-diff', 'hash-generator'],
  math: ['math-evaluator', 'scientific-calculator', 'scientific-calculator-pro', 'percentage-calculator', 'fraction-calculator', 'exponent-calculator'],
  code: ['code-to-image', 'text-diff', 'word-counter', 'hash-generator', 'base64-generator'],
  excel: ['excel-viewer', 'excel-to-csv', 'excel-to-json', 'excel-to-sql', 'csv-analyzer', 'csv-cleaner', 'csv-sort-filter', 'csv-chart'],
  pdf: ['pdf-studio', 'pdf-merge', 'pdf-compress', 'pdf-split', 'pdf-to-images', 'pdf-viewer', 'pdf-editor', 'pdf-sign', 'pdf-protect', 'pdf-rotate', 'pdf-to-text', 'pdf-page-numbers', 'pdf-watermark'],
  image: ['image-compress', 'image-convert', 'image-resize', 'image-crop', 'remove-background', 'exif-remover', 'images-to-pdf', 'image-to-base64', 'image-watermark', 'image-metadata'],
  svg: ['svg-optimizer', 'svg-to-png', 'svg-inspector'],
  audio: ['audio-trimmer', 'audio-converter', 'normalize-audio', 'audio-volume', 'audio-speed', 'audio-inspector', 'audio-waveform'],
  video: ['video-trim', 'video-compress', 'video-to-gif', 'extract-audio', 'video-converter', 'video-resize', 'video-thumbnails', 'video-inspector'],
  heic: ['heic-to-jpg', 'heic-to-png', 'exif-remover', 'image-metadata'],
  archive: ['zip-browser', 'zip-tool', 'file-hash'],
  doc: ['document-to-text', 'file-inspector', 'file-hash'],
  font: ['file-inspector', 'file-hash', 'hex-viewer'], // no tool opens font files yet; Font Inspector previews a family by name
  file: ['file-hash', 'file-inspector', 'hex-viewer', 'encrypt-file', 'zip-create'],
};

/** Which kind a dropped or chosen file is, from its MIME type and then its extension. */
export function fileKind(f: { name: string; type: string }): Kind {
  const ext = f.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '', t = f.type;
  if (t === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (t === 'image/svg+xml' || ext === 'svg') return 'svg';
  if (/^(xlsx|xlsm|xls|ods)$/.test(ext) || /spreadsheet|ms-excel/.test(t)) return 'excel';
  if (/^(csv|tsv|tab)$/.test(ext) || /^text\/(csv|tab-separated-values)$/.test(t)) return 'csv';
  if (/^(heic|heif)$/.test(ext) || /^image\/hei[cf]/.test(t)) return 'heic';
  if (t.startsWith('image/') || /^(png|jpe?g|webp|gif|avif|bmp|ico|tiff?)$/.test(ext)) return 'image';
  if (t.startsWith('audio/') || /^(mp3|wav|m4a|aac|ogg|oga|flac|opus|aiff?)$/.test(ext)) return 'audio';
  // before archives: .docx, .pptx and .epub are ZIPs underneath, and say so in their MIME type
  if (/^(docx|docm|dotx|pptx|pptm|ppsx|odt|odp|epub|rtf|doc|ppt)$/.test(ext) || /wordprocessing|presentation|opendocument\.(text|presentation)|epub|msword|ms-powerpoint|rtf/.test(t)) return 'doc';
  if (t.startsWith('video/') || /^(mp4|webm|mov|mkv|m4v|avi)$/.test(ext)) return 'video';
  if (/^(zip|tar|gz|tgz|bz2|7z|rar)$/.test(ext) || /zip|tar|gzip|bzip/.test(t)) return 'archive';
  if (/^(ttf|otf|woff2?)$/.test(ext) || t.startsWith('font/')) return 'font';
  return 'file';
}

// a text file's extension says what it is more reliably than sniffing its text: a .ini starts with "[" like JSON,
// a .css looks like YAML, a Python comment looks like a Markdown heading. fmt is the paste box's own format.
const CODE = 'ts|tsx|jsx|mts|cts|py|go|rs|java|kt|kts|swift|c|h|cc|cpp|hpp|cs|rb|php|pl|lua|dart|scala|r|sh|bash|zsh|ps1|bat|graphql|gql|proto|tf|hcl|vue|svelte|gradle|mk|dockerfile';
const HINTS: [RegExp, Kind, string][] = [
  [/\.(json|geojson|webmanifest)$/i, 'json', 'json'], [/\.json5$/i, 'json', 'json5'], [/\.ya?ml$/i, 'yaml', 'yaml'], [/\.(xml|xsd|xsl|plist|rss|atom)$/i, 'xml', 'xml'],
  [/\.html?$/i, 'html', 'html'], [/\.sql$/i, 'sql', 'sql'], [/\.csv$/i, 'csv', 'csv'], [/\.(md|markdown|mdx)$/i, 'md', 'md'],
  [/\.(tsv|tab)$/i, 'tsv', 'csv'], [/\.toml$/i, 'toml', 'text'], [/(^|\.)(ini|cfg|conf|properties|env)$|^\.env(\..+)?$/i, 'ini', 'text'],
  [/\.(jsonl|ndjson)$/i, 'jsonl', 'text'], [/\.(css|scss|sass|less)$/i, 'css', 'code'], [/\.(m?js|cjs)$/i, 'js', 'code'],
  [new RegExp(`\\.(${CODE})$|^(dockerfile|makefile|containerfile|jenkinsfile|gemfile|procfile|vagrantfile)$`, 'i'), 'code', 'code'],
];
const LANG: Record<string, string> = { py: 'Python', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', kts: 'Kotlin', swift: 'Swift', c: 'C', h: 'C', cc: 'C++', cpp: 'C++', hpp: 'C++', cs: 'C#', rb: 'Ruby',
  php: 'PHP', pl: 'Perl', lua: 'Lua', dart: 'Dart', scala: 'Scala', r: 'R', sh: 'Shell', bash: 'Shell', zsh: 'Shell', ps1: 'PowerShell', bat: 'Batch', graphql: 'GraphQL', gql: 'GraphQL',
  proto: 'Protocol Buffers', tf: 'Terraform', hcl: 'HCL', vue: 'Vue', svelte: 'Svelte', gradle: 'Gradle', mk: 'Makefile', ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  jsx: 'JavaScript', js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', css: 'CSS', scss: 'SCSS', sass: 'Sass', less: 'Less', dockerfile: 'Dockerfile', makefile: 'Makefile' };
/** The kind and paste-box format a text file's name implies, or null to let the text detector decide (.txt, .log). */
export function textHint(name: string): { kind: Kind; fmt: string; lang?: string } | null {
  const h = HINTS.find(([re]) => re.test(name));
  if (!h) return null;
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? name.toLowerCase();
  return h[2] === 'code' ? { kind: h[1], fmt: 'code', lang: LANG[ext] ?? 'Code' } : { kind: h[1], fmt: h[2] };
}
/** The kind of tools for a detected paste format (code by its language). */
export function kindOfFormat(fmt: string, lang?: string | null): Kind {
  if (fmt === 'json5') return 'json';
  if (fmt === 'dates') return 'date';
  if (fmt === 'code') return lang === 'JavaScript' ? 'js' : lang === 'CSS' ? 'css' : 'code';
  return fmt in ROUTES ? fmt as Kind : 'text';
}

/** Text files are read into the paste box instead, where the text detector takes over. RTF is a document, not text. */
export const isTextFile = (f: { name: string; type: string }) =>
  !/\.(rtf|svg)$/i.test(f.name) && (/\.(txt|log|text)$/i.test(f.name) || !!textHint(f.name) || f.type.startsWith('text/') || f.type === 'application/json');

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
