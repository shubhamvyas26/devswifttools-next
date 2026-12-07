---
title: How a system design interview runs
summary: >-
  What the interviewer wants from "design Twitter" in 45 minutes: the
  five stages a strong answer moves through, how much time each gets,
  what to draw, and the mistakes that sink otherwise strong engineers.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## The interview that goes wrong

The prompt is "Design a URL shortener." The candidate draws a load balancer, three app servers, Kafka, Redis, Cassandra and a CDN in the first five minutes. Then the interviewer asks, "Roughly how many new links a day are we storing?" The candidate doesn't know, and so can't say whether one database would do, or why Kafka is there. Every box on the board is a real technology, and none of them is justified.

A system design interview isn't a test of how many products you can name. It's a test of whether you can turn a vague goal into a system that meets **specific** needs, and explain each choice by the need it serves.

## What high-level design means

[Low-level design](/learn/lld/how-an-lld-interview-runs) is about the classes inside one program. **High-level design** (system design) is about many programs working together: clients, servers, databases, caches, queues and the network between them, and how they behave when traffic grows or machines fail. The output is a box-and-arrow diagram, a few numbers, and a clear account of the trade-offs.

## The five stages

| Stage | What you do | Time |
|---|---|---|
| 1. Requirements | Agree what it must do and how well: users, scale, latency, consistency | 5–8 min |
| 2. Estimates | Rough numbers: requests per second, storage per year, read/write ratio | 3–5 min |
| 3. API and data model | The main endpoints and the main tables or documents | 5 min |
| 4. High-level design | The boxes and arrows for the main flows | 10 min |
| 5. Deep dives | Two or three hard parts, chosen with the interviewer: scaling, failure, consistency | 15–20 min |

![Flowchart of a 45-minute interview in five stages: requirements 5 minutes, estimates 5, API and data model 5, high-level design 10, deep dives and bottlenecks 20](/diagrams/prep/how-a-system-design-interview-runs/interview-flow.svg)

### 1. Requirements

Split them in two and write both down.

- **Functional:** what users can do. "Create a short link for a long URL. Visiting the short link redirects. Links can expire."
- **Non-functional:** how well it must do it. "100 million new links a month. Redirects under 50 ms. Redirects must keep working if one data centre fails. A link, once created, must never point somewhere else."

Ask about scale, read/write mix, latency, availability versus consistency, and what's **out of scope** (analytics dashboards, custom domains). Non-functional requirements decide the design; two systems with the same features and different scale look nothing alike.

### 2. Estimates

Turn the scale into numbers you can design against: requests per second, peak versus average, storage over five years, bandwidth. Round aggressively; the goal is the right order of magnitude. A system at 50 requests a second runs on one server and one database; at 500,000 it doesn't. [Back-of-the-envelope estimation](/learn/system-design/back-of-the-envelope-estimation) shows the method and the numbers worth remembering.

### 3. API and data model

Write the two or three main API calls with their inputs and outputs, and the main tables. This pins down what the system actually stores and serves, and it often exposes a hard part early: "redirect by short code" means the hottest query is a lookup by one key.

### 4. High-level design

Draw the simplest design that meets the functional requirements: client, load balancer, stateless app servers, a database. Walk one request through it. Then add pieces **only when a requirement or an estimate demands them**: a cache because reads outnumber writes 100 to 1, a queue because sending emails mustn't slow down sign-ups, replicas because a data-centre failure must not stop redirects.

### 5. Deep dives

The interviewer will steer toward the hard parts, or ask you to choose. Typical ones:

- **Scaling the data:** how to shard, what the shard key is, what happens to queries that span shards.
- **Hot spots:** one celebrity, one viral link, one popular product.
- **Failure:** a server dies, a data centre goes offline, a message is delivered twice.
- **Consistency:** what may be stale, for how long, and what must never be.

For each, state the options, pick one, and say what it costs.

## Two parts people skip

**Extended requirements** are the nice-to-haves that may be out of scope: "the system should record metrics and analytics", "monitor service health and performance". Name them while gathering requirements, agree with the interviewer which are out of scope, and come back to them if there's time.

**Detailed design** is where you go deep on the major components, choosing with the interviewer which need the most attention. It's your chance to show experience: present different approaches, their advantages and disadvantages, and explain your choices with examples. Typical questions:

- How should we partition the data?
- How do we spread the load?
- Should we use a cache, and where?
- How will we handle a sudden spike in traffic?

Avoid sweeping statements such as "NoSQL databases are just better; SQL databases don't scale". They're wrong, and they suggest you'll defend a choice rather than weigh it. Be open about what you know and what you don't.

## What interviewers are scoring

- **Clarifying scope:** did you find the requirements that shape the design?
- **Using numbers:** do the estimates actually drive decisions?
- **Justified components:** can you say why each box is there, and what would happen without it?
- **Trade-offs:** do you name the downside of each choice (cost, staleness, complexity)?
- **Depth:** can you go below the boxes on at least one topic: how the cache is invalidated, how the shard key avoids hot spots?
- **Communication:** do you drive the conversation, check in, and adjust when the interviewer pushes?

## Mistakes that cost the most

- **Drawing before asking.** The scale and consistency needs decide the design.
- **Buzzword architecture.** Kafka, Kubernetes and microservices for a system that fits on one machine. Start simple and grow.
- **Numbers that go nowhere.** Estimates are only useful if they change a decision.
- **One design, no alternatives.** Interviewers want to hear "we could also… but…".
- **Ignoring failure.** Every box can fail; say what happens when it does.
- **Going silent.** Think aloud. The interviewer scores the reasoning, not just the final diagram.

## How this course is organised

1. **Start here:** this lesson, [how a request travels](/learn/system-design/how-a-request-travels), and estimation.
2. **Building blocks:** caching, choosing a database, API design and asynchronous processing. Mechanisms like replication, sharding, load balancing and consensus are covered in depth in [Distributed Systems](/learn/distributed-systems/course-overview).
3. **Case studies:** complete designs, from a URL shortener to a payment system, each following the five stages above.

## Questions interviewers ask

- **What do you do in the first five minutes?** Clarify functional and non-functional requirements, and what's out of scope.
- **Why estimate at all?** The numbers decide whether you need caching, sharding or queues, and how many machines.
- **How do you decide what to add to the design?** Each component must answer a specific requirement or estimate.
- **What's the difference between functional and non-functional requirements?** What the system does, versus how fast, how big, how reliable and how consistent it must be.
- **How do you handle a question you don't know the answer to?** Reason from first principles out loud, state assumptions, and offer the trade-offs you can see.

## Sources

- The stages follow the structure of the system design book this course is based on.
