---
title: CDN
summary: >-
  What a content delivery network is and how it works: origin and edge
  servers, how a request reaches the nearest edge, push and pull CDNs,
  cache control and invalidation, what a CDN costs you, and what happens
  when the CDN itself goes down.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## The hour a CDN took big websites down

On 8 June 2021, a single customer changed a setting at Fastly, a content delivery network. The change was valid, but it triggered a bug in software Fastly had deployed weeks earlier, and most of Fastly's network started returning errors. Large news, government and shopping sites that sat behind Fastly went down at once. Fastly found the cause within a minute of detecting it, and "Within 49 minutes, 95% of our network was operating as normal" ([Fastly's summary](https://www.fastly.com/blog/summary-of-june-8-outage)).

Those sites' own servers were fine the whole time. They had put another company's network between themselves and every visitor, which is exactly what a CDN is, and for most of the time it's the right call. This lesson is about why, and what it costs.

## What a CDN is

A content delivery network (CDN) is a group of servers spread across many locations that work together to deliver internet content quickly. They're usually used for static files: HTML, CSS and JavaScript, images, and video.

Two kinds of server are involved:

- The **origin** is your own server, holding the original version of everything.
- **Edge servers** are the CDN's, spread across many locations called edge locations or points of presence. Each location has several caching servers that serve visitors near it.

## How a CDN works

When someone in the UK requests a site hosted in the USA, the request goes to a nearby edge location, say London, instead of crossing the Atlantic. If the London edge has a copy of the file, it answers straight away. If it doesn't, it fetches the file from the origin once, keeps a copy, and serves everyone after that from London.

![Flowchart: users in Delhi, Singapore and London each connect to their nearest CDN edge; on a cache hit the edge answers directly, and on a miss it fetches the file once from the origin in Mumbai, stores it, and serves later requests itself](/diagrams/prep/cdn/edges.svg)

How does the user's browser end up at the nearest edge? Usually through [DNS](/learn/system-design/dns): your site's name points at the CDN, and the CDN's DNS answers with an address near the user, or the CDN announces the same address from every location and lets internet routing pick the closest one (anycast). Either way, the [TCP and TLS handshakes](/learn/system-design/tcp-and-udp) happen with a server nearby, which is where much of the speed comes from: each round trip to the edge is short even when the origin is far away.

How long an edge keeps a copy is set by the origin's HTTP caching headers. `Cache-Control: max-age` says how long any cache may keep a response, and `s-maxage` applies only to shared caches such as a CDN ([RFC 9111](https://www.rfc-editor.org/rfc/rfc9111)). To remove a copy before it expires, you ask the CDN to **invalidate** it, as CloudFront calls it ([AWS docs](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html)), or you avoid the need by putting a version in the file name (`app.3f9c.js`), so a changed file is a new URL.

## Why use a CDN?

- **Speed:** users get content from servers near them.
- **Less load on your servers:** requests the CDN answers never reach the origin, so the origin handles a fraction of the traffic.
- **Availability:** copies in many places keep content up when one location, or sometimes the origin, has trouble.
- **Lower bandwidth costs** at the origin, since most bytes are sent from the edge.
- **Security:** the CDN sits in front of your origin and absorbs traffic floods before they reach it; many CDNs sell attack protection and a web application firewall at the edge.

## Types

### Push CDNs

With a push CDN, you upload content to the CDN yourself whenever it changes, and point your URLs at the CDN. You decide when content expires and when it's updated. Content is uploaded only when it's new or changed, which keeps traffic down but means the CDN stores everything you push, whether anyone asks for it or not.

Push suits sites with little traffic, or content that rarely changes: it's placed on the CDN once instead of being fetched again at intervals.

### Pull CDNs

With a pull CDN, the edge fetches content from the origin the first time someone asks for it, keeps a copy, and serves it until it expires. This is the [cache-aside](/learn/system-design/caching-strategies) pattern, run by the CDN.

Pull needs less work from you, since the CDN fills itself from real requests. It suits busy sites: only recently requested content stays at the edge. The cost is that the first request for each file at each edge is slower, because it goes all the way to the origin.

Most CDNs today work as pull CDNs by default, with some offering storage you can push to as well.

## Disadvantages

- **Cost:** CDNs charge for traffic and requests, which adds up for busy services.
- **Restrictions:** some organisations and countries block the domains or addresses of popular CDNs.
- **Location:** if most of your users are in a country where the CDN has no servers, their requests may travel further than they would to your own servers.
- **A shared point of failure:** as the Fastly outage showed, when the CDN fails, every site behind it fails together, however healthy the origins are.
- **Stale or leaked content:** a mistake in caching rules can serve old content, or serve one user's private page to another. Never let a shared cache store responses that are personal unless the cache key includes who they're for.

## Examples

- [Amazon CloudFront](https://aws.amazon.com/cloudfront/)
- [Google Cloud CDN](https://cloud.google.com/cdn)
- [Cloudflare CDN](https://www.cloudflare.com/application-services/products/cdn/)
- [Fastly](https://www.fastly.com/products/cdn)
- [Akamai](https://www.akamai.com/)

## Questions interviewers ask

1. **How does a CDN make a site faster?** Content is served from an edge near the user, so round trips are short, and requests it answers never reach the origin.
2. **Push or pull?** Pull for most sites: the CDN fills itself on demand. Push when content changes rarely and you want control over exactly what's at the edge.
3. **How do you update a file the CDN has cached?** Put a version in the file name so the new file has a new URL, or invalidate the old one; short TTLs for content that changes often.
4. **What shouldn't go on a CDN?** Personal or per-user responses, unless the CDN is set up to key the cache by user, and anything that must always be current.
5. **What if the CDN goes down?** Everything behind it does too. Large sites keep a second CDN or a way to send traffic straight to the origin.

## Sources

- Fastly, [Summary of June 8 outage](https://www.fastly.com/blog/summary-of-june-8-outage)
- [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111), HTTP caching
- AWS, [Invalidating files in CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html)
