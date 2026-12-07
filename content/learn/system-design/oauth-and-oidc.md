---
title: OAuth 2.0 and OpenID Connect
summary: >-
  Letting an app act on a user's behalf without their password (OAuth
  2.0) and letting it know who the user is (OpenID Connect): the roles,
  the authorization code flow with PKCE, access, refresh and ID tokens,
  scopes, and the mistakes that cause breaches.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Sharing a password to share a calendar

The OAuth 2.0 standard opens by describing the problem it exists to solve: "In the traditional client-server authentication model, the client requests an access-restricted resource (protected resource) on the server by authenticating with the server using the resource owner's credentials. In order to provide third-party applications access to restricted resources, the resource owner shares its credentials with the third party." Among the problems that causes: "Third-party applications are required to store the resource owner's credentials for future use, typically a password in clear-text" ([RFC 6749](https://www.rfc-editor.org/rfc/rfc6749)).

To let an app read your calendar, you'd have to give it your password, and with it everything else your password unlocks, for as long as the app chose to keep it. OAuth 2.0 replaces the password with a limited, revocable token, and OpenID Connect adds a standard way to log in. They're often confused, because they look alike and work together.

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

![Sequence diagram: the user clicks connect calendar; the app redirects the browser to the authorization server with the requested scopes and a PKCE code challenge; the user signs in and approves; the authorization server redirects back to the app with a one-time code; the app's backend exchanges the code plus the PKCE verifier for an access token, a refresh token and, with OpenID Connect, an ID token; the app then calls the calendar API with the access token](/diagrams/prep/oauth-and-oidc/oauth-code-flow.svg)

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

## OIDC's terms

OpenID Connect uses its own names for some OAuth roles, and adds endpoints:

- **Relying party:** the application that wants to know who the user is (OAuth's client).
- **OpenID provider:** the authorization server that also authenticates the user and issues ID tokens; often called the identity provider (IdP).
- **Token endpoint:** where the relying party exchanges the authorization code for tokens: an access token, and an ID token.
- **UserInfo endpoint:** where the relying party, presenting an access token, can fetch more information about the user.

Some corrections to common descriptions. The token endpoint doesn't hand out "an access code valid for an hour": token lifetimes are set by the provider. What OIDC adds over OAuth isn't that tokens are JWTs (OAuth access tokens may or may not be JWTs) but that the **ID token** is always a signed JWT describing who logged in ([OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)). And OIDC, published in 2014, isn't new or lightly adopted: it's how "Sign in with Google" and most single sign-on for modern apps work.

## OAuth's limits

- **Security depends on choices the specification leaves open.** OAuth 2.0 is a framework, and safe use depends on following current best practice, such as PKCE and exact redirect URIs ([RFC 9700, OAuth 2.0 Security Best Current Practice](https://www.rfc-editor.org/rfc/rfc9700)).
- **No single implementation:** providers differ in details, so integrating with each takes some work.
- **No common set of scopes:** each API defines its own.

## Questions interviewers ask

1. **OAuth versus OpenID Connect?** OAuth grants an app access to resources; OIDC adds a signed ID token that says who the user is.
2. **Why the authorization code flow instead of returning a token directly?** The code is exchanged server-side for tokens, so tokens never pass through the browser's URL, and PKCE binds it to the app.
3. **What does PKCE protect against?** A stolen authorization code being redeemed by a different app.
4. **Why are access tokens short-lived?** To limit damage if one leaks; refresh tokens get new ones and can be revoked.
5. **What must a client check in an ID token?** The signature, issuer, audience and expiry.

## Sources

- IETF, [RFC 6749: The OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749) and [RFC 9700: OAuth 2.0 Security Best Current Practice](https://www.rfc-editor.org/rfc/rfc9700)
- OpenID Foundation, [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html)
