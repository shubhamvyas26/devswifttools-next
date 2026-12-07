---
title: Securing Node applications
summary: >-
  The vulnerabilities that hit Node services and how to close them:
  prototype pollution, injection of every kind, ReDoS, SSRF, XSS and
  security headers, secrets handling, dependency risk, the permission
  model, and a checklist mapped to the OWASP Top 10.
status: published
updated: '2026-12-06'
level: advanced
---

# Securing Node applications

A settings endpoint deep-merges the request body into the user's preferences with a small hand-written `merge` function. Someone sends:

```json
{ "__proto__": { "isAdmin": true } }
```

The merge walks into `__proto__`, which is `Object.prototype` itself, and sets `isAdmin` there. Run in Node, afterwards **every object in the process** answered `({}).isAdmin === true`, including the empty `{}` the permissions check uses for a guest. This is **prototype pollution**, a JavaScript-specific vulnerability that has hit lodash, jQuery and many other libraries.

Defences:

- Validate input with a schema that only allows known keys ([REST APIs](/learn/nodejs/building-rest-apis)).
- In merge or set-by-path code, skip `__proto__`, `constructor` and `prototype` keys.
- Use `Map`, or objects made with `Object.create(null)`, for user-keyed data.
- Run with `node --disable-proto=delete`, which removes the `__proto__` accessor (verified: `({}).__proto__` is then `undefined`).

## Injection, in every form

Anywhere input is combined with code or commands:

| Kind | Fix |
|---|---|
| SQL | Parameterised queries ([PostgreSQL](/learn/nodejs/postgresql-integration)) |
| NoSQL operators | Type-check input ([MongoDB](/learn/nodejs/mongodb-integration)) |
| Shell commands | `execFile`/`spawn` with argument arrays, never `exec` ([child processes](/learn/nodejs/child-processes-workers)) |
| Paths | Resolve and check against a root ([core modules](/learn/nodejs/core-modules)) |
| HTML | Escape on output; templating engines and React do by default |
| Code | Never `eval`, `new Function` or `vm` on input; `vm` is not a sandbox |

## ReDoS

Some regular expressions take exponential time on certain inputs. The pattern `/^(a+)+$/` against `"a".repeat(28) + "!"`, just 29 characters, took **13.5 seconds** on Node 26, blocking the event loop the whole time, so every other request waited too.

- Avoid nested quantifiers like `(a+)+` and `(.*)*` on user input.
- Limit input length before matching.
- Use well-tested validators (for emails, URLs) instead of home-made patterns, and lint with `eslint-plugin-regexp` or `safe-regex` tools.

## SSRF

![Flowchart: a feature fetches a user-supplied URL; an attacker gives http://169.254.169.254, the cloud metadata address, and the server fetches its own credentials; resolving the host and refusing private and link-local addresses, or allowlisting hosts, blocks it](/diagrams/nodejs/security-best-practices.svg)

A feature that fetches a URL the user supplies ("import from URL", webhooks, link previews) can be pointed at **your** internal network: `http://169.254.169.254/` (the cloud metadata service, which hands out credentials), `http://localhost:6379`, internal admin panels.

- Allow only `http`/`https`, and prefer an allow-list of hosts.
- Resolve the hostname and reject private, loopback and link-local addresses, then connect to the address you checked (otherwise DNS can change between check and connect).
- Don't follow redirects blindly; re-check each hop.
- Run fetchers in a network segment with no access to internal services.

## Browser-facing defences

- **Security headers** with `helmet`: a Content Security Policy (the strongest defence against XSS), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, frame protection.
- **CORS** with explicit origins; it relaxes browser protections, it doesn't add any.
- **Cookies** set `HttpOnly`, `Secure` and `SameSite` ([sessions](/learn/nodejs/session-security)).

## Secrets

- Load from the environment or a secret manager (Vault, AWS Secrets Manager, Doppler), never from the repository. Add `.env` to `.gitignore`, and scan commits with gitleaks or GitHub secret scanning.
- Don't log secrets or full request bodies; redact `authorization`, `cookie` and password fields in your logger.
- Rotate keys, and give each service only the permissions it needs.

## Dependencies

Most code in a Node app is from npm. Use lockfiles and `npm ci`, run `npm audit` in CI, update regularly with Renovate or Dependabot, disable install scripts by default, and remove packages you don't need ([modules and packages](/learn/nodejs/modules-and-packages)).

## The permission model

`node --permission` (stable since 23.5) denies file system, child process, worker and native addon access unless granted:

```bash
node --permission --allow-fs-read=./config --allow-fs-write=./uploads app.js
```

Denied operations throw `ERR_ACCESS_DENIED`. It limits the damage a compromised dependency can do; it's a seatbelt, not a sandbox for running untrusted code.

## Also essential

- **Rate limits** on login, signup, password reset and expensive endpoints.
- **Body and upload size limits**; validate file types by content, not by name.
- **Run as a non-root user** in containers ([Docker](/learn/nodejs/containerization-docker)).
- **Keep Node on a supported LTS** and patch promptly; security releases are announced in advance.
- **Log security events** (logins, failures, permission changes) and alert on anomalies.

## Questions interviewers ask

- **What is prototype pollution?** Writing to `Object.prototype` through keys like `__proto__`, affecting every object in the process.
- **What is ReDoS?** A regex with catastrophic backtracking that blocks the event loop on crafted input.
- **What is SSRF, and why is cloud metadata a target?** Making the server fetch attacker-chosen URLs; metadata endpoints hand out credentials.
- **What does a Content Security Policy do?** Restricts where scripts and other resources may load from, blunting XSS.
- **Is Node's `vm` module a security sandbox?** No; never run untrusted code with it.
- **What does `--permission` do?** Denies file system, process and addon access unless explicitly allowed.
- **How do you keep secrets out of a repository?** Environment variables or a secret manager, `.gitignore`, and secret scanning.
