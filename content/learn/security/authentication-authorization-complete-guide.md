---
title: 'Authentication: sessions, MFA and passkeys'
summary: >-
  Proving who a user is and keeping them logged in safely: session cookies
  done right, multi-factor authentication and its weak spots, passkeys,
  account recovery, and the difference between authentication and
  authorisation.
status: published
updated: '2026-12-11'
level: intermediate
---

# Authentication: sessions, MFA and passkeys

A company enforces SMS codes for every login, and an employee's account is taken over anyway. The attacker sent a convincing "IT security" email linking to a lookalike login page that forwarded everything to the real site in real time: password, then the SMS code, then the resulting session cookie. Multi-factor authentication didn't help, because every factor was typed into the attacker's page.

Authentication is the part of your app that attackers try first. Passwords get phished and reused, one-time codes can be relayed, and sessions can be stolen. Passkeys fix the biggest of these problems, and careful session handling covers most of the rest.

## Authentication versus authorisation

- **Authentication** (authn): who are you? Login, sessions, MFA.
- **Authorisation** (authz): what may you do? Roles, ownership checks, policies.

They're separate concerns, and most serious breaches are authorisation failures (see the web vulnerabilities lesson). Models for authorisation: **RBAC** (roles such as admin and editor), **ABAC** (rules on attributes, such as department or region), and **ReBAC** (relationships, such as "editor of this folder", as in Google's Zanzibar and OpenFGA).

## A session cookie login

![Sequence diagram: the browser posts email and password to /login; the server creates a session with a random 256-bit id in the session store; the server replies with Set-Cookie sid with HttpOnly, Secure and SameSite=Lax; the browser requests /account with the cookie; the server looks up the sid](/diagrams/sec-auth/session.svg)

For a web app, a server-side session behind a cookie is simple and robust:

- **Session IDs**: at least 128 bits of cryptographic randomness. Store sessions server-side (database or Redis), so you can list and revoke them.
- **Cookie flags**: `HttpOnly` (no JavaScript access), `Secure` (HTTPS only), `SameSite=Lax` or `Strict` (CSRF protection), and a `__Host-` name prefix to lock it to your exact origin.
- **Rotate the session ID on login** and on privilege changes, which prevents session fixation.
- **Expire sessions**: an idle timeout and an absolute lifetime, and real logout that deletes the server-side session.
- **Slow down guessing**: rate-limit login attempts per account and per IP, and give the same error for "unknown email" and "wrong password".

Use your framework's authentication library or a managed identity provider rather than building this from scratch.

## Multi-factor authentication

MFA combines something you know, have or are. Not all factors are equal:

- **SMS codes**: better than nothing, but vulnerable to SIM swapping and to real-time phishing.
- **Authenticator apps (TOTP)**: no SIM risk, still phishable by a relay page.
- **Push approvals**: vulnerable to "MFA fatigue" spam unless they require number matching.
- **Security keys and passkeys (FIDO2/WebAuthn)**: **phishing-resistant**, because the browser binds them to the real domain.

## Passkeys: nothing to phish

![Sequence diagram: the server sends a random challenge to the browser; the browser asks the authenticator to sign it for example.com; Face ID or a PIN unlocks the key on the authenticator; the authenticator returns a signature; the browser sends it and the server verifies it with the stored public key](/diagrams/sec-auth/passkey.svg)

A **passkey** is a key pair created per site. The private key stays on the user's device or password manager, synced across their devices by Apple, Google, Microsoft or 1Password. At login the server sends a challenge, the device asks for Face ID, a fingerprint or a PIN, and signs the challenge. The server stores only the public key, so a database breach leaks nothing reusable. The browser only signs for the real domain, so a lookalike site gets nothing. Passkeys are supported by all major browsers and platforms, and are now the best default login to offer, with a fallback for older devices.

## Account recovery is part of login

Attackers go after the weakest path, which is often "forgot password" or the support desk. Make reset links single-use and short-lived, notify users of security changes by email, re-authenticate before changing email, password or MFA settings, and give support staff a verification process that can't be talked around.

## Questions interviewers ask

- **Authentication versus authorisation?** Proving identity versus deciding what that identity may do.
- **Which cookie flags should a session cookie have?** HttpOnly, Secure and SameSite, ideally with the `__Host-` prefix.
- **Why rotate the session ID at login?** To prevent session fixation, where an attacker plants a known session ID.
- **Why is SMS MFA considered weak?** SIM swapping and real-time phishing relays can capture the codes.
- **Why are passkeys phishing-resistant?** The browser binds the signature to the real domain, and there's no secret to type into a fake site.
- **RBAC versus ReBAC?** Permissions by role, versus permissions from relationships to specific objects.
