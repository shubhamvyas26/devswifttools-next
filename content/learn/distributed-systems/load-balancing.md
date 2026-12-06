---
title: Load Balancing Strategies
summary: >-
  How load balancers spread traffic: layer 4 versus layer 7, round robin to
  power of two choices, consistent hashing, health checks and draining, sticky
  sessions, long-lived connections, and routing across regions.
status: published
updated: '2026-12-07'
level: intermediate
---
## Even isn't the same as fair

Ten servers behind a round-robin load balancer, and each gets exactly a tenth of the requests. Yet one server sits at 95% CPU while the others idle at 30%. Some requests are 5 ms lookups and some are 4-second report exports, and round robin happened to send that server several exports in a row. Its queue grew, its requests timed out, and clients retried, which sent it even more.

A load balancer has three jobs:

1. **Spread work** so no server is overloaded while others idle.
2. **Avoid broken servers**: detect failures and stop sending them traffic.
3. **Hide changes**: let you add, remove and deploy servers without users noticing.

The algorithm matters for the first. Health checks and draining matter for the other two, and they cause more outages than algorithms do.

## Layer 4 or layer 7

| | Layer 4 (transport) | Layer 7 (application) |
|---|---|---|
| Sees | IP addresses and ports, one TCP or UDP connection at a time | Full HTTP requests: path, headers, cookies |
| Balances | Connections | Individual requests |
| Can do | Very high throughput, any protocol, preserves client IP | TLS termination, routing by path or header, retries, rate limits, compression |
| Examples | AWS NLB, Google's Maglev, IPVS, HAProxy in TCP mode | AWS ALB, Envoy, NGINX, HAProxy in HTTP mode |

The difference matters for long-lived connections. A layer 4 balancer that sends one HTTP/2 or gRPC connection to one backend sends **every** request on that connection there too. A client with one connection never spreads its load, however many servers you add. Use a layer 7 proxy, or client-side load balancing, for HTTP/2 and gRPC traffic.

Large setups use both: a layer 4 tier spreads connections across a fleet of layer 7 proxies, which route each request to a service.

## Algorithms

### Round robin and weighted round robin

Send each request to the next server in turn. Weighted round robin gives bigger servers proportionally more turns. Use it when requests cost about the same and servers are similar, which describes most stateless web traffic. The opening story shows its weakness: it ignores how busy a server is right now.

### Least connections

Send each request to the server with the fewest requests in progress. A server stuck on slow requests has more open, so it gets fewer new ones. That fixes the opening story. It needs an accurate live count, which is easy in one balancer and hard when twenty balancer instances each see only their own share.

### Least response time

Prefer servers that have been answering fastest, usually a moving average of latency, sometimes combined with connection counts. It adapts well, but it can herd: every balancer notices the same fast server and floods it until it becomes the slow one.

### Power of two choices

Pick **two servers at random** and send the request to the less loaded of the two. It sounds too simple, but sampling just two drops the worst-case load dramatically compared with a single random pick, while avoiding the herding you get when every balancer chases the single least-loaded server. Envoy's least-request policy and many gRPC clients use it.

The code below places 10,000 requests on 10,000 servers, once by picking one server at random and once by picking two and taking the less loaded. Each language uses the same small seeded random generator (xorshift), so every run is identical. With one random choice, the busiest server ends up with 7 requests; with two choices, it ends up with 3.


```go
package main

import "fmt"

// xorshift32: a tiny seeded generator, so the result is the same every run.
type rng uint32

func (r *rng) next(n int) int {
	x := uint32(*r)
	x ^= x << 13
	x ^= x >> 17
	x ^= x << 5
	*r = rng(x)
	return int(x % uint32(n))
}

// pickTwo samples two servers and takes the one with fewer requests in flight.
func pickTwo(load []int, r *rng) int {
	a, b := r.next(len(load)), r.next(len(load))
	if load[b] < load[a] {
		return b
	}
	return a
}

func maxLoad(n int, choose func([]int, *rng) int) int {
	load, r, most := make([]int, n), rng(2463534242), 0
	for range n {
		i := choose(load, &r)
		load[i]++
		most = max(most, load[i])
	}
	return most
}

// --- tests ---
func main() {
	random := maxLoad(10_000, func(load []int, r *rng) int { return r.next(len(load)) })
	two := maxLoad(10_000, pickTwo)
	if random != 7 || two != 3 {
		panic(fmt.Sprint(random, two))
	}
	fmt.Println("ok")
}
```

```java
import java.util.function.BiFunction;

class Balance {
    // xorshift32: a tiny seeded generator, so the result is the same every run.
    static final class Rng {
        int x = (int) 2463534242L;
        int next(int n) {
            x ^= x << 13;
            x ^= x >>> 17;
            x ^= x << 5;
            return (int) (Integer.toUnsignedLong(x) % n);
        }
    }

    /** Samples two servers and takes the one with fewer requests in flight. */
    static int pickTwo(int[] load, Rng r) {
        int a = r.next(load.length), b = r.next(load.length);
        return load[b] < load[a] ? b : a;
    }

    static int maxLoad(int n, BiFunction<int[], Rng, Integer> choose) {
        int[] load = new int[n];
        Rng r = new Rng();
        int most = 0;
        for (int k = 0; k < n; k++) {
            int i = choose.apply(load, r);
            most = Math.max(most, ++load[i]);
        }
        return most;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int random = Balance.maxLoad(10_000, (load, r) -> r.next(load.length));
        int two = Balance.maxLoad(10_000, Balance::pickTwo);
        if (random != 7 || two != 3) throw new RuntimeException(random + " " + two);
        System.out.println("ok");
    }
}
```

```python
class Rng:
    """xorshift32: a tiny seeded generator, so the result is the same every run."""

    def __init__(self, seed=2463534242):
        self.x = seed

    def next(self, n):
        x = self.x
        x ^= (x << 13) & 0xFFFFFFFF
        x ^= x >> 17
        x ^= (x << 5) & 0xFFFFFFFF
        self.x = x
        return x % n


def pick_two(load, r):
    """Samples two servers and takes the one with fewer requests in flight."""
    a, b = r.next(len(load)), r.next(len(load))
    return b if load[b] < load[a] else a


def max_load(n, choose):
    load, r, most = [0] * n, Rng(), 0
    for _ in range(n):
        i = choose(load, r)
        load[i] += 1
        most = max(most, load[i])
    return most

# --- tests ---
random_pick = max_load(10_000, lambda load, r: r.next(len(load)))
two = max_load(10_000, pick_two)
assert (random_pick, two) == (7, 3), (random_pick, two)
print("ok")
```

```javascript
// xorshift32: a tiny seeded generator, so the result is the same every run.
class Rng {
  x = 2463534242;
  next(n) {
    let x = this.x;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.x = x >>> 0; // keep it an unsigned 32-bit number
    return this.x % n;
  }
}

// Samples two servers and takes the one with fewer requests in flight.
function pickTwo(load, r) {
  const a = r.next(load.length), b = r.next(load.length);
  return load[b] < load[a] ? b : a;
}

function maxLoad(n, choose) {
  const load = new Array(n).fill(0), r = new Rng();
  let most = 0;
  for (let k = 0; k < n; k++) {
    const i = choose(load, r);
    most = Math.max(most, ++load[i]);
  }
  return most;
}

// --- tests ---
const random = maxLoad(10_000, (load, r) => r.next(load.length));
const two = maxLoad(10_000, pickTwo);
if (random !== 7 || two !== 3) throw new Error(`${random} ${two}`);
console.log('ok');
```

The theory matches: with n requests on n servers, one random choice gives a busiest server of roughly log n / log log n, while two choices give roughly log log n. Real balancers compare live in-flight counts rather than totals, but the effect is the same.

### Consistent hashing

Sometimes the same key should reach the same server: a cache shard, a user's in-memory session, a chat room's state. Plain `hash(key) % N` reshuffles almost every key when N changes. **Consistent hashing** places servers and keys on a ring, and each key goes to the next server clockwise, so adding or removing one server moves only about 1/N of the keys. Virtual nodes (many points per server) smooth out the distribution. Variants include rendezvous hashing, Google's Maglev hashing, and "bounded load" consistent hashing, which caps how far over average any server can go. See [consistent hashing](/learn/distributed-systems/consistent-hashing).

### Which one?

![Flowchart: if the same key must reach the same server, use consistent hashing; otherwise use round robin when requests are short and similar, least connections when costs vary and there is one balancer, and power of two choices when costs vary and there are many balancer instances](/diagrams/load-balancing/pick-algorithm.svg)

## Health checks, ejection and draining

A balancer is only as good as its view of which servers are healthy.

![State diagram: a new or recovered server starts in slow start with low weight, becomes healthy after its weight ramps up, is marked unhealthy after three failed checks or ejection for errors, returns through slow start after two passing checks, and on deploy or scale-in drains until in-flight requests finish](/diagrams/load-balancing/health.svg)

- **Active checks** poll an endpoint every few seconds. Use thresholds ("3 failures in a row to mark down, 2 successes to mark up") so one slow response doesn't flap a server in and out.
- **Check the right thing.** A `/health` that returns 200 while the database pool is exhausted is lying. One that fails whenever any dependency is slow takes every server out at once. A useful check asks "can this instance serve requests?", not "is everything downstream perfect?"
- **Passive checks (outlier detection)** watch real traffic and eject a server that returns, say, five 5xx errors in a row, for a growing period. They react faster than polling.
- **Fail open.** If most servers look unhealthy at once, the checks are probably wrong. Envoy's "panic threshold" sends traffic to all servers rather than piling it onto the few that remain.
- **Slow start.** A freshly started server has cold caches and an unwarmed runtime. Ramp its share up over 30 to 60 seconds instead of handing it a full share immediately.
- **Connection draining.** On deploy or scale-in, stop sending new requests to a server but let in-flight ones finish, then shut it down. Without this, every deploy fails a handful of requests.

## Sticky sessions

Session affinity sends a user back to the same server, usually with a cookie, so that server's memory holds their session. It's convenient, but load becomes uneven (one heavy user pins one server), a server's failure logs its users out, and scaling down means breaking sessions.

Better: keep servers stateless and put session data in Redis or a signed token, then use any algorithm. Use affinity only when the state genuinely belongs on the server (WebSocket connections, game rooms, local caches), and use consistent hashing so a failure moves only that server's keys.

## Long-lived connections

WebSockets, gRPC streams and database connections stay open for hours, so the balancer decides only once per connection. Two problems follow:

- **New servers sit idle.** Existing connections stay where they are. Ask clients to reconnect gradually: have servers close connections after a maximum age, with jitter so they don't all reconnect at once.
- **Reconnect storms.** When a server with 50,000 connections dies, all of them reconnect within seconds. Clients need exponential backoff with jitter, and servers need admission limits.

For database connections, put a pooler such as PgBouncer or RDS Proxy in front, rather than balancing raw connections.

## Across regions

![Flowchart: a user in Mumbai is directed by GeoDNS or anycast to the nearest healthy region, failing over to Singapore if Mumbai fails health checks; inside the region a layer 4 tier spreads connections across layer 7 proxies that route to the orders and search services](/diagrams/load-balancing/global.svg)

- **GeoDNS** answers each user with the nearest region's address, and stops returning a region that fails health checks. It's simple, but cached DNS answers keep some traffic going to a dead region for minutes.
- **Anycast** announces the same IP address from many locations, and the internet's routing sends each user to the nearest one. Failover happens in seconds, which is why CDNs and Cloudflare-style edges use it.
- **Global load balancers** (Google Cloud's global load balancer, AWS Global Accelerator) combine anycast entry points with health-aware routing to regional backends.

Whatever you use, test regional failover regularly. A standby region that has never taken traffic usually fails in some way when it finally does.

## Key takeaways

- Load balancing spreads work, avoids broken servers and hides deploys. The last two cause most incidents.
- Use layer 7 (or client-side balancing) for HTTP/2 and gRPC, because layer 4 balances connections, not requests.
- Round robin suits uniform work. Least connections or power of two choices suit varied work. Consistent hashing suits keyed state.
- Health checks need thresholds, honest endpoints and outlier ejection. Add slow start and draining for deploys.
- Prefer stateless servers to sticky sessions.
- Long-lived connections need maximum ages and jittered reconnects.
- Use DNS for coarse regional routing and anycast or global balancers for fast failover, and test it.

## Questions interviewers ask

1. **Round robin gives every server the same request count, but one is overloaded. Why, and what's the fix?** Requests cost different amounts. Use least connections or power of two choices.
2. **You added five servers for a gRPC service and CPU on the old ones didn't drop. Why?** Long-lived HTTP/2 connections are pinned by a layer 4 balancer. Balance per request at layer 7 or in the client, and set a maximum connection age.
3. **Why would twenty balancer instances using "least connections" overload the same server?** Each sees only its own counts, or all of them read the same stale shared view. Power of two choices avoids this herding.
4. **Your health check calls the database. The database has a blip, and every server is marked down. How do you prevent that?** Check what the instance itself needs, use failure thresholds, and fail open when most backends look unhealthy.
5. **How do you deploy without failing requests?** Remove the server from rotation, drain in-flight requests, deploy, wait for checks to pass, then ramp up with slow start.
6. **When are sticky sessions justified?** When state genuinely lives on the server, such as WebSocket connections and in-memory rooms. Use consistent hashing, and plan for what happens when that server dies.
7. **DNS failover took eight minutes. Why, and what's faster?** Resolvers and clients cache answers past the TTL. Anycast or a global load balancer fails over in seconds.
