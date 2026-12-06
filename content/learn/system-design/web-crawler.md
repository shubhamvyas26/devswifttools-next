---
title: Design a web crawler
summary: >-
  Crawl billions of pages politely: the URL frontier that decides what to
  fetch next, per-host queues and rate limits, robots.txt, deduplicating
  URLs and page contents at scale with hashing and Bloom filters,
  distributing the crawl, and avoiding crawler traps.
status: published
updated: '2026-12-07'
level: advanced
---
## The problem

A student wrote a crawler for a search project: a queue of URLs, a few hundred threads, fetch, parse links, add them to the queue. Within an hour, a university website blocked it for sending 300 requests a second, a calendar page with a "next month" link had generated 50,000 URLs of empty months, and the queue held the same news article under twenty different URLs with tracking parameters.

A crawler is a simple loop wrapped in hard questions: **which** URL next, **how fast** per website, and **have we seen this already**, at the scale of billions of pages.

## Requirements

### Functional

1. Start from seed URLs, fetch pages, extract links, and keep going.
2. Store page content for an indexer (the search index itself is out of scope).
3. Re-crawl pages periodically, more often for pages that change often.

### Non-functional

- 1 billion pages a month.
- **Polite:** obey `robots.txt` and never overload a website; at most one request at a time per host, with a delay between them.
- Don't fetch the same URL twice in a crawl, or store duplicate content.
- Robust against malformed pages, slow servers and crawler traps.
- Scale out by adding machines.

### Out of scope

Rendering JavaScript-heavy pages (mention as a follow-up), indexing and ranking.

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Pages per second | 10⁹ / (2.5 × 10⁶ s) | **~400/s**, aim for ~1,000/s headroom |
| Bandwidth | 400 × 500 KB average page | **~200 MB/s ≈ 1.6 Gbit/s** |
| Storage per month | 10⁹ × 100 KB compressed | **~100 TB/month** |
| URLs seen | ~10 links per page, many repeats | **tens of billions** of URL hashes to remember |

Fetching 400 pages a second takes only a few dozen machines; the real constraints are **politeness** (most of the time is spent deliberately waiting) and **deduplication** across billions of URLs.

## High-level design

```text
seeds ──▶ URL frontier ──▶ fetchers ──▶ DNS cache, robots.txt cache
             ▲   (per-host queues,           │
             │    priorities, delays)        ▼
             │                         raw page store (object storage)
             │                               │
             │                          parser ──▶ content dedup (hash) ──▶ to indexer
             │                               │
             └── URL filter & dedup ◀── extracted links (normalised)
```

1. **Fetchers** take the next URL that's allowed to be fetched now from the **frontier**.
2. They resolve DNS (cached; DNS is a common bottleneck), check the host's cached `robots.txt`, download with a timeout and size limit, and store the raw page.
3. The **parser** extracts text and links. Content fingerprints catch duplicate pages.
4. Links are **normalised**, filtered and checked against the set of seen URLs; new ones go back into the frontier.

## Deep dives

### The URL frontier: priority and politeness

The frontier is two layers of queues:

- **Front queues by priority:** a page's priority comes from things like the site's importance and how often it changes. A selector takes from higher-priority queues more often.
- **Back queues by host:** each host has its own queue, and a **heap of "next allowed fetch time" per host** decides which host is ready. A fetcher pops the host whose time has come, fetches one URL, and pushes the host back with `now + delay`, where the delay respects `Crawl-delay` in `robots.txt` or a default of a second or more, scaled by how slowly the host responded.

This guarantees one request at a time per host while thousands of hosts are crawled in parallel. It's a [rate limiter](/learn/lld/rate-limiter) per host, built into the scheduling.

The frontier is far too big for memory: keep the queues on disk (or in a log-structured store), with in-memory buffers at their heads.

### Seen URLs: normalise, hash, Bloom filter

Normalise before comparing: lowercase the host, remove default ports and `#fragments`, sort query parameters and strip known tracking ones (`utm_*`), resolve relative links. Then store a 64-bit hash of each normalised URL.

Tens of billions of hashes take hundreds of GB. A **[Bloom filter](/learn/distributed-systems/bloom-filters)** answers "definitely not seen" or "probably seen" in a few bits per URL: about 10 bits per URL gives a 1% false-positive rate, so 20 billion URLs need ~25 GB, which fits in memory when split across machines. A false positive means skipping a URL we haven't actually fetched, which a crawler can afford; a precise on-disk set can double-check important URLs.

### Duplicate content

Many URLs serve the same page (mirrors, `?sessionid=`, printer versions). Hash the extracted text (SHA-256) to catch exact duplicates. For near-duplicates (same article with a different ad block), use **SimHash**: a fingerprint where similar documents have fingerprints differing in only a few bits.

### Distributing the crawl

Partition by **host**: hash the hostname to pick the crawler node responsible for it. Each node then owns its hosts' queues, politeness timers and `robots.txt` cache, with no coordination between nodes for politeness. Links pointing to hosts owned elsewhere are sent to their owner in batches. Use [consistent hashing](/learn/distributed-systems/consistent-hashing) so adding a node moves only a share of hosts.

### Traps and bad pages

- **Crawler traps:** infinitely deep or generated URL spaces (calendars, session ids in paths). Cap URL length and path depth, limit pages per host per crawl, and watch for hosts producing many new URLs with little new content.
- **Slow or huge responses:** connect and read timeouts, maximum page size, and only fetching content types you index.
- **Errors:** retry temporary failures later with backoff; honour `429` and `503` by slowing down for that host.

### Re-crawling

Track when each page last changed. Pages that change often (news front pages) get re-crawled hourly; static pages monthly. Conditional requests (`If-Modified-Since`, `ETag`) let servers answer `304 Not Modified` cheaply.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Per-host queues with next-fetch times | politeness by construction | most hosts are waiting most of the time; need many hosts in flight |
| Bloom filter for seen URLs | billions of URLs in memory | ~1% of new URLs wrongly skipped |
| Partition by host | no cross-node politeness coordination | very large hosts concentrate on one node |
| Content hashing | no duplicate pages stored | near-duplicates need SimHash |

## Questions interviewers ask

- **How do you stay polite to websites?** Respect robots.txt, keep one connection per host, and schedule each host's next fetch after a delay.
- **How do you avoid crawling the same URL twice?** Normalise URLs, hash them, and check a Bloom filter (with an exact store for important ones).
- **Why partition the crawl by host?** Each host's politeness state lives on one node, so nodes needn't coordinate.
- **What is a crawler trap and how do you avoid it?** An endless generated URL space; cap depth, URL length and pages per host.
- **How do you detect duplicate pages?** Exact content hashes, plus SimHash for near-duplicates.
- **How do you decide what to re-crawl?** By how often each page has changed before, using conditional requests to save bandwidth.
