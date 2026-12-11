/** Guides for the tool-gap batch: health calculators, aliases and the tools added after them. */
import type { G } from './index.ts';

const LOCAL: [string, string] = ['Is anything uploaded?', 'No. It runs in your browser; nothing you enter leaves this tab.'];
const DATE_FAQ: [string, string] = ['How do I write the date?', 'As year-month-day, for example 2026-01-01. Anything else is rejected with a message.'];
const NOTE = 'This is an estimate for planning, not medical advice.';

const jsonTypesGuide = (what: string, lang: string, detail: string): G => [
  `Paste a JSON sample and get ${what}. Nested objects become their own types named after the key, arrays of objects are merged so every key seen appears, and ${detail}`,
  ['Paste a JSON object, or an array of objects.', 'Set the name of the top-level type if you want something other than Root.', `Copy the ${lang} code.`],
  ['Typing an API response', 'Starting a model layer from sample data', 'Checking what shape a payload really has'],
  [['What if a field is null or an array is empty?', 'A null that appears next to a real value in another object is ignored, so the real type wins. A field that is only ever null, or an empty array, has no type to infer, so it becomes the language\'s "any" type. Edit it by hand.'], ['What if a key is missing from some objects?', 'The key is kept, with the type seen elsewhere. Fields are never marked optional.'], LOCAL]];

const heicGuide = (to: string): G => [
  `Open iPhone photos (HEIC or HEIF) as ${to}, which every app and website accepts. Several files at once are fine. If a file holds several images, only the main one is converted.`,
  ['Drop one or more .heic files.', 'Pick JPG or PNG; for JPG, set the quality.', 'Download the files.'],
  ['Uploading iPhone photos to sites that reject HEIC', 'Opening photos on Windows or older software', 'Sharing a photo with someone'],
  [['Which files are accepted?', 'Only real HEIC/HEIF files, checked by their header, not the name. Anything else gives "Not a HEIC/HEIF file" with the file name.'], ['Is anything downloaded?', 'Only the converter code, as part of this site, the first time you use the tool. The photo itself is never uploaded.'], ['Is the quality the same?', 'PNG is lossless, so it is larger. JPG is smaller; 90 is a good default. Metadata such as the location may not carry over.'], LOCAL]];

export const MORE: Record<string, G> = {
  'flexbox-playground': [
    'Pick a direction, how items line up on each axis, whether they wrap and how far apart they sit. The preview shows numbered boxes laid out with exactly the CSS you copy.',
    ['Choose the direction, justify content, align items and wrap.', 'Set the gap and how many items to preview.', 'Copy the .container rule.'],
    ['Working out which of justify-content and align-items does what', 'Centering something both ways', 'Starting point for a toolbar or card row'],
    [['Why do justify and align swap in column mode?', 'Justify content always runs along the main axis, and align items across it. Changing the direction to column swaps which one is horizontal.'], ['What input is rejected?', 'Values outside the lists shown, a gap outside 0 to 200, or an item count outside 1 to 12 give an Error.'], LOCAL]],
  'css-grid-generator': [
    'Choose a number of columns and rows and a gap, and get a grid made of equal tracks written with repeat() and 1fr. The preview numbers each cell.',
    ['Set the columns and rows.', 'Set the gap in pixels.', 'Copy the .grid rule.'],
    ['Card galleries', 'Dashboard layouts', 'A quick equal-cell grid to build on'],
    [['Can I make columns of different widths?', 'Not here. Every track is 1fr. Edit the copied grid-template-columns by hand for unequal tracks.'], ['What are the limits?', 'Columns and rows are whole numbers from 1 to 12, and the gap is 0 to 100 pixels.'], LOCAL]],
  'cubic-bezier-generator': [
    'Set the two control points of a cubic Bezier easing curve. The preview draws the curve and moves a ball along a track using that same timing function.',
    ['Set x1, y1, x2 and y2. The defaults are the CSS ease curve.', 'Watch the curve and the ball.', 'Copy the transition-timing-function line.'],
    ['Making an animation feel snappier or softer', 'Overshoot and bounce effects', 'Comparing easing options before you commit'],
    [['Why are x values limited to 0 to 1?', 'CSS ignores a timing function whose x values fall outside that range. The y values may go from -2 to 3, which gives overshoot.'], ['Does the ball stop with reduced motion on?', 'Yes. If your system asks for reduced motion, the ball stays still.'], LOCAL]],
  'clip-path-generator': [
    'Pick a ready-made shape (triangle, trapezoid, pentagon, hexagon, star, arrow, circle, ellipse or inset) and copy the clip-path that draws it. The preview clips a gradient box.',
    ['Choose a shape from the modes.', 'Check it in the preview.', 'Copy the .shape rule.'],
    ['Angled image crops', 'Badges and arrows', 'Starting points for custom polygons'],
    [['Can I drag points to edit the shape?', 'No. The shapes are fixed presets. Edit the percentages in the copied polygon by hand.'], ['Do clipped corners still take clicks?', 'No. Clicks outside the shape pass through, because the clipped area is not part of the element.'], LOCAL]],
  'pregnancy-due-date': [
    `Find your estimated due date from the first day of your last period. It uses Naegele's rule, which adds 280 days and then shifts the date by how far your cycle is from 28 days. It also shows roughly when conception happened and how far along you are today. ${NOTE}`,
    ['Enter the first day of your last period as YYYY-MM-DD.', 'Enter your usual cycle length in days (28 if you are unsure).', 'Read the due date, the conception estimate and today\'s week count.'],
    ['Planning ahead with an appointment calendar', 'Checking a date a doctor gave you', 'Working out how many weeks along you are'],
    [['How accurate is the due date?', 'Only about one baby in twenty arrives on the date. Treat it as the middle of a window of a few weeks.'], DATE_FAQ, LOCAL]],
  'ovulation-calculator': [
    `Estimate your ovulation day and fertile window from the first day of your last period and your cycle length. Ovulation is placed 14 days before the next period, and the fertile window is the five days before it plus the day itself. ${NOTE}`,
    ['Enter the first day of your last period as YYYY-MM-DD.', 'Enter your cycle length in days (at least 21).', 'Read the ovulation day, the fertile window and the expected next period.'],
    ['Timing when trying to conceive', 'Understanding a regular cycle', 'Predicting the next period'],
    [['Does it work with irregular cycles?', 'The dates assume the same cycle length every time, so for irregular cycles treat them as a rough guide only.'], DATE_FAQ, LOCAL]],
  'water-intake-calculator': [
    `Get a daily water target from your body weight and how much you exercise. It uses 35 ml per kilogram, plus 350 ml for every 30 minutes of exercise, and shows the total in litres, millilitres and 250 ml glasses. ${NOTE}`,
    ['Enter your weight in kilograms.', 'Enter your daily exercise in minutes (0 if none).', 'Read the total and the number of glasses.'],
    ['Setting a daily hydration goal', 'Adjusting for training days', 'Filling a water bottle schedule'],
    [['Does food count towards the total?', 'The figure is for all fluids, and the tool does not subtract water from food. Hot weather and illness raise your needs.'], ['Can I use pounds?', 'Not here. Divide pounds by 2.205 to get kilograms first.'], LOCAL]],
  'body-fat-calculator': [
    `Estimate body fat percentage with the US Navy method, which needs only a tape measure: height, neck and waist, plus hips for women. All measurements are in centimetres. ${NOTE}`,
    ['Pick male or female.', 'Enter height, neck and waist in centimetres, and hips if you chose female.', 'Read the body fat percentage.'],
    ['Tracking progress without special equipment', 'A quick second opinion next to BMI', 'Fitness check-ins'],
    [['How accurate is it?', 'Usually within a few percentage points of a scan for average builds, and less accurate for very lean or very muscular people.'], ['Where do I measure?', 'Neck below the larynx, waist at the navel for men and the narrowest point for women, hips at the widest point.'], LOCAL]],
  'team-generator': [
    'Paste a list of names and split them into random teams of near-equal size. It is the Random Picker set to make teams, so you choose how many teams and the names are shuffled with your browser\'s secure random numbers.',
    ['Paste one name per line, or press Load sample.', 'Set how many teams you want.', 'Press Run again for a different split, then copy the result.'],
    ['Classroom and workshop groups', 'Five-a-side and pickup games', 'Hackathon and project teams'],
    [['Are the teams the same size?', 'They differ by at most one person when the names do not divide evenly.'], ['Can I get a different split?', 'Yes. Each run shuffles again.'], LOCAL]],
  'math-evaluator': [
    'Type a math expression and get the answer, one calculation per line. It is the scientific calculator under another name: functions such as sqrt, sin and ln, constants pi and e, variables you set with x = 3, and ans for the previous result.',
    ['Type one calculation per line, or press Load sample.', 'Pick degrees or radians for trigonometry.', 'Read each answer on the right.'],
    ['Checking homework or a formula', 'Quick sums with variables', 'Evaluating an expression without opening a spreadsheet'],
    [['Which functions are supported?', 'sin, cos, tan, asin, acos, atan, sinh, cosh, tanh, sqrt, cbrt, ln, log, log2, exp, abs, floor, ceil and round, plus factorials like 10!.'], ['Can I use variables?', 'Yes. Write r = 2.5 on one line and use r on the lines after it.'], LOCAL]],
  'bcrypt-generator': [
    'Hash a password with bcrypt, or check a password against an existing bcrypt hash. You pick the cost from 4 to 14; each step doubles the work. The hash is made with the bcryptjs library in your browser.',
    ['Choose Hash or Verify.', 'Type the password. To verify, paste the hash in the second box.', 'Read the hash, or Match / No match.'],
    ['Seeding a user table in development', 'Checking that a stored hash matches a password', 'Trying different cost values'],
    [['What cost should I use?', 'Raise it until one hash takes about a quarter of a second on your server. 10 to 12 is common; higher costs are slow in a browser tab.'], ['Is the hash different every time?', 'Yes. A fresh random salt is made for each hash, and Verify reads the salt back out of the hash.'], LOCAL]],
  'htpasswd-generator': [
    'Make one line for an Apache or nginx htpasswd file from a username and password. It writes a bcrypt hash by default ($2y$, cost 10) or the older {SHA} form, which is an unsalted SHA-1.',
    ['Enter the username.', 'Pick bcrypt or SHA-1 and type the password.', 'Copy the line into your htpasswd file.'],
    ['Protecting a staging site with basic auth', 'Adding a user without installing apache2-utils', 'Seeding Docker or CI configs'],
    [['Which algorithm is safer?', 'bcrypt. {SHA} has no salt and is fast to crack, so use it only when a server cannot read bcrypt.'], ['Will my server read bcrypt?', 'Apache 2.4 and later always does. nginx checks the file with the system crypt() call, so it works only if your host\'s libc supports bcrypt. If you are not sure, pick SHA-1.'], ['Can the username have a colon?', 'No. The file uses a colon to split username from hash, so the tool refuses it.'], LOCAL]],
  'basic-auth-generator': [
    'Build the HTTP Authorization header for Basic authentication. It joins the username and password with a colon, encodes them as Base64 (UTF-8) and adds the Basic prefix, as RFC 7617 describes.',
    ['Enter the username.', 'Type the password.', 'Copy the Authorization header.'],
    ['Calling an API with curl or Postman', 'Testing a protected staging site', 'Checking what a client sends'],
    [['Is Basic auth encrypted?', 'No. Base64 is only an encoding, so anyone who sees the header can read it. Use it over HTTPS only.'], ['Can the username have a colon?', 'The username cannot, because the first colon splits the two. The password may.'], LOCAL]],
  'bip39-generator': [
    'Generate a random BIP39 recovery phrase of 12, 15, 18, 21 or 24 words, or check that a phrase you have is valid. It uses the English word list and checks the built-in checksum.',
    ['Choose Generate or Validate.', 'To generate, pick the number of words. To validate, paste the phrase.', 'Copy the phrase, or read Valid / Invalid with the reason.'],
    ['Testing wallet software with throwaway phrases', 'Finding a typo in a written-down phrase', 'Learning how mnemonics work'],
    [['Should I use it for a real wallet?', 'Prefer a hardware wallet or wallet app for real money. Anything shown on a web page can be seen by browser extensions.'], ['What does Invalid mean?', 'Either a word is not in the list, the word count is wrong, or the checksum fails, which usually means a typo or a swapped word.'], LOCAL]],
  'saml-decoder': [
    'Paste a SAMLRequest or SAMLResponse and read the XML. It takes plain Base64 (HTTP-POST binding) and the URL-encoded, deflated form used by the HTTP-Redirect binding, and prints the XML with one tag per line.',
    ['Copy the SAMLRequest or SAMLResponse value from the URL or form.', 'Paste it in.', 'Read the XML.'],
    ['Debugging single sign-on logins', 'Checking an issuer, audience or destination', 'Looking at a SAML assertion'],
    [['Does it check the signature?', 'No. It only decodes the message; it does not verify any signature.'], ['What if it says Error?', 'The value is not Base64, or is not deflated XML. Make sure you copied the whole value.'], LOCAL]],
  'x509-decoder': [
    'Paste a PEM certificate or certificate signing request (CSR) and read its subject, issuer, validity dates, subject alternative names and key type. It reads the DER bytes directly in your browser.',
    ['Paste a block that begins with BEGIN CERTIFICATE or BEGIN CERTIFICATE REQUEST.', 'Read the fields on the right.'],
    ['Checking when a certificate expires', 'Confirming the names a CSR asks for', 'Comparing a cert to what a server returns'],
    [['Does it verify the chain or signature?', 'No. It only reads the fields; it does not check trust, signatures or revocation.'], ['Which keys does it name?', 'RSA with its size, EC with its curve (P-256, P-384, P-521), Ed25519 and X25519. Other keys show their OID number.'], LOCAL]],
  'pgp-tool': [
    'Create an OpenPGP key pair, encrypt a message to a public key, or decrypt one with a private key. Keys are Curve25519 and are made by the openpgp library, loaded only when you use this tool.',
    ['Pick Generate keys, and set a name and email.', 'To encrypt, paste the message and the recipient\'s public key. To decrypt, paste the message and your private key.', 'Copy the result.'],
    ['Sending a secret to someone who has a PGP key', 'Trying PGP without installing GnuPG', 'Making a throwaway key for testing'],
    [['Is the private key protected?', 'The generated key has no passphrase and exists only in this tab. Copy it somewhere safe or it is gone when you close the page.'], ['Does it work with GnuPG?', 'Yes. The keys use the widely supported Curve25519 format, so GnuPG 2.1 and later can use them.'], LOCAL]],
  'ulid-generator': [
    'Generate ULIDs: 26-character IDs whose first 10 characters are the current time in milliseconds and whose last 16 are random, written in Crockford base32. They sort in time order, which UUIDs do not.',
    ['Choose how many IDs you want (1 to 100).', 'Read the list; press Regenerate for new ones.', 'Copy the IDs.'],
    ['Database keys that should sort by creation time', 'Log and event IDs', 'Replacing UUIDs where order matters'],
    [['Are two ULIDs made in the same millisecond ordered?', 'No. The random part is fresh each time, so only the millisecond is guaranteed to sort. Monotonic ULID libraries add a counter; this tool does not.'], ['Where does the randomness come from?', 'Your browser\'s secure random generator.'], LOCAL]],
  'toml-converter': [
    'Convert TOML config files (Cargo.toml, pyproject.toml and the like) to JSON, or JSON to TOML. Parsing follows TOML 1.0 and reports the line of any mistake.',
    ['Pick TOML → JSON or JSON → TOML.', 'Paste your text.', 'Copy the result.'],
    ['Reading a TOML file as JSON', 'Generating a TOML config from data', 'Checking TOML syntax'],
    [['What happens to dates?', 'TOML dates become ISO 8601 strings in JSON. Going back, they are plain strings, since JSON has no date type.'], ['Why can JSON to TOML fail?', 'TOML has no null, and its top level must be a table (an object). Input outside that is rejected with a message.'], LOCAL]],
  'ini-converter': [
    'Convert INI-style config (.ini, .cfg, .conf, .properties and .env files) to JSON, or JSON back to INI. Each [section] becomes a nested object, numbers and true/false become real JSON values, and comments are dropped.',
    ['Pick INI → JSON or JSON → INI.', 'Paste the file, or drop it on the home page box.', 'Copy the result.'],
    ['Reading a .env or php.ini at a glance', 'Moving settings into a JSON config', 'Checking a config file for a broken line'],
    [['Which comments are understood?', 'Whole lines starting with ; or #, and a trailing " ; note" or " # note" after a bare value. Inside quotes, ; and # are kept.'], ['What about .env files with export?', 'A leading export is dropped, so export API_URL=https://example.com becomes "API_URL": "https://example.com".'], ['What can\'t go back to INI?', 'INI has no lists, so arrays are written as JSON text; nested objects become [a.b] sections.'], LOCAL]],
  'jsonl-converter': [
    'Convert JSON Lines (also called JSONL or NDJSON: one JSON value per line, as in logs, exports and ML datasets) into a single JSON array, or turn a JSON array back into JSON Lines.',
    ['Pick JSON Lines → JSON or JSON → JSON Lines.', 'Paste the lines, or drop a .jsonl file on the home page box.', 'Copy the result.'],
    ['Reading a log export or dataset as one JSON document', 'Preparing data for tools that expect JSONL', 'Finding the one broken line in a big file'],
    [['What if a line is broken?', 'The tool stops at the first bad line and names its line number with the parser\'s message. Blank lines are skipped.'], ['Is NDJSON the same?', 'Yes. JSON Lines, JSONL and NDJSON are the same format.'], LOCAL]],
  'json-to-go': jsonTypesGuide('Go structs with `json` tags', 'Go', 'Fields are exported (capitalised) and keep the original key in the tag. Whole numbers become int, other numbers float64, and mixed arrays []interface{}.'),
  'json-to-java': jsonTypesGuide('Java classes', 'Java', 'Whole numbers become int, other numbers double, and lists use List with boxed types such as Integer. Mixed arrays become List<Object>.'),
  'json-to-python': jsonTypesGuide('Python dataclasses', 'Python', 'Whole numbers become int, other numbers float, and lists use list[...]. Mixed arrays become list[Any].'),
  'json-to-csharp': jsonTypesGuide('C# classes', 'C#', 'Properties are PascalCase with { get; set; }. Whole numbers become int, other numbers double, and lists use List<T>. Mixed arrays become List<object>.'),
  'docker-run-to-compose': [
    'Paste a docker run command and get a docker-compose.yml service. It maps ports, environment variables, volumes, networks, restart policy, name, user, working directory, memory, CPUs, capabilities, labels and the command, and creates the top-level volumes block for named volumes.',
    ['Paste your docker run command (line continuations with a backslash are fine).', 'Read the generated docker-compose.yml.', 'Copy or download it, then run docker compose up.'],
    ['Moving a one-off container into a project', 'Documenting how a container is started', 'Sharing a setup as a file'],
    [['What about options it does not know?', 'They are listed in a comment at the top of the output so nothing is dropped silently. Add them by hand.'], ['Does it run Docker?', 'No. It only rewrites the text of the command.'], LOCAL]],
  'markdown-table-generator': [
    'Turn CSV or tab-separated rows into a GitHub-style Markdown table. The first row becomes the header, and you choose left, center or right alignment.',
    ['Paste rows, with the header first. Quotes around cells that contain commas work.', 'Pick the alignment.', 'Copy the table into your README or issue.'],
    ['README tables', 'Pasting spreadsheet ranges into Markdown', 'Documentation'],
    [['What happens to a pipe character in a cell?', 'It is escaped as \\| so it does not split the cell.'], ['Does it pad the columns to line up?', 'No. Markdown renders the same either way, so the source is kept compact.'], LOCAL]],
  'gzip-compressor': [
    'Compress text with gzip and get the result as Base64, or paste Base64 gzip data to get the text back. It uses your browser\'s built-in compression, so the output is a standard gzip stream.',
    ['Pick Compress or Decompress.', 'Paste text (or Base64 gzip data).', 'Copy the result.'],
    ['Checking how well text compresses', 'Embedding compressed data in config or a URL', 'Decoding a gzip payload from a log'],
    [['Can it handle files?', 'No, only text. The output is Base64, which is about a third larger than the raw gzip bytes.'], ['Why does decompression fail?', 'The input must be Base64 of gzip data, and the result must be valid UTF-8 text. Raw binary results are not shown.'], LOCAL]],
  'punycode-converter': [
    'Convert internationalized domain names to their ASCII xn-- form (Punycode) and back. The ASCII form is what DNS and certificates use for names like münchen.de.',
    ['Pick To Punycode or To Unicode.', 'Enter domain names, one per line.', 'Copy the result.'],
    ['Setting up DNS or certificates for a non-ASCII domain', 'Spotting lookalike domains', 'Reading xn-- names in logs'],
    [['Does it change the case?', 'To Punycode follows the browser\'s URL rules, which lowercase the name and apply the standard IDNA mapping. To Unicode decodes xn-- labels and leaves other labels as they are.'], ['What is rejected?', 'Names with spaces or forbidden characters, and xn-- labels that are not valid Punycode, give an Error message.'], LOCAL]],
  'zalgo-text': [
    'Add stacks of combining marks above, through and below each letter to make glitchy, cursed-looking text. Pick Mini, Normal or Maxi, and press Regenerate for a different result each time.',
    ['Type or paste your text.', 'Pick how corrupted it should be.', 'Copy the result.'],
    ['Spooky captions and usernames', 'Memes and game text', 'Testing how your app handles combining characters'],
    [['Will it work everywhere?', 'Most apps show it, but some cut off or ignore the extra marks. Maxi can overlap the lines above and below.'], ['Can I undo it?', 'Yes. Removing the combining marks (Unicode category M) gives the original text back.'], LOCAL]],
  'mac-address-generator': [
    'Generate random MAC addresses for virtual machines, containers and test data. Each one has the locally administered bit set and the multicast bit cleared, so it will not clash with a real manufacturer\'s address.',
    ['Choose how many addresses you want and the separator style.', 'Tick Lowercase if you need it.', 'Copy the list.'],
    ['Virtual machine and container network setups', 'Test fixtures', 'Examples in documentation'],
    [['Are these real device addresses?', 'No. They are random and flagged as locally administered, so they match no vendor.'], ['Where does the randomness come from?', 'Your browser\'s secure random generator.'], LOCAL]],
  'iban-validator': [
    'Check IBANs, one per line. It confirms the shape (two letters, two digits, then up to 30 letters or digits) and the mod-97 checksum from ISO 13616, and prints each IBAN in groups of four.',
    ['Paste one IBAN per line; spaces are fine.', 'Read ✓ or ✗ beside each.', 'Fix any marked ✗ and check again.'],
    ['Catching typos before a transfer', 'Form and import validation checks', 'Test data'],
    [['Does valid mean the account exists?', 'No. It only proves the checksum works out. It does not check the exact length for each country or contact any bank.'], ['Are my numbers sent anywhere?', 'No. The check is arithmetic in your browser.'], LOCAL]],
  'robots-txt-generator': [
    'Write a robots.txt file: pick the crawlers, list the paths they should skip and add your sitemap address.',
    ['Enter a user-agent (* means every crawler; separate several with commas).', 'List the paths to disallow, one per line.', 'Add your sitemap URL and copy or download the file.'],
    ['Keeping admin or staging paths out of crawls', 'Pointing crawlers at your sitemap', 'A starting file for a new site'],
    [['Does robots.txt hide pages?', 'No. It asks well-behaved crawlers not to fetch a path. The file is public, and a blocked URL can still appear in results if other sites link to it.'], ['With no paths listed, what happens?', 'You get an empty Disallow line, which allows everything.'], ['What happens to line breaks in the fields?', 'The user-agent and sitemap fields are joined onto one line, so a pasted newline cannot add a directive.'], LOCAL]],
  'sitemap-generator': [
    'Turn a list of URLs into a sitemap.xml file, with each address escaped so characters such as & stay valid XML.',
    ['Paste one full URL per line.', 'Pick a change frequency if you want one.', 'Copy the XML or download sitemap.xml.'],
    ['Small sites that have no sitemap plugin', 'Quick sitemaps for landing pages', 'Checking how a URL list will be escaped'],
    [['Which URLs are accepted?', 'Lines must start with http:// or https://. Anything else gives an Error naming the line.'], ['Is there a size limit?', 'Search engines accept up to 50,000 URLs per file. The tool does not enforce it, and it does not split files.'], ['Does it add dates or priority?', 'No. Only the address and, if you pick one, the change frequency.'], LOCAL]],
  'htaccess-generator': [
    'Create Apache .htaccess rules: force HTTPS, add or remove www, and add 301 redirects.',
    ['Tick Force HTTPS if you want it.', 'Choose how to handle www.', 'List redirects as the old path, a space, then the new path.', 'Copy the rules or download .htaccess.'],
    ['Moving a site to HTTPS', 'Settling on one hostname', 'Redirecting old URLs after a rename'],
    [['Which Apache modules are needed?', 'The HTTPS and www rules use mod_rewrite, and the redirect lines use mod_alias. Both are on in most hosting setups.'], ['Why are some redirect lines missing?', 'A line must have exactly two parts separated by spaces. Other lines are skipped.'], ['What if my site is behind a CDN or load balancer?', 'Behind a proxy or CDN that ends HTTPS, Apache sees plain http, so the generated Force HTTPS rule loops. Keep Force HTTPS ticked, then replace `RewriteCond %{HTTPS} off` with `RewriteCond %{HTTP:X-Forwarded-Proto} !https`. Two 301 hops are normal. With Force HTTPS off, the www rule uses %{REQUEST_SCHEME}, which needs Apache 2.4 or later.'], ['Does it work on Nginx?', 'No. Use the Nginx config generator instead.'], LOCAL]],
  'nginx-config-generator': [
    'Generate an Nginx server block for a reverse proxy, a static site, a single-page app, or an HTTP to HTTPS redirect.',
    ['Pick a type.', 'Enter your domain names, plus the port or the root folder.', 'Copy the block or download nginx.conf.'],
    ['Putting a Node, Go or Python app behind Nginx', 'Serving a built front end', 'Starting point before adding TLS settings'],
    [['Does it set up TLS?', 'No. It listens on port 80 only. Add a 443 block with your certificate, or use the redirect type once you have one.'], ['What input is rejected?', 'Domains with characters outside letters, digits, dots, hyphens and *, ports outside 1 to 65535, and root folders that are not simple absolute paths give an Error.'], ['Does it test the config?', 'No. Run nginx -t on your server before reloading.'], LOCAL]],
  'meta-tag-generator': [
    'Build the head tags for a page: title, description, canonical link, Open Graph and Twitter card tags. Values are HTML-escaped, so quotes in a title are safe.',
    ['Fill in the title, description, URL and image.', 'Copy the tags into your page head.'],
    ['Link previews on social networks and chat apps', 'Basic SEO tags for a new page', 'Checking how a title with quotes will be escaped'],
    [['Which Twitter card is used?', 'summary_large_image when you give an image URL, otherwise summary.'], ['Are empty fields skipped?', 'Yes. A tag with no value is left out. A title is required.'], ['Does it check lengths or fetch the image?', 'No. It does neither, and no request is made.'], LOCAL]],
  'schema-markup-generator': [
    'Create schema.org JSON-LD structured data for an article, product, FAQ, organization or local business, wrapped in a script tag ready to paste into your page.',
    ['Pick a type.', 'Fill in the fields. For FAQ, type each question on one line and its answer on the next.', 'Copy the script tag into your page.'],
    ['Rich results for FAQs and products', 'Organization details for search engines', 'Starting markup to adjust by hand'],
    [['How is the price read?', 'Write a number with an optional 3-letter currency, like 19.99 EUR. The currency defaults to USD.'], ['Is it safe to paste user text?', 'Values go through JSON encoding, and a closing script tag or comment opener in them is escaped so it cannot end the block early.'], ['Does it validate against Google rules?', 'No. Test the result with a rich results checker before you publish.'], LOCAL]],
  'regex-visualizer': [
    'Turn a regular expression into a railroad diagram. Read it left to right: literals are boxes, classes and escapes are tinted boxes with a caption, groups are dashed frames, alternatives are stacked paths, and repeats get a loop-back line with a label such as "1 or more".',
    ['Paste a pattern, with or without the /slashes/ and flags.', 'Read the diagram, or download it as SVG or PNG.'],
    ['Understanding a pattern you inherited', 'Explaining a regex in a code review', 'Spotting a missing group or a wrong repeat'],
    [['Which syntax is drawn?', 'JavaScript-style patterns: groups (capturing, named, non-capturing), lookahead and lookbehind, classes, escapes, anchors, alternation and the usual repeats, lazy ones included. Flags are ignored.'], ['Why do I get an Error?', 'The pattern is empty, has an unclosed group or class, repeats nothing, ends with a backslash, is over 2000 characters, or has more than 400 parts. The message says which.'], ['Is it checked against real text?', 'No. It draws the structure only. Use the Regex Tester to run it on text.'], LOCAL]],
  'llm-token-counter': [
    'Count the tokens in a text with the o200k_base tokenizer used by recent OpenAI models, and see the cost at a price you set. The count is exact for OpenAI models that use that encoding. For Claude and Gemini it is only an estimate, because they use their own tokenizers.',
    ['Paste or type your text.', 'Edit the three prices if you like. They are USD per 1M input tokens; check each provider\'s current price, the defaults are only placeholders.', 'Read the tokens, characters, words and cost lines.'],
    ['Checking a prompt against a context limit', 'Budgeting an API bill before a batch job', 'Seeing why a long word costs more than a short one'],
    [['Is the cost current?', 'No. The prices are values you can edit, not live data. Look up the provider\'s price page and type it in.'], ['Why is the Claude or Gemini number off?', 'Those models split text differently, so the o200k_base count is a rough guide. Treat it as an estimate.'], ['Does it count output tokens?', 'No. Only input tokens, at the price you give.'], ['Is my text uploaded?', 'No. The tokenizer is loaded into your browser when you first use this tool, and nothing you type is sent anywhere.']]],
  'heic-to-jpg': heicGuide('JPG'),
  'heic-to-png': heicGuide('PNG'),
  'image-to-text': [
    'Read the text in a screenshot or a photo of a page (OCR) and copy it. It works best on clear, straight, high-contrast text.',
    ['Choose the language of the text.', 'Drop the image.', 'Press Run and copy the text.'],
    ['Copying text out of a screenshot', 'Digitising a printed page', 'Pulling a code or number out of a photo'],
    [['What is downloaded?', 'When you press Run, the recognition engine and the language data for the language you chose are fetched from a public CDN (the tesseract.js default). Only those files are downloaded. Your image is read in this tab and is never uploaded.'], ['Why is the first run slow?', 'Those files are a few megabytes. The browser may keep them for next time.'], ['Which languages?', 'English, Hindi, Spanish, French, German, Portuguese and Italian, as the codes eng, hin, spa, fra, deu, por and ita. Pick the right one: a wrong language gives poor text.'], ['Why is the text wrong?', 'Handwriting, curved lines, low contrast and tiny text are hard for OCR. A sharper, larger image helps.'], ['Does it work offline?', 'Not on the first run: it needs to download its files. If that fails you get an error message.']]],
  'ai-background-remover': [
    'Cut the subject out of a photo and get a PNG with a transparent background. An AI model runs in your browser, so it handles people, pets and products on busy backgrounds, which the solid-color tools cannot.',
    ['Drop a photo.', 'Press Run. The first time takes longer while the model downloads.', 'Download the transparent PNG.'],
    ['Product photos for a shop', 'Profile pictures and stickers', 'Placing a subject on a new background'],
    [['What is downloaded?', 'About 40 MB of model and WebAssembly files, fetched from the IMG.LY CDN (the @imgly/background-removal default) when you press Run, and probably kept by the browser afterwards. Your photo is processed in this tab and is never uploaded.'], ['Why not run it automatically?', 'Because of that download. Nothing is fetched until you press Run.'], ['The edges are rough. Can I fix it?', 'Not here. Hair and glass are hard for any model. A larger photo with a clear subject usually gives better results.'], ['It says it failed. Why?', 'Most often the model could not be downloaded (offline or a blocked CDN), or the browser ran out of memory on a very large photo. Try again online, or with a smaller image.'], ['Is there a simpler option?', 'For a flat single-color background, Remove Solid Background is instant and downloads nothing.']]],
  'text-to-speech': [
    'Type or paste text and hear it read aloud by a voice from your browser or operating system. Pick the voice, the speed and the pitch.',
    ['Type or paste the text.', 'Choose a voice, a speed and a pitch.', 'Press Play. Pause and Resume hold your place; Stop ends it.'],
    ['Proofreading by ear', 'Hearing how a word or name is pronounced', 'Listening to a long text while you do something else'],
    [['Is my text sent anywhere?', 'Voices marked "on this device" run locally. Voices marked "online" are cloud voices: your browser sends the text to its vendor\'s speech service to read it. The list shows on-device voices first, and a notice appears when you pick an online one. This site never receives your text either way.'], ['Can I download the audio?', 'No. Browsers play speech through the speakers and do not let a page capture it.'], ['Why are there different voices on each computer?', 'The voices come from your browser and operating system, so the list differs between devices.'], ['It says speech is not supported.', 'Your browser has no speech synthesis. Try a current Chrome, Edge, Safari or Firefox.']],
  ],
  'speech-to-text': [
    'Press Start, speak, and your words appear as text. Unfinished words show in grey and settle as you pause. Copy the result when you are done.',
    ['Choose the language you will speak.', 'Press Start and allow the microphone.', 'Speak, then press Stop and copy the text.'],
    ['Dictating a note or a draft', 'Capturing an idea hands-free', 'Checking how well a microphone is understood'],
    [['Where is my voice processed?', 'By your browser, not by this site, and this site never receives the audio. Where the browser offers on-device recognition for the language (Chrome does for some), it is used and nothing is sent. Where it does not, the page tells you before you start: the browser\'s own speech service, run by its vendor, processes the audio. You can still go ahead.'], ['Which browsers work?', 'Chrome, Edge and Safari have speech recognition. Firefox does not yet, and the page says so.'], ['Why does it stop on its own?', 'Browsers end a session after a long silence. Press Start again; the text so far is kept.'], ['What if the microphone is blocked?', 'The page shows a permission message. Allow the microphone in the site settings and reload.']],
  ],
  'mic-test': [
    'Check that your microphone works. A live bar shows how loud it is, and you can record five seconds and play them back to hear how you sound.',
    ['Press Start test and allow the microphone.', 'Speak: the bar and the dB number should move.', 'Press Record 5 s, then play the clip back.'],
    ['Checking a headset before a call', 'Finding out if the wrong microphone is selected', 'Comparing how loud you are across devices'],
    [['Is the audio uploaded?', 'No. It is analysed and recorded in this tab, and the recording disappears when you close it.'], ['What does the number mean?', 'It is the loudness of the signal in dB relative to full scale: 0 is the loudest the browser can capture, and about -60 or lower is silence.'], ['The bar does not move.', 'The browser may be using a different microphone, or the microphone is muted at system level. The page shows the name of the device it is using.'], ['What if permission was denied?', 'The page says so. Allow the microphone in your browser\'s site settings and reload.']],
  ],
  'webcam-test': [
    'Check that your camera works. You see a live preview, the resolution and frame rate the camera reports, and you can take a snapshot.',
    ['Press Start camera and allow access.', 'Read the camera name, resolution and frame rate.', 'Press Take snapshot to keep a PNG.'],
    ['Checking a camera before a meeting', 'Finding out what resolution it really delivers', 'Testing a new or external webcam'],
    [['Is the video uploaded?', 'No. The picture is shown in this tab and nothing is recorded. A snapshot stays in the page until you download it.'], ['Why is the resolution lower than the camera\'s maximum?', 'The page asks for up to 1920 by 1080 and the browser gives what the camera and the connection can deliver. The number shown is what it reports.'], ['The camera does not start.', 'The page shows the reason: permission denied, no camera found, or the camera is in use by another app. Close other apps that use it, and allow access in the site settings.'], ['Is the camera turned off afterwards?', 'Yes, when you press Turn off or leave the page.']],
  ],
  'typing-test': [
    'Type a passage against the clock. Letters turn light when right and red when wrong, and your speed and accuracy update as you go. When time is up you get your result.',
    ['Pick 30, 60 or 120 seconds.', 'Click the text and start typing. The clock starts with your first key.', 'Read your speed, accuracy and mistakes at the end, then try a new passage.'],
    ['Warming up before work', 'Tracking your speed over weeks', 'Trying a new keyboard or layout'],
    [['How is speed counted?', 'Words per minute is the number of correct characters divided by 5, per minute. Wrong characters do not count toward speed.'], ['How is accuracy counted?', 'Correct characters divided by all characters you typed, as a percentage. Fixing a mistake with Backspace removes it from the count.'], ['Can I paste text?', 'No. Pasting and dropping text into the test are ignored.'], ['Does it work on a phone?', 'Yes. The page uses a real text input, so the on-screen keyboard works. Turn off autocorrect if it changes your words.'], ['Is anything saved or sent?', 'No. Passages are built into the page and your typing never leaves the tab.']],
  ],
  'mermaid-editor': [
    'Write Mermaid code on the left and see the diagram on the right as you type. Flowcharts, sequence diagrams, class diagrams, Gantt charts and more. Save the result as SVG or PNG.',
    ['Type or paste Mermaid code. The diagram updates a moment after you stop typing.', 'If the code has an error, the message shows under the editor and the last good diagram stays dimmed.', 'Press Download SVG or Download PNG.'],
    ['Diagrams for a README or design doc', 'Checking Mermaid syntax before committing it', 'Sketching a flow in a meeting'],
    [['Is my code uploaded?', 'No. The Mermaid library is loaded with the page and draws the diagram in your tab. It runs in its strict security mode, which sanitises text and disables click handlers.'], ['Why is the PNG plain-looking?', 'Labels are drawn as plain SVG text instead of HTML so the diagram can be turned into an image by the browser. Download the SVG for the exact vector drawing.'], ['The PNG failed.', 'Some browsers refuse to draw certain diagrams to an image. The page says so; the SVG download always works.'], ['Does it follow dark mode?', 'Yes. The diagram colours switch with the site theme.'], ['Which Mermaid version is it?', 'The one bundled with this site, so a diagram can differ slightly from what GitHub or another tool draws.']],
  ],
  'currency-converter': [
    'Type an amount, pick two currencies and read the result. The rates are the European Central Bank\'s daily reference rates, shown with their date.',
    ['Wait for the rates to load; the bar shows "ECB rates from" and the date.', 'Type the amount and choose the From and To currencies.', 'Use the swap button to reverse them.'],
    ['Pricing a purchase or invoice in another currency', 'Checking roughly what a foreign amount is worth', 'Comparing a price across countries'],
    [['What is fetched, and from where?', 'One request when the page opens, to api.frankfurter.dev, for the table of rates against the euro. It carries no amount, currency choice or other information about you. Conversion happens in this tab.'], ['How current are the rates?', 'The ECB publishes them once per working day, so the date can be a few days old at weekends. They are reference rates, not what a bank or card charges.'], ['How do I write the amount?', 'Digits with a dot or a comma as the decimal mark: 12.5 and 12,5 both mean twelve and a half. A comma followed by exactly three digits, such as 1,500, is read as a thousands separator. A lone dot is always a decimal mark. Anything else shows a message.'], ['It says it could not load rates.', 'The request failed, most likely offline or blocked. Press Retry. Rates are only requested again when you retry or reload.'], ['Why is my currency missing?', 'The ECB publishes about thirty currencies. Others are not in the table, so they cannot be converted here.']],
  ],
  'dns-lookup': [
    'Enter a domain name and a record type and see the answers: addresses, mail servers, text records, name servers and more, with their time to live.',
    ['Type a domain, such as example.com.', 'Choose a record type: A, AAAA, CNAME, MX, TXT, NS, SOA or CAA.', 'Press Look up and read the table.'],
    ['Checking that a domain points where you expect', 'Reading SPF or verification TXT records', 'Seeing mail servers or name servers'],
    [['What is fetched, and from where?', 'The domain you type and the record type are sent to Cloudflare\'s public DNS resolver (cloudflare-dns.com) over HTTPS, and Cloudflare sees them under its own privacy policy. This site never receives them. Do not look up names you want kept private.'], ['What do NOERROR and NXDOMAIN mean?', 'NOERROR means the resolver answered; with no rows, the name exists but has no record of that type. NXDOMAIN means the name does not exist. SERVFAIL and REFUSED mean the resolver could not or would not answer.'], ['Can I use a non-English domain?', 'Yes. Numbers that look like IP addresses (such as 127.1) are refused, not rewritten. Names such as bücher.de are converted to their ASCII form (xn--bcher-kva.de) before the lookup.'], ['Why do answers differ from my own computer?', 'You are asking Cloudflare\'s resolver, which may cache an answer for its TTL, and which may not match what your network\'s resolver returns.'], ['It says it could not reach the resolver.', 'The request failed or took longer than eight seconds. Check your connection and try again.']],
  ],
};
