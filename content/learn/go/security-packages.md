---
title: Go's security packages
summary: >-
  A map of the standard library's security packages and how to use them
  safely: TLS configuration and certificate verification, x509 and PEM,
  constant-time comparison, secure tokens, os.Root for untrusted paths,
  FIPS 140-3 mode, and testing crypto deterministically.
status: published
updated: '2026-12-06'
level: intermediate
---

# Go's security packages

A service calls an internal API whose certificate was issued by the company's own certificate authority. The call fails with `x509: certificate signed by unknown authority`. Someone finds the "fix" on a forum:

```go
client := &http.Client{Transport: &http.Transport{
	TLSClientConfig: &tls.Config{InsecureSkipVerify: true}, // makes the error go away
}}
```

The error goes away, and so does TLS's protection. The connection is still encrypted, but to whoever answers: anyone on the network path can present any certificate and read everything. The right fix is three lines that trust the company CA. Go's security packages have safe defaults; most vulnerabilities come from switching them off. This lesson maps the packages and shows the safe way to do the common jobs.

## The map

| Package | Purpose |
|---|---|
| `crypto/rand` | Secure randomness. `rand.Text()` for tokens (Go 1.24). |
| `crypto/sha256`, `sha512`, `sha3` | Hashes. |
| `crypto/hmac` | Keyed hashes; verify with `hmac.Equal`. |
| `crypto/aes`, `crypto/cipher` | AES and AEAD modes such as GCM. |
| `crypto/ed25519`, `ecdsa`, `rsa`, `ecdh` | Signatures and key agreement. |
| `crypto/mlkem`, `hpke`, `mldsa` | Post-quantum algorithms (1.24, 1.26, 1.27). |
| `crypto/hkdf`, `crypto/pbkdf2` | Key derivation (1.24). |
| `crypto/subtle` | Constant-time helpers. |
| `crypto/tls` | TLS 1.2 and 1.3 clients and servers. |
| `crypto/x509`, `encoding/pem` | Certificates and keys, and their text encoding. |
| `golang.org/x/crypto` | Extras: `bcrypt`, `argon2`, `chacha20poly1305`, `ssh`, `acme/autocert`. |

The [cryptography lesson](/learn/go/crypto-package) covers what the algorithms do. This one is about using the packages.

## TLS clients: trust, don't skip

Trust a private CA by adding it to a pool, keeping full verification:

```go
pem, err := os.ReadFile("/etc/ssl/company-ca.pem")
if err != nil {
	return err
}
pool, err := x509.SystemCertPool()
if err != nil {
	return err
}
if !pool.AppendCertsFromPEM(pem) {
	return errors.New("no CA certificates found")
}

client := &http.Client{
	Transport: &http.Transport{TLSClientConfig: &tls.Config{RootCAs: pool}},
	Timeout:   10 * time.Second,
}
```

![Flowchart: the client's root pool starts from the system certificate pool and adds the company CA from a PEM file; the server's certificate is verified against that pool and its hostname checked, so a private CA works without turning verification off](/diagrams/go/security-packages.svg)

`InsecureSkipVerify: true` has no place in production code. If a test really needs it, keep it in the test file.

## TLS servers

Go's defaults are already good: TLS 1.2 minimum for servers, TLS 1.3 preferred, strong cipher suites chosen for you, and since Go 1.24 a hybrid post-quantum key exchange. A server config usually only needs certificates:

```go
srv := &http.Server{
	Addr:    ":443",
	Handler: mux,
	TLSConfig: &tls.Config{
		MinVersion: tls.VersionTLS13, // optional: if every client supports it
	},
}
log.Fatal(srv.ListenAndServeTLS("cert.pem", "key.pem"))
```

Don't hand-pick cipher suites: for TLS 1.3 they aren't configurable, and Go's TLS 1.2 order is already safe. For public services, `golang.org/x/crypto/acme/autocert` gets and renews Let's Encrypt certificates automatically. For service-to-service authentication, **mutual TLS** has each side present a certificate: set `ClientAuth: tls.RequireAndVerifyClientCert` and `ClientCAs` on the server.

## Certificates and keys

`encoding/pem` handles the `-----BEGIN CERTIFICATE-----` wrapper; `crypto/x509` parses and verifies what's inside. `x509.ParseCertificate`, `cert.Verify(opts)` against a pool, and `x509.ParsePKCS8PrivateKey` cover most needs. Check `cert.NotAfter` in a health check and alert well before expiry: expired certificates are a classic, entirely avoidable outage.

## Comparing secrets

`==` and `bytes.Equal` stop at the first different byte, so response time reveals how many leading bytes of a guess were right. For any secret, such as an API key, a token or a MAC, compare in constant time:

```go
if subtle.ConstantTimeCompare([]byte(got), []byte(want)) != 1 {
	return errUnauthorized
}
```

`hmac.Equal` does the same for MACs.

## Tokens

Session IDs, API keys and reset tokens need at least 128 bits from `crypto/rand`; `rand.Text()` gives exactly that. Store only a **hash** of long-lived tokens (SHA-256 is fine here, because the token is already random), so a database leak doesn't hand out working credentials. Give tokens an expiry and a way to revoke them.

## Untrusted paths: os.Root

A file download handler joins a user-supplied name to a directory. `filepath.Join(dir, name)` with `name = "../../etc/passwd"` escapes the directory. Since Go 1.24, `os.Root` confines every operation to one directory, including through symlinks:

```go
root, err := os.OpenRoot("/srv/uploads")
if err != nil {
	return err
}
defer root.Close()

f, err := root.Open(name) // "../../etc/passwd" → path escapes from parent
```

Use it whenever a path comes from outside the program.

## FIPS 140-3

Some customers, such as US government agencies, require FIPS 140-3 validated cryptography. Since Go 1.24, the standard library contains the Go Cryptographic Module. `GODEBUG=fips140=on` turns on FIPS mode at run time, and `GOFIPS140` picks the module version at build time, with no code changes and no cgo. `crypto/fips140.Enabled()` reports whether it's on. Non-approved algorithms keep working unless you set `fips140=only`.

## Testing crypto code

Since Go 1.26, most crypto functions ignore a caller-supplied random source and always use the secure one, so you can't pass a fixed reader to make output repeatable. In tests that need determinism, `testing/cryptotest.SetGlobalRandom(t, seed)` replaces the random source for that test only.

## Questions interviewers ask

- **What's wrong with `InsecureSkipVerify: true`?** It disables certificate verification, so any machine-in-the-middle can impersonate the server.
- **How do you trust an internal CA?** Add its certificate to an `x509.CertPool` and set it as `RootCAs`.
- **Should you configure TLS cipher suites in Go?** Usually not; the defaults are safe and TLS 1.3 suites aren't configurable.
- **What is mutual TLS?** Both client and server present and verify certificates.
- **How do you compare an API key safely?** `subtle.ConstantTimeCompare`.
- **How should tokens be stored?** As hashes, with an expiry and a way to revoke them.
- **How do you stop path traversal in file handlers?** Open files through `os.Root`, which refuses paths that escape the directory.
- **How do you run Go in FIPS mode?** `GODEBUG=fips140=on`, using the built-in Go Cryptographic Module.
