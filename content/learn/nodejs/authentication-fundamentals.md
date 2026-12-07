---
title: Authentication
summary: >-
  Proving who a user is, safely: password hashing with scrypt or
  Argon2 instead of SHA-256, login flows that don't leak which accounts
  exist, brute-force protection, sessions versus tokens, JWTs and their
  pitfalls, multi-factor authentication, passkeys, and password reset.
status: published
updated: '2026-12-06'
level: intermediate
---

# Authentication

A startup stores passwords as SHA-256 hashes, reasoning that hashes can't be reversed. Then the users table leaks. Hashes can't be reversed, but they can be **guessed**: hash every likely password and compare. On one laptop CPU core, Node computed about **1.5 million** SHA-256 hashes per second; a GPU does billions. Most users' passwords fall within hours.

Password hashing needs a function that's **deliberately slow** and uses memory, so each guess is expensive. With Node's built-in `scrypt` at a strong setting, one hash took about **200 ms**: five guesses per second per core instead of 1.5 million.

```js
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const scryptAsync = promisify(scrypt);
const params = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password.normalize("NFKC"), salt, 64, params);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password, stored) {
  const [, salt, hash] = stored.split("$");
  const expected = Buffer.from(hash, "base64");
  const actual = await scryptAsync(password.normalize("NFKC"), Buffer.from(salt, "base64"), expected.length, params);
  return timingSafeEqual(actual, expected);
}
```

Argon2id (the `argon2` package) is the current first choice; scrypt and bcrypt are acceptable. A unique random **salt** per password stops one guess from cracking every user with the same password. Store the parameters with the hash so you can raise them later and rehash on the next login.

Both functions are async on purpose: they run on libuv's thread pool, not the event loop ([architecture](/learn/nodejs/nodejs-architecture-deep-dive)).

## Logging in without leaking

- **Same answer for every failure.** "Invalid email or password", whether the email exists or not. Different messages let attackers list your users.
- **Same timing.** If an unknown email returns instantly while a known one runs a 200 ms hash, timing reveals which emails exist. Hash against a dummy value when the user isn't found.
- **Limit attempts** per account and per IP, with growing delays, and alert on spikes. Credential stuffing (passwords leaked elsewhere) is the most common attack on logins.
- **Check new passwords against breach lists** (the Have I Been Pwned range API checks without revealing the password), and allow long passwords; length matters more than symbol rules.

## After login: sessions or tokens

![Diagram: with a session, the browser sends a random session ID in a cookie and the server looks it up in a store on every request, so it can revoke it instantly; with a signed token such as a JWT, the server verifies the signature locally with no lookup, but cannot revoke it before it expires](/diagrams/nodejs/authentication-fundamentals.svg)

Once the password checks out, the server issues something the client sends with later requests.

| | Server-side sessions | Self-contained tokens (JWT) |
|---|---|---|
| Client holds | A random session ID in a cookie | A signed token with claims (user ID, expiry) |
| Server stores | Session data (database, Redis) | Nothing per user |
| Logout, revoke | Delete the session: immediate | Hard: the token is valid until it expires |
| Best for | Web apps, most cases | Service-to-service calls, short-lived API access |

For a web application talking to its own backend, server-side sessions in a secure cookie are simpler and safer ([sessions](/learn/nodejs/session-security)).

## JWT pitfalls

A JWT is three base64url parts: header, payload, signature. The payload is **encoded, not encrypted**: anyone can decode it, so never put secrets in it.

- **Verify, don't just decode.** Use `jwt.verify` (or `jose`'s `jwtVerify`), never a decode function, before trusting claims.
- **Pin the algorithm** (`algorithms: ["ES256"]`) so a token can't choose its own (the old `alg: "none"` and HS/RS confusion attacks).
- **Check expiry, issuer and audience.** Keep access tokens short-lived (minutes), with a refresh token that's stored server-side, rotated on use, and revocable.
- **Use strong keys**: a long random secret for HMAC, or asymmetric keys when other services verify tokens.

## Multi-factor and passkeys

A second factor stops most account takeovers even when the password leaks:

- **TOTP** apps (time-based codes): widely supported, phishable.
- **SMS codes**: better than nothing; vulnerable to SIM swapping.
- **Passkeys (WebAuthn)**: a key pair per site, stored on the user's device and unlocked with a fingerprint, face or PIN. The private key never leaves the device, and the browser only signs for the real domain, so passkeys **can't be phished**. Libraries such as SimpleWebAuthn handle the server side.

Offer passkeys as the primary option where you can; they replace both the password and the second factor.

## Password reset

1. Generate a random token (`randomBytes(32).toString("base64url")`), store only its **hash** with an expiry of an hour or less, and email a link containing the token.
2. Give the same response whether or not the email exists.
3. On use, check the hash and expiry, set the new password, delete the token, and **invalidate existing sessions**.

Storing the token's hash means a database leak doesn't hand out working reset links.

## Questions interviewers ask

- **Why not store passwords with SHA-256?** It's fast, so leaked hashes can be guessed by the billion; use a slow, memory-hard function.
- **What does a salt do?** Makes each hash unique, so one guess can't be checked against every user at once.
- **Which password hashing algorithm should you use?** Argon2id first; scrypt or bcrypt are acceptable.
- **Sessions or JWTs?** Sessions for web apps (easy revocation); short-lived JWTs for service-to-service access.
- **Is a JWT's payload secret?** No; it's only base64url-encoded. It's signed, not encrypted.
- **Why are passkeys phishing-resistant?** The browser binds each credential to its real domain and the private key never leaves the device.
- **How do you prevent account enumeration?** Identical messages and timing for existing and unknown accounts.
