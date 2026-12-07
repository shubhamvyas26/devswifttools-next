---
title: OAuth and social login
summary: >-
  How "Sign in with Google or GitHub" works: OAuth 2.0 and OpenID
  Connect, the authorization code flow with PKCE, the state parameter
  and login CSRF, validating ID tokens, exact redirect URIs, linking
  accounts safely by verified email, scopes, and libraries to use.
status: published
updated: '2026-12-06'
level: intermediate
---

# OAuth and social login

An app adds "Sign in with GitHub". The callback handler takes the `code` from the URL, exchanges it for a token, and logs in whoever the token belongs to. It never generated or checked a `state` value.

An attacker starts a GitHub login on the app with **their own** account, stops before the callback, and sends the victim the callback link with the attacker's code. The victim clicks it and is now silently logged in as the attacker. Anything they save next, a payment card or private files, lands in the attacker's account. This is **login CSRF**, and the fix is part of the protocol:

1. Before redirecting to the provider, generate a random `state`, store it in the user's session (or a short-lived cookie), and send it with the request.
2. In the callback, reject the request unless the returned `state` matches the stored one, then discard it.

OAuth is full of steps like this: each one looks optional and closes a specific attack.

## OAuth 2.0 and OpenID Connect

- **OAuth 2.0** is about **authorisation**: letting your app act on a user's behalf at another service ("read this user's GitHub repositories") with an **access token**.
- **OpenID Connect (OIDC)** adds **authentication** on top: an **ID token** (a JWT) that says who the user is. "Sign in with Google" is OIDC.

GitHub's login is plain OAuth: you get an access token and call its API to find out who the user is. Google, Microsoft, Apple and most identity providers (Auth0, Okta, Keycloak) speak OIDC.

## The authorization code flow with PKCE

![Sequence diagram: the app redirects the browser to the provider's authorize endpoint with client_id, redirect_uri, scope, state and a PKCE code_challenge; the user signs in and consents; the provider redirects back with a code and the state; the app checks the state and exchanges the code plus code_verifier for tokens; the app validates the ID token and signs the user in](/diagrams/nodejs/oauth-social-auth.svg)

**PKCE** (Proof Key for Code Exchange): the app creates a random `code_verifier`, sends its SHA-256 hash (`code_challenge`) in step 1, and the verifier itself in step 4. A stolen authorisation code is useless without the verifier. It's required for mobile apps and SPAs, and recommended for every client; OAuth 2.1 makes it mandatory.

The implicit flow (tokens returned directly in the URL) is deprecated; don't use it.

## Validating what comes back

- **`state`** matches what you stored (login CSRF).
- **ID token**: signature (against the provider's published keys), `iss` (the provider), `aud` (your client ID), `exp`, and the `nonce` you sent, which stops replay. A library does this; never just decode the token.
- **Redirect URIs** must be registered **exactly** with the provider, with no wildcards. A loose match lets an attacker send codes to their own page.
- **The client secret** stays on the server, never in browser or mobile code.

## Linking accounts

When a social login arrives with an email address, it's tempting to attach it to the existing account with that email. Only do so if the provider says the email is **verified** (`email_verified: true` in OIDC), and preferably after the user proves they own the existing account. Otherwise someone who registers the victim's address, unverified, at some provider can take over the victim's account.

Store the provider's stable user ID (`sub` in OIDC, the numeric ID on GitHub) as the link, not the email, which can change.

## Scopes and tokens

Ask for the fewest scopes you need (`openid email profile` for login). If you keep access or refresh tokens to call the provider's API later, encrypt them at rest, refresh them when they expire, and handle the user revoking access.

## Libraries

Don't implement the protocol by hand.

| Library | Fits |
|---|---|
| `openid-client` | Any OIDC/OAuth provider from Node; certified, low level |
| Auth.js (NextAuth) | Next.js and other frameworks; many providers built in |
| Better Auth, Lucia-style guides | Full auth in your own database, with social providers |
| Passport strategies | Express apps, older but widespread |
| Hosted (Auth0, Clerk, Cognito, Keycloak) | Offload login, MFA and user management entirely |

## Questions interviewers ask

- **OAuth versus OpenID Connect?** OAuth grants access to resources; OIDC adds an ID token proving who the user is.
- **What is the `state` parameter for?** Binding the callback to the browser that started the login, preventing login CSRF.
- **What does PKCE protect against?** Intercepted authorisation codes; without the verifier they can't be exchanged.
- **Why must redirect URIs match exactly?** Loose matching lets attackers redirect codes to pages they control.
- **How do you validate an ID token?** Check signature, issuer, audience, expiry and nonce, with a library.
- **When is it safe to link a social login to an existing account by email?** Only when the provider marks the email verified, ideally with the user confirming.
- **Why is the implicit flow deprecated?** Tokens in URLs leak through history, logs and referrers; code flow with PKCE replaces it.
