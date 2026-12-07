---
title: Cryptography in Go
summary: >-
  Go's crypto packages for working developers: hashes and HMAC, AES-GCM and
  why nonces must never repeat, signatures with Ed25519, key agreement,
  secure randomness, password hashing, and the post-quantum algorithms now
  in the standard library.
status: published
updated: '2026-12-06'
level: intermediate
---

# Cryptography in Go

A service encrypts payment instructions with AES-GCM, which is exactly the right algorithm. To keep the code simple, the nonce is a fixed 12 zero bytes. Every message is still unreadable on its own. But anyone who captures two ciphertexts and knows one plaintext can recover the other:

```go
nonce := make([]byte, 12) // the same nonce every time: the bug
c1 := gcm.Seal(nil, nonce, []byte("pay alice $100"), nil)
c2 := gcm.Seal(nil, nonce, []byte("pay bob   $999"), nil)

// c1 XOR c2 XOR known plaintext = the other plaintext
// prints: pay bob   $999
```

A repeated nonce also lets an attacker forge GCM's authentication tags. The algorithm was fine; the way it was used wasn't. That's how most cryptography fails in practice, so this lesson is less about the mathematics and more about choosing the right tool and using it the way it expects.

## Three guarantees

| Guarantee | Meaning | Provided by |
|---|---|---|
| Confidentiality | Only the intended reader can read it | Encryption |
| Integrity | It wasn't changed | Hashes, MACs, AEAD tags |
| Authenticity | It came from who it claims | MACs (shared key), signatures (key pair) |

![Flowchart: confidentiality comes from encryption; integrity from hashes, MACs and AEAD tags; authenticity from MACs with a shared key or signatures with a key pair; AES-GCM, an AEAD, provides both confidentiality and integrity](/diagrams/go/crypto-package.svg)

Security must rest on the secrecy of the *key*, never of the algorithm. And don't design your own scheme: combine standard building blocks, and prefer higher-level APIs that make misuse hard.

## Hashes and HMAC

A hash turns any input into a fixed-size fingerprint. It's one-way, collision-resistant, and any change to the input changes the output completely. Use `crypto/sha256` or `crypto/sha512` (`crypto/sha3` exists too). MD5 and SHA-1 are broken for security purposes.

A hash alone proves nothing about *who* produced the data: anyone can recompute it. An **HMAC** mixes in a secret key, so only key holders can produce a valid tag. It's how webhook signatures, signed cookies and request signing work:

```go
mac := hmac.New(sha256.New, secret)
mac.Write(body)
expected := mac.Sum(nil)

if !hmac.Equal(expected, receivedSig) { // constant-time comparison
	return errBadSignature
}
```

Compare MACs with `hmac.Equal`, never `bytes.Equal` or `==`: those return early at the first differing byte, and the timing difference can leak the correct tag byte by byte.

## Symmetric encryption: AES-GCM

One secret key encrypts and decrypts. AES is the standard cipher, hardware-accelerated on modern CPUs, but a block cipher needs a *mode*. Use **AES-GCM**, an AEAD (authenticated encryption with associated data): it encrypts and adds a tag, so any tampering is detected when decrypting. ChaCha20-Poly1305 is the alternative on hardware without AES instructions.

The nonce rule is absolute: **never use the same nonce twice with the same key**. Go 1.24's `cipher.NewGCMWithRandomNonce` removes the problem by generating a random nonce for every message and putting it in front of the ciphertext:

```go
block, err := aes.NewCipher(key) // 32 bytes for AES-256
if err != nil {
	return err
}
aead, err := cipher.NewGCMWithRandomNonce(block)
if err != nil {
	return err
}

ct := aead.Seal(nil, nil, plaintext, []byte("user:42")) // nonce chosen for you
pt, err := aead.Open(nil, nil, ct, []byte("user:42"))
```

The last argument is *associated data*: authenticated but not encrypted. Bind the ciphertext to its context, such as the user ID or record ID, so it can't be cut and pasted onto another record. Opening with `"user:43"` fails with `message authentication failed`.

## Public-key cryptography

A key pair: the public key can go to anyone, the private key stays secret. It lets strangers agree on keys and verify signatures, but it's much slower than symmetric crypto, so it's used to set up a symmetric key or sign small things.

| Algorithm | Use | Notes |
|---|---|---|
| **Ed25519** | Signatures | Fast, small keys, deterministic, hard to misuse. Prefer it for new designs. |
| ECDSA (P-256) | Signatures | Common in TLS certificates and JWTs (`ES256`). |
| RSA | Signatures, encryption | Needs 2048-bit keys at least, 3072 preferred. Use PSS for signing, OAEP for encryption. |
| **X25519** (ECDH) | Key agreement | Two sides exchange public values and compute the same shared secret. What TLS uses. `crypto/ecdh`. |

```go
pub, priv, err := ed25519.GenerateKey(nil) // nil means crypto/rand
sig := ed25519.Sign(priv, msg)
ok := ed25519.Verify(pub, msg, sig)
```

A signature proves origin and integrity, and unlike an HMAC, the verifier can't forge one, because they only hold the public key.

## Randomness

Keys, nonces, salts, session IDs and reset tokens must come from `crypto/rand`. `math/rand` and `math/rand/v2`'s default generators are predictable and must never produce anything secret. Since Go 1.24, `rand.Text()` returns a 26-character random string with 128 bits of entropy, ready to use as a token, and `rand.Read` never fails.

## Keys from other secrets

| Starting from | Use | Package |
|---|---|---|
| A strong secret (a shared key, a DH output) | HKDF, to derive separate keys per purpose | `crypto/hkdf` (Go 1.24) |
| A password | A deliberately slow, salted hash | see below |

### Password hashing

Never store passwords encrypted or with a plain hash. Use a slow function with a per-password salt, so each guess costs an attacker real time and identical passwords hash differently:

| Function | Notes |
|---|---|
| **Argon2id** | The current recommendation. Memory-hard, so GPU and ASIC cracking gets expensive. `golang.org/x/crypto/argon2`. |
| bcrypt | Long-standing and fine. Ignores input past 72 bytes. `golang.org/x/crypto/bcrypt`. |
| PBKDF2 | In the standard library since Go 1.24 (`crypto/pbkdf2`). Use it when FIPS approval is required; not memory-hard. |

Store the algorithm and parameters with each hash so you can raise the cost later and rehash on the user's next login.

## Keys and certificates in practice

- **Rotation.** Tag every ciphertext and token with a key ID. New data uses the new key; old data still decrypts with the old one until it's re-encrypted.
- **Storage.** Keep keys in a secrets manager or KMS, never in the repository or the image.
- **Certificates.** An X.509 certificate binds a public key to a name, signed by a certificate authority. They expire: automate renewal with ACME (Let's Encrypt, `autocert`, cert-manager) and alert before expiry.

## Post-quantum cryptography

A large quantum computer would break RSA and elliptic-curve cryptography. Traffic recorded today could be decrypted then, so key exchange is being moved first. Go now ships the NIST post-quantum standards:

| Version | Addition |
|---|---|
| 1.24 | `crypto/mlkem` (ML-KEM key encapsulation). TLS uses a hybrid X25519 + ML-KEM key exchange by default. |
| 1.26 | `crypto/hpke`, hybrid public-key encryption, with post-quantum options. |
| 1.27 | `crypto/mldsa`, ML-DSA post-quantum signatures. |

For most services this needs no code at all: keep Go up to date and TLS negotiates the hybrid exchange.

## Questions interviewers ask

- **What's the difference between a hash, an HMAC and a signature?** A hash proves integrity only; an HMAC adds a shared secret key; a signature uses a private key that verifiers don't have.
- **Why must AES-GCM nonces never repeat?** A repeated nonce with the same key leaks the XOR of plaintexts and allows tag forgery.
- **How does Go help avoid nonce reuse?** `cipher.NewGCMWithRandomNonce` (Go 1.24) generates a nonce per message.
- **Why compare MACs with `hmac.Equal`?** It runs in constant time, so timing doesn't reveal how many bytes matched.
- **How should passwords be stored?** With a slow, salted hash: Argon2id, bcrypt, or PBKDF2 where FIPS requires it.
- **Why is `math/rand` dangerous for tokens?** Its output is predictable; use `crypto/rand`.
- **Which signature algorithm would you choose for a new design?** Ed25519.
- **What has Go done about quantum computers?** ML-KEM, hybrid TLS key exchange by default, HPKE and ML-DSA in the standard library.
