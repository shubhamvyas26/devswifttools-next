---
title: Encryption for developers
summary: >-
  Symmetric and public-key encryption in practice: authenticated encryption
  with AES-GCM and ChaCha20-Poly1305, nonces, key exchange, envelope
  encryption with a KMS, and the move to post-quantum cryptography.
status: published
updated: '2026-12-11'
level: intermediate
---

# Encryption for developers

A service encrypts customer tokens with AES-GCM before storing them. The code generates the 12-byte nonce from a counter that resets to zero whenever the service restarts. After a few deploys, thousands of records share nonces under the same key. An attacker with read access to the database can now XOR records together to recover plaintext, and can forge records that decrypt as valid.

AES-GCM is an excellent algorithm. The bug was in how it was used, which is where almost all real-world crypto failures happen. The rule for developers: use a high-level library with safe defaults, understand the few parameters you still control, and never invent your own scheme.

## Authenticated encryption

![Flowchart: plaintext such as a card number, together with a key and a unique nonce, which must never be reused with the same key, goes into AES-GCM or ChaCha20-Poly1305; the output is ciphertext plus a tag, and any tampering makes decryption fail](/diagrams/sec-crypto/aead.svg)

**Symmetric** encryption uses one secret key to encrypt and decrypt. Always use **authenticated encryption** (AEAD), which also detects tampering:

- **AES-256-GCM**: very fast on CPUs with AES instructions, the most widely used.
- **ChaCha20-Poly1305**: fast everywhere, including phones without AES hardware.
- **AES-GCM-SIV** or **XChaCha20-Poly1305** when nonce management is risky: GCM-SIV tolerates accidental reuse, and XChaCha's 24-byte nonces are safe to pick at random.

The **nonce** must be unique for every message under a key. With 12-byte nonces, use a random nonce only up to about 2³² messages per key, then rotate the key. Store the nonce next to the ciphertext: it isn't secret.

Never use **ECB** mode (it reveals patterns, famously the "ECB penguin"), unauthenticated **CBC** or CTR, or homemade constructions. Libraries that make the right choice for you: **libsodium** (`crypto_secretbox`, `crypto_aead_*`), Google's **Tink**, Go's `crypto/cipher` AEAD interfaces, the Web Crypto API.

## Public keys agree, symmetric keys encrypt

![Flowchart: a key exchange with X25519, or X25519 combined with ML-KEM against quantum attacks, produces a shared secret that is never sent over the wire; keys are derived from it with HKDF; bulk data is then encrypted with AES-GCM, which is fast, at gigabytes per second](/diagrams/sec-crypto/hybrid.svg)

**Public-key** (asymmetric) cryptography uses a key pair. It solves key distribution: anyone can use your public key, only you hold the private one. But it's slow and limited in message size, so real systems combine both:

1. Use **key exchange** (X25519 Diffie-Hellman, or a **KEM** such as ML-KEM) to agree on a shared secret.
2. Derive symmetric keys from it with **HKDF**.
3. Encrypt the actual data with an AEAD.

That's how TLS 1.3, SSH, Signal, age and HPKE all work. RSA encryption is legacy: avoid it in new designs, and never use RSA with PKCS#1 v1.5 padding for encryption.

## Encrypting data at rest

- **Envelope encryption**: encrypt each record or file with its own **data key**, and encrypt that data key with a **key encryption key** held in a **KMS** (AWS KMS, Google Cloud KMS, Azure Key Vault, Vault Transit) or an HSM. The master key never leaves the KMS, and rotating it doesn't require re-encrypting all your data.
- **Know what each layer protects**: disk and database encryption protect stolen drives and backups, not an attacker who can query your database. Application-level encryption of sensitive fields protects against that too, at the cost of not being able to search those fields easily.
- **End-to-end encryption** means only the users' devices hold the keys, so even your servers can't read the content.

## Post-quantum cryptography

A large quantum computer would break RSA and elliptic-curve cryptography. Data recorded today could be decrypted later ("harvest now, decrypt later"), so migration has started:

- NIST standardised **ML-KEM** (FIPS 203) for key exchange and **ML-DSA** (FIPS 204) for signatures in August 2024.
- Major browsers and CDNs (Chrome, Firefox, Cloudflare and others) already use the **hybrid** key exchange X25519MLKEM768 in TLS by default, so a break of either algorithm alone isn't enough.
- Symmetric encryption with 256-bit keys and SHA-2 hashes stay secure.

For most developers the job is **crypto agility**: use current TLS libraries, keep them updated, and avoid hard-coding algorithms in data formats you can't change.

## Questions interviewers ask

- **Symmetric versus asymmetric encryption?** One shared key, fast, versus a key pair that solves distribution but is slow. Real systems use both.
- **Why use authenticated encryption?** It detects tampering as well as hiding content.
- **What happens if you reuse a nonce with AES-GCM?** Confidentiality and integrity both fail: plaintexts leak and forgeries become possible.
- **What is envelope encryption?** Data encrypted with data keys, which are themselves encrypted by a master key in a KMS.
- **What is "harvest now, decrypt later"?** Recording encrypted traffic today to decrypt once quantum computers can break the key exchange.
- **Why is ECB mode insecure?** Identical plaintext blocks give identical ciphertext blocks, revealing patterns.
