// Self-check for the "more tools" batch. Run: node --experimental-strip-types src/lib/tools/more.check.ts
import assert from 'node:assert/strict';
import { MODULES } from './registry.ts';
import zlib from 'node:zlib';
import { isFileTool, type Micro } from './types.ts';
import { basicAuth, htpasswdSha, decodeSaml, parseCert } from './crypto.ts';
import { dueDate, ovulation, waterMl, navyBodyFat } from './everyday.ts';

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

console.log('more.check: ok');
