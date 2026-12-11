---
title: TLS and mTLS
summary: >-
  What TLS protects, how the TLS 1.3 handshake works in one round trip, why a
  browser trusts a certificate, shorter certificate lifetimes, post-quantum
  key exchange, and when services should prove who they are with mTLS.
status: published
updated: '2026-12-11'
level: intermediate
---

# TLS and mTLS

At 2 a.m. every request to your API starts failing with `certificate has expired`. Nothing was deployed. The certificate was valid for a year, the reminder went to someone who left the company, and renewing it by hand takes an hour you don't have.

This used to be one of the most common outages on the internet. It's about to get much more common for anyone still renewing by hand: the maximum lifetime of a public certificate is dropping from 398 days to 200 days in 2026, 100 days in 2027 and 47 days in 2029. If renewal isn't automatic, it's an outage waiting to happen.

## What TLS gives you

**TLS** (Transport Layer Security; the current version, 1.3, is RFC 8446) sits between TCP and HTTP and gives you three things:

- **Confidentiality**: nobody on the path can read the data.
- **Integrity**: nobody can change it without being detected.
- **Authentication**: you know you're talking to the real `api.example.com`, not someone pretending to be it.

The third one is the subtle part. Encryption with an impostor is worthless, and certificates are what stop impostors.

## The TLS 1.3 handshake

![Sequence diagram: the client sends ClientHello with its key share, supported ciphers and the server name; the server replies ServerHello with its key share; the server then sends its certificate, a signature and Finished, already encrypted; the client sends Finished together with its first request, also encrypted. Everything after ServerHello is encrypted, including the certificate](/diagrams/net-tls/handshake.svg)

1. **ClientHello**: the client sends a key share (its half of a Diffie-Hellman key exchange), the ciphers it supports, and the server name it wants (**SNI**), so one IP can host many certificates.
2. **ServerHello**: the server sends its key share. Both sides can now compute the same secret, and everything after this point is encrypted.
3. The server sends its **certificate** and a **signature** made with the certificate's private key, which proves it really holds that key.
4. The client checks the certificate and sends **Finished**, with its first request right behind it.

That's one round trip. TLS 1.2 needed two. TLS 1.3 also removed old, weak options (RSA key exchange, CBC ciphers, SHA-1), and every key exchange is **ephemeral**, so a stolen server key can't decrypt traffic recorded in the past (**forward secrecy**). TLS 1.0 and 1.1 are formally deprecated (RFC 8996). Allow 1.2 and 1.3 only.

Two newer changes are worth knowing:

- **Post-quantum key exchange.** Chrome, Firefox, Safari, Cloudflare and most big providers now negotiate **X25519MLKEM768** by default: classic X25519 combined with ML-KEM, the NIST post-quantum standard. It protects today's traffic against someone recording it now and decrypting it once quantum computers can. You usually get it just by keeping your TLS library current.
- **Encrypted Client Hello (ECH).** SNI is sent in plain text, so the network can see which site you're visiting even over HTTPS. ECH encrypts the ClientHello using a key published in the site's HTTPS DNS record. It's supported in Chrome and Firefox, and on by default at Cloudflare.

## Why the browser trusts a certificate

![Flowchart: a root CA, shipped in the OS or browser trust store, signs an intermediate CA, which the server sends along with its own certificate; the intermediate signs the leaf certificate for api.example.com, valid 90 days or less; separately, your own internal CA can sign mTLS client certificates. Check the chain, the name and the expiry; with mTLS the server runs the same checks on the client](/diagrams/net-tls/chain.svg)

A certificate binds a name to a public key, and it's signed by a **certificate authority** (CA). The browser checks that:

- the chain leads up to a root CA in its trust store
- the name matches the host it asked for
- the certificate hasn't expired or been revoked

The server must send the **intermediate** certificate along with its own. A missing intermediate is a classic bug: it works in browsers that have the intermediate cached, and fails in `curl`, in mobile apps and in other servers.

Every certificate is also published in public **Certificate Transparency** logs, so you can watch for certificates issued for your domain that you didn't ask for (crt.sh is a free search).

### Automate renewal

Use **ACME**, the protocol behind Let's Encrypt, through certbot, Caddy, cert-manager in Kubernetes, or your cloud's certificate manager. Renew when a third of the lifetime remains, and alert on expiry anyway. Let's Encrypt has stopped running OCSP, so browsers rely on short lifetimes and revocation lists, and it now also offers six-day certificates for anyone fully automated.

## mTLS: both sides show a certificate

In normal TLS only the server proves who it is. In **mutual TLS** (mTLS), the server also asks for a client certificate and checks it against a CA it trusts, usually your own internal one.

Use it between services: it gives every workload a cryptographic identity, so a compromised machine on the network can't just call your payment service. Service meshes like Istio and Linkerd, and the **SPIFFE** identity standard, issue short-lived certificates to every workload automatically and rotate them every few hours, which is the only sane way to run mTLS at scale. For public APIs used by outside developers, API keys or OAuth are usually easier than handing out client certificates.

## Mistakes that bite

### Turning off verification

`InsecureSkipVerify: true`, `verify=False`, `NODE_TLS_REJECT_UNAUTHORIZED=0`: added to get past a test error, then shipped. With verification off you still have encryption, but to anyone. Fix the trust store instead.

### Terminating TLS and forgetting the rest

TLS often ends at the load balancer, and traffic to your servers travels in plain text. Inside a shared network or a cloud VPC that may be fine. In a zero-trust setup it isn't. Decide deliberately.

### Pinning certificates in mobile apps

Hard-coding a certificate in an app breaks every installed copy when it rotates, and with short lifetimes it rotates often. If you must pin, pin to your CA's key or keep backup pins.

## Questions interviewers ask

- **What does TLS provide?** Confidentiality, integrity and authentication of the server, and of the client too with mTLS.
- **Walk through the TLS 1.3 handshake.** ClientHello with a key share, ServerHello with a key share, then encrypted certificate, signature and Finished. One round trip.
- **What is forward secrecy?** Ephemeral keys per session, so a stolen long-term key can't decrypt recorded traffic.
- **How does a browser validate a certificate?** The chain to a trusted root, the hostname, the validity dates and revocation.
- **What is SNI, and what does ECH change?** SNI tells the server which site the client wants, in plain text. ECH encrypts it.
- **What is mTLS, and where do you use it?** Both sides present certificates. It's used for service-to-service identity, usually through a mesh.
- **Why are certificate lifetimes getting shorter?** Short-lived certificates limit the damage of a leaked key and make revocation less important, so automation becomes mandatory.
