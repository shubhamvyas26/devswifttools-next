// Self-check for the "more tools" batch. Run: node --experimental-strip-types src/lib/tools/more.check.ts
import assert from 'node:assert/strict';
import { MODULES } from './registry.ts';
import zlib from 'node:zlib';
import { isFileTool, type Micro } from './types.ts';
import { basicAuth, htpasswdSha, decodeSaml, parseCert } from './crypto.ts';
import { dueDate, ovulation, waterMl, navyBodyFat, ibanValid } from './everyday.ts';
import { isHeic } from './image.ts';
import { speechSupport, mediaErrorText } from './device.ts';
import { typingStats, wheelPick } from './play.ts';
import { parseRates, convert, parseDoh, parseAmount, dnsName } from './live.ts';
import { ulid, jsonToTypes, dockerRunToCompose, parseRegex, railroad } from './dev.ts';

const TEXT = Object.fromEntries(Object.values(MODULES).flatMap((m) => Object.entries(m)).filter(([, t]) => !isFileTool(t))) as Record<string, Micro>;
const run = (slug: string, input: string, mode?: string, args?: string[], input2?: string) => {
  const t = TEXT[slug];
  return t.run(input, { mode: mode ?? t.modes?.[0] ?? '', args: args ?? (t.args ?? []).map(([, d]) => d), input2: input2 ?? t.input2?.sample });
};
const PEM_FIXTURE = `-----BEGIN CERTIFICATE-----
MIIBezCCASGgAwIBAgIUEdx097osLtWk2rcnSJfVhMqvvYwwCgYIKoZIzj0EAwIw
FzEVMBMGA1UEAwwMZXhhbXBsZS50ZXN0MB4XDTI2MTIwNzE5NDMzN1oXDTM2MTIw
NDE5NDMzN1owFzEVMBMGA1UEAwwMZXhhbXBsZS50ZXN0MFkwEwYHKoZIzj0CAQYI
KoZIzj0DAQcDQgAEwry+d5QWOT7ZR6leUT2thrhq2zdgYKibzPgTWx0LCZYPmFqW
IQQlIE3WiEc6DOGerzzWOqEs+3x+3kkUnhlIm6NLMEkwHQYDVR0OBBYEFOvk6rqV
inAASqIzG7HtBY6QNGy0MA8GA1UdEwEB/wQFMAMBAf8wFwYDVR0RBBAwDoIMZXhh
bXBsZS50ZXN0MAoGCCqGSM49BAMCA0gAMEUCIFueNJ7/ivfNfUIpfM01S4LMxD7D
EqEEkUE3KK9LYb3mAiEAvyDrW9vn9v2dLcfMKJYjSPqHF2ZbPLWhl5jHQL5FjSA=
-----END CERTIFICATE-----`;
const CSR_FIXTURE = `-----BEGIN CERTIFICATE REQUEST-----
MIH8MIGjAgEAMBcxFTATBgNVBAMMDGV4YW1wbGUudGVzdDBZMBMGByqGSM49AgEG
CCqGSM49AwEHA0IABHeqOLx555NIaeCRXyoFob4CiklaPk7xqZNtwxGUVWyaxXO+
+RXg2Sh6Le8/7OAJbWDlKbIYqxQyrCELygFEjB+gKjAoBgkqhkiG9w0BCQ4xGzAZ
MBcGA1UdEQQQMA6CDGV4YW1wbGUudGVzdDAKBggqhkjOPQQDAgNIADBFAiAw4ydX
JJv2XWAhmjnlrSB7hBxKwmbNu7+ocVbBJMMYCQIhAM1EBNNpDbykGGvmeP3nWX3D
zc+dePakUwmz/l0ui34D
-----END CERTIFICATE REQUEST-----`;

// health calculators
assert.equal(dueDate('2026-01-01', 28), '2026-10-08'); // Naegele: LMP + 280 days
assert.equal(dueDate('2026-01-01', 30), '2026-10-10'); // + (cycle − 28) days
assert.deepEqual(ovulation('2026-01-01', 28), { day: '2026-01-15', from: '2026-01-10', to: '2026-01-15' });
assert.equal(waterMl(70, 0), 2450);
assert.equal(waterMl(70, 30), 2800);
assert.equal(navyBodyFat('Male', 180, 38, 85).toFixed(1), '16.1');
assert.equal(navyBodyFat('Female', 165, 34, 75, 100).toFixed(1), '28.9');
const ev = MODULES.everyday as unknown as Record<string, { args: string[][] }>;
assert.equal(ev['team-generator'].args[1][1], 'Make teams');

// security text tools
assert.equal(basicAuth('Aladdin', 'open sesame'), 'Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ=='); // RFC 7617
assert.equal(htpasswdSha('admin', 'password'), 'admin:{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=');
const h = (await run('bcrypt-generator', 'hunter2', 'Hash', ['10'])) as string;
assert.match(h, /^\$2[aby]\$10\$/);
assert.equal(await run('bcrypt-generator', 'hunter2', 'Verify', ['10'], h), 'Match');
assert.match((await run('bcrypt-generator', 'x', 'Hash', ['5.5'])) as string, /^\$2[aby]\$06\$/);
assert.match((await run('htpasswd-generator', 'password', 'Hash', ['admin', 'bcrypt'])) as string, /^admin:\$2y\$10\$/);
assert.equal(await run('htpasswd-generator', 'password', 'Hash', ['admin', 'SHA-1']), 'admin:{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=');
assert.match((await run('htpasswd-generator', 'password', 'Hash', ['a:b', 'SHA-1'])) as string, /^Error:/);
assert.equal(await run('bcrypt-generator', 'nope', 'Verify', ['10'], h), 'No match');
assert.equal(await run('bip39-generator', 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about', 'Validate'), 'Valid');
assert.match((await run('bip39-generator', 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon', 'Validate')) as string, /^Invalid/);
assert.equal(((await run('bip39-generator', '', 'Generate', ['12'])) as string).split(' ').length, 12);
const saml = Buffer.from(zlib.deflateRawSync('<samlp:AuthnRequest ID="x"/>')).toString('base64');
assert.match(await decodeSaml(saml), /AuthnRequest/);
assert.match(await decodeSaml(Buffer.from('<a/>').toString('base64')), /<a\/>/);
assert.match(await decodeSaml('%%%'), /^Error:/);
const cert = parseCert(PEM_FIXTURE);
assert.equal(cert.subject, 'CN=example.test');
assert.equal(cert.issuer, 'CN=example.test');
assert.deepEqual(cert.san, ['DNS:example.test']);
assert.match(cert.keyAlg, /EC.*P-256/);
assert.match(cert.notAfter, /^2036-12-04/);
const csr = parseCert(CSR_FIXTURE);
assert.equal(csr.subject, 'CN=example.test');
assert.deepEqual(csr.san, ['DNS:example.test']);
assert.match(run('x509-decoder', 'not a cert') as string, /^Error:/);
assert.match(run('x509-decoder', PEM_FIXTURE) as string, /CN=example\.test/);
// PGP round trip: Generate keys, Encrypt with the public key, Decrypt with the private key
const keys = (await run('pgp-tool', '', 'Generate keys')) as string;
const pub = keys.match(/-----BEGIN PGP PUBLIC KEY BLOCK-----[\s\S]+?-----END PGP PUBLIC KEY BLOCK-----/)![0];
const priv = keys.match(/-----BEGIN PGP PRIVATE KEY BLOCK-----[\s\S]+?-----END PGP PRIVATE KEY BLOCK-----/)![0];
const ct = (await run('pgp-tool', 'secret hello', 'Encrypt', [], pub)) as string;
assert.match(ct, /BEGIN PGP MESSAGE/);
assert.equal(await run('pgp-tool', ct, 'Decrypt', [], priv), 'secret hello');
assert.match((await run('pgp-tool', ct, 'Decrypt', [], 'junk')) as string, /^Error:/);

// converters and generators
assert.equal(ulid(1469922850259).slice(0, 10), '01ARZ3NDEK'); // ULID spec example (the brief's 1469918176385 gives 01ARYZ6S41)
assert.match(ulid(), /^[0-9A-HJKMNP-TV-Z]{26}$/);
assert.equal(await run('toml-converter', 'a = 1\n[b]\nc = "x"', 'TOML → JSON'), '{\n  "a": 1,\n  "b": {\n    "c": "x"\n  }\n}');
assert.match((await run('toml-converter', '{"a":1,"b":{"c":"x"}}', 'JSON → TOML')) as string, /a = 1\n\n\[b\]\nc = "x"/);
assert.match((await run('toml-converter', 'a = = 1', 'TOML → JSON')) as string, /^Error:/);
assert.match((await run('toml-converter', '{bad', 'JSON → TOML')) as string, /^Error:/);
const j = '{"id":1,"price":1.5,"name":"x","tags":["a"]}';
assert.match(jsonToTypes(j, 'go'), /Id\s+int\s+`json:"id"`/);
assert.match(jsonToTypes(j, 'go'), /Price\s+float64/);
assert.match(jsonToTypes(j, 'python'), /tags: list\[str\]/);
assert.match(jsonToTypes(j, 'java'), /List<String> tags/);
assert.match(jsonToTypes(j, 'csharp'), /public List<string> Tags \{ get; set; \}/);
assert.match(jsonToTypes('{bad', 'go'), /^Error:/);
assert.match(jsonToTypes('5', 'go'), /^Error:/);
const nested = '[{"a":1,"o":{"n":[1,2.5]}},{"a":2,"b":true,"mix":[1,"x"]}]';
assert.match(jsonToTypes(nested, 'go'), /type O struct[\s\S]*N\s+\[\]float64[\s\S]*B\s+bool[\s\S]*Mix\s+\[\]interface\{\}/);
assert.match(jsonToTypes(nested, 'java'), /List<Object> mix/);
assert.match(jsonToTypes('{"xs":[1]}', 'java'), /List<Integer> xs/);
for (const t of ['go', 'java', 'python', 'csharp'] as const) assert.doesNotMatch(run(`json-to-${t}`, TEXT[`json-to-${t}`].sample!) as string, /^Error/);
const c = dockerRunToCompose('docker run -d --name web -p 8080:80 -e A=1 -v data:/data --restart always nginx:1.27');
for (const s of ['web:', 'image: nginx:1.27', '- "8080:80"', 'A: "1"', '- data:/data', 'restart: always']) assert.ok(c.includes(s), s);
assert.match(c, /\nvolumes:\n {2}data:$/);
assert.match(dockerRunToCompose('docker run -it --rm --memory 512m --weird=1 ubuntu bash -c "echo hi"'), /# Not converted.*--weird[\s\S]*image: ubuntu[\s\S]*tty: true[\s\S]*command: \["bash","-c","echo hi"\]/);
assert.match(dockerRunToCompose('docker run -d'), /^Error:/);
assert.match(dockerRunToCompose('ls -la'), /^Error:/);
assert.match(dockerRunToCompose("docker run 'oops"), /^Error:/);
assert.equal(run('markdown-table-generator', 'a,b\n1,2'), '| a | b |\n| --- | --- |\n| 1 | 2 |');
assert.equal(run('markdown-table-generator', 'a,b\n1|x,2', 'Left', ['Center']), '| a | b |\n| :---: | :---: |\n| 1\\|x | 2 |');
assert.equal(await run('gzip-compressor', (await run('gzip-compressor', 'hello', 'Compress')) as string, 'Decompress'), 'hello');
assert.match((await run('gzip-compressor', 'hello', 'Compress')) as string, /^H4sI/);
assert.match((await run('gzip-compressor', '!!!', 'Decompress')) as string, /^Error:/);
assert.equal(run('punycode-converter', 'münchen.de', 'To Punycode'), 'xn--mnchen-3ya.de');
assert.equal(run('punycode-converter', 'xn--mnchen-3ya.de', 'To Unicode'), 'münchen.de');
assert.equal(run('punycode-converter', 'bücher.example', 'To Punycode'), 'xn--bcher-kva.example');
assert.equal(run('punycode-converter', run('punycode-converter', '日本語.jp', 'To Punycode') as string, 'To Unicode'), '日本語.jp');
assert.match(run('punycode-converter', 'xn--!!!.com', 'To Unicode') as string, /^Error:/);
assert.match(run('punycode-converter', 'a b.com', 'To Punycode') as string, /^Error:/);
assert.equal((run('zalgo-text', 'hi') as string).normalize('NFD').replace(/\p{M}/gu, ''), 'hi');
assert.ok(ibanValid('GB82 WEST 1234 5698 7654 32') && !ibanValid('GB82 WEST 1234 5698 7654 33') && !ibanValid('nope') && ibanValid('de89370400440532013000'));
assert.match(run('iban-validator', 'GB82 WEST 1234 5698 7654 32') as string, /✓ valid \(GB\)/);
const mac = run('mac-address-generator', '') as string;
assert.match(mac, /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/);
assert.equal(parseInt(mac.slice(0, 2), 16) & 3, 2); // locally administered, unicast
assert.match(run('mac-address-generator', '', 'Dot', ['2', '1']) as string, /^([0-9a-f]{4}\.){2}[0-9a-f]{4}\n([0-9a-f]{4}\.){2}[0-9a-f]{4}$/);

// fix round 1
assert.match(dockerRunToCompose('docker run --restart no nginx'), /restart: "no"/);
assert.match(dockerRunToCompose('docker run --name yes nginx'), /container_name: "yes"/);
const vf = dockerRunToCompose('docker run --volumes-from db --pids-limit 100 nginx');
assert.ok(vf.includes('image: nginx') && vf.includes('- db') && vf.includes('pids_limit: 100'), vf);
assert.ok(dockerRunToCompose('docker run --some-new-flag val nginx').includes('image: nginx'));
assert.ok(dockerRunToCompose('docker run --init --read-only nginx').includes('image: nginx'));
const coll = jsonToTypes('{"owner":{"a":1},"items":[{"owner":{"b":1}}],"Owner":{"c":1},"owner2":{"d":1}}', 'go');
const names = [...coll.matchAll(/^type (\w+) struct/gm)].map((m) => m[1]);
assert.equal(names.length, 6); // Root, Owner, Items and three more Owner variants
assert.equal(new Set(names).size, names.length, names.join());
const ids = jsonToTypes('{"user_id":1,"userId":2}', 'go');
assert.match(ids, /UserId\s+int\s+`json:"user_id"`/);
assert.match(ids, /UserId2\s+int\s+`json:"userId"`/);
assert.match(jsonToTypes('{"user_id":1,"userId":2}', 'csharp'), /UserId \{[\s\S]*UserId2 \{/);
const nul = jsonToTypes('[{"a":{"x":1}},{"a":null}]', 'go');
assert.match(nul, /A\s+A\s+`json:"a"`/);
assert.match(nul, /X\s+int/);
assert.match(jsonToTypes('[{"a":null},{"a":{"x":1}}]', 'java'), /public A a;/);
assert.match(jsonToTypes('{"a":null}', 'go'), /A\s+interface\{\}/);

// web config generators
{
  const r = run('robots-txt-generator', '', '', ['*', '/admin\n/tmp', 'https://x.com/sitemap.xml']) as string;
  assert.ok(r.includes('User-agent: *\nDisallow: /admin\nDisallow: /tmp') && r.includes('Sitemap: https://x.com/sitemap.xml'));
  const inj = run('robots-txt-generator', '', '', ['*\nDisallow: /', '/a', 'https://x.com/s.xml\nUser-agent: evil']) as string;
  assert.ok(!/^Disallow: \/$/m.test(inj) && !/^User-agent: evil/m.test(inj), inj);
  assert.ok((run('sitemap-generator', 'https://a.com/?a=1&b=2') as string).includes('<loc>https://a.com/?a=1&amp;b=2</loc>'));
  assert.match(run('sitemap-generator', 'nope') as string, /^Error/);
  assert.ok((run('htaccess-generator', '', '', ['1', '', '']) as string).includes('RewriteCond %{HTTPS} off'));
  const ht = run('htaccess-generator', '', '', ['', 'Remove www', '/old /new\n/a\nbad']) as string;
  assert.ok(ht.includes('Redirect 301 /old /new') && ht.includes('^www\\.(.+)$') && !ht.includes('bad'), ht);
  const w1 = run('htaccess-generator', '', '', ['', 'Add www', '']) as string, w2 = run('htaccess-generator', '', '', ['1', 'Add www', '']) as string;
  assert.ok(w1.includes('RewriteRule ^ %{REQUEST_SCHEME}://www.') && !w1.includes('https://'), w1);
  assert.ok(w2.includes('RewriteRule ^ https://www.') && !w2.includes('%{REQUEST_SCHEME}'), w2);
  assert.ok((run('nginx-config-generator', '', 'Reverse proxy', ['example.com', '3000']) as string).includes('proxy_pass http://127.0.0.1:3000;'));
  assert.match(run('nginx-config-generator', '', 'Reverse proxy', ['example.com; }\nevil', '3000']) as string, /^Error/);
  assert.match(run('nginx-config-generator', '', 'Reverse proxy', ['example.com', '99999']) as string, /^Error/);
  const m = run('meta-tag-generator', '', '', ['A "quoted" title', 'Desc', 'https://x.com', 'https://x.com/og.png']) as string;
  assert.ok(m.includes('&quot;quoted&quot;') && m.includes('property="og:title"') && m.includes('name="twitter:card"'));
  const bad = run('meta-tag-generator', '', '', ['T">\n<script>', 'D', '', '']) as string;
  assert.ok(!bad.includes('<script>') && !bad.includes('T">'), bad);
  assert.equal(JSON.parse((run('schema-markup-generator', 'Q?\nA.', 'FAQ') as string).replace(/<\/?script[^>]*>/g, ''))['@type'], 'FAQPage');
  const sc = run('schema-markup-generator', 'x', 'Article', ['</script><b>', '', '', '']) as string;
  assert.equal((sc.match(/<\/script>/g) ?? []).length, 1, sc);
}

// CSS tools
{
  assert.ok((run('flexbox-playground', '', '', ['row', 'center', 'center', 'nowrap', '12', '4']) as string).includes('justify-content: center;'));
  assert.match(run('flexbox-playground', '', '', ['row', 'center; } body { x', 'center', 'nowrap', '12', '4']) as string, /^Error/);
  assert.match(run('flexbox-playground', '', '', ['row', 'center', 'center', 'nowrap', '-1', '4']) as string, /^Error/);
  assert.ok((run('css-grid-generator', '', '', ['3', '2', '16']) as string).includes('grid-template-columns: repeat(3, 1fr);'));
  assert.match(run('css-grid-generator', '', '', ['0', '2', '16']) as string, /^Error/);
  assert.ok((run('cubic-bezier-generator', '', '', ['0.25', '0.1', '0.25', '1']) as string).includes('cubic-bezier(0.25, 0.1, 0.25, 1)'));
  assert.match(run('cubic-bezier-generator', '', '', ['1.5', '0', '0', '1']) as string, /^Error/);
  assert.match(run('cubic-bezier-generator', '', '', ['0.2', 'x', '0', '1']) as string, /^Error/);
  assert.ok((run('clip-path-generator', '', 'Triangle') as string).includes('clip-path: polygon(50% 0%, 0% 100%, 100% 100%);'));
  for (const m of TEXT['clip-path-generator'].modes!) assert.match(run('clip-path-generator', '', m) as string, /clip-path: (polygon|circle|ellipse|inset)\(/);
  assert.equal(run('px-to-rem', '24', 'px → rem', ['16']), '1.5rem');
  assert.equal(run('px-to-rem', '1.5', 'rem → px', ['16']), '24px');
  const pv = TEXT['cubic-bezier-generator'].preview!(run('cubic-bezier-generator', '', '', ['0.25', '0.1', '0.25', '1']) as string, { mode: '', args: [] });
  assert.ok(pv.includes('cubic-bezier(0.25, 0.1, 0.25, 1)') && pv.includes('<svg'));
}

// Regex visualizer and token counter
{
  const svg = (await run('regex-visualizer', '/a(b|c)+d/')) as string;
  assert.match(svg, /^<svg/);
  for (const t of ['>a<', '>b<', '>c<', '>d<', '1 or more']) assert.ok(svg.includes(t), t);
  assert.match((await run('regex-visualizer', '/a(b/')) as string, /^Error:/);
  const x = (await run('regex-visualizer', '/<script>&"\'[<>&]x{2,3}\\d\\b^$.*?/')) as string;
  assert.ok(!x.includes('<script>') && !/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(x), x);
  assert.match((await run('regex-visualizer', '/' + 'a|'.repeat(5000) + 'b/')) as string, /^Error:/);
  const tc = (await run('llm-token-counter', 'hello world')) as string;
  assert.match(tc, /^Tokens: 2$/m);
  assert.match(tc, /^Characters: 11$/m);
  assert.match((await run('llm-token-counter', 'a <|endoftext|> b')) as string, /^Tokens: \d+$/m);
  for (const r of ['/a[^]b/', '/a[]b/', '/a[^]]b/']) assert.match((await run('regex-visualizer', r)) as string, /^<svg/, r);
  assert.match((await run('llm-token-counter', 'hello world', '', ['x', '1', '1'])) as string, /^Error:/);
}

{
  const ftyp = (brand: string) => Uint8Array.from([0, 0, 0, 24, ...Buffer.from('ftyp' + brand)]);
  assert.ok(isHeic(ftyp('heic')) && isHeic(ftyp('mif1')) && isHeic(ftyp('heix')) && isHeic(ftyp('msf1')));
  assert.ok(!isHeic(ftyp('avif')) && !isHeic(ftyp('mp42')));
  assert.ok(!isHeic(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])));
  assert.ok(!isHeic(new Uint8Array(4)));
}

{
  assert.deepEqual(speechSupport({ speechSynthesis: {} }), { tts: true, stt: false });
  assert.deepEqual(speechSupport({ webkitSpeechRecognition: function () {} }), { tts: false, stt: true });
  assert.deepEqual(speechSupport({}), { tts: false, stt: false });
  assert.match(mediaErrorText({ name: 'NotAllowedError' }), /^Permission denied/);
  assert.equal(mediaErrorText({ name: 'NotFoundError' }), 'No device found.');
  assert.equal(mediaErrorText({ name: 'NotReadableError' }), 'The device is in use by another app.');
  assert.equal(mediaErrorText({ name: 'Weird' }), 'Could not start: Weird');
}

{
  assert.deepEqual(typingStats('hello world', 'hello world', 60000), { wpm: 2, accuracy: 100, errors: 0 });
  assert.deepEqual(typingStats('abcd', 'abxd', 60000), { wpm: 1, accuracy: 75, errors: 1 });
  assert.deepEqual(typingStats('abc', '', 60000), { wpm: 0, accuracy: 100, errors: 0 });
  assert.deepEqual(typingStats('abc', 'abc', 0), { wpm: 0, accuracy: 100, errors: 0 });
  assert.equal(typingStats('a'.repeat(100), 'a'.repeat(100), 30000).wpm, 40);
  assert.equal(typingStats('ab', 'abcd', 60000).errors, 2); // extra characters are errors
  assert.equal(wheelPick(4, 0), 0); assert.equal(wheelPick(4, 0.99), 3); assert.equal(wheelPick(4, 0.5), 2);
  assert.equal(wheelPick(1, 0.999), 0); assert.equal(wheelPick(0, 0.5), -1);
  assert.equal(wheelPick(3, 1), 2); // never out of range
}

{
  const r = parseRates({ amount: 1, base: 'EUR', date: '2026-12-07', rates: { USD: 1.1, INR: 92 } }) as any;
  assert.equal(r.date, '2026-12-07');
  assert.equal(convert(10, 'EUR', 'USD', r), 11);
  assert.equal(convert(11, 'USD', 'INR', r).toFixed(2), '920.00'); // through the base
  assert.equal(convert(5, 'USD', 'USD', r), 5);
  assert.ok(Number.isNaN(convert(1, 'EUR', 'XXX', r)) && Number.isNaN(convert(1, 'XXX', 'USD', r)));
  assert.ok(parseRates({ message: 'not found' }) instanceof Error);
  assert.ok(parseRates(null) instanceof Error && parseRates({ base: 'EUR', date: 'x', rates: { USD: 'a' } }) instanceof Error);
  assert.equal(parseAmount('1,5'), 1.5); assert.equal(parseAmount('1,500'), 1500); assert.equal(parseAmount('1.234,56'), 1234.56);
  assert.equal(parseAmount(' 2.5 '), 2.5); assert.ok(Number.isNaN(parseAmount('abc')) && Number.isNaN(parseAmount('')) && Number.isNaN(parseAmount('1.2.3')));
  const d = parseDoh({ Status: 0, Answer: [{ name: 'example.com.', type: 1, TTL: 300, data: '93.184.215.14' }] }) as any;
  assert.deepEqual(d.answers[0], { name: 'example.com.', type: 'A', ttl: 300, data: '93.184.215.14' });
  assert.equal(d.status, 'NOERROR');
  assert.equal((parseDoh({ Status: 3 }) as any).status, 'NXDOMAIN');
  assert.equal((parseDoh({ Status: 2 }) as any).status, 'SERVFAIL'); assert.equal((parseDoh({ Status: 5 }) as any).status, 'REFUSED');
  assert.equal((parseDoh({ Status: 9 }) as any).status, 'RCODE9');
  assert.equal((parseDoh({ Status: 0, Answer: [{ name: 'a.', type: 999, TTL: 1, data: 'x' }] }) as any).answers[0].type, 'TYPE999');
  assert.deepEqual((parseDoh({ Status: 0, Answer: [{ name: 'a.' }, 5] }) as any).answers.length, 0);
  assert.equal(parseAmount('1.500'), 1.5); assert.equal(parseAmount('0,500'), 0.5); assert.ok(Number.isNaN(parseAmount('9'.repeat(400))));
  assert.equal((parseDoh({ Status: 0, Answer: null }) as any).answers.length, 0);
  assert.ok(Number.isNaN((parseDoh({ Status: 0, Answer: [{ name: 'a.', type: 1, data: 'x' }] }) as any).answers[0].ttl));
  assert.ok(Number.isNaN(convert(1, 'EUR', 'XXX', r)) && Number.isNaN(convert(1, 'XXX', 'EUR', r)));
  for (const ip of ['1.2.3', '127.1', '123', '0x7f.1', '1.2.3.4']) assert.match((dnsName(ip) as Error).message, /IP address/, ip);
  assert.equal(dnsName('example.com..'), 'example.com'); assert.ok(dnsName('..') instanceof Error && dnsName('a..com.') instanceof Error);
  assert.ok(parseDoh('garbage') instanceof Error && parseDoh({}) instanceof Error);
  assert.equal(dnsName(' Example.COM. '), 'example.com'); assert.equal(dnsName('bücher.de'), 'xn--bcher-kva.de');
  for (const bad of ['', 'a b', 'a'.repeat(64) + '.com', 'x'.repeat(260), 'http://x.com/path', 'a..b']) assert.ok(dnsName(bad) instanceof Error, bad);
}

{ // final-review fixes
  const c = dockerRunToCompose('docker run -dp 127.0.0.1:3000:3000 getting-started');
  assert.match(c, /image: "?getting-started"?/); assert.match(c, /"127\.0\.0\.1:3000:3000"/);
  assert.match(dockerRunToCompose('docker run -itp 80:80 nginx'), /"80:80"[\s\S]*tty: true|tty: true[\s\S]*"80:80"/);
  const h = dockerRunToCompose('docker run --network host nginx');
  assert.match(h, /network_mode: "?host"?/); assert.doesNotMatch(h, /networks:/);
  const n = dockerRunToCompose('docker run --net=mynet nginx');
  assert.match(n, /networks:\n\s+- "?mynet"?/); assert.doesNotMatch(n, /network_mode/);
  assert.match(jsonToTypes('{"class":1,"from":"a"}', 'python'), /class_: int\n\s+from_: str/);
  assert.match(jsonToTypes('{"class":1}', 'java'), /public int class_;/);
  assert.match(railroad(parseRegex('[^]')), /any character/);
  assert.match(railroad(parseRegex('[^a]')), /none of/);
  assert.match(await decodeSaml('!!!'), /^Error: That is not Base64/);
}

console.log('more.check: ok');
