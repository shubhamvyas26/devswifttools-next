# System design (HLD) course plan

Voice and rules as the other courses: open with a real incident, plain prose and
tables, diagrams only from existing SVGs (otherwise `text` sketches), small
runnable code in four languages only where an algorithm is the point, and end
with "Questions interviewers ask". Depth on mechanisms (replication, sharding,
queues, load balancing, CDNs, consensus) lives in Distributed Systems; these
lessons link there instead of repeating it.

## Modules

| Module | Lessons |
|---|---|
| Start here | how-a-request-travels, how-a-system-design-interview-runs, back-of-the-envelope-estimation |
| Building blocks | caching-strategies, choosing-a-database, api-design, async-processing |
| Case studies | url-shortener, notification-system, news-feed, chat-system, file-storage, video-streaming, ride-hailing, search-autocomplete, web-crawler, payment-system |

Case-study shape: The problem → Requirements (functional, non-functional, out of
scope) → Estimates → API → Data model → High-level design (text sketch) → Deep
dives (2–3) → Bottlenecks and trade-offs → Questions.

## Existing drafts

All 15 drafts are replaced: the six "scenarios" parts, case-studies, interview
guides and banking/payments drafts are long, mixed-quality, and overlap the
new lessons. Their useful material (Indian payment rails, ledger design) feeds
payment-system. Old URLs are repointed in data/learn-url-map.json.
