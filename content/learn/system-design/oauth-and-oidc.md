---
title: OAuth 2.0 and OpenID Connect
summary: >-
  Letting an app act on a user's behalf without their password (OAuth
  2.0) and letting it know who the user is (OpenID Connect): the roles,
  the authorization code flow with PKCE, access, refresh and ID tokens,
  scopes, and the mistakes that cause breaches.
status: published
updated: '2026-12-07'
level: intermediate
---
## The app that asked for your email password

In the early 2010s, a popular app offered to find your friends by importing your contacts. To do it, it asked for your email address **and your email password**, logged in as you, and read your address book. It could also have read every email, sent mail as you, and kept the password for ever. Users had no way to grant "contacts only" or to take access back without changing their password. OAuth exists so that never has to happen.

## Two jobs, two standards

- **OAuth 2.0** is about **authorization**: letting an app access specific things on a user's behalf ("read my calendar"), without seeing their password, for a limited time, revocably.
- **OpenID Connect (OIDC)** is a thin layer on top of OAuth that adds **authentication**: telling the app **who the user is**. "Sign in with Google" is OIDC.

Using plain OAuth for login ("they gave us a token, so they must be this user") is a classic mistake; OIDC exists to do it properly.

## The roles

| Role | Who | Example |
|---|---|---|
| Resource owner | The user | You |
| Client | The app that wants access | A scheduling app |
| Authorization server | Issues tokens after the user consents | Google's or Okta's login service |
| Resource server | The API holding the data | Google Calendar's API |

## The authorization code flow with PKCE

This is the flow to use for web apps, mobile apps and single-page apps.

![Sequence diagram: the user clicks connect calendar; the app redirects the browser to the authorization server with the requested scopes and a PKCE code challenge; the user signs in and approves; the authorization server redirects back to the app with a one-time code; the app's backend exchanges the code plus the PKCE verifier for an access token, a refresh token and, with OpenID Connect, an ID token; the app then calls the calendar API with the access token](/diagrams/system-design/oauth-code-flow.svg)

1. The app sends the user's browser to the authorization server, saying which **scopes** it wants (`calendar.read`), where to return (`redirect_uri`), a random `state`, and a **PKCE** challenge: the hash of a secret it keeps.
2. The user signs in **at the authorization server**, never at the app, and approves the scopes.
3. The authorization server redirects back with a short-lived, one-time **authorization code**.
4. The app exchanges the code, plus the PKCE secret, for tokens. PKCE proves the app redeeming the code is the one that started the flow, so a stolen code is useless.
5. The app calls the API with the **access token**.

Older flows are now discouraged: the **implicit** flow (tokens in the URL) and the **password** grant (the app collects the password). For machine-to-machine calls with no user, use the **client credentials** flow.

## Tokens

| Token | For | Lifetime | Notes |
|---|---|---|---|
| Access token | Calling the API | Minutes to an hour | Sent as `Authorization: Bearer …`; often a JWT the API can verify itself |
| Refresh token | Getting new access tokens | Days to months | Keep server-side or in secure storage; rotate on every use |
| ID token (OIDC) | Telling the app who logged in | Short | A signed JWT with `sub` (user id), `iss`, `aud`, `exp`, and optionally email and name |

The client must **validate an ID token**: check the signature against the provider's published keys, that `iss` is the expected provider, that `aud` is its own client id, and that it hasn't expired.

## Mistakes that cause breaches

- Not checking `state`, which allows login CSRF.
- Loose redirect URI matching, which lets an attacker receive the code.
- Accepting an access token meant for another app as proof of login (check `aud`).
- Storing tokens in browser `localStorage`, where any injected script can read them; prefer a backend-for-frontend holding tokens with an `HttpOnly` session cookie.
- Long-lived access tokens with no way to revoke them.
- Asking for far more scopes than needed.

## In a system design

Put an identity provider (Auth0, Okta, Keycloak, Cognito, Google, Microsoft Entra) in front of your apps rather than building login yourself. Verify access tokens at the [API gateway](/learn/system-design/api-gateway), pass the user identity inward, and let each service authorise access to its own data. [Single sign-on](/learn/system-design/single-sign-on) builds on the same pieces.

## Questions interviewers ask

1. **OAuth versus OpenID Connect?** OAuth grants an app access to resources; OIDC adds a signed ID token that says who the user is.
2. **Why the authorization code flow instead of returning a token directly?** The code is exchanged server-side for tokens, so tokens never pass through the browser's URL, and PKCE binds it to the app.
3. **What does PKCE protect against?** A stolen authorization code being redeemed by a different app.
4. **Why are access tokens short-lived?** To limit damage if one leaks; refresh tokens get new ones and can be revoked.
5. **What must a client check in an ID token?** The signature, issuer, audience and expiry.
