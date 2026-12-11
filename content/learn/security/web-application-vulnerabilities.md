---
title: Web application vulnerabilities
summary: >-
  The attacks that cause most real breaches: broken access control,
  injection, cross-site scripting, CSRF and SSRF, how each works, and the
  framework defaults and headers that prevent them.
status: published
updated: '2026-12-11'
level: intermediate
---

# Web application vulnerabilities

A user notices their invoice URL is `/invoices/48213`. They change it to `/invoices/48212` and see another company's invoice, then script it and download 60,000. The application checked that the user was logged in, but never that the invoice belonged to them.

That's an **IDOR** (insecure direct object reference), a form of **broken access control**, which tops the OWASP Top 10 list of web risks. Most breaches aren't clever cryptographic attacks. They're a handful of well-known mistakes, each with a well-known defence.

## Broken access control

Check authorisation on **every request, on the server, for the specific object**: not just "is logged in" but "may this user read invoice 48212?".

- Load objects through the user's scope: `WHERE id = $1 AND tenant_id = $2`.
- Deny by default, and centralise rules in one place (a policy layer, or a library such as Casbin, Cerbos or OpenFGA) rather than scattering checks.
- Hiding a button isn't access control. Neither are unguessable IDs: they help, but still check.
- Test it: automated tests that user A can't read user B's objects through every endpoint.

## Injection

Building a query from strings lets input become code:

```python
cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")   # vulnerable
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))  # parameterised
```

Always use **parameterised queries** or a query builder or ORM. The same rule applies to shell commands (pass argument arrays, never `shell=True` with user input), LDAP, NoSQL queries and template engines. For LLM prompts, the equivalent is **prompt injection**, covered in the AI lessons.

## Cross-site scripting

![Flowchart: an attacker posts a comment containing a script tag that sends document.cookie; it is saved in the database; the page renders it unescaped; it runs in every viewer's browser, as them, on your origin](/diagrams/sec-web/xss.svg)

**XSS** runs an attacker's JavaScript in your users' browsers, with their session. Defences, in order:

- **Escape output by default**: React, Vue, Svelte, Angular and server templates escape text automatically. The danger is the escape hatches: `dangerouslySetInnerHTML`, `v-html`, `innerHTML`. If you must render user HTML, sanitise it with **DOMPurify**.
- **Content Security Policy**: a header such as `script-src 'self' 'nonce-…'` blocks inline and unexpected scripts, limiting damage when escaping fails.
- **`HttpOnly` cookies**, so scripts can't read session cookies.
- Validate URLs before using them in `href` (block `javascript:`).

## CSRF

**Cross-site request forgery** makes a logged-in user's browser send a request to your site from another site, such as a hidden form posting to `/transfer`. Defences: **`SameSite=Lax`** or `Strict` cookies (Lax is the default in modern browsers), anti-CSRF tokens on state-changing forms, checking the `Origin` header, and never changing state on `GET`.

## SSRF

![Flowchart: an "import from URL" feature is given url=http://169.254.169.254/…; your server fetches it from inside the network; the cloud metadata service returns temporary credentials; the attacker gets the credentials](/diagrams/sec-web/ssrf.svg)

**Server-side request forgery** tricks your server into fetching an internal URL: the cloud metadata service, an admin panel, or internal APIs. It's how the 2019 Capital One breach obtained cloud credentials. Defences:

- Allow-list destinations where possible.
- Resolve the hostname and block private, loopback and link-local addresses, and re-check after redirects (attackers use DNS tricks).
- Require IMDSv2 on AWS, which needs a session token a simple SSRF can't get.
- Run URL-fetching features in an isolated network with no access to internal services.

## The baseline

HTTPS everywhere with HSTS. Security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `frame-ancestors` against clickjacking). Rate limiting on logins and expensive endpoints. Up-to-date dependencies. Errors that don't leak stack traces. And logging of security events, so you can tell what happened.

## Questions interviewers ask

- **What is an IDOR?** Accessing another user's object by changing an ID, because the server doesn't check ownership.
- **How do you prevent SQL injection?** Parameterised queries, never string-built SQL.
- **What is XSS and how do you prevent it?** Injected script running in users' browsers. Escape output, sanitise HTML, use CSP and HttpOnly cookies.
- **How does SameSite help against CSRF?** The browser doesn't send the cookie on cross-site requests.
- **What is SSRF?** Making the server fetch attacker-chosen URLs, reaching internal services. Allow-list and block internal addresses.
- **What is the top web risk in OWASP's list?** Broken access control.
