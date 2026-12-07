---
title: Design a URL shortener
summary: >-
  A TinyURL-style service: requirements and estimates, the API, three
  ways to generate short codes and why a counter with base62 wins, a
  cache-heavy read path for redirects, sharding, and the abuse and
  analytics follow-ups.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## The problem

A marketing team prints links on posters, SMS messages and QR codes. Long URLs with tracking parameters don't fit in an SMS and make ugly QR codes. A URL shortener turns `https://shop.example.com/sale/diwali?utm_source=sms&utm_campaign=...` into `https://sho.rt/aB3xK9q`, and redirects anyone who visits the short link.

It's the classic first system design question because the feature is tiny and the interesting parts are all about **scale**: generating unique codes without collisions, and serving a flood of redirects fast.

## Requirements

### Functional

1. Given a long URL, create a short link. Optionally a custom alias and an expiry date.
2. Visiting a short link redirects to the long URL.
3. Users can list their own links.

### Non-functional

- 100 million new links a month; each read about 100 times.
- Redirects in under 50 ms at the 99th percentile, and highly available: a broken link on a printed poster can't be fixed.
- A short code, once issued, always points to the same URL.
- Codes shouldn't be trivially guessable in sequence (so people can't enumerate everyone's links).

### Out of scope

A full analytics dashboard (covered as a follow-up), and link previews.

## Estimates

From [back-of-the-envelope estimation](/learn/system-design/back-of-the-envelope-estimation):

| Quantity | Value |
|---|---|
| Writes | ~40/s |
| Reads (redirects) | ~4,000/s average, ~10,000/s peak |
| Links over 5 years | ~6 billion |
| Storage | ~3 TB (~10 TB with replicas) |
| Code length | 7 base62 characters: 62⁷ ≈ 3.5 trillion codes |

Reads outnumber writes 100 to 1, and each read is a lookup by one key: this is a **caching** problem far more than a database problem.

## API

```text
POST /links           {long_url, alias?, expires_at?}   → 201 {code, short_url}
GET  /{code}                                             → 302 Location: long_url   (404 if unknown or expired)
GET  /users/{id}/links ?limit&after                      → 200 {links, next_cursor}
```

**301 or 302?** A `301 Moved Permanently` lets browsers cache the redirect forever, which saves traffic but means later visits never reach you, so you can't count them or change expiry. Most shorteners use `302` (or `307`) for that reason.

## Data model

```text
links
  code        CHAR(7) PRIMARY KEY
  long_url    TEXT
  owner_id    BIGINT        (indexed with created_at, for "my links")
  created_at  TIMESTAMP
  expires_at  TIMESTAMP NULL
```

Every query is by `code` or by `owner_id`, with no joins. A relational database works, and so does a key-value store such as DynamoDB or Cassandra; at 3 TB either needs a few machines. See [choosing a database](/learn/system-design/choosing-a-database).

## Generating short codes

| Approach | How | Problems |
|---|---|---|
| Hash the URL | first 7 characters of base62(SHA-256(url)) | collisions: two URLs with the same prefix; must check and retry. Same URL always gets the same code, which may or may not be wanted |
| Random | 7 random base62 characters | collisions grow as the table fills; check-and-retry on every insert |
| **Counter + base62** | a unique number per link, written in base 62 | no collisions ever; needs a way to hand out unique numbers across servers, and raw counters are guessable |

**Counter + base62** is the usual answer. Base 62 uses `0-9a-zA-Z`; a number is written in base 62 like any other base. To hand out numbers without a single bottleneck, each app server **leases a block** of a million ids at a time from a small coordinator (a database row updated atomically, or ZooKeeper/etcd), then assigns from its block in memory. A server that crashes wastes the rest of its block, which is fine with trillions available.

To stop people guessing the next code, **scramble** the number before encoding, so consecutive ids give unrelated-looking codes. The code below multiplies the id by a large constant modulo 62⁷. Because the constant shares no factor with 62 (it's divisible by neither 2 nor 31), this mapping is one-to-one: every id below 62⁷ gets a different code, so scrambling can never cause a collision. It hides the sequence from casual guessing; it isn't encryption.

The product of two large numbers can overflow 64 bits, so each version multiplies with full precision before taking the remainder: Go with `math/bits`, JavaScript with `BigInt`, Java with `Math.multiplyHigh`, and Python's integers never overflow.


```go
package main

import (
	"fmt"
	"math/bits"
	"strings"
)

const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

const (
	space = 3521614606208 // 62^7: the number of 7-character codes
	mult  = 1580030173    // coprime with 62, so id -> id*mult mod space is one-to-one
)

// Encode writes n in base 62, padded to 7 characters.
func Encode(n uint64) string {
	b := make([]byte, 7)
	for i := 6; i >= 0; i-- {
		b[i] = alphabet[n%62]
		n /= 62
	}
	return string(b)
}

func Decode(s string) uint64 {
	var n uint64
	for _, c := range s {
		n = n*62 + uint64(strings.IndexRune(alphabet, c))
	}
	return n
}

// CodeFor scrambles the id so consecutive ids give unrelated codes.
func CodeFor(id uint64) string {
	hi, lo := bits.Mul64(id%space, mult) // the full 128-bit product
	return Encode(bits.Rem64(hi, lo, space))
}

// --- tests ---
func main() {
	if Encode(0) != "0000000" || Encode(61) != "000000Z" || Encode(62) != "0000010" || Encode(space-1) != "ZZZZZZZ" {
		panic("encode")
	}
	for _, n := range []uint64{0, 1, 61, 62, 123456789, space - 1} {
		if Decode(Encode(n)) != n {
			panic(n)
		}
	}
	seen := map[string]bool{}
	for id := uint64(1); id <= 100_000; id++ {
		c := CodeFor(id)
		if seen[c] {
			panic("collision at " + c)
		}
		seen[c] = true
	}
	if CodeFor(1)[:4] == CodeFor(2)[:4] {
		panic("consecutive ids should not share a prefix")
	}
	if CodeFor(6_000_000_000) != "rufmb2o" { // big enough to overflow a plain 64-bit multiply
		panic(CodeFor(6_000_000_000))
	}
	fmt.Println("ok")
}
```

```javascript
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SPACE = 62n ** 7n; // the number of 7-character codes
const MULT = 1580030173n; // coprime with 62, so id -> id*MULT mod SPACE is one-to-one

// BigInt keeps the multiplication exact; Number would lose precision above 2^53.
function encode(n) {
  let s = '';
  for (let i = 0; i < 7; i++) {
    s = ALPHABET[Number(n % 62n)] + s;
    n /= 62n;
  }
  return s;
}

function decode(s) {
  let n = 0n;
  for (const c of s) n = n * 62n + BigInt(ALPHABET.indexOf(c));
  return n;
}

const codeFor = (id) => encode((BigInt(id) * MULT) % SPACE);

// --- tests ---
if (encode(0n) !== '0000000' || encode(61n) !== '000000Z' || encode(62n) !== '0000010' || encode(SPACE - 1n) !== 'ZZZZZZZ') {
  throw new Error('encode');
}
for (const n of [0n, 1n, 61n, 62n, 123456789n, SPACE - 1n]) if (decode(encode(n)) !== n) throw new Error(`${n}`);
const seen = new Set();
for (let id = 1; id <= 100_000; id++) {
  const c = codeFor(id);
  if (seen.has(c)) throw new Error(`collision at ${c}`);
  seen.add(c);
}
if (codeFor(1).slice(0, 4) === codeFor(2).slice(0, 4)) throw new Error('consecutive ids share a prefix');
if (codeFor(6_000_000_000) !== 'rufmb2o') throw new Error('large ids');
console.log('ok');
```

```python
ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
SPACE = 62 ** 7          # the number of 7-character codes
MULT = 1_580_030_173     # coprime with 62, so id -> id*MULT % SPACE is one-to-one


def encode(n):
    """Writes n in base 62, padded to 7 characters."""
    out = []
    for _ in range(7):
        n, r = divmod(n, 62)
        out.append(ALPHABET[r])
    return "".join(reversed(out))


def decode(s):
    n = 0
    for c in s:
        n = n * 62 + ALPHABET.index(c)
    return n


def code_for(id):
    """Scrambles the id so consecutive ids give unrelated codes."""
    return encode(id * MULT % SPACE)

# --- tests ---
from math import gcd

assert gcd(MULT, 62) == 1
assert (encode(0), encode(61), encode(62), encode(SPACE - 1)) == ("0000000", "000000Z", "0000010", "ZZZZZZZ")
assert all(decode(encode(n)) == n for n in (0, 1, 61, 62, 123456789, SPACE - 1))
codes = {code_for(i) for i in range(1, 100_001)}
assert len(codes) == 100_000, "no collisions"
assert code_for(1)[:4] != code_for(2)[:4]
assert code_for(6_000_000_000) == "rufmb2o"
print("ok")
```

```java
import java.util.HashSet;
import java.util.Set;

class Codes {
    static final String ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    static final long SPACE = 3521614606208L; // 62^7: the number of 7-character codes
    static final long MULT = 1580030173L;     // coprime with 62, so id -> id*MULT mod SPACE is one-to-one

    static String encode(long n) {
        char[] b = new char[7];
        for (int i = 6; i >= 0; i--) {
            b[i] = ALPHABET.charAt((int) (n % 62));
            n /= 62;
        }
        return new String(b);
    }

    static long decode(String s) {
        long n = 0;
        for (char c : s.toCharArray()) n = n * 62 + ALPHABET.indexOf(c);
        return n;
    }

    /** Scrambles the id so consecutive ids give unrelated codes. */
    static String codeFor(long id) {
        long a = Math.floorMod(id, SPACE);
        long hi = Math.multiplyHigh(a, MULT), lo = a * MULT; // the full 128-bit product
        // (hi * 2^64 + lo) mod SPACE, using unsigned arithmetic for lo
        long r = Math.floorMod(hi, SPACE);
        for (int i = 0; i < 64; i++) r = Math.floorMod(r * 2, SPACE); // r * 2^64 mod SPACE; r*2 < 2^43, no overflow
        return encode(Math.floorMod(r + Long.remainderUnsigned(lo, SPACE), SPACE));
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        if (!Codes.encode(0).equals("0000000") || !Codes.encode(61).equals("000000Z")
            || !Codes.encode(62).equals("0000010") || !Codes.encode(Codes.SPACE - 1).equals("ZZZZZZZ")) {
            throw new RuntimeException("encode");
        }
        for (long n : new long[] {0, 1, 61, 62, 123456789, Codes.SPACE - 1}) {
            if (Codes.decode(Codes.encode(n)) != n) throw new RuntimeException("" + n);
        }
        Set<String> seen = new HashSet<>();
        for (long id = 1; id <= 100_000; id++) {
            if (!seen.add(Codes.codeFor(id))) throw new RuntimeException("collision");
        }
        if (Codes.codeFor(1).substring(0, 4).equals(Codes.codeFor(2).substring(0, 4))) {
            throw new RuntimeException("consecutive ids share a prefix");
        }
        if (!Codes.codeFor(6_000_000_000L).equals("rufmb2o")) throw new RuntimeException("large ids"); // overflows a plain multiply
        System.out.println("ok");
    }
}
```

## High-level design

![Flowchart: clients reach app servers through a CDN and load balancer; app servers look codes up in Redis and fall back to the sharded links database, lease id blocks from a coordinator, and send click events through a queue to a click counter](/diagrams/prep/url-shortener/url-shortener.svg)

**Create:** an app server takes the next id from its leased block, computes the code, and writes the row. With a custom alias, it inserts the alias as the code, and the primary key rejects duplicates with `409 Conflict`.

**Redirect:** an app server looks the code up in the cache; on a miss it reads the database and fills the cache ([cache-aside](/learn/system-design/caching-strategies)). It checks expiry, answers `302`, and puts a click event on a queue instead of writing to the database on the hot path.

## Deep dives

### Making redirects fast

With 10,000 redirects a second and a long tail of rarely used links, an LRU cache holding the most popular 20% of links typically serves well over 90% of redirects from memory. Links never change once created, so cached entries never go stale; only expiry needs checking, using the `expires_at` stored with them. Popular links can also be cached at the **CDN**, returning the redirect from an edge server near the user.

Cache "not found" for a minute too, so scanners requesting random codes don't all reach the database.

### Scaling the database

3 TB over five years fits a handful of machines. Shard by **code** (hash of the code), which spreads writes and reads evenly and keeps every redirect on one shard. "My links" queries by `owner_id` would then touch every shard, so keep a small secondary table `(owner_id, created_at, code)` sharded by `owner_id`. Replicate each shard (one leader, two followers) so a machine failure doesn't break redirects.

### High availability

Redirects must keep working when things fail. App servers are stateless, behind a load balancer. Read replicas and the cache keep serving redirects if a primary is briefly down; only link creation pauses. Across regions, replicate links asynchronously: a link created in one region may take a second to resolve in another, which is acceptable for this product.

## More of the detailed design

### Why an API key?

Create and delete calls take an API key, so each developer can be limited to a set number of requests per second or minute, a standard way to prevent abuse of developer APIs ([rate limiting](/learn/system-design/rate-limiting)).

### A key generation service

Instead of generating a code when a link is created, a standalone key generation service (KGS) can generate unique codes ahead of time and store them in their own database. Creating a link then takes the next unused code: no collisions, no retries.

Two servers mustn't hand out the same code. Keep unused and used codes in two tables, and move each code to the used table, with locking, as it's handed out; each application server can also take a batch of codes into memory to speed things up.

How big is the key database? Six base-62 characters give 62⁶ ≈ 56.8 billion codes. At 6 bytes each, that's about 341 GB for the service's whole lifetime, and it doesn't grow the way the links table does. (A common version of this calculation gives 300 GB in one place and 390 GB in another; 6 × 56.8 billion bytes is 341 GB.)

### Data partitioning

To scale the databases out, partition the data. [Sharding](/learn/system-design/sharding) (horizontal partitioning) is a good first step, using hash-based, list-based, range-based or composite partitioning. Any of these can still spread data and load unevenly, which [consistent hashing](/learn/system-design/consistent-hashing) helps with.

### Database cleanup

If expired links are removed rather than kept:

- **Active cleanup:** a separate, lightweight job, such as a scheduled cron job, periodically deletes expired links from the database and cache.
- **Passive cleanup:** delete an entry when someone tries to use an expired link. This lazily cleans the database and cache as links are visited.

### Security

For private links, keep a table of which users may open which link, and return `401 Unauthorized` to anyone else. An [API gateway](/learn/system-design/api-gateway) can also provide authorisation, rate limiting and load balancing.

## Bottlenecks and trade-offs

| Choice | Benefit | Cost |
|---|---|---|
| Counter + base62 | no collisions, short codes | needs id blocks from a coordinator |
| 302 instead of 301 | every click reaches us, expiry works | more traffic than browser-cached redirects |
| Cache-aside with no invalidation | simple; links are immutable | deleting a link must also delete its cache entry |
| Async click counting | redirect path stays fast | counts lag by seconds |

## Follow-ups

- **Analytics:** click events go through a queue into a stream processor that aggregates per link per hour; see [async processing](/learn/system-design/async-processing).
- **Abuse:** check new URLs against malware and phishing lists, rate-limit creation per user and IP, and let reports disable a code (and purge its cache entry).
- **Same long URL twice:** usually give a new code each time, so each campaign is tracked separately. If deduplication is wanted, keep an index from a hash of the long URL to its code.
- **Deleting expired links:** a background job removes them in batches; the redirect path already treats them as missing.

## Questions interviewers ask

- **How do you generate unique short codes at scale?** Each server leases blocks of ids from a coordinator and encodes ids in base62; no collisions are possible.
- **How long should codes be?** Seven base62 characters give 3.5 trillion codes, far more than billions of links.
- **How do you stop codes being guessable?** Scramble ids with a reversible mapping before encoding, or use random codes with a collision check.
- **301 or 302?** 302, so every click reaches the service for analytics and expiry; 301 is cached by browsers.
- **How do you handle 10,000 redirects a second?** A cache in front of the database (and the CDN for hot links); links are immutable, so caching is safe.
- **How would you shard?** By hash of the code for redirects, with a separate table by owner for "my links".

## Sources

- Key-space arithmetic: 62⁶ = 56,800,235,584 codes; × 6 bytes = 340.8 GB
