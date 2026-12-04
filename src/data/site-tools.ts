// The home catalogue, its filter and the ⌘K palette. Copy matches the impeccable design, so it is kept apart from tools.registry.ts.
export interface SiteTool { name: string; desc: string; href: string; group: string; hay: string }

type Row = [name: string, desc: string, href: string, keywords: string];
export const TOOL_GROUPS: [id: string, label: string, tools: Row[]][] = [
  ['formatters', 'Formatters', [
    ['JSON Formatter', 'Pretty-print, validate and minify JSON.', '/tools/json-formatter', 'json pretty validate minify'],
    ['XML Formatter', 'Indent and validate XML documents.', '/tools/xml-formatter', 'xml'],
    ['YAML Formatter', 'Clean up indentation and check YAML syntax.', '/tools/yaml-formatter', 'yaml yml'],
    ['SQL Formatter', 'Readable queries with consistent keyword casing.', '/tools/sql-formatter', 'sql query'],
    ['HTML Formatter', 'Indent markup for review and diffs.', '/tools/html-formatter', 'html markup'],
    ['JSON5 Formatter', 'Format JSON5, comments and trailing commas included.', '/tools/json5-formatter', 'json5']]],
  ['converters', 'Converters', [
    ['JSON → SQL', 'Generate SQL from JSON data.', '/tools/json-to-sql', 'json sql convert insert'],
    ['JSON → CSV', 'Flatten JSON arrays into CSV.', '/tools/json-to-csv', 'json csv convert spreadsheet'],
    ['JSON → YAML', 'Convert JSON to YAML.', '/tools/json-to-yaml', 'json yaml convert'],
    ['YAML → JSON', 'Convert YAML to JSON.', '/tools/yaml-to-json', 'yaml json convert yml'],
    ['CSV → JSON', 'Turn CSV rows into JSON objects.', '/tools/csv-to-json', 'csv json convert'],
    ['Markdown → HTML', 'Render Markdown to HTML.', '/tools/md-to-html', 'markdown md html'],
    ['Base64 → Image', 'Preview and save images from Base64.', '/tools/base64-to-image', 'base64 image png decode'],
    ['Unit Converter', 'Convert between common units.', '/tools/unit-converter', 'units convert bytes']]],
  ['data', 'Data & security', [
    ['Schema Generator', 'Fill a JSON shape with realistic data.', '/tools/schema-generator', 'json schema mock placeholder'],
    ['Mock Data Generator', 'Fake records for tests and demos.', '/tools/mock-data-generator', 'mock fake data test'],
    ['UUID / GUID Generator', 'Generate UUIDs and GUIDs.', '/tools/uuid-generator', 'uuid guid id'],
    ['Password Generator', 'Strong random passwords.', '/tools/password-generator', 'password random secret'],
    ['Base64 Encoder', 'Encode and decode Base64 text.', '/tools/base64-generator', 'base64 encode decode'],
    ['SHA-256 Hash', 'Hash text with SHA-256.', '/tools/hash-generator', 'sha256 sha hash checksum']]],
  ['development', 'Development', [
    ['Diff Checker', 'Compare two texts and see what changed.', '/tools/diffchecker', 'diff compare text']]],
];

export const SITE_TOOLS: SiteTool[] = TOOL_GROUPS.flatMap(([, group, list]) =>
  list.map(([name, desc, href, kw]) => ({ name, desc, href, group, hay: `${name} ${kw} ${desc}`.toLowerCase() })));

export const matchTool = (t: SiteTool, q: string) =>
  q.toLowerCase().split(/\s+/).filter(Boolean).every(w => t.hay.includes(w.replace(/[→>-]/g, '')));

export const ISSUES_URL = 'https://github.com/shubhamvyas26/devswifttools-next/issues/new';
