---
title: Back-of-the-envelope estimation
summary: >-
  Turn "100 million users" into requests per second, storage and
  bandwidth in two minutes: the handful of numbers worth remembering,
  a method that rounds on purpose, and two worked examples that show
  how the numbers change the design.
status: published
updated: '2026-12-07'
level: beginner
---
## Why bother

A team planned a photo-sharing feature with one database server "for now". Nobody multiplied it out: 2 million uploads a day at 3 MB each is 6 TB a day, and the server had 4 TB of disk. It filled in under a day of the launch campaign. Two minutes of arithmetic would have shown that the photos belonged in object storage from the start, with only their metadata in the database.

Estimation in an interview isn't about being exact. It's about getting the **order of magnitude** right, because that's what decides the design: one server or a hundred, one database or a sharded fleet, a cache or not.

## Numbers worth remembering

### Time

| Quantity | Rounded value |
|---|---|
| Seconds in a day | 86,400 ≈ **100,000** (10⁵) |
| Seconds in a month | ≈ 2.5 million |
| Seconds in a year | ≈ 30 million (3 × 10⁷) |

So **1 million requests a day ≈ 12 per second**; call it 10. 100 million a day ≈ 1,000 a second.

### Size

| Unit | Bytes |
|---|---|
| KB | 10³ |
| MB | 10⁶ |
| GB | 10⁹ |
| TB | 10¹² |
| PB | 10¹⁵ |

Typical sizes: a short text record with a few fields, **~1 KB**; a compressed photo, **~1–3 MB**; one minute of HD video, **~50–100 MB**.

### Latency

| Operation | Rough time |
|---|---|
| Read from memory | 100 ns |
| Read 1 MB sequentially from memory | 0.01–0.1 ms |
| Read from SSD (random) | 0.1 ms |
| Round trip inside a data centre | 0.5 ms |
| Read 1 MB from SSD | 1 ms |
| Disk seek (spinning disk) | 10 ms |
| Round trip within a continent | 20–50 ms |
| Round trip across an ocean | 70–150 ms |

The lesson from the table: memory is about a thousand times faster than a network hop, and a network hop is a hundred times faster than crossing an ocean. [How a request travels](/learn/system-design/how-a-request-travels) shows where those round trips go.

### What one machine can do

Roughly, and very dependent on the work: a stateless app server handles **thousands** of simple requests a second; a single relational database handles **thousands to tens of thousands** of simple indexed queries a second; an in-memory cache like Redis handles **~100,000** operations a second. Use these to turn load into machine counts, then add headroom.

## The method

![Flowchart: daily active users times actions per user gives actions per day; divide by 100,000 and multiply by 2 to 5 for peak requests per second; split reads and writes; writes times size times days kept times three replicas gives storage; requests per second times response size gives bandwidth](/diagrams/system-design/estimation.svg)

1. **Start from users and actions.** Daily active users × actions per user per day = actions per day.
2. **Convert to per second.** Divide by 10⁵. Multiply by 2 to 5 for the **peak**.
3. **Split reads and writes.** Most products read far more than they write; the ratio decides whether caching matters.
4. **Storage.** Writes per day × size per write × days kept. Add replication (usually × 3).
5. **Bandwidth.** Requests per second × response size.
6. **Round everything.** Keep one significant figure and powers of ten. Say your assumptions out loud.

## Worked example: a URL shortener

Assumptions, agreed with the interviewer: 100 million new links a month; each link is read 100 times on average; links are kept for 5 years; each stored record (short code, long URL, owner, dates) is ~500 bytes.

| Quantity | Working | Result |
|---|---|---|
| Writes per second | 10⁸ / (2.5 × 10⁶ s) | **~40/s** |
| Reads per second | 40 × 100 | **~4,000/s**, peak ~10,000/s |
| Links over 5 years | 10⁸ × 12 × 5 | **6 billion** |
| Storage | 6 × 10⁹ × 500 B | **3 TB**, ~10 TB with 3 replicas |
| Short code length | 62⁷ ≈ 3.5 × 10¹² ≫ 6 × 10⁹ | **7 characters** of [a-zA-Z0-9] |

**What the numbers decide:** writes are tiny, so one primary database copes with writes. Reads are 100 times more and every one is a lookup by key, so a cache in front of the database absorbs most of them. 3 TB fits a few database machines, so sharding is a later concern, not a day-one one. Seven characters give far more codes than needed. See the [URL shortener](/learn/system-design/url-shortener) case study for the full design.

## Worked example: photo sharing

Assumptions: 10 million daily active users; 1 in 10 uploads one photo a day; each views 50 photos a day; a photo is 2 MB, and its thumbnail 50 KB; keep everything forever.

| Quantity | Working | Result |
|---|---|---|
| Uploads per second | 10⁶ / 10⁵ | **~10/s**, peak ~50/s |
| Photo storage per day | 10⁶ × 2 MB | **2 TB/day**, ~700 TB/year |
| Views per second | 10⁷ × 50 / 10⁵ | **~5,000/s**, peak ~20,000/s |
| Outgoing bandwidth (thumbnails) | 5,000 × 50 KB | **250 MB/s ≈ 2 Gbit/s** |

**What the numbers decide:** 700 TB a year rules out keeping photos in a database; they go in object storage (like S3), with only metadata in the database. 2 Gbit/s of images served worldwide is a job for a CDN, not the app servers. The upload rate is small, so the write path can stay simple.

## Common mistakes

- **False precision.** "11.574 requests per second" wastes time; "about 10" is what you need.
- **Forgetting the peak.** Traffic isn't flat; size for 2–5 × the average, or for known spikes like sales.
- **Forgetting replication and indexes.** Real storage is often 3× the raw data, plus index overhead.
- **Numbers that change nothing.** After each estimate, say what it means for the design.
- **Mixing bits and bytes.** Network speeds are in bits per second; 1 byte = 8 bits.

## Questions interviewers ask

- **How many requests per second is 1 million a day?** About 12; use 10 for quick maths, and size for a peak several times higher.
- **How do you estimate storage?** Writes per day × bytes per write × retention, then × 3 for replication.
- **Why does the read/write ratio matter?** A read-heavy system benefits from caching and read replicas; a write-heavy one needs sharding or queues.
- **How many characters does a short code need?** Enough that 62ⁿ comfortably exceeds the number of links; 7 gives 3.5 trillion.
- **Should photos go in the database?** No: store them in object storage and keep only metadata and the object key in the database.
