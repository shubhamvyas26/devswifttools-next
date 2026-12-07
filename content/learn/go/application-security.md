---
title: Application security
summary: >-
  The vulnerabilities that actually hit Go web services and the Go code
  that prevents each: broken access control, injection, path traversal,
  SSRF, CSRF with Go 1.25's CrossOriginProtection, XSS, JWT mistakes,
  secrets, input limits, rate limiting and replay protection.
status: published
updated: '2026-12-06'
level: intermediate
---

# Application security

An invoicing app serves `GET /invoices/{id}`. The handler checks that the user is logged in, loads the invoice by ID and returns it. A customer looking at invoice 1204 changes the URL to 1203 and sees another company's invoice: name, address, amounts. Then they write a loop.

```go
inv, err := store.Invoice(ctx, r.PathValue("id")) // any logged-in user, any invoice
```

Being logged in (authentication) isn't the same as being allowed (authorization). This is **broken access control**, the most common serious web vulnerability, and no library prevents it for you: every query has to ask "whose is this?". Most of application security is like that. Go's standard library makes the safe path easy, but you still have to take it on every request.

## Authorization: check every object, every time

Scope the query to the caller, so the database itself enforces ownership:

```go
row := db.QueryRowContext(ctx,
	`SELECT id, total FROM invoices WHERE id = $1 AND account_id = $2`,
	id, user.AccountID)
// not found and not yours look the same: 404
```

![Flowchart: a request for invoice 42 from account 7 runs a query scoped to both the id and the account; if a row comes back the invoice is returned, and if not the answer is 404, whether the invoice is missing or belongs to someone else](/diagrams/go/application-security.svg)

Deny by default, check on the server for every request (hidden buttons aren't access control), and return 404 rather than 403 for other people's objects so you don't confirm they exist.

| Model | How it works | Fits |
|---|---|---|
| **RBAC** | Permissions attach to roles (admin, editor, viewer); users get roles | Most apps: simple and auditable |
| **ABAC** | Rules over attributes of user, resource and context ("managers approve expenses under a limit in their own department") | Fine-grained rules; policy engines such as OPA or Casbin |

## Authentication

- Hash passwords with Argon2id or bcrypt ([cryptography](/learn/go/crypto-package)).
- Rate-limit and slow down guessing; offer MFA.
- Session cookies: `HttpOnly`, `Secure`, `SameSite=Lax` or `Strict`.
- Give the same response for "no such user" and "wrong password", so login doesn't reveal which emails have accounts.
- Better still, delegate to an identity provider with **OpenID Connect** (`coreos/go-oidc`), the protocol behind "Sign in with Google". OIDC adds an ID token on top of **OAuth 2.0**, which is for delegated *authorization*: an app acting on a user's behalf. Use the Authorization Code flow with PKCE (`golang.org/x/oauth2`).

### JWTs

| Mistake | Fix |
|---|---|
| Accepting `alg: none`, or letting the token pick HMAC versus RSA | Fix the expected algorithm in the verifier |
| Checking only the signature | Also check `exp`, `iss` and `aud` |
| Long-lived tokens | Short lifetimes plus refresh tokens; plan for revocation |
| Secrets in the payload | The payload is only base64: anyone can read it |

Use a maintained library such as `golang-jwt/jwt` and configure it strictly.

## Injection

**SQL**: always parameters, never `Sprintf` or `+`:

```go
db.QueryContext(ctx, "SELECT * FROM users WHERE name = '"+name+"'") // ✗
db.QueryContext(ctx, "SELECT * FROM users WHERE name = $1", name)   // ✓
```

Parameters can't stand in for identifiers, so a sort column chosen by the user must come from an allow-list.

**Commands**: `exec.CommandContext(ctx, "convert", in, out)` passes arguments straight to the program, with no shell to interpret them. Never build `sh -c` strings from input, and watch for arguments starting with `-`, which the program may read as options.

## Path traversal

A name like `../../etc/passwd` escapes the directory you joined it to. Open untrusted paths through `os.Root` (Go 1.24), which refuses to leave its directory, even through symlinks. Where you can't, reject names that fail `filepath.IsLocal`. Details in [security packages](/learn/go/security-packages).

## SSRF

A "fetch this URL" feature (webhooks, link previews, image imports) can be pointed at internal addresses: the cloud metadata service at `169.254.169.254`, an admin panel, the database. Defend in layers:

- Allow-list destinations where possible.
- Check the resolved IP **at connect time**, in `net.Dialer.Control`, and reject private, loopback and link-local addresses. Checking the hostname before the request isn't enough, because DNS can answer differently the second time.
- Re-check on redirects, or disable them; set timeouts and response size limits.

## CSRF

A malicious page makes the victim's browser send a request to your site, with the victim's cookies attached. Since Go 1.25, `http.CrossOriginProtection` blocks unsafe cross-origin requests using the browser's `Sec-Fetch-Site` and `Origin` headers, with no tokens to manage:

```go
handler := http.NewCrossOriginProtection().Handler(mux)
// a POST with Sec-Fetch-Site: cross-site → 403
```

APIs authenticated with a bearer token in a header aren't vulnerable, because browsers don't attach those automatically.

## XSS

Render HTML with `html/template`, never `text/template`: it escapes values according to where they appear (HTML text, attribute, URL, JavaScript). Add a Content-Security-Policy header, and send JSON with `Content-Type: application/json` so it's never interpreted as HTML.

## Secure headers

```go
func secureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
		h.Set("Content-Security-Policy", "default-src 'self'")
		next.ServeHTTP(w, r)
	})
}
```

## Input, errors and limits

- **Validate at the boundary**: type, length, range, format, with allow-lists. Cap body size with `http.MaxBytesReader`, and set server timeouts ([HTTP APIs](/learn/go/http-apis)).
- **Errors**: log full detail server-side with a request ID; return a generic message plus that ID. SQL text, stack traces and file paths in responses help attackers.
- **Rate limiting**: a token bucket per IP, user or API key, stricter on login and password reset; respond `429`.
- **Replay protection**: for signed requests such as webhooks, include a timestamp and a unique nonce inside the signed data, and reject stale timestamps and nonces already seen.
- **Idempotency keys** stop a legitimate retry from charging twice.

## Secrets and audit logs

Keep secrets out of git and out of images; load them from the environment or a secret manager, and rotate them. Make secret types redact themselves in logs:

```go
type Secret string

func (Secret) LogValue() slog.Value { return slog.StringValue("[redacted]") }
```

Keep an append-only audit log of security-relevant events: who, what, which resource, when, from where, and the outcome. No secrets, and no more personal data than needed.

## The pipeline

Run `govulncheck ./...` and `go test -race ./...` in CI, keep Go on a supported version (security fixes ship in patch releases), and build images from minimal bases running as a non-root user.

## Questions interviewers ask

- **What is broken access control?** An authenticated user reaching objects or actions that aren't theirs. Scope every query to the caller.
- **RBAC or ABAC?** RBAC for role-based permissions; ABAC when rules depend on attributes of the user, resource and context.
- **How does Go prevent SQL injection?** Parameterised queries; the values never become SQL text.
- **How do you defend against SSRF?** Allow-lists, and rejecting private and metadata addresses at connect time, including after redirects.
- **What does `http.CrossOriginProtection` do?** Rejects unsafe cross-origin browser requests using Fetch metadata headers, with no CSRF tokens (Go 1.25).
- **Why `html/template` over `text/template`?** It escapes output according to context, preventing XSS.
- **What are common JWT mistakes?** Accepting `none` or a token-chosen algorithm, skipping `exp`/`aud`/`iss` checks, long lifetimes, and secrets in the payload.
- **How do you keep secrets out of logs?** Give secret types a `LogValue` method that redacts them.
