---
title: SSL, TLS and mutual TLS
summary: >-
  What TLS guarantees (encryption, server authentication, integrity), how
  the TLS 1.3 handshake and certificates work, why SSL is gone but its
  name isn't, where to terminate TLS, and how mutual TLS lets services
  prove who they are to each other.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## The day old phones stopped trusting websites

On 30 September 2021, a certificate much of the web relied on expired. Let's Encrypt, which issues free TLS certificates for a large share of websites, had relied on a cross-signature from an older root certificate, DST Root CA X3, so that its certificates would be trusted on old devices. Its notice that day: "As planned, the DST Root CA X3 cross-sign has expired, and we're now using our own ISRG Root X1 for trust on almost all devices" ([Let's Encrypt](https://letsencrypt.org/docs/dst-root-ca-x3-expiration-september-2021/)).

"Almost all": devices too old to have the newer root in their trust store, and some software with outdated certificate handling, could no longer make secure connections to those sites. Nothing about the sites had changed. TLS depends on a chain of trust from a site's certificate up to a root the client already trusts, and every link in that chain expires.

## SSL and TLS

**SSL** was Netscape's protocol for encrypting web traffic in the 1990s. All versions of it are broken and disabled. **TLS** (Transport Layer Security) replaced it; TLS 1.2 is the minimum anyone should accept, and **TLS 1.3** (2018) is the current version. People still say "SSL certificate" out of habit; every such certificate is used with TLS.

TLS gives a connection three properties:

- **Encryption:** nobody on the path can read it.
- **Authentication:** the client knows it's talking to the real server, because the server proves it holds the private key for a certificate a trusted authority issued for that name.
- **Integrity:** nobody on the path can change it undetected.

## The handshake and certificates

![Sequence diagram of a TLS 1.3 handshake: the client says hello with its supported ciphers and a key share; the server replies with its own key share, its certificate chain and a signature proving it holds the private key, and both derive the session keys; the client checks that the certificate chain leads to a trusted root, that the name matches and that it hasn't expired, then sends finished, and encrypted application data flows, all within one round trip](/diagrams/prep/tls-and-mtls/tls13-handshake.svg)

- The two sides agree on fresh session keys (with ephemeral Diffie-Hellman), so recording traffic today and stealing the server's key later doesn't decrypt it: **forward secrecy**.
- The server sends its **certificate chain**: its own certificate, signed by an intermediate, signed by a **root certificate authority** that's built into the operating system or browser.
- The client checks the chain, the **hostname**, and the **validity dates**. Any failure, and the connection is refused.
- TLS 1.3 takes **one round trip** (TLS 1.2 took two), and resumed sessions can send data immediately.

## Running TLS in a system

- **Automate certificates.** Let's Encrypt and the ACME protocol, cloud certificate managers, or cert-manager in Kubernetes issue and renew certificates without humans. Alert on anything expiring within two weeks anyway.
- **Choose where TLS terminates.** Usually at the [load balancer or CDN](/learn/system-design/load-balancers), so certificates live in one place. Traffic behind it is then unencrypted unless you **re-encrypt** to the backends, which zero-trust networks and many regulations require.
- **Use HSTS** so browsers never try plain HTTP for your domain.
- **Keep private keys out of code and images**; store them in a secrets manager or hardware module.

## Mutual TLS

Normal TLS authenticates only the server. In **mutual TLS (mTLS)**, the client also presents a certificate, and the server checks it. Both sides prove who they are.

- **Service-to-service traffic:** in a zero-trust network, every service has its own certificate identifying it (for example a SPIFFE id like `spiffe://shop/orders`), and services accept calls only from identities they allow. A compromised machine on the network can't simply call the payments service.
- **Devices and partners:** IoT devices and bank-to-bank APIs authenticate with client certificates instead of passwords or API keys.

Managing thousands of short-lived certificates by hand is impossible. **Service meshes** (Istio, Linkerd) issue and rotate them automatically and do mTLS in the sidecar proxies, without application changes; see [service discovery](/learn/system-design/service-discovery).

## Why SSL mattered, and what replaced it

Originally, data on the web travelled as plain text that anyone intercepting it could read. SSL (Secure Sockets Layer), developed by Netscape in the mid-1990s, encrypted traffic between browsers and servers, protecting privacy and stopping attacks such as tampering with data in transit. Every version of SSL is now insecure and formally prohibited: SSL 2.0 in 2011 ([RFC 6176](https://www.rfc-editor.org/rfc/rfc6176)) and SSL 3.0 in 2015 ([RFC 7568](https://www.rfc-editor.org/rfc/rfc7568)). TLS (Transport Layer Security) evolved from it, and is what "SSL" means in practice today. Certificate sellers still say "SSL certificate" out of habit; the same certificates are used with TLS.

## mTLS and zero trust

Microservices increasingly use mTLS in a zero trust model: no service is trusted because of where it sits on the network, and every connection proves both sides' identities with certificates. Service meshes make this practical by issuing and rotating a certificate for every service automatically.

## Questions interviewers ask

1. **What three things does TLS provide?** Encryption, authentication of the server, and integrity of the data.
2. **How does a client know a certificate is genuine?** It checks the signature chain up to a trusted root CA, the hostname, and the validity dates.
3. **Where would you terminate TLS?** At the load balancer or CDN for simplicity, re-encrypting to backends when internal traffic must be protected.
4. **What is mutual TLS for?** Letting both sides authenticate with certificates, typically between services in a zero-trust network.
5. **What's forward secrecy?** Fresh session keys per connection, so a later stolen server key can't decrypt recorded traffic.

## Sources

- Let's Encrypt, [DST Root CA X3 expiration (September 2021)](https://letsencrypt.org/docs/dst-root-ca-x3-expiration-september-2021/)
- IETF, [RFC 8446: TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446), [RFC 6176](https://www.rfc-editor.org/rfc/rfc6176) and [RFC 7568](https://www.rfc-editor.org/rfc/rfc7568)
