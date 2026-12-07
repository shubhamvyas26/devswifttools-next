---
title: Security in distributed systems
summary: >-
  Protect a system made of many services: zero trust instead of a trusted
  network, mutual TLS and workload identity, tokens between services,
  least privilege, secrets, signed webhooks and replay protection, and
  the OWASP risks that matter most, with a runnable signed-request
  verifier in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## Inside the wall

A company protected its systems with a strong firewall. Inside, services called each other over plain HTTP with no authentication, because "only our own services can reach them." An attacker found a server-side request forgery bug in an image-resizing service that fetched URLs supplied by users. Through it, they asked the internal admin service, which trusted any caller on the internal network, to export the customer table.

In a distributed system, the network inside the firewall is not a safe place: there are too many services, people, pipelines and third-party tools on it. Each service must protect itself.

## Zero trust

**Zero trust** means no request is trusted because of where it comes from. Every request is authenticated, authorised and encrypted, whether it comes from the internet or from the next pod. Google's BeyondCorp papers described this for employees; the same thinking applies between services.

| Layer | Control |
|---|---|
| Transport | TLS everywhere, mutual TLS between services |
| Identity | every workload has its own identity, not a shared key |
| Authorisation | each service checks what the caller may do, per request |
| Data | encryption at rest, minimal personal data, masked logs |
| Supply chain | signed builds, scanned dependencies, minimal base images |

## Service identity and mutual TLS

With **mutual TLS (mTLS)**, both sides present certificates, so the server knows which service is calling, not just that the connection is encrypted. **SPIFFE** standardises workload identities (`spiffe://shop.example/ns/prod/sa/orders`), and SPIRE, Istio and Linkerd issue short-lived certificates (hours, not years) and rotate them automatically. A [service mesh](/learn/distributed-systems/service-mesh) makes mTLS everywhere a configuration change rather than a project.

Identity enables **authorisation policy**: "only `orders` may call `POST /charge` on `payments`". A compromised image resizer can then reach nothing it doesn't need.

## User identity across services

The gateway authenticates the user (OAuth 2.0 / OpenID Connect), then passes identity downstream in a signed token, usually a **JWT**, which services verify locally without calling the identity service:

- Verify the signature with the issuer's public key (fetched from its JWKS endpoint and cached), and check `iss`, `aud` and `exp`. Reject `alg: none` and never let the token choose the algorithm.
- Keep tokens short-lived (minutes); use refresh tokens for longer sessions.
- For calls deep in the chain, exchange the user's token for a narrower one for that service (OAuth token exchange), rather than forwarding a powerful token everywhere.
- Do authorisation checks on the object, not just the route: "can user 42 read order 8812?" Broken object-level authorisation is first on the OWASP API Security Top 10 (2023).

![Flowchart: the user logs in with OAuth or OpenID Connect at the gateway, which passes a short-lived signed JWT to the orders service; orders calls payments over mutual TLS with a narrower token from token exchange; both services verify tokens locally with the identity provider's cached public keys, and payments checks whether this user may act on this order](/diagrams/security/identity-flow.svg)

## Secrets and least privilege

- Keep secrets in a secret manager, never in code, images or logs; see [configuration](/learn/distributed-systems/configuration-management).
- Prefer **short-lived, automatically issued credentials**: cloud workload identity instead of access keys; Vault-issued database credentials that expire.
- Give each service its own database user and cloud role, with only the permissions it needs. Shared admin credentials turn one bug into a full breach.
- Rotate anything long-lived, and make rotation routine so it isn't scary during an incident.

## Signed webhooks and replay protection

Not every caller can use mTLS. Payment providers, Git hosts and messaging platforms send **webhooks** to your public endpoint, and you need to know a request really came from them and wasn't altered or replayed. The common scheme (used by Stripe, GitHub, Slack and Razorpay, with small differences) is:

1. The sender and you share a secret.
2. The sender computes **HMAC-SHA256** over the timestamp and the raw body, and sends the timestamp and the signature in headers.
3. You recompute the HMAC over the **raw** body bytes (not re-serialised JSON), compare with a **constant-time** comparison so timing doesn't leak how many characters matched, and reject timestamps older than a few minutes so a captured request can't be replayed later.

The verifier below implements those checks. The test vector was computed once and is the same in all four languages.


```go
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strconv"
)

const toleranceSec = 300 // reject anything signed more than 5 minutes away from now

func sign(secret, timestamp, body string) string {
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(timestamp + "." + body))
	return hex.EncodeToString(m.Sum(nil))
}

// Verify checks a webhook's signature and freshness. body must be the raw bytes received.
func Verify(secret, timestamp, body, signature string, nowSec int64) bool {
	ts, err := strconv.ParseInt(timestamp, 10, 64)
	if err != nil || nowSec-ts > toleranceSec || ts-nowSec > toleranceSec {
		return false // malformed, too old (a replay?) or from the future
	}
	return hmac.Equal([]byte(sign(secret, timestamp, body)), []byte(signature)) // constant time
}

// --- tests ---
func main() {
	secret, ts, body := "whsec_test", "1765000000", `{"id":"pay_1","amount":50000}`
	sig := "50db8ba366dc4d1385134f16a2d4463c72d269c0bc69b9d0b41ea5931f3027c1"
	if sign(secret, ts, body) != sig {
		panic("known vector")
	}
	now := int64(1765000060)
	checks := []struct {
		ok   bool
		name string
	}{
		{Verify(secret, ts, body, sig, now), "a genuine request passes"},
		{!Verify(secret, ts, `{"id":"pay_1","amount":5000000}`, sig, now), "a changed body fails"},
		{!Verify("whsec_other", ts, body, sig, now), "the wrong secret fails"},
		{!Verify(secret, ts, body, sig, now+3_600), "an hour-old replay fails"},
		{!Verify(secret, "1765000001", body, sig, now), "a changed timestamp fails"},
		{!Verify(secret, "soon", body, sig, now), "a malformed timestamp fails"},
	}
	for _, c := range checks {
		if !c.ok {
			panic(c.name)
		}
	}
	fmt.Println("ok")
}
```

```java
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

class Webhook {
    static final long TOLERANCE_SEC = 300; // reject anything signed more than 5 minutes away from now

    static String sign(String secret, String timestamp, String body) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal((timestamp + "." + body).getBytes(StandardCharsets.UTF_8)));
    }

    /** Checks a webhook's signature and freshness. body must be the raw bytes received. */
    static boolean verify(String secret, String timestamp, String body, String signature, long nowSec) throws Exception {
        long ts;
        try {
            ts = Long.parseLong(timestamp);
        } catch (NumberFormatException e) {
            return false;
        }
        if (Math.abs(nowSec - ts) > TOLERANCE_SEC) return false; // too old (a replay?) or from the future
        return MessageDigest.isEqual( // constant time
            sign(secret, timestamp, body).getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8));
    }
}

// --- tests ---
class Main {
    static void check(boolean c, String what) { if (!c) throw new RuntimeException(what); }

    public static void main(String[] args) throws Exception {
        String secret = "whsec_test", ts = "1765000000", body = "{\"id\":\"pay_1\",\"amount\":50000}";
        String sig = "50db8ba366dc4d1385134f16a2d4463c72d269c0bc69b9d0b41ea5931f3027c1";
        long now = 1765000060;
        check(Webhook.sign(secret, ts, body).equals(sig), "known vector");
        check(Webhook.verify(secret, ts, body, sig, now), "a genuine request passes");
        check(!Webhook.verify(secret, ts, "{\"id\":\"pay_1\",\"amount\":5000000}", sig, now), "a changed body fails");
        check(!Webhook.verify("whsec_other", ts, body, sig, now), "the wrong secret fails");
        check(!Webhook.verify(secret, ts, body, sig, now + 3_600), "an hour-old replay fails");
        check(!Webhook.verify(secret, "1765000001", body, sig, now), "a changed timestamp fails");
        check(!Webhook.verify(secret, "soon", body, sig, now), "a malformed timestamp fails");
        System.out.println("ok");
    }
}
```

```python
import hashlib
import hmac

TOLERANCE_SEC = 300  # reject anything signed more than 5 minutes away from now


def sign(secret, timestamp, body):
    return hmac.new(secret.encode(), f"{timestamp}.{body}".encode(), hashlib.sha256).hexdigest()


def verify(secret, timestamp, body, signature, now_sec):
    """Checks a webhook's signature and freshness. body must be the raw text received."""
    if not (timestamp.isascii() and timestamp.isdigit()) or abs(now_sec - int(timestamp)) > TOLERANCE_SEC:
        return False  # malformed, too old (a replay?) or from the future
    return hmac.compare_digest(sign(secret, timestamp, body), signature)  # constant time

# --- tests ---
secret, ts, body = "whsec_test", "1765000000", '{"id":"pay_1","amount":50000}'
sig = "50db8ba366dc4d1385134f16a2d4463c72d269c0bc69b9d0b41ea5931f3027c1"
now = 1765000060
assert sign(secret, ts, body) == sig, "known vector"
assert verify(secret, ts, body, sig, now), "a genuine request passes"
assert not verify(secret, ts, '{"id":"pay_1","amount":5000000}', sig, now), "a changed body fails"
assert not verify("whsec_other", ts, body, sig, now), "the wrong secret fails"
assert not verify(secret, ts, body, sig, now + 3_600), "an hour-old replay fails"
assert not verify(secret, "1765000001", body, sig, now), "a changed timestamp fails"
assert not verify(secret, "soon", body, sig, now), "a malformed timestamp fails"
print("ok")
```

```javascript
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_SEC = 300; // reject anything signed more than 5 minutes away from now

const sign = (secret, timestamp, body) => createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');

// Checks a webhook's signature and freshness. body must be the raw text received.
function verify(secret, timestamp, body, signature, nowSec) {
  if (!/^\d+$/.test(timestamp) || Math.abs(nowSec - Number(timestamp)) > TOLERANCE_SEC) return false;
  const expected = Buffer.from(sign(secret, timestamp, body));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given); // constant time
}

// --- tests ---
const secret = 'whsec_test', ts = '1765000000', body = '{"id":"pay_1","amount":50000}';
const sig = '50db8ba366dc4d1385134f16a2d4463c72d269c0bc69b9d0b41ea5931f3027c1';
const now = 1765000060;
const checks = [
  [sign(secret, ts, body) === sig, 'known vector'],
  [verify(secret, ts, body, sig, now), 'a genuine request passes'],
  [!verify(secret, ts, '{"id":"pay_1","amount":5000000}', sig, now), 'a changed body fails'],
  [!verify('whsec_other', ts, body, sig, now), 'the wrong secret fails'],
  [!verify(secret, ts, body, sig, now + 3_600), 'an hour-old replay fails'],
  [!verify(secret, '1765000001', body, sig, now), 'a changed timestamp fails'],
  [!verify(secret, 'soon', body, sig, now), 'a malformed timestamp fails'],
];
for (const [ok, name] of checks) if (!ok) throw new Error(name);
console.log('ok');
```

The timestamp window stops old replays; to stop a replay **within** the window, also record each webhook's event ID and ignore ones already processed, which you need anyway because senders retry; see [message queues](/learn/distributed-systems/message-queues).

## Risks that keep recurring

From the OWASP Top 10 and API Security Top 10, the ones distributed systems hit most:

- **Broken object-level authorisation**: checking the user is logged in but not that the order is theirs.
- **Server-side request forgery (SSRF)**: a service fetching user-supplied URLs reaches internal services or the cloud metadata endpoint. Allow-list destinations, block private address ranges, and require IMDSv2 on AWS.
- **Injection**: always use parameterised queries; never build SQL, shell commands or templates from input.
- **Vulnerable dependencies and build pipelines**: pin and scan dependencies, sign artifacts (Sigstore), produce an SBOM, and limit who and what can deploy.
- **Excessive data exposure**: APIs returning whole database rows; return only the fields the client needs.
- **Missing rate limits** on login, OTP and expensive endpoints; see [rate limiting](/learn/distributed-systems/rate-limiting).

## Key takeaways

- Don't trust the internal network; authenticate, authorise and encrypt every call.
- Give every workload its own short-lived identity, and use mTLS between services.
- Verify JWTs properly and authorise on the object, not just the route.
- Keep secrets in a secret manager, short-lived and least-privileged.
- Verify webhooks with HMAC over the raw body, constant-time comparison and a timestamp window.

## Questions interviewers ask

- **What is zero trust?** Treating every request as untrusted regardless of network location: authenticate, authorise and encrypt everything.
- **What does mutual TLS add over TLS?** The client also presents a certificate, so the server knows which service is calling.
- **How should a service verify a JWT?** Check the signature with the issuer's key, a fixed algorithm, and the issuer, audience and expiry.
- **Why use a constant-time comparison for signatures?** A normal comparison returns early, and the timing can reveal how much of a guessed signature was right.
- **How do you prevent webhook replays?** Reject old timestamps and ignore event IDs you've already processed.
- **What is SSRF and how do you prevent it?** Tricking a server into requesting internal URLs; allow-list destinations and block private ranges and metadata endpoints.
