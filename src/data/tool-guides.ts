/**
 * Visible, crawlable copy for each tool page: what it does, how to use it, and real questions.
 * Every sentence describes what the tool's code actually does; check the tool before editing a claim.
 */

import { MODULE_GUIDES } from './guides/index.ts';
import { FILE_ACCEPT } from '../lib/tools/registry.ts';

export interface ToolGuide {
  intro: string;
  steps: string[];
  goodFor: string[];
  faqs: { q: string; a: string }[];
}

export const LOCAL = 'Yes. It runs as JavaScript in this browser tab, so nothing you paste is sent to a server. You can check: the status strip under the tool counts network requests since your last edit.';

export const TOOL_GUIDES: Record<string, ToolGuide> = {
  '/tools/json-formatter': {
    intro: 'Paste JSON to validate it and print it with clean indentation. The parser reports the exact error when the JSON is broken, and the same input can be minified or have its keys sorted alphabetically.',
    steps: ['Paste or type JSON in the input pane, or press Load sample.', 'Read the result on the right: Formatted, Minified, or with keys sorted A→Z or Z→A.', 'Set the indent (0 to 8 spaces), then copy the output or download it.'],
    goodFor: ['Reading a minified API response', 'Finding the comma or quote that breaks a payload', 'Making config diffs readable by sorting keys'],
    faqs: [
      { q: 'What does the Smart option do?', a: 'Smart formatting finds string values that themselves contain JSON (common in logs and message queues) and expands them into real objects, so nested payloads are readable too.' },
      { q: 'Why is my JSON invalid?', a: 'The usual causes are trailing commas, single quotes instead of double quotes, unquoted keys and comments. Standard JSON allows none of these; if your file uses them, try the JSON5 formatter.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/xml-formatter': {
    intro: 'Indent and validate XML documents in the browser. Broken markup is reported instead of silently reformatted, and the same input can be minified or have its elements sorted.',
    steps: ['Paste an XML document, or press Load sample.', 'Choose Formatted, Minified, or a sorted view.', 'Adjust the indent, then copy or download the result.'],
    goodFor: ['Reading SOAP responses and RSS feeds', 'Cleaning up Android layouts, Maven POMs and SVG files', 'Checking that a document is well-formed before shipping it'],
    faqs: [
      { q: 'Does it validate against a schema (XSD)?', a: 'No. It checks that the XML is well-formed (matching tags, proper nesting and quoting); it does not validate against an XSD or DTD.' },
      { q: 'Can I minify XML here?', a: 'Yes. The Minified view removes indentation and whitespace between tags.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/yaml-formatter': {
    intro: 'Clean up YAML indentation and catch syntax errors before they reach a deploy. The formatter parses the document, so a bad indent or a tab character is reported rather than reformatted into something wrong.',
    steps: ['Paste YAML such as a Kubernetes manifest or a CI file.', 'Read the formatted result, or switch to a minified or key-sorted view.', 'Set the indent, then copy or download it.'],
    goodFor: ['Kubernetes, Docker Compose and GitHub Actions files', 'Normalising indentation across a team', 'Spotting the line that breaks a config'],
    faqs: [
      { q: 'Why does YAML reject tabs?', a: 'The YAML spec only allows spaces for indentation. Replace tabs with spaces and the document will parse.' },
      { q: 'Will formatting keep my comments?', a: 'No. Formatting re-serialises the parsed data, and YAML comments are not part of the data, so they are dropped. Keep a copy if the comments matter.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/sql-formatter': {
    intro: 'Turn a one-line SQL query into readable, consistently indented SQL with upper-case keywords. It also minifies a query back to a single line.',
    steps: ['Paste a query, or press Load sample.', 'Read the formatted query, or switch to Minified.', 'Set the indent, then copy or download it.'],
    goodFor: ['Reading queries copied from logs or an ORM', 'Reviewing SQL in pull requests', 'Making long joins and subqueries scannable'],
    faqs: [
      { q: 'Which SQL dialects does it handle?', a: 'It formats standard SQL, which covers the common syntax of MySQL, PostgreSQL, SQLite and SQL Server. Vendor-specific extensions may be laid out less neatly.' },
      { q: 'Does it run or check my query against a database?', a: 'No. It only changes the layout; it never connects to a database.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/html-formatter': {
    intro: 'Indent HTML so nesting is visible, or minify it to a single line. Useful for markup copied from a browser, an email template or a CMS.',
    steps: ['Paste HTML, or press Load sample.', 'Read the formatted markup, or switch to Minified.', 'Adjust the indent, then copy or download it.'],
    goodFor: ['Reading markup copied from DevTools', 'Cleaning up email templates', 'Reviewing generated HTML in diffs'],
    faqs: [
      { q: 'Does it fix broken HTML?', a: 'It reformats what it is given. Unclosed or misnested tags are laid out as written, so check the structure if the result looks off.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/json5-formatter': {
    intro: 'Format JSON5: the relaxed JSON used by many config files, with comments, trailing commas, single quotes and unquoted keys. The output can be sorted or minified like plain JSON.',
    steps: ['Paste JSON5, or press Load sample.', 'Choose Formatted, Minified, or a key-sorted view.', 'Set the indent, then copy or download it.'],
    goodFor: ['Config files that use comments and trailing commas', 'Converting relaxed config into strict JSON', 'Tidying hand-written settings files'],
    faqs: [
      { q: 'What is the difference between JSON and JSON5?', a: 'JSON5 is a superset of JSON that allows comments, trailing commas, single-quoted strings, unquoted keys, hexadecimal numbers and Infinity or NaN. Standard JSON allows none of these.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/json-to-sql': {
    intro: 'Generate SQL INSERT statements from JSON. An array of objects becomes one INSERT per object; the object keys become the column names, and values are quoted and escaped for SQL.',
    steps: ['Paste a JSON object or an array of objects.', 'Set the table name (my_table by default).', 'Press Convert, then copy the INSERT statements.'],
    goodFor: ['Seeding a development database from API data', 'Turning fixtures into SQL', 'Quick one-off imports'],
    faqs: [
      { q: 'How are values converted?', a: 'Strings are single-quoted with embedded quotes doubled, null becomes NULL, true and false become 1 and 0, numbers are left as they are, and nested objects or arrays are stored as a JSON string.' },
      { q: 'Does it create the table too?', a: 'No. It writes INSERT statements only; create the table with matching column names first.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/json-to-csv': {
    intro: 'Flatten a JSON array of objects into CSV that opens in Excel, Google Sheets or Numbers. The header row is built from every key found across all objects.',
    steps: ['Paste a JSON array of objects (or a single object).', 'Choose whether nested objects become columns or stay as JSON, and pick the delimiter.', 'Copy the CSV, or download it ready to open in Excel.'],
    goodFor: ['Exporting API results to a spreadsheet', 'Sharing data with non-developers', 'Quick reports from JSON logs'],
    faqs: [
      { q: 'What happens to nested objects?', a: 'They become columns with dotted names: {"user": {"name": "A"}} gives a user.name column. Arrays stay as JSON text in one cell. Choose "Keep as JSON" to write each nested object into one cell instead. Missing keys and null values become empty cells.' },
      { q: 'Why does the downloaded file open correctly in Excel?', a: 'The download starts with a UTF-8 byte order mark, which tells Excel the file is UTF-8, so accented letters and other scripts show correctly. Copying the output does not include it.' },
      { q: 'How are commas and quotes handled?', a: 'Any value containing a comma, a double quote or a line break is wrapped in double quotes, with inner quotes doubled, as the CSV standard requires.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/json-to-yaml': {
    intro: 'Convert JSON to YAML with two-space indentation, ready for Kubernetes manifests, Docker Compose files and CI configs.',
    steps: ['Paste valid JSON.', 'Press Convert.', 'Copy the YAML.'],
    goodFor: ['Writing Kubernetes and Helm values from JSON', 'Converting API examples into config', 'Moving settings between tools'],
    faqs: [
      { q: 'Are data types preserved?', a: 'Yes. Numbers, booleans, null, strings, arrays and objects map directly to their YAML equivalents, and strings that would be misread are quoted.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/yaml-to-json': {
    intro: 'Convert YAML to pretty-printed JSON. The YAML is parsed first, so syntax errors are reported with the reason instead of producing broken output.',
    steps: ['Paste YAML.', 'Press Convert.', 'Copy the JSON.'],
    goodFor: ['Feeding config into tools that only read JSON', 'Checking how a YAML file is actually parsed', 'Debugging indentation mistakes'],
    faqs: [
      { q: 'What happens to YAML comments and anchors?', a: 'Comments are dropped because JSON has no comments. Anchors and aliases are resolved, so the JSON contains the full repeated values.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/csv-to-json': {
    intro: 'Turn CSV rows into a JSON array of objects. The first row is used as the keys and quoted fields are respected. Every value stays text unless you turn on conversion, so IDs like 00123 keep their leading zeros.',
    steps: ['Paste CSV with a header row.', 'Check the delimiter (Auto detects comma, tab, semicolon or pipe).', 'Turn on number/boolean/null conversion if you want JSON types.', 'Copy or download the JSON array.'],
    goodFor: ['Using spreadsheet exports in code', 'Building fixtures from a sheet', 'Quick data migrations'],
    faqs: [
      { q: 'Which delimiter does it use?', a: 'Auto picks the one that splits every line into the same number of fields, ignoring text inside quotes. You can also choose comma, tab, semicolon or pipe yourself.' },
      { q: 'Can a field span several lines?', a: 'Yes. Line breaks inside a quoted field stay in the value, as RFC 4180 describes.' },
      { q: 'Why are my numbers strings?', a: 'Values stay text by default so nothing is changed silently. With conversion on, a value becomes a number only if it reads back exactly the same: 42 does, but 00123, 1e5, 1.50, 0x1A and IDs longer than 15 digits stay text.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/md-to-html': {
    intro: 'Convert basic Markdown to HTML: headings, bold and italic text, links, images, inline and fenced code, and bulleted lists.',
    steps: ['Paste Markdown.', 'Press Convert.', 'Copy the HTML.'],
    goodFor: ['Short snippets for a CMS or email', 'Turning notes into simple HTML', 'Checking what Markdown syntax produces'],
    faqs: [
      { q: 'Does it support tables and task lists?', a: 'No. It handles the core syntax only: headings, emphasis, links, images, code and bulleted lists. GitHub tables, task lists and numbered lists are left as text.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/base64-to-image': {
    intro: 'Preview and save an image from a Base64 string or a data URL. Paste the string to see the image, then download it.',
    steps: ['Paste a Base64 string or a full data:image/… URL.', 'Press Convert to preview the image.', 'Press Download to save it.'],
    goodFor: ['Inspecting images embedded in HTML, CSS or JSON', 'Checking what an API returned', 'Recovering an image from a data URL'],
    faqs: [
      { q: 'Which formats work?', a: 'Any format your browser can display. A full data URL keeps its own type (PNG, JPEG, GIF, WebP, SVG); a bare Base64 string is treated as PNG.' },
      { q: 'What file name and type does the download use?', a: 'The download is named image-<timestamp>.png. If the image is not a PNG, rename the extension to match.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/unit-converter': {
    intro: 'Convert between common units of length, weight, temperature and time: metres to feet, kilograms to pounds, Celsius to Fahrenheit, hours to seconds and more.',
    steps: ['Choose a category.', 'Enter a value and pick the from and to units.', 'Read the result, or press Swap to reverse the conversion.'],
    goodFor: ['Metric and imperial conversions', 'Temperature conversions', 'Quick checks while writing specs'],
    faqs: [
      { q: 'How precise are the results?', a: 'Conversions use standard factors and full floating-point precision; round the result to the precision you need.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/schema-generator': {
    intro: 'Fill a JSON shape with realistic placeholder data, up to 100,000 records at a time. Write one record with placeholders such as {{first_name}}, {{email}} or {{uuid}}, and every record gets fresh values.',
    steps: ['Write or paste one JSON record with {{placeholders}}.', 'Choose the number of records (1 to 100,000), the format, and an optional seed.', 'Press Generate, check the preview of the first 100 records, then download JSON, NDJSON, CSV, TSV, XML, SQL or Excel.'],
    goodFor: ['Mocking an API response that matches your contract', 'Seeding UI prototypes', 'Test fixtures with realistic values'],
    faqs: [
      { q: 'How do I stop a value repeating?', a: 'Ids, uuids, emails, usernames and phone numbers never repeat on their own. For any other placeholder add |unique, as in {{city|unique}}. If a placeholder has fewer distinct values than records, such as {{gender_short|unique}} for 50 records, it stops and says so.' },
      { q: 'Why is {{age}} a number?', a: 'A value that is only a placeholder keeps the placeholder\'s type, so ages, prices and counts come out as numbers. Text around a placeholder makes it a string.' },
      { q: 'Which placeholders are available?', a: 'The placeholder list beside the editor shows them all, including names, usernames, emails, phone numbers, street addresses, cities and countries, companies, departments and job titles, avatar URLs, UUIDs and ISO timestamps.' },
      { q: 'Is the data real?', a: 'No. Every value is generated, so it is safe to use in demos and tests.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/mock-data-generator': {
    intro: 'Generate up to 100,000 fake records for tests and demos from 100 ready-made schemas grouped by industry: business and commerce, finance and banking, healthcare, content and media, education, real estate, logistics and more. Ids, emails, usernames and phone numbers never repeat.',
    steps: ['Search or browse the schemas by category.', 'Choose how many records, the file format and, if you want the same data again later, a seed.', 'Press Generate, check the preview of the first 100 records, then download the full file as JSON, NDJSON, CSV, TSV, XML, SQL or Excel. For files over 100,000 rows, use Sample Data Files.'],
    goodFor: ['Seeding a development database', 'Mocking API responses', 'Filling UI prototypes with realistic content'],
    faqs: [
      { q: 'Can I control the exact fields?', a: 'Each schema has fixed fields. To define your own structure, use the Schema Generator, which fills any JSON shape you write.' },
      { q: 'Where do the schemas come from?', a: 'They live in the public DevSwiftTools repository on GitHub. Anyone can add one with a pull request, and it appears here within a few hours.' },
      { q: 'Will values repeat across 100,000 records?', a: 'Identifiers never do: ids, uuids, emails, usernames, phone numbers and order, invoice and transaction numbers are unique within each run. Fields like city or status repeat, as they would in real data.' },
      { q: 'Is the data real?', a: 'No. Every value is generated, so it is safe to use in demos and tests.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/sample-data': {
    intro: 'Download a ready-made sample file in CSV, TSV, Excel, JSON, NDJSON, XML or SQL, from 100 rows to 10 million. Pick a dataset such as users, orders or products and the rows are filled with realistic fake values, with ids, emails and phone numbers that never repeat. There is no schema to write.',
    steps: ['Pick a dataset, such as User (Basic) or E-commerce Order.', 'Pick a format and a number of rows: a preset from 100 to 10M, or an exact number.', 'Check the first rows in the preview, then press Download. Chrome and Edge ask where to save and write the file straight to disk as it is built.'],
    goodFor: ['Testing a CSV or Excel import with a realistic file', 'Load-testing an upload, a parser or a database with millions of rows', 'Seeding a database from SQL INSERT statements', 'Demo data for spreadsheets, BI tools and tutorials'],
    faqs: [
      { q: 'How big can the file be?', a: 'Up to 10,000,000 rows in CSV, TSV, JSON, NDJSON, XML and SQL. A 10M-row CSV of user records is about 1.3 GB and takes a couple of minutes; the status strip shows the rows written, the size so far and the time left. Excel files stop at 100,000 rows, because the workbook is built in memory; Excel itself opens at most 1,048,576 rows, so for more use CSV.' },
      { q: 'Which browser should I use for millions of rows?', a: 'Chrome or Edge. They let the page write the file to disk while it is being built, so memory stays low. Firefox and Safari build the whole file in memory and save it at the end, which works for most sizes but can run out of memory past a few million rows.' },
      { q: 'Are the values unique?', a: 'Ids, emails, usernames, phone numbers, order numbers and other identifying fields never repeat within one file, even at 10 million rows. Names, cities and similar fields repeat naturally, as they would in real data.' },
      { q: 'Does the download match the preview?', a: 'Yes. The preview is the first 10 rows of the file you download (Excel is previewed as CSV). Reload the page for a new set of values.' },
      { q: 'What does the SQL file contain?', a: 'INSERT statements for a table named after the dataset, 1,000 rows per statement, with strings quoted, numbers left bare, true and false as TRUE and FALSE and empty values as NULL. Create the table first; nested fields become columns named with dots, such as "address.city".' },
      { q: 'Can I choose the columns?', a: 'Not here: each dataset has fixed fields. To choose your own, write a schema in the Schema Generator. To add a dataset for everyone, open a pull request with a schema in the public GitHub repository.' },
      { q: 'Is the data real?', a: 'No. Every value is generated in your browser, so the file is safe to share, demo and commit.' },
    ],
  },
  '/tools/uuid-generator': {
    intro: "Generate UUIDs (also called GUIDs), one or many at a time: random version 4, or time-ordered version 7, from your browser's cryptographic random source.",
    steps: ['Pick v4 or v7, and how many UUIDs you need.', 'Press Generate.', 'Copy them, or press Regenerate for a new set.'],
    goodFor: ['Database primary keys', 'Request and correlation IDs', 'Test fixtures and file names'],
    faqs: [
      { q: 'Is a UUID the same as a GUID?', a: 'Yes. GUID is Microsoft’s name for the same 128-bit identifier format.' },
      { q: 'Can two generated UUIDs collide?', a: 'In practice, no. A version 4 UUID has 122 random bits; you would need to generate billions per second for many years before a collision became likely.' },
      { q: 'Should I use v4 or v7?', a: 'v4 is fully random and the most widely supported. v7 (RFC 9562) starts with the creation time in milliseconds, so new IDs sort after old ones; as a database primary key it keeps B-tree indexes compact and inserts fast. It does reveal when the ID was made.' },
      { q: 'Which other versions are there?', a: 'v1 (time and MAC address) and v3/v5 (hashes of a name) are not generated here. v7 replaces v1 for time-ordered IDs.' },
    ],
  },
  '/tools/password-generator': {
    intro: "Create strong random passwords. Choose the length and which character sets to include (upper case, lower case, digits, symbols); every character comes from your browser's cryptographic random generator.",
    steps: ['Set the length.', 'Choose the character sets to include.', 'Press Generate, then copy the password.'],
    goodFor: ['Account and Wi-Fi passwords', 'Database and service credentials', 'One-off secrets for development'],
    faqs: [
      { q: 'How random are the passwords?', a: 'Each character is picked with crypto.getRandomValues, the browser’s cryptographically secure generator, using rejection sampling so every allowed character is equally likely.' },
      { q: 'How long should a password be?', a: 'At least 16 characters with all four character sets gives over 100 bits of entropy, which is far beyond brute-force reach.' },
      { q: 'Is the password stored or sent anywhere?', a: 'No. It is generated in this tab and is never sent to a server or saved.' },
    ],
  },
  '/tools/base64-generator': {
    intro: 'Encode text to Base64 or decode Base64 back to text. Text is converted to UTF-8 first, so accents, non-Latin scripts and emoji round-trip correctly.',
    steps: ['Choose Encode or Decode.', 'Paste the text or the Base64 string.', 'Copy the result.'],
    goodFor: ['HTTP Basic Auth headers', 'Reading Base64 fields in JWTs, configs and APIs', 'Embedding small text payloads'],
    faqs: [
      { q: 'Is Base64 encryption?', a: 'No. Base64 is an encoding that anyone can reverse. Never use it to hide secrets.' },
      { q: 'Why does decoding fail?', a: 'The input contains characters outside the Base64 alphabet, or its length is wrong. URL-safe Base64 (with - and _) needs those characters replaced by + and / first.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/hash-generator': {
    intro: 'Hash text with SHA-256 using the browser’s Web Crypto API, add an optional salt, or verify that a text matches an expected hash.',
    steps: ['Choose Hash or Verify.', 'Enter the text, and a salt if you use one.', 'Read the 64-character hex hash, or the match result.'],
    goodFor: ['Checksums and integrity checks', 'Comparing a value against a stored hash', 'Learning how hashing behaves'],
    faqs: [
      { q: 'Can I use this to store passwords?', a: 'Not on its own. Plain SHA-256 is fast, which makes it weak for passwords; use a slow password hash such as Argon2, bcrypt or scrypt for that.' },
      { q: 'How is the salt applied?', a: 'The salt is appended to the end of the text before hashing, so the hash is SHA-256(text + salt).' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/diffchecker': {
    intro: 'Compare text, code, JSON, YAML, CSV, Word and PDF files. It picks how to compare for you: code by line, prose by sentence, JSON and YAML by meaning, CSV by row and column. Inside an edited line it marks the changed words, and goes down to single letters only for near-identical words such as a typo.',
    steps: ['Paste the original on the left and the changed version on the right, or drop a file on either side.', 'Read the result below: it updates as you type and says how it compared.', 'Step through changes with the arrows or the n and p keys, then copy a patch or download a report.'],
    goodFor: ['Config and API responses where key order does not matter', 'Spreadsheet exports with reordered rows or columns', 'Edits between versions of a Word document or PDF', 'Code reviews of a single file'],
    faqs: [
      { q: 'When does it compare by letter instead of by word?', a: 'Only when two lines are clearly the same line edited, and only for a word that is nearly the same on both sides, such as getUser and getUsers. A line that was rewritten shows as one removed and one added line, so you are not reading a scatter of tiny highlights.' },
      { q: 'Why does reordering JSON keys show no changes?', a: 'JSON and YAML are compared as data, not text. Key order does not change the data, so it does not count. List items with an id, key, name, uuid or slug are matched by it, so a reorder shows as moved.' },
      { q: 'How are CSV rows matched?', a: 'By the first column whose values are unique on both sides, such as id. You can pick another column or match by row order. Columns are matched by their header, so moving a column is not a change.' },
      { q: 'Can I force a different comparison?', a: 'Yes. Use the Compared as menu to switch between Lines, Prose, JSON, YAML and CSV. Options let you ignore whitespace, case, line endings, blank lines and list order.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/jwt-decoder': {
    intro: 'Decode a JSON Web Token to read its header and payload, with the issued, not-before and expiry times shown as dates. A leading "Bearer " is stripped for you.',
    steps: ['Paste the token, or press Load sample.', 'Read the header and payload as formatted JSON.', 'Check the Times section to see when it was issued and when it expires.'],
    goodFor: ['Checking which claims and scopes a token carries', 'Finding out why a request is rejected as expired', 'Debugging an OAuth or OpenID Connect login'],
    faqs: [
      { q: 'Does it verify the signature?', a: 'No. It decodes the header and payload only. Verifying needs the secret or public key, and a token that decodes cleanly can still be forged or tampered with.' },
      { q: 'Is it safe to paste a real token?', a: 'The token is decoded in this tab and never sent anywhere. Still, a live token grants access, so prefer expired or test tokens when you can.' },
      { q: 'Why does it say the payload is not valid?', a: 'Each part of a JWT is Base64URL-encoded JSON. Check that the token was copied whole and has exactly two dots.' },
    ],
  },
  '/tools/timestamp-converter': {
    intro: 'Convert Unix timestamps to readable dates and dates back to timestamps. Each line becomes UTC, your local time, seconds, milliseconds and a relative time such as "3 days ago".',
    steps: ['Type or paste timestamps or dates, one per line.', 'Read every representation on the right.', 'Use Insert now to add the current time in seconds or milliseconds.'],
    goodFor: ['Reading timestamps in logs and databases', 'Checking token and cache expiry times', 'Converting between seconds and milliseconds'],
    faqs: [
      { q: 'How does it tell seconds from milliseconds?', a: 'A number with 11 or more digits is read as milliseconds, anything shorter as seconds. That is right for every date between 1973 and the year 5138.' },
      { q: 'Which date formats can I type?', a: 'Any format your browser can parse, including ISO 8601 such as 2024-02-29T12:00:00Z. A date without a time zone is read as your local time.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/url-encoder': {
    intro: 'Percent-encode text so it is safe in a URL, or decode it back. Decoding a full URL also lists its query parameters, one per line.',
    steps: ['Choose Encode or Decode.', 'Paste the text or URL.', 'Copy the result.'],
    goodFor: ['Building query strings by hand', 'Reading encoded URLs from logs and redirects', 'Debugging OAuth redirect URIs'],
    faqs: [
      { q: 'Which characters are encoded?', a: 'Everything except letters, digits and - _ . ! ~ * \' ( ), the same set as JavaScript’s encodeURIComponent. Non-ASCII text is encoded as UTF-8.' },
      { q: 'Why is + decoded as a space?', a: 'HTML forms encode spaces as +, so the decoder treats + as a space. Encoding always writes spaces as %20.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/regex-tester': {
    intro: 'Test a JavaScript regular expression against your text and see every match as you type, with its position, numbered capture groups and named groups.',
    steps: ['Type the pattern without slashes, and any flags.', 'Paste the text to search.', 'Read each match and its groups on the right.'],
    goodFor: ['Building a pattern before putting it in code', 'Checking what a capture group actually captures', 'Debugging validation and parsing rules'],
    faqs: [
      { q: 'Which regex flavour is this?', a: 'JavaScript (ECMAScript), as run by your browser. Most syntax matches PCRE, but lookbehind support, Unicode classes and some flags differ from Python, Go or Java.' },
      { q: 'Why does it always find every match?', a: 'The g flag is added automatically so all matches are listed. The other flags you type (i, m, s, u, y, d, v) are applied as given.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/cron-expression': {
    intro: 'Paste a cron expression to read it in plain English and see its next five run times in your time zone. Shortcuts such as @daily and @hourly are understood too.',
    steps: ['Type a five-field expression, or pick one of the examples.', 'Read what it means.', 'Check the next run times before you deploy it.'],
    goodFor: ['Checking a crontab or CI schedule before shipping it', 'Reading schedules in Kubernetes CronJobs and GitHub Actions', 'Learning cron syntax'],
    faqs: [
      { q: 'What do the five fields mean?', a: 'Minute (0–59), hour (0–23), day of month (1–31), month (1–12 or jan–dec) and day of week (0–7 or sun–sat, where 0 and 7 are both Sunday). Each accepts *, lists (1,15), ranges (1-5) and steps (*/10).' },
      { q: 'What if both day fields are set?', a: 'Standard cron runs when either one matches: 0 0 1 * 1 runs on the 1st of every month and on every Monday.' },
      { q: 'Which time zone are the run times in?', a: 'Your browser’s time zone, shown above the list. Servers often run cron in UTC, so convert if yours does.' },
    ],
  },
  '/tools/color-converter': {
    intro: 'Convert a color between HEX, RGB and HSL, and check its WCAG contrast as text on white and on black.',
    steps: ['Type a color in HEX, rgb() or hsl().', 'Copy the format you need.', 'Check the contrast ratings before using it for text.'],
    goodFor: ['Moving colors between design tools and CSS', 'Checking text colors for accessibility', 'Converting brand colors to HSL for theming'],
    faqs: [
      { q: 'What do AA and AAA mean?', a: 'They are WCAG contrast levels. Body text needs at least 4.5:1 for AA and 7:1 for AAA; large text (24px, or 19px bold) needs 3:1 for AA.' },
      { q: 'Are transparent colors supported?', a: 'Yes, in all three formats (#rrggbbaa, rgb(… / 0.5), hsl(… / 50%)). The contrast check ignores alpha, so judge transparent text on its real background.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/json-to-typescript': {
    intro: 'Paste a JSON sample, such as an API response, and get TypeScript interfaces for it. Nested objects become their own interfaces, and keys missing from some array items are marked optional.',
    steps: ['Paste a JSON sample, or press Load sample.', 'Set the root type name if you want something other than Root.', 'Copy the interfaces into your code.'],
    goodFor: ['Typing API responses', 'Starting types for config files', 'Documenting a payload shape'],
    faqs: [
      { q: 'How accurate are the types?', a: 'They describe the sample you paste. A field that is a string in your sample but sometimes a number in real data will be typed as string, so review the result against your API’s documentation.' },
      { q: 'How are null and empty arrays typed?', a: 'null becomes null and an empty array becomes unknown[], because the sample does not show what they hold. Widen them by hand, for example to string | null.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/case-converter': {
    intro: 'Convert names and phrases between naming conventions: camelCase, PascalCase, snake_case, CONSTANT_CASE, kebab-case, Title Case, Sentence case, dot.case, lower and UPPER case.',
    steps: ['Type or paste names, one per line.', 'Every case appears on the right.', 'Copy the one you need.'],
    goodFor: ['Renaming variables across languages', 'Turning column names into JSON keys', 'Writing CSS classes, env vars and URL slugs'],
    faqs: [
      { q: 'How are words split?', a: 'At spaces, punctuation, underscores and hyphens, and at case changes, so parseHTTPResponse becomes parse, HTTP and response.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  '/tools/timezone-converter': {
    intro: 'Convert a time from UTC to any time zone, from any time zone to UTC, or between two zones. Daylight saving is applied for the date you enter, and the UTC offset is shown next to every result.',
    steps: ['Pick the From and To zones, or press Swap to reverse them.', 'Type times one per line: a date and time, a time alone for today, or now.', 'Read the converted time, the UTC time and each offset.'],
    goodFor: ['Scheduling meetings across time zones', 'Reading UTC times in logs and alerts as local time', 'Setting cron jobs and deploy windows that run in UTC'],
    faqs: [
      { q: 'How is daylight saving handled?', a: 'The offset is looked up for the date you enter, using your browser’s time zone database. A time skipped when clocks spring forward, or repeated when they fall back, is flagged with a note.' },
      { q: 'What if my input already has an offset?', a: 'A time ending in Z or an offset such as +05:30 is already a fixed instant, so the From zone is ignored for that line.' },
      { q: 'Is my data private?', a: LOCAL },
    ],
  },
  ...MODULE_GUIDES,
};

// Every table tool opens spreadsheets as well as pasted text; say so in its guide, before the privacy answer.
const EXCEL = {
  q: 'Can I open an Excel file?',
  a: 'Yes. Open the Files tab and drop a .xlsx, .xls, .xlsm or .ods workbook (or a CSV or TSV file). Files can be up to 50 MB each, 15 MB for Excel workbooks, and 200 MB together; a bigger file shows an error instead of opening. Pick the sheet if there are several; the result can be downloaded as CSV, Excel, TSV or JSON. The file is read in this tab and never uploaded.',
};
for (const [slug, accept] of FILE_ACCEPT) {
  const g = TOOL_GUIDES[`/tools/${slug}`];
  if (accept.includes('.xlsx') && g && !g.faqs.some((f) => /excel/i.test(f.q))) g.faqs.splice(Math.max(0, g.faqs.length - 1), 0, EXCEL);
}
