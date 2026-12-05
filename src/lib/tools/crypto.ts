/** Crypto tools on WebCrypto: JWT signing, HMAC, hashes, key pairs, SSH keys, TOTP, text encryption, passphrases. Nothing leaves the tab. */
import type { Micro } from './types.ts';
import { enc, hex, b64, randBytes, randInt } from './micro.ts';

const subtle = () => {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is unavailable. Open the page over HTTPS.');
  return globalThis.crypto.subtle;
};
const b64url = (b: Uint8Array) => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '') + '='.repeat((4 - (s.replace(/\s/g, '').length % 4)) % 4)), (c) => c.charCodeAt(0));
const pem = (label: string, der: ArrayBuffer) => `-----BEGIN ${label}-----\n${b64(new Uint8Array(der)).replace(/.{64}/g, '$&\n').replace(/\n$/, '')}\n-----END ${label}-----`;
const buf = (u: Uint8Array) => u as Uint8Array<ArrayBuffer>;

// ---------- base32 (bytes) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function b32encode(bytes: Uint8Array): string {
  let bits = 0, val = 0, out = '';
  for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) out += B32[(val << (5 - bits)) & 31];
  return out;
}
export function b32decode(s: string): Uint8Array {
  const clean = s.toUpperCase().replace(/[\s=-]/g, '');
  if (!clean) throw new Error('Enter a Base32 secret.');
  let bits = 0, val = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const v = B32.indexOf(ch);
    if (v < 0) throw new Error(`"${ch}" is not valid in a Base32 secret (A–Z, 2–7).`);
    val = (val << 5) | v; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}

// ---------- HMAC / hashes ----------
const ALG: Record<string, string> = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512', 'SHA-1': 'SHA-1', 'SHA-256': 'SHA-256', 'SHA-384': 'SHA-384', 'SHA-512': 'SHA-512' };
export async function hmac(hash: string, key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await subtle().importKey('raw', buf(key), { name: 'HMAC', hash }, false, ['sign']);
  return new Uint8Array(await subtle().sign('HMAC', k, buf(data)));
}
const digest = async (alg: string, data: Uint8Array) => new Uint8Array(await subtle().digest(alg, buf(data)));
const outAs = (b: Uint8Array, f: string) => (f === 'Base64' ? b64(b) : f === 'Base64URL' ? b64url(b) : f === 'HEX' ? hex(b).toUpperCase() : hex(b));

// ---------- JWT ----------
const DUR: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 31557600 };
export function seconds(s: string): number {
  const m = s.trim().match(/^(\d+)\s*([smhdwy]?)$/i);
  if (!m) throw new Error('Expiry looks like 15m, 1h, 7d or a number of seconds.');
  return +m[1] * DUR[(m[2] || 's').toLowerCase()];
}
export async function signJwt(payloadText: string, alg: string, secret: string, exp: string, now = Math.floor(Date.now() / 1000)): Promise<string> {
  let payload: Record<string, unknown>;
  try { payload = JSON.parse(payloadText); } catch (e) { throw new Error(`Payload is not valid JSON: ${(e as Error).message}`); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('The payload must be a JSON object.');
  if (!secret) throw new Error('Enter a signing secret.');
  if (exp.trim()) payload = { iat: now, ...payload, exp: now + seconds(exp) };
  const head = b64url(enc.encode(JSON.stringify({ alg, typ: 'JWT' }))), body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await hmac(ALG[alg], enc.encode(secret), enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(sig)}`;
}
export async function verifyJwt(token: string, secret: string): Promise<string> {
  const [h, p, s] = token.trim().split('.');
  if (!s) throw new Error('A signed JWT has three dot-separated parts.');
  const header = JSON.parse(new TextDecoder().decode(fromB64(h)));
  if (!ALG[header.alg] || !/^HS/.test(header.alg)) throw new Error(`This tool verifies HS256/384/512 tokens; this one uses ${header.alg}.`);
  const want = b64url(await hmac(ALG[header.alg], enc.encode(secret), enc.encode(`${h}.${p}`)));
  const payload = JSON.parse(new TextDecoder().decode(fromB64(p)));
  const now = Date.now() / 1000;
  const notes = [typeof payload.exp === 'number' && (payload.exp < now ? `⚠ expired ${new Date(payload.exp * 1000).toISOString()}` : `expires ${new Date(payload.exp * 1000).toISOString()}`), typeof payload.nbf === 'number' && payload.nbf > now && `⚠ not valid before ${new Date(payload.nbf * 1000).toISOString()}`].filter(Boolean);
  return `${want === s ? '✓ Signature valid' : '✗ Signature does NOT match this secret'}${notes.length ? '\n' + notes.join('\n') : ''}\n\n${JSON.stringify(header, null, 2)}\n${JSON.stringify(payload, null, 2)}`;
}

// ---------- TOTP (RFC 6238) ----------
export async function totp(secret: Uint8Array, t: number, digits = 6, period = 30, alg = 'SHA-1'): Promise<string> {
  const counter = Math.floor(t / period), msg = new Uint8Array(8);
  new DataView(msg.buffer).setBigUint64(0, BigInt(counter));
  const h = await hmac(alg, secret, msg), o = h[h.length - 1] & 15;
  const code = (((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 10 ** digits;
  return String(code).padStart(digits, '0');
}

// ---------- encrypt text: AES-256-GCM, key from PBKDF2-SHA-256 ----------
const ITER = 600_000; // OWASP 2023 guidance for PBKDF2-HMAC-SHA256
async function aesKey(password: string, salt: Uint8Array, iter: number) {
  const base = await subtle().importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', salt: buf(salt), iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** Output: "dst1." + base64url(salt 16 | iv 12 | ciphertext+tag). The prefix versions the format. */
export async function encryptText(text: string, password: string): Promise<string> {
  if (!password) throw new Error('Enter a password.');
  const salt = randBytes(16), iv = randBytes(12);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: buf(iv) }, await aesKey(password, salt, ITER), enc.encode(text)));
  const all = new Uint8Array(28 + ct.length);
  all.set(salt); all.set(iv, 16); all.set(ct, 28);
  return 'dst1.' + b64url(all);
}
export async function decryptText(blob: string, password: string): Promise<string> {
  if (!password) throw new Error('Enter the password.');
  const t = blob.trim();
  if (!t.startsWith('dst1.')) throw new Error('This is not text encrypted by this tool (it starts with "dst1.").');
  const all = fromB64(t.slice(5));
  if (all.length < 44) throw new Error('The encrypted text is truncated.');
  try {
    return new TextDecoder().decode(await subtle().decrypt({ name: 'AES-GCM', iv: buf(all.slice(16, 28)) }, await aesKey(password, all.slice(0, 16), ITER), buf(all.slice(28))));
  } catch {
    throw new Error('Wrong password, or the text was changed.');
  }
}

// ---------- SSH (OpenSSH formats) ----------
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
const cat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const sshStr = (b: Uint8Array | string) => { const x = typeof b === 'string' ? enc.encode(b) : b; return cat(u32(x.length), x); };
const mpint = (b: Uint8Array) => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; const x = b.slice(i); return sshStr(x[0] & 0x80 ? cat(new Uint8Array([0]), x) : x); };
function opensshPrivate(type: string, pubBlob: Uint8Array, privFields: Uint8Array, comment: string): string {
  const check = randBytes(4);
  let sec = cat(check, check, sshStr(type), privFields, sshStr(comment));
  const pad = (8 - (sec.length % 8)) % 8;
  sec = cat(sec, Uint8Array.from({ length: pad }, (_, i) => i + 1));
  const body = cat(enc.encode('openssh-key-v1\0'), sshStr('none'), sshStr('none'), sshStr(''), u32(1), sshStr(pubBlob), sshStr(sec));
  return `-----BEGIN OPENSSH PRIVATE KEY-----\n${b64(body).replace(/.{70}/g, '$&\n').replace(/\n$/, '')}\n-----END OPENSSH PRIVATE KEY-----`;
}
async function fingerprint(blob: Uint8Array) { return 'SHA256:' + b64(await digest('SHA-256', blob)).replace(/=+$/, ''); }
export async function sshKey(type: string, comment: string): Promise<string> {
  if (type === 'Ed25519') {
    const kp = (await subtle().generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const pub = new Uint8Array(await subtle().exportKey('raw', kp.publicKey));
    const seed = new Uint8Array(await subtle().exportKey('pkcs8', kp.privateKey)).slice(-32);
    const blob = cat(sshStr('ssh-ed25519'), sshStr(pub));
    const priv = opensshPrivate('ssh-ed25519', blob, cat(sshStr(pub), sshStr(cat(seed, pub))), comment);
    return `${priv}\n\nssh-ed25519 ${b64(blob)} ${comment}\n\n# ${await fingerprint(blob)}`;
  }
  const bits = +type.replace(/\D/g, '');
  const kp = (await subtle().generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const j = await subtle().exportKey('jwk', kp.privateKey) as Record<string, string>;
  const [n, e, d, p, q, qi] = ['n', 'e', 'd', 'p', 'q', 'qi'].map((k) => fromB64(j[k]));
  const blob = cat(sshStr('ssh-rsa'), mpint(e), mpint(n));
  const priv = opensshPrivate('ssh-rsa', blob, cat(mpint(n), mpint(e), mpint(d), mpint(qi), mpint(p), mpint(q)), comment);
  return `${priv}\n\nssh-rsa ${b64(blob)} ${comment}\n\n# ${await fingerprint(blob)}`;
}
async function keyPair(type: string): Promise<string> {
  const spec: Record<string, [AlgorithmIdentifier | RsaHashedKeyGenParams | EcKeyGenParams, KeyUsage[]]> = {
    'RSA 2048 (signing)': [{ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' } as RsaHashedKeyGenParams, ['sign', 'verify']],
    'RSA 4096 (signing)': [{ name: 'RSASSA-PKCS1-v1_5', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' } as RsaHashedKeyGenParams, ['sign', 'verify']],
    'RSA 2048 (encryption, OAEP)': [{ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' } as RsaHashedKeyGenParams, ['encrypt', 'decrypt']],
    'ECDSA P-256': [{ name: 'ECDSA', namedCurve: 'P-256' }, ['sign', 'verify']],
    'ECDSA P-384': [{ name: 'ECDSA', namedCurve: 'P-384' }, ['sign', 'verify']],
    Ed25519: [{ name: 'Ed25519' }, ['sign', 'verify']],
  };
  const [alg, use] = spec[type];
  const kp = (await subtle().generateKey(alg, true, use)) as CryptoKeyPair;
  const pub = await subtle().exportKey('spki', kp.publicKey), priv = await subtle().exportKey('pkcs8', kp.privateKey);
  const jwk = await subtle().exportKey('jwk', kp.publicKey);
  return `${pem('PRIVATE KEY', priv)}\n\n${pem('PUBLIC KEY', pub)}\n\n# Public key as JWK\n${JSON.stringify(jwk)}`;
}

// ---------- passphrases ----------
// shortcut: a hand-picked list of ~1,000 short common words (≈10 bits each) instead of the EFF 7,776-word list (12.9 bits); the strength line reports the real entropy, so add words to strengthen.
const WORDS = [...new Set(`able acid acorn actor adapt agent agile aim air aisle alarm album alert algae alien alley alpha amber amigo ample anchor angel angle ankle anvil apple april apron arch arena argue armor army aroma arrow art ash aspen atlas atom attic audio aunt autumn avid awake award axe axis bacon badge bagel baker balm bamboo banjo bank barn baron basil basin batch bath beach beacon beam bean bear beard beast beaver bed beef beetle bell belt bench berry bike bingo birch bird bison bit blade blank blast blaze blend blimp blink bliss block bloom blue blunt blush board boat body bolt bonus book boost boot booth boss bottle bound bowl box brain brake branch brass brave bread brick bridge brief bright brim brisk broom brush bubble bucket buddy bugle build bulb bunch bunny burst bush butter button cabin cable cactus cadet cage cake calm camel camp canal candle candy canoe canvas canyon cape cargo carol carpet carrot cart case cash castle cat cedar cell chalk champ chant charm chart chase cheek cheese chef cherry chess chest chick chief chime chip choir chord chorus cider cinema circle city clam clap clay clerk cliff climb clock cloud clover clown club coach coast coat cobra cocoa coin comet comic coral cord corn cosmic cotton couch count cousin cover cow crab craft crane crate crayon cream creek crew cricket crisp crop crow crown crumb crush crust crystal cube cup curly curve cushion cycle daisy dance dart dash data dawn deal debut decal deck deer delta denim depth desk detail dial diary dice diesel dime diner dingo disco dish diver dock dodge dog doll dolphin dome donut door dot dove dozen draft dragon drama dream dress drift drill drink drive drum duck dune dusk dust eagle early earth easel echo eclipse edge eel effort egg elbow elder elk elm ember emblem emu energy engine enjoy entry epic equal error essay ether event exact exit expert fable fabric face fact fairy faith falcon fame fancy farm fawn feast feather fence fern ferry fiber field fiesta fig film final finch fire fish fist flag flame flash flask fleet flint float flock flood floor flour flute foam focus fog folk font forest forge fork fort fossil fox frame free fresh fridge frog frost fruit fudge fuel fun fungi funky fury gadget galaxy gale game garage garden garlic gas gate gecko gem genie ghost giant gift ginger giraffe glacier glad glass glide globe glove glow glue goat gold golf goose gorge gospel grain grape graph grass gravel gravy great green grid grill grin grip grove guard guest guide guitar gulf gully gum guru habit hail hair half hammer hand happy harbor hare harp hat hatch hawk hazel head heart heat hedge helmet hen herb hero heron hill hinge hippo hive hobby hockey honey hood hook hope horn horse host hotel hound house hug humble hummus hunch husky hut hymn icicle icon idea igloo image inch index ink inlet input iris iron island item ivory ivy jacket jade jaguar jam jar jazz jeans jelly jet jewel jigsaw job jockey jog joke jolly journal joy judge juice jumbo jump jungle junior jury kale kayak kebab kennel kettle key kick kid kilt kind king kiosk kite kitten kiwi knee knife knob knot koala label lace ladder lady lake lamb lamp lance lane laser latch lava lawn layer leaf ledge lemon lens level lever lily lime linen lion list llama loaf lobby lobster local lock lodge logic lotus loud lucky lunar lunch lyric macro magic magnet maize mango manor maple marble march mask mason match maze meadow medal melon memo menu mercy merit mesa metal meteor metro midst mild mill mimic mind mint mirror misty mitten mixer moat model mole moment monk moose moss motel moth motor mouse mouth movie mud mug mule mural muse music myth nacho nail name napkin navy neat nectar needle nest net nickel night ninja noble node noise noodle north nose notch note novel nugget nurse nut oak oasis oat ocean octave olive omega onion opal open opera optic orange orbit orchid order organ otter ounce outer oval oven owl oxide oyster pace paddle page paint pal palm panda panel panic pantry paper parade park parrot party pasta patch path patio pause peach peak pear pebble pedal pencil penny pepper perch piano pickle picnic pie pier pig pilot pine pink pipe pirate pitch pivot pixel pizza plain plane planet plank plant plate plaza plot plum plume plus pocket poem polar pond pony pool poppy porch port poster pouch powder prairie press prism prize prose proud prune pulse puma pump punch pupil puppy purple puzzle quail quake quartz queen quest quick quiet quilt quiz quota rabbit radar radio raft rain rally ramp ranch range rapid raven razor reef relay remedy rhino rhyme ribbon rice ridge rifle ring ripple river road robin robot rock rodeo rose rotor round route rover royal ruby rug ruler rumble rustic saddle safari saga sail salad salmon salt sand satin sauce scale scarf scene scout scroll seal season seed shadow shark sheep shelf shell shield ship shirt shore shrub siege signal silk silver siren skate sketch ski skull sky slate sled slope smile smoke snack snail snake snow soap soccer sock sofa solar sonic soup spark spear spice spider spine spoon sport spray spring sprout squad squid stable stage stair stamp star statue steam steel stem step stew stick stone stool storm story stove straw stream street stripe studio sugar suit summit sun surf swan sweet swift swing sword syrup table tackle taco tail talent tango tank tape target task taxi tea teapot tempo tennis tent thorn thread thumb thunder ticket tide tiger timber tiny toast token tomato tone tool topaz torch totem tower town toy track trail train tray treat tree trend tribe trick trio trophy truck trumpet trunk tulip tuna tunnel turkey turtle tutor tweed twig twin ultra umbrella uncle union unit upper urban usher valley valve vapor vase vault velvet venue verse vessel vest video view villa vine vinyl violet violin visor vista vivid vocal voice volume vortex voyage wafer wagon waist waltz wand wave wax wealth weasel web wedge whale wheat wheel whisk whistle wick widget wild willow wind window wing winter wise wizard wolf wonder wood wool word world worm wren wrist yacht yard yarn year yeast yeti yoga yogurt yolk young zebra zero zest zinc zipper zone zoom`.split(/\s+/))];
export function passphrase(count: number, sep: string, caps: boolean, digit: boolean): string {
  const ws = Array.from({ length: count }, () => WORDS[randInt(WORDS.length)]).map((w) => (caps ? w[0].toUpperCase() + w.slice(1) : w));
  if (digit) { const i = randInt(ws.length); ws[i] += String(randInt(10)); }
  return ws.join(sep);
}
const entropy = (count: number, digit: boolean) => count * Math.log2(WORDS.length) + (digit ? Math.log2(10 * count) : 0);

export const TOOLS: Record<string, Micro> = {
  'jwt-generator': {
    modes: ['Sign', 'Verify'], args: [['Algorithm', 'HS256', 'select:HS256|HS384|HS512'], ['Secret', 'change-me-to-a-long-random-secret'], ['Expires in', '1h']], slow: true,
    sample: '{\n  "sub": "user_123",\n  "name": "Ada Lovelace",\n  "role": "admin"\n}', inLabel: 'Payload (Sign) or token (Verify)',
    run: (s, o) => (o.mode === 'Verify' ? verifyJwt(s, o.args[1]) : signJwt(s, o.args[0], o.args[1], o.args[2])), outLabel: 'Token',
  },
  'hmac-generator': {
    args: [['Key', 'secret'], ['Algorithm', 'SHA-256', 'select:SHA-256|SHA-384|SHA-512|SHA-1'], ['Output', 'hex', 'select:hex|HEX|Base64|Base64URL']], sample: 'The quick brown fox jumps over the lazy dog',
    run: async (s, o) => outAs(await hmac(o.args[1], enc.encode(o.args[0]), enc.encode(s)), o.args[2]), outLabel: 'HMAC',
  },
  'sha-hash': {
    args: [['Output', 'hex', 'select:hex|HEX|Base64|Base64URL']], sample: 'hello world', placeholder: 'Text to hash (UTF-8)',
    run: async (s, o) => (await Promise.all(['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map(async (a) => `${a.padEnd(9)}${outAs(await digest(a, enc.encode(s)), o.args[0])}`))).join('\n') + '\n\n# SHA-1 is broken for signatures; use SHA-256 or better.',
    outLabel: 'Digests',
  },
  'key-pair-generator': {
    noInput: true, random: true, args: [['Key type', 'ECDSA P-256', 'select:ECDSA P-256|ECDSA P-384|Ed25519|RSA 2048 (signing)|RSA 4096 (signing)|RSA 2048 (encryption, OAEP)']],
    run: (_, o) => keyPair(o.args[0]), outLabel: 'PEM (PKCS#8 private, SPKI public)', download: ['keys.pem', 'application/x-pem-file'],
  },
  'rsa-key-generator': {
    noInput: true, random: true, args: [['Key type', 'RSA 2048 (signing)', 'select:RSA 2048 (signing)|RSA 4096 (signing)|RSA 2048 (encryption, OAEP)']],
    run: (_, o) => keyPair(o.args[0]), outLabel: 'PEM (PKCS#8 private, SPKI public)', download: ['rsa-keys.pem', 'application/x-pem-file'],
  },
  'ssh-key-generator': {
    noInput: true, random: true, args: [['Type', 'Ed25519', 'select:Ed25519|RSA 3072|RSA 4096'], ['Comment', 'me@laptop']],
    run: (_, o) => sshKey(o.args[0], o.args[1].trim()), outLabel: 'OpenSSH keys', download: ['id_key', 'text/plain'],
  },
  'totp-generator': {
    modes: ['Code', 'New secret'], tick: 1000, args: [['Digits', '6', 'select:6|8'], ['Period (s)', '30', 'select:30|60'], ['Algorithm', 'SHA-1', 'select:SHA-1|SHA-256|SHA-512'], ['Account', 'me@example.com'], ['Issuer', 'DevSwiftTools']],
    sample: 'JBSWY3DPEHPK3PXP', placeholder: 'Base32 secret (the text under the QR code)', inLabel: 'Secret',
    run: async (s, o) => {
      const [digits, period, alg, account, issuer] = o.args;
      const secretText = o.mode === 'New secret' ? b32encode(randBytes(20)) : s;
      const key = b32decode(secretText), now = Date.now() / 1000, p = +period;
      const [prev, cur, next] = await Promise.all([-p, 0, p].map((d) => totp(key, now + d, +digits, p, alg)));
      const left = Math.ceil(p - (now % p));
      const uri = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${b32encode(key)}&issuer=${encodeURIComponent(issuer)}&algorithm=${alg.replace('-', '')}&digits=${digits}&period=${period}`;
      return `${cur.replace(/(\d{3})(?=\d)/g, '$1 ')}   ${left}s left\n\nprevious ${prev} · next ${next}\n\n${o.mode === 'New secret' ? `Secret ${secretText.replace(/(.{4})/g, '$1 ').trim()}\n\n` : ''}${uri}`;
    },
    preview: (out) => `<!doctype html><meta charset="utf-8"><body style="margin:0;font:16px system-ui;display:grid;place-items:center;min-height:100vh;background:#fff;color:#111"><div style="text-align:center"><div style="font:600 44px ui-monospace,monospace;letter-spacing:.06em">${out.split('   ')[0]}</div><div style="color:#666;margin-top:6px">${out.split('\n')[0].split('   ')[1] ?? ''}</div></div>`,
  },
  'encrypt-text': {
    modes: ['Encrypt', 'Decrypt'], args: [['Password', '']], slow: true,
    sample: 'Meet at the usual place at 7.', placeholder: 'Text to encrypt, or a dst1.… blob to decrypt',
    run: (s, o) => (o.args[0] ? (o.mode === 'Decrypt' ? decryptText(s, o.args[0]) : encryptText(s, o.args[0])) : 'Enter a password to continue. AES-256-GCM, key from PBKDF2-SHA-256 (600,000 rounds).'),
  },
  'passphrase-generator': {
    noInput: true, random: true, args: [['Words', '6', 'range:3:12'], ['Separator', '-'], ['Capitalize', '', 'check'], ['Add a digit', '', 'check'], ['How many', '5', 'number']],
    run: (_, o) => {
      const [n, sep, caps, digit, many] = [+o.args[0], o.args[1], !!o.args[2], !!o.args[3], Math.min(50, Math.max(1, +o.args[4] || 1))];
      const bits = entropy(n, digit);
      return `${Array.from({ length: many }, () => passphrase(n, sep, caps, digit)).join('\n')}\n\n# ~${Math.floor(bits)} bits of entropy each (${WORDS.length} words). 60+ bits is strong for most accounts; 77+ for long-lived master passwords.`;
    },
  },
};

TOOLS['decrypt-text'] = { ...TOOLS['encrypt-text'], modes: ['Decrypt', 'Encrypt'] };

export { WORDS };
