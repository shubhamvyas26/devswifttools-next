---
title: Content delivery networks
summary: >-
  What a CDN does in a system design: edge caches close to users, pull
  versus push CDNs, what to put on one, how cache hits cut origin load,
  and the costs and limits to mention in an interview.
status: published
updated: '2026-12-07'
level: beginner
---
## The launch that melted the origin

A course platform launched a free video lesson. The video files sat on two servers in Mumbai. Within an hour, 200,000 people had pressed play, the servers' network links were full, and the video stuttered for everyone, including users in Mumbai. The next launch put the same files behind a CDN. The origin served each video segment a few hundred times, once per edge location, and the CDN served it millions of times.

## What a CDN is

A **content delivery network** is a company's worth of cache servers in hundreds of cities, called **edge locations** or points of presence. Users connect to the nearest edge instead of your servers. If the edge has the file, it answers in milliseconds. If not, it fetches it from your **origin** once, keeps a copy, and serves everyone after that.

![Flowchart: users in Delhi, Singapore and London each connect to their nearest CDN edge; on a cache hit the edge answers directly, and on a miss it fetches the file once from the origin in Mumbai, stores it, and serves later requests itself](/diagrams/system-design/cdn-edges.svg)

What you get:

- **Lower latency**, because the round trip is to a nearby city, not across an ocean.
- **Far less origin traffic and bandwidth cost.** With a 95% hit rate, the origin sees one request in twenty.
- **Protection from spikes and DDoS attacks**, which land on the CDN's huge network first.

## Pull and push

| | Pull CDN | Push CDN |
|---|---|---|
| How files get there | Edge fetches from your origin on the first request | You upload files to the CDN ahead of time |
| Effort | Point the CDN at your origin; done | You manage uploads and deletes |
| First request | Slow (a miss) | Fast |
| Best for | Websites, APIs, most traffic | Large files you know will be wanted: game patches, app installers, a video release |

Most sites use pull. Push makes sense when you can predict demand and the files are big.

## What to put on a CDN

- **Always:** images, CSS, JavaScript, fonts, video segments, downloads. Give them file names that include a content hash (`app.3f9c2.js`) and cache them for a year; a new version is a new name.
- **Often:** public HTML and API responses that are the same for everyone, cached for seconds to minutes.
- **Never under a shared key:** anything personal, like account pages or carts. Mark those `Cache-Control: private`.

## Costs and limits

- CDNs charge for bandwidth and requests; at large scale the bill is significant, which is why Netflix built its own (Open Connect) inside ISPs.
- Purging a changed file takes seconds to minutes to reach every edge.
- If your users are somewhere the CDN has no edges, it helps little.
- A misconfigured cache rule can leak one user's page to others.

The [CDN and edge computing deep dive](/learn/distributed-systems/cdn-edge-computing) covers headers, cache keys, purging by tag, origin shields and edge functions.

## Questions interviewers ask

1. **Why put a CDN in front of a video service?** Edges near users cut latency and absorb nearly all the bandwidth, so the origin serves each segment only once per edge.
2. **Pull or push CDN?** Pull for general web traffic because it needs no upload step; push for large, predictable files you want ready before demand arrives.
3. **How do users get a new version of a cached JavaScript file?** Put a content hash in the file name, so a new version is a new URL, and keep HTML short-lived.
4. **What should never be cached on a CDN?** Per-user responses, unless they're marked private or cached under a per-user key.
5. **What's a cache hit ratio and why does it matter?** The share of requests the edge answers itself; it decides how much traffic and cost reaches the origin.
