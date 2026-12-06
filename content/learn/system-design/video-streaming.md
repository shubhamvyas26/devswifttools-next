---
title: Design a video streaming platform
summary: >-
  A YouTube-style service: resumable uploads, a transcoding pipeline
  that turns one upload into many resolutions and short segments,
  adaptive bitrate playback over a CDN, metadata and view counts, and
  where the cost really goes.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A learning platform served lecture videos as single MP4 files from its own servers. Students on mobile data waited for the video to buffer, and when their signal dropped, playback stopped instead of getting blurrier. When a popular course launched, the servers' outgoing bandwidth maxed out and everyone's video stalled. Uploading a 3 GB lecture failed at 90% on a flaky connection and had to start again.

Video streaming is mostly about **bandwidth**: getting a lot of bytes close to viewers cheaply, in a form that adapts to their connection.

## Requirements

### Functional

1. Creators upload videos (up to 10 GB) with a title and description.
2. Viewers watch on phones, laptops and TVs, with playback that adapts to their connection.
3. View counts and basic search by title.

### Non-functional

- 50 million daily viewers watching 30 minutes on average; 500,000 uploads a day.
- Playback starts within 2 seconds and rarely stalls.
- Uploads survive network drops.
- Videos available within minutes of upload; processing can lag at peak.

### Out of scope

Live streaming, recommendations, comments and monetisation.

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Watch time | 5 × 10⁷ × 30 min | 1.5 × 10⁹ min/day |
| Average viewers at once | 1.5 × 10⁹ min / 1,440 min | **~1 million concurrent** |
| Egress at ~3 Mbit/s each | 10⁶ × 3 Mbit/s | **~3 Tbit/s**, peak higher |
| Raw uploads | 5 × 10⁵ × 500 MB | **250 TB/day** |
| Stored renditions | ~1.5 × the upload size for all resolutions | **~375 TB/day**, ~130 PB/year |

Three terabits a second can't come from a few data centres; it has to come from a **CDN** with servers inside or near viewers' networks. Storage grows by petabytes a year, so it goes in **object storage** with cheaper tiers for old, rarely watched videos.

## API

```text
POST /uploads                   {title, size, content_type}   → {upload_id, part_size, part_urls...}
PUT  <signed part URL>          (bytes of part n)              → ETag
POST /uploads/{id}/complete     {parts: [{n, etag}...]}       → 202 {video_id}   (processing starts)
GET  /videos/{id}               → {title, status, manifest_url, thumbnails}
GET  <manifest_url>             → HLS/DASH manifest listing renditions and segments (from the CDN)
```

## Uploads

Uploads use **multipart, resumable upload** straight to object storage: the file is sent in parts of, say, 16 MB, each to its own signed URL. A dropped connection only loses the part in flight; the client asks which parts arrived and continues. Bytes never pass through the app servers. When all parts are in, `complete` assembles them and starts processing.

## The transcoding pipeline

One upload becomes many files:

1. **Validate and inspect** the upload (format, length, codecs); reject or quarantine bad files.
2. **Split** the video into chunks of a few seconds, so many workers can encode one video in parallel.
3. **Transcode** each chunk into a ladder of renditions: 240p, 360p, 480p, 720p, 1080p (and 4K for high-resolution uploads), each at a target bitrate, in H.264 for compatibility and AV1 or VP9 where devices support it.
4. **Package** each rendition into **segments** of 2–6 seconds with an HLS or DASH **manifest** listing them.
5. Generate thumbnails, extract captions, run content checks.
6. Mark the video ready, and update metadata.

```text
upload done ──▶ queue ──▶ split ──▶ [transcode workers × N per rendition] ──▶ package ──▶ object storage
                                                                                  └──▶ metadata: status = ready
```

This is a **DAG of jobs** run from [queues](/learn/system-design/async-processing) by a workflow engine; each step is idempotent and retried on failure, so a crashed worker just means its chunk is redone. Transcoding is CPU- (or GPU-) heavy and bursty, so workers autoscale on queue depth, and cheap spare capacity (spot instances) works well because any job can be retried. Publishing a low-resolution rendition first, and the rest as they finish, gets videos live faster.

## Playback: adaptive bitrate

The player downloads the **manifest**, then fetches segments one at a time over plain HTTP from the CDN. After each segment, it measures how fast it arrived and how full its buffer is, and picks the rendition for the next segment: drop to 360p when the train enters a tunnel, climb back to 1080p on Wi-Fi. Playback starts quickly with a low rendition and steps up. Because every segment is an ordinary cacheable file, any CDN can serve it.

## High-level design

```text
creator ──▶ API ──▶ signed URLs ──▶ object storage (raw) ──▶ transcoding pipeline ──▶ object storage (segments)
                │                                                                        │
                └──▶ metadata DB (videos, status, owner)                                 ▼
viewer ──▶ API (metadata, manifest URL) ─────────────────────────────▶ CDN edge ◀── origin shield
viewer ──▶ CDN: manifest + segments (≈ all the bytes)
viewer ──▶ view events ──▶ queue ──▶ counters
```

## Deep dives

### The CDN does the heavy lifting

Popular videos are cached at edge servers near viewers; an **origin shield** (a mid-tier cache) stops thousands of edges all fetching the same segment from object storage at once. Video popularity is extremely skewed: a small share of videos gets most views, so cache hit rates are high. The long tail is served from origin on demand, and an unpopular video costs little because nobody watches it. See [CDN and edge computing](/learn/distributed-systems/cdn-edge-computing).

### Costs

Bandwidth and storage dominate. Levers: more efficient codecs (AV1 saves around a third over H.264 at the same quality, at higher encoding cost, so it's applied to popular videos first), not producing 4K for videos nobody watches in 4K, moving old videos to colder storage tiers, and placing CDN servers inside internet providers' networks.

### Metadata and view counts

Video metadata (title, owner, status, renditions) is small and relational: a sharded SQL database with a cache in front, plus a search index for titles. **View counts** are high-volume writes to a few hot rows: don't update a row per view. Send view events to a queue, aggregate per video per minute in a stream processor, and add the totals in batches; the count on the page lags slightly, which nobody minds.

### Upload abuse and safety

Scan uploads for malware and policy violations before publishing; rate-limit uploads per account; keep raw uploads for a while so videos can be re-transcoded when codecs improve.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Segments + manifests (HLS/DASH) | adaptive quality; any HTTP CDN can cache them | many small files per video |
| Many renditions per video | every connection gets smooth playback | ~1.5× storage and lots of encoding CPU |
| Parallel chunked transcoding | videos ready in minutes | a workflow engine to run and monitor |
| Batched view counting | no hot-row contention | counts lag by seconds or minutes |

## Questions interviewers ask

- **How does adaptive bitrate streaming work?** Video is split into short segments in several qualities; the player picks the quality for each next segment based on measured bandwidth and buffer.
- **How do you handle a 10 GB upload over a bad connection?** Multipart, resumable uploads directly to object storage via signed URLs.
- **Why split videos before transcoding?** So many workers encode one video in parallel and failures redo only one chunk.
- **Where does most of the cost go?** Bandwidth and storage; CDNs, efficient codecs and storage tiers reduce them.
- **How do you count billions of views?** Stream view events through a queue and aggregate before writing.
- **Why a CDN?** Terabits per second of video can only be served from caches close to viewers.
