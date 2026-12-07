---
title: Single sign-on
summary: >-
  One login for many applications: identity providers and service
  providers, how an SSO login flows, SAML versus OpenID Connect,
  provisioning and logout, and the security trade-off of one key to
  everything.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Forty passwords, one person leaving

Count the systems a new employee needs an account in: email, chat, the code host, the wiki, the ticket tracker, the CRM, payroll, a dozen SaaS tools. Each has its own username and password. Now the employee leaves, and someone has to find and disable every one of those accounts. Any account that's missed still works, for someone who no longer works there.

Single sign-on turns many accounts into one. The person signs in once, to one identity provider, and every application trusts it. Disabling that one account removes access everywhere.

## What SSO is

**Single sign-on** lets a user log in once, with one identity provider, and then use many applications without logging in again. The applications trust the provider to vouch for who the user is.

- **Identity provider (IdP):** holds users and credentials, enforces passwords and MFA, and issues signed statements about who the user is. Okta, Microsoft Entra ID, Google Workspace, Auth0, Keycloak.
- **Service provider (SP)**, or relying party: an application that accepts those statements instead of keeping its own passwords.
- **Identity broker** (optional): sits between many apps and several IdPs, translating protocols, so an app can accept logins from partners' IdPs too.

## How a login flows

![Sequence diagram: the user opens the wiki, which has no session for them, so it redirects them to the identity provider; they sign in there once with password and MFA, and the identity provider redirects back with a signed assertion that the wiki verifies before creating a session; later the user opens the CRM, which also redirects to the identity provider, but the identity provider already has a session, so it redirects straight back with a new assertion and the user is in without typing anything](/diagrams/prep/single-sign-on/sso-flow.svg)

The trick is the **IdP's own session**. The first app redirects you there and you log in. The second app redirects you there too, but the IdP recognises you from its session cookie and sends you straight back with a fresh signed statement. Each app still keeps its own session afterwards.

## SAML and OpenID Connect

Two protocols carry those signed statements:

| | SAML 2.0 | OpenID Connect |
|---|---|---|
| Format | XML assertions | JSON (JWT) ID tokens |
| Age | 2005 | 2014 |
| Built on | Its own spec | OAuth 2.0 |
| Strong in | Enterprise and older SaaS integrations | Modern web, mobile and APIs |
| Also gives API access | No | Yes, through OAuth access tokens |
| Pain points | XML signature handling is notoriously easy to get wrong | Fewer, but token validation still matters |

New applications should use **OIDC**; support SAML too if you sell to enterprises, because many of their IdPs and policies still expect it. Use a well-tested library or a hosted identity service for either; don't parse signed XML yourself. [OAuth 2.0 and OpenID Connect](/learn/system-design/oauth-and-oidc) explains the tokens.

## Beyond login

- **Provisioning:** SSO handles logging in, not creating and deleting accounts. **SCIM** lets the IdP create, update and deactivate users in each app automatically, which is what actually fixes the offboarding story.
- **Logout:** logging out of one app doesn't end the IdP session or other apps' sessions. Single logout exists but is unreliable; short app session lifetimes are the practical backstop.
- **Groups and roles:** the IdP can send group memberships, so access is managed centrally.

## Trade-offs

| Benefits | Costs |
|---|---|
| One strong login with MFA, instead of forty weak ones | One stolen login opens everything, so phishing-resistant MFA is essential |
| Instant offboarding | The IdP becomes critical: if it's down, nobody can log in |
| Fewer passwords, fewer resets | Integration work per app, and protocol details to get right |
| Central audit of who accessed what | Login involves extra redirects |

## Advantages

- **Easier for users:** one set of credentials to remember, and fewer logins.
- **Faster access**, without signing in to each application separately.
- **Stronger security and compliance:** password rules, multi-factor authentication and access reviews are enforced in one place, and access is removed everywhere at once.
- **Simpler administration:** fewer password resets, less IT support and admin time.

## Disadvantages

- **One credential unlocks everything:** if the SSO account is compromised, every connected application is. Multi-factor authentication on the identity provider is essential.
- **The identity provider is a single point of failure:** if it's down, nobody can sign in to anything.
- **Slower first logins:** each application redirects to the identity provider to verify the user, which adds a step compared with a local login.

## Questions interviewers ask

1. **How does SSO avoid a second login?** The identity provider keeps its own session and immediately issues a new signed assertion to the next app.
2. **SAML or OpenID Connect for a new app?** OpenID Connect, adding SAML only for enterprise customers who need it.
3. **What's the biggest risk of SSO?** A compromised identity provider account opens every app, so strong MFA and monitoring are essential.
4. **Does SSO remove accounts when someone leaves?** Not by itself; provisioning with SCIM, or just-in-time checks against the IdP, handles that.
5. **Identity provider versus service provider?** The IdP authenticates users and issues assertions; the service provider is the app that trusts them.

## Sources

- OASIS, [SAML 2.0 technical overview](https://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html)
- OpenID Foundation, [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html)
