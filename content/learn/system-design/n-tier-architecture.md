---
title: N-tier architecture
summary: >-
  How applications are split into logical layers and physical tiers,
  closed and open layering, one-, two- and three-tier designs, what an
  extra tier costs in latency (measured), and the advantages and
  disadvantages of n-tier designs.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: beginner
---
## What one tier boundary costs

The same small piece of business logic, looking up a price, called two ways: as a function in the same process, and as an HTTP request to a server running it on the same machine:

```python
import http.client, http.server, statistics, threading, time

def price(item):  # the "business logic"
    return {"lamp": 1200}.get(item, 0)

class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # keep the connection open between requests
    def do_GET(self):
        body = str(price(self.path.strip("/"))).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
conn = http.client.HTTPConnection("127.0.0.1", server.server_port)

def median_us(fn, n=5000):
    times = []
    for _ in range(n):
        t = time.perf_counter(); fn(); times.append((time.perf_counter() - t) * 1e6)
    return statistics.median(times)

def over_http():
    conn.request("GET", "/lamp"); assert conn.getresponse().read() == b"1200"

print(f"same process:          {median_us(lambda: price('lamp')):8.2f} µs")
print(f"another tier, same box: {median_us(over_http):8.2f} µs")
```

On a MacBook (Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3), 7 December 2026, three runs:

| Call | Median |
|---|---|
| Same process | 0.13 µs |
| Another tier, same machine, over HTTP | 65.6 to 67.6 µs |

Moving the logic behind a network boundary made the call about 500 times slower, and that's on one machine, with no real network in between. Across machines in one data centre, add a few hundred microseconds more. Cheap enough for one call, expensive in a loop.

So why split an application into tiers at all? Because of what you get in exchange: tiers that scale separately, a database that clients can't reach, and many kinds of client sharing one set of rules. This lesson is about that trade.

## Layers and tiers

N-tier architecture divides an application into **logical layers** and **physical tiers**. Microsoft's architecture guide puts it this way: "Layers are a way to separate responsibilities and manage dependencies" ([Azure Architecture Center](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier)).

- A **layer** is a logical separation of responsibilities in code, such as presentation, business logic and data access. Each layer has one job. A higher layer can use services in a lower layer, but not the other way round.
- A **tier** is a physical separation: code running on separate machines, or at least separate processes, talking over a network. A tier can call another tier directly or through asynchronous messaging.

Each layer can run in its own tier, but doesn't have to: several layers can share one tier. A monolith runs all its layers in one process. Separating tiers physically improves scalability and resilience, and adds latency from the extra network calls, as measured above.

### Closed and open layering

- **Closed:** a layer can only call the layer immediately below it. This limits dependencies between layers, so a layer can be replaced without touching others. The cost is unnecessary traffic and code when a layer just passes requests along to the next.
- **Open:** a layer can call any layer below it. Less pass-through code, more coupling.

Most teams keep tiers closed (a client never talks to the database, ever) and allow some openness between code layers inside one tier.

## Types of n-tier architecture

### Three-tier

The most common design:

![Flowchart of a three-tier web application: browsers and mobile apps form the presentation tier and call a load balancer; behind it, stateless application servers form the logic tier, applying business rules and permissions; they read and write a primary database with a replica, which forms the data tier; only the application tier may talk to the database](/diagrams/prep/n-tier-architecture/three-tier.svg)

| Tier | Does | Typical technology |
|---|---|---|
| Presentation | Handles the user's interaction: shows data and takes input | Browser app, mobile app, server-rendered pages |
| Business logic | Takes data from the presentation tier, validates it against the business rules and permissions, and passes it on | Go, Java, Node.js or Python services |
| Data access | Takes data from the business tier and performs the operations on the database | PostgreSQL, Redis, object storage |

The rule that makes it work: **each tier talks only to its neighbours**. Clients never reach the database; the business tier holds the database credentials and enforces the rules.

### Two-tier

The presentation layer runs on the client and talks directly to the data store, with no business logic tier in between. Simple, but every client then needs database credentials, the business rules are copied into every client, and the schema can't change without updating every installed copy.

### One-tier

Everything runs in one place, like an application on a personal computer with its own local database. It's the simplest, and fine for single-user tools.

### N-tier

Real systems often add more tiers: a CDN and web tier in front, caching and search tiers beside the application, a queue and worker tier behind it. Cloud designs are still n-tier, with more specialised tiers: a CDN, an [API gateway](/learn/system-design/api-gateway), services, then data stores, caches and queues. Splitting the business tier itself into independently deployed services is the next step ([monoliths and microservices](/learn/system-design/monoliths-and-microservices)).

## Advantages

- **Availability:** tiers can be replicated independently, so one failing server doesn't take down the whole application.
- **Security:** each tier boundary acts like a firewall; only the business tier can reach the database.
- **Scaling:** each tier scales on its own: many stateless application servers, one bigger database.
- **Maintenance:** different people or teams can manage different tiers, and many kinds of client share one business tier.

## Disadvantages

- **Complexity:** more moving parts across the whole system.
- **Latency:** every extra tier adds a network hop, as measured above.
- **Cost:** each tier needs its own hardware and deployments.
- **Network security:** more boundaries mean more network rules to manage and get right.

## Questions interviewers ask

1. **What's the difference between a layer and a tier?** A layer is a logical split in the code; a tier is a physical split onto separate machines or processes.
2. **Why shouldn't a mobile app talk straight to the database?** It would need database credentials, every client would repeat the business rules, and the schema couldn't change without updating every app.
3. **Closed or open layering?** Closed keeps dependencies simple at the cost of pass-through code; open saves code but couples layers.
4. **What does adding a tier cost?** A network hop on every call, plus more to deploy and secure.

## Sources

- Microsoft, [N-tier architecture style](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier)
- Measurement: the script above, Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3, 7 December 2026
