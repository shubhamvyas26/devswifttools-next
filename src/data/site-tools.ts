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
    ['Unit Converter', 'Convert between common units.', '/tools/unit-converter', 'units convert bytes'],
    ['JSON → TypeScript', 'Generate TypeScript interfaces from JSON.', '/tools/json-to-typescript', 'json typescript ts interface types'],
    ['Color Converter', 'HEX, RGB and HSL, with a contrast check.', '/tools/color-converter', 'color colour hex rgb hsl contrast wcag']]],
  ['data', 'Data & security', [
    ['Schema Generator', 'Fill a JSON shape with realistic data.', '/tools/schema-generator', 'json schema mock placeholder'],
    ['Mock Data Generator', 'Fake records for tests and demos.', '/tools/mock-data-generator', 'mock fake data test'],
    ['UUID / GUID Generator', 'Generate UUIDs and GUIDs.', '/tools/uuid-generator', 'uuid guid id'],
    ['Password Generator', 'Strong random passwords.', '/tools/password-generator', 'password random secret'],
    ['Base64 Encoder', 'Encode and decode Base64 text.', '/tools/base64-generator', 'base64 encode decode'],
    ['SHA-256 Hash', 'Hash text with SHA-256.', '/tools/hash-generator', 'sha256 sha hash checksum'],
    ['JWT Decoder', 'Read a token\'s header, payload and expiry.', '/tools/jwt-decoder', 'jwt token decode bearer auth claims'],
    ['URL Encoder', 'Percent-encode and decode text and URLs.', '/tools/url-encoder', 'url encode decode percent uri query']]],
  ['development', 'Development', [
    ['Diff Checker', 'Compare two texts and see what changed.', '/tools/diffchecker', 'diff compare text'],
    ['Regex Tester', 'Live matches and capture groups.', '/tools/regex-tester', 'regex regexp regular expression match test'],
    ['Timestamp Converter', 'Unix epoch to dates and back.', '/tools/timestamp-converter', 'timestamp unix epoch date time convert'],
    ['Time Zone Converter', 'UTC to any time zone and back.', '/tools/timezone-converter', 'timezone time zone utc gmt ist pst est convert dst'],
    ['Cron Expression Builder', 'Read cron schedules in plain English.', '/tools/cron-expression', 'cron crontab schedule expression'],
    ['Case Converter', 'camelCase, snake_case, kebab-case and more.', '/tools/case-converter', 'case camel snake kebab pascal convert']]],
];

export const SITE_TOOLS: SiteTool[] = TOOL_GROUPS.flatMap(([, group, list]) =>
  list.map(([name, desc, href, kw]) => ({ name, desc, href, group, hay: `${name} ${kw} ${desc}`.toLowerCase() })));

export const matchTool = (t: SiteTool, q: string) =>
  q.toLowerCase().split(/\s+/).filter(Boolean).every(w => t.hay.includes(w.replace(/[→>-]/g, '')));

export const ISSUES_URL = 'https://github.com/shubhamvyas26/devswifttools-next/issues/new';
