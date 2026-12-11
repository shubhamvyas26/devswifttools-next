---
title: OAuth 2 and OpenID Connect
summary: >-
  Delegated access without sharing passwords: the authorization code flow
  with PKCE, access and refresh tokens, OpenID Connect for login, JWT
  validation pitfalls, and where to keep tokens in browser apps.
status: published
updated: '2026-12-11'
level: advanced
---

# OAuth 2 and OpenID Connect

An API accepts JWTs and checks their signature. An attacker takes a valid token issued for a *different* application that uses the same identity provider, and calls the API with it. The signature is valid, so the API lets them in. It never checked the `aud` (audience) claim, which says who the token was meant for.

OAuth is a set of flows for handing out limited access tokens without sharing passwords. It's not hard to use correctly with a good library, but every security bug in it comes from skipping one specific check.

## The roles

- **Resource owner**: the user.
- **Client**: the application wanting access, such as your web app or a CLI.
- **Authorization server** (identity provider): Auth0, Okta, Entra ID, Keycloak, Google, and others. It logs the user in and issues tokens.
- **Resource server**: the API that accepts tokens.

**OAuth 2** is about *authorisation*: "this app may read your calendar". **OpenID Connect** (OIDC) adds *authentication* on top: an **ID token** saying who the user is. "Sign in with Google" is OIDC.

## Authorization code flow with PKCE

![Sequence diagram: the app redirects to the identity provider with client_id and a code_challenge; the user logs in and the provider returns a code; the app sends the code with the code_verifier; the provider returns an access token and refresh token; the app calls the API with Authorization: Bearer token](/diagrams/sec-oauth/pkce.svg)

The **authorization code flow** is the one to use for web, mobile and single-page apps:

1. The app generates a random **code verifier** and sends its hash (the **code challenge**) in the redirect, along with a random `state` value.
2. The user logs in at the identity provider, which redirects back with a short-lived **code**.
3. The app checks `state`, then exchanges the code *plus the verifier* for tokens. **PKCE** means a stolen code is useless without the verifier.

**OAuth 2.1** consolidates current best practice: PKCE for every client, exact redirect URI matching, and no **implicit** or **password** grants. Other flows: **client credentials** for service-to-service calls, and the **device flow** for TVs and CLIs.

## Tokens

- **Access tokens** are short-lived (minutes to an hour) and sent to APIs. They may be opaque strings that the API checks with the provider (introspection), or JWTs it verifies locally.
- **Refresh tokens** get new access tokens without a new login. They're powerful: store them securely, use **rotation** (each use returns a new refresh token and invalidates the old one), and revoke them on logout.
- **Scopes** limit what a token can do (`calendar.read`). The API must still apply its own authorisation rules, such as "this user can read this document".

## What an API must check in a JWT

![Flowchart: for an incoming JWT, check the signature with the issuer's key and a pinned algorithm; then the claims iss, aud, exp and nbf; then permissions: scopes, then your own access rules](/diagrams/sec-oauth/jwt.svg)

A **JWT** is a signed, base64-encoded JSON payload. It's readable by anyone, so never put secrets in it. Verify with a maintained library, and check:

- **Signature**, using keys from the issuer's JWKS endpoint, with the **algorithm pinned** on your side. Never trust the token's own `alg` header, and reject `none`.
- **`iss`** (issuer) and **`aud`** (audience), the check missed in the bug above.
- **`exp`** and **`nbf`** (expiry and not-before), with small clock skew.

JWTs can't easily be revoked before they expire, which is why access tokens should be short-lived.

## Tokens in browser apps

Storing tokens in `localStorage` exposes them to any XSS bug. The widely recommended pattern for single-page apps is a **backend for frontend** (BFF): a small server-side component does the OAuth flow, keeps tokens server-side, and gives the browser an `HttpOnly`, `Secure`, `SameSite` session cookie. That turns token handling back into ordinary session security.

## Questions interviewers ask

- **OAuth versus OpenID Connect?** OAuth delegates access to APIs. OIDC adds an ID token to authenticate the user.
- **What does PKCE protect against?** Stolen authorization codes. Exchanging the code requires the secret verifier.
- **Why is the implicit flow deprecated?** It returned tokens in the URL, exposing them in history and logs.
- **What must you check when validating a JWT?** Signature with a pinned algorithm, issuer, audience and expiry.
- **Why keep access tokens short-lived?** JWTs can't be revoked easily, so short lifetimes limit damage from theft.
- **Where should a browser app store tokens?** Ideally not in the browser at all: use a backend-for-frontend with an HttpOnly session cookie.
