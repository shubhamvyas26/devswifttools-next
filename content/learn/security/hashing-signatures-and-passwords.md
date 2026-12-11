---
title: Hashing, signatures and storing passwords
summary: >-
  Cryptographic hashes and what they guarantee, HMAC for authenticating
  messages, digital signatures with Ed25519, and the right way to store
  passwords with Argon2id, plus the mistakes that leak them.
status: published
updated: '2026-12-11'
level: intermediate
---

# Hashing, signatures and storing passwords

A breached forum's database leaks 2 million password hashes, all unsalted SHA-256. Within a day, attackers recover 1.4 million of the passwords. SHA-256 wasn't "broken": it's designed to be fast, so a single GPU can try billions of guesses per second, and with no salt, one guess tests every account at once.

Hash functions are one of the most useful tools in security, and the wrong one for passwords. Knowing what each primitive guarantees, and what it doesn't, is the difference between a secure design and a breach headline.

## Cryptographic hashes

A hash function maps any input to a fixed-size digest. A **cryptographic** hash adds three properties: you can't find an input for a given digest (preimage resistance), you can't find two inputs with the same digest (collision resistance), and any change to the input changes the digest completely.

- **Use**: SHA-256 and SHA-512 (SHA-2), SHA-3, BLAKE2 and BLAKE3.
- **Avoid**: MD5 and SHA-1. Practical collisions exist for both. Fine for non-security checksums, never for signatures or integrity against attackers.

Uses: file and download integrity, content addressing (Git objects, container image digests), deduplication, and as building blocks inside signatures and key derivation.

A plain hash proves data hasn't changed only if the attacker can't replace the hash too. To authenticate a message with a shared secret, use **HMAC** (`HMAC-SHA256(key, message)`), as webhook signatures from Stripe and GitHub do. Compare MACs with a **constant-time** function (`hmac.compare_digest`, `crypto.timingSafeEqual`), never `==`, which leaks how many bytes matched.

## Signatures prove who sent it

![Flowchart: a message such as release v2.4.1.tar.gz is signed with a private key using Ed25519; anyone can verify it with the public key; the result is valid or not, and any changed byte fails](/diagrams/sec-hash/sign.svg)

A **digital signature** uses a key pair: the private key signs, the public key verifies. Unlike HMAC, verifiers can't forge signatures, so one public key can be shared widely. Signatures protect software releases and container images (Sigstore, cosign), Git commits, JWTs, TLS certificates and package registries.

- **Ed25519**: fast, small, hard to misuse. The default for new designs.
- **ECDSA P-256**: widely supported, including in hardware and WebAuthn.
- **RSA-PSS** with 3072-bit keys or more: legacy compatibility.
- **ML-DSA** (FIPS 204, 2024): the standardised post-quantum signature scheme, being adopted alongside classical signatures.

## Storing a password

![Flowchart: the password from the user and a random 16-byte salt, unique per user, go into Argon2id, which is deliberately slow and memory-hard; you store the salt, parameters and hash, never the password](/diagrams/sec-hash/password.svg)

Password hashing must be **slow** and **salted**:

- A unique random **salt** per user means identical passwords get different hashes, and every guess must be computed per account.
- A **slow, memory-hard** function makes each guess expensive, especially on GPUs. Use **Argon2id** (OWASP suggests at least 19 MiB of memory, 2 iterations), or **scrypt**, or **bcrypt** with cost 12 or more (note bcrypt only uses the first 72 bytes). PBKDF2 with a high iteration count is acceptable where FIPS rules require it.
- Use your framework's or a well-known library's password API. It stores the algorithm and parameters with the hash, so you can raise the cost later and rehash on the next login.

Modern password policy, following NIST's SP 800-63B guidelines: allow long passphrases (at least 64 characters), require a reasonable minimum length, check new passwords against breached-password lists (such as Have I Been Pwned's k-anonymity API), and drop forced periodic changes and composition rules like "one symbol". Better still, offer **passkeys** and multi-factor authentication, covered in the authentication lesson.

## Questions interviewers ask

- **Why not store passwords with SHA-256?** It's fast, so attackers can test billions of guesses per second. Use a slow, salted, memory-hard function like Argon2id.
- **What does a salt protect against?** Precomputed tables and cracking many accounts with one guess.
- **HMAC versus a digital signature?** HMAC uses a shared secret, so any holder can create a tag. A signature uses a private key and anyone can verify with the public key.
- **Why compare MACs in constant time?** Ordinary comparison returns early, leaking timing information about how much matched.
- **Is MD5 safe for anything?** Only non-security checksums. Collisions are practical.
