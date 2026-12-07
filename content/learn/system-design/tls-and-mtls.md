---
title: SSL, TLS and mutual TLS
summary: >-
  What TLS guarantees (encryption, server authentication, integrity), how
  the TLS 1.3 handshake and certificates work, why SSL is gone but its
  name isn't, where to terminate TLS, and how mutual TLS lets services
  prove who they are to each other.
status: published
updated: '2026-12-07'
level: intermediate
---
## The certificate that expired at midnight

At 00:00 one night, a company's mobile app stopped working for every user. The API was up; the servers were healthy. The TLS certificate on the API's load balancer had expired, and every phone refused to connect. The renewal reminder had gone to the inbox of an engineer who'd left the year before. The fix took five minutes; finding it took two hours. Since then, certificates there are issued and renewed automatically, and expiry dates are monitored like any other alert.

## SSL and TLS

**SSL** was Netscape's protocol for encrypting web traffic in the 1990s. All versions of it are broken and disabled. **TLS** (Transport Layer Security) replaced it; TLS 1.2 is the minimum anyone should accept, and **TLS 1.3** (2018) is the current version. People still say "SSL certificate" out of habit; every such certificate is used with TLS.

TLS gives a connection three properties:

- **Encryption:** nobody on the path can read it.
- **Authentication:** the client knows it's talking to the real server, because the server proves it holds the private key for a certificate a trusted authority issued for that name.
- **Integrity:** nobody on the path can change it undetected.

## The handshake and certificates

![Sequence diagram of a TLS 1.3 handshake: the client says hello with its supported ciphers and a key share; the server replies with its own key share, its certificate chain and a signature proving it holds the private key, and both derive the session keys; the client checks that the certificate chain leads to a trusted root, that the name matches and that it hasn't expired, then sends finished, and encrypted application data flows, all within one round trip](/diagrams/system-design/tls13-handshake.svg)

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

## Questions interviewers ask

1. **What three things does TLS provide?** Encryption, authentication of the server, and integrity of the data.
2. **How does a client know a certificate is genuine?** It checks the signature chain up to a trusted root CA, the hostname, and the validity dates.
3. **Where would you terminate TLS?** At the load balancer or CDN for simplicity, re-encrypting to backends when internal traffic must be protected.
4. **What is mutual TLS for?** Letting both sides authenticate with certificates, typically between services in a zero-trust network.
5. **What's forward secrecy?** Fresh session keys per connection, so a later stolen server key can't decrypt recorded traffic.
