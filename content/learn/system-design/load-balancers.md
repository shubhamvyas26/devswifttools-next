---
title: Load balancers
summary: >-
  What a load balancer does: spreading traffic across servers and tiers,
  host, path and content routing, layer 4 versus layer 7, software,
  hardware and DNS balancing, routing algorithms with a measured
  comparison, health checks, redundant load balancers, and the features
  you'll configure.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: beginner
---
## One slow server out of ten

Take ten identical servers behind a load balancer that hands out requests in turn, and send them 80% of what they can handle. Now let one of them become five times slower. Nothing has crashed and nothing returns an error. Here's what happens to response times, from the simulation further down this page:

| Picking the next server by | Median | Slowest 1% start at | Requests over 1 second |
|---|---|---|---|
| Taking turns (round robin) | 23.5 ms | over 11 minutes, and growing | 10.0% |
| Fewest open requests (least connections) | 12.6 ms | 126.4 ms | 0.0% |

Round robin keeps giving the slow server one request in ten. At five times slower, that share is four times the work the server can get through, so its queue grows for as long as the test runs, and every request sent to it waits behind all the others. Least connections notices that the slow server has a lot of unfinished work and sends new requests elsewhere.

That's the whole job in one example. A load balancer spreads requests across servers, and doing it well means paying attention to what state each server is in, not just whose turn it is.

## What a load balancer does

Load balancing spreads incoming traffic across several servers, and sends it only to servers that are up. A load balancer sits in front of the servers, so clients only ever see one address, and you can add or remove servers behind it as demand changes. When a server is added, the load balancer starts sending it requests; when one fails its checks, the load balancer stops.

A single server can only take so much traffic, and past that point the usual answer is to add more servers rather than buy a bigger one (see [scalability](/learn/system-design/scalability)). More servers only help if traffic actually reaches all of them, and stops reaching the ones that break. That's what a load balancer is for.

You don't need just one. Each tier of a system can have its own: a public one in front of the web servers, an internal one between the web servers and the application servers, and at the data tier, reads spread across [replicas](/learn/system-design/database-replication) or keys routed to [shards](/learn/system-design/sharding).

![Flowchart: clients connect to a public load balancer that spreads requests across two web servers; the web servers call an internal load balancer that spreads requests across two app servers; the app servers spread their reads across two database replicas](/diagrams/prep/load-balancers/tiers.svg)

## Workload distribution

Beyond picking a server, a load balancer can choose which *group* of servers gets a request based on what's in it:

- **Host-based:** by the hostname asked for, so `api.example.com` and `www.example.com` can share one load balancer and go to different servers.
- **Path-based:** by the URL path, so `/images/*` goes to one group and `/checkout/*` to another.
- **Content-based:** by other parts of the request, such as a header or a query-string parameter.

AWS's Application Load Balancer, for example, has listener-rule conditions for each of these: `host-header`, `path-pattern`, `http-header` and `query-string`, among others ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-condition-types.html)). All of them need the load balancer to read the request, which brings us to layers.

## Layers

Load balancers usually work at one of two [layers](/learn/system-design/osi-model).

### Network layer (layer 4)

A layer 4 load balancer works at the transport layer. It sees IP addresses and ports, picks a server per connection, and passes the bytes through without reading them, so it can't route by URL or header. In exchange it's cheap per request and works for any protocol on top of TCP or UDP. AWS's Network Load Balancer works at layer 4 and "can handle millions of requests per second" ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html)).

Layer 4 load balancers are often described as dedicated hardware. Many still are, but they don't have to be: Google's Maglev is a layer 4 load balancer that "runs on commodity Linux servers" instead of special hardware ([Maglev paper](https://www.usenix.org/conference/nsdi16/technical-sessions/presentation/eisenbud)).

### Application layer (layer 7)

A layer 7 load balancer reads each request in full: method, path, headers, cookies. That lets it do everything in the previous section, plus per-request choices, so two requests on one connection can go to different servers. It costs more work per request, and it has to decrypt HTTPS to read anything, so it usually holds the TLS certificate.

## Types

### Software

A software load balancer is a program you run on ordinary servers or virtual machines, such as [NGINX](https://nginx.org/) or [HAProxy](https://www.haproxy.org/), or a managed cloud service such as AWS Elastic Load Balancing. It's cheaper to start with, you configure it like any other software, and you add capacity by adding machines. The cost is that you do the setup and running yourself, unless you pay a cloud provider to.

### Hardware

A hardware load balancer is a physical appliance in your own data centre. Appliances can push a lot of traffic, but they cost more up front, you scale them by buying another one, and their firmware has to be kept patched like any other device.

### DNS

DNS load balancing returns several addresses for one name, or different addresses to different people, so clients spread themselves across servers. A common claim is that DNS can't tell when servers are down and keeps returning them. Plain DNS can't, but managed DNS services can: Route 53, for example, can "check the health of your resources and respond to DNS queries using only the healthy resources" ([AWS docs](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-configuring.html)).

What DNS still can't fix is caching. A resolver keeps an answer until its TTL runs out, so a dead server keeps getting traffic from everyone with the old answer cached ([DNS](/learn/system-design/dns) covers why). That makes DNS good for choosing a region and poor for choosing a server.

## Routing algorithms

How the load balancer picks a server from the group:

| Algorithm | How it picks | Where it's documented |
|---|---|---|
| Round robin | Each server in turn | [NGINX](https://nginx.org/en/docs/http/ngx_http_upstream_module.html) |
| Weighted round robin | In turn, with more turns for servers given a higher weight; NGINX's default | [NGINX](https://nginx.org/en/docs/http/ngx_http_upstream_module.html) |
| Least connections | The server with the fewest active connections, adjusted for weights | [NGINX](https://nginx.org/en/docs/http/ngx_http_upstream_module.html), [HAProxy](https://docs.haproxy.org/3.0/configuration.html) |
| Least response time | The server with the lowest average response time and fewest active connections | [NGINX Plus `least_time`](https://nginx.org/en/docs/http/ngx_http_upstream_module.html) |
| Least bandwidth | The server currently serving the least traffic, in Mbps | [NetScaler](https://docs.netscaler.com/en-us/citrix-adc/current-release/load-balancing/load-balancing-customizing-algorithms/leastbandwidth-method.html) |
| Hashing | A key such as the client IP or the URL decides the server, so the same key always lands in the same place | [NGINX `hash`, `ip_hash`](https://nginx.org/en/docs/http/ngx_http_upstream_module.html) |
| Two random choices | Pick two servers at random, send to the one with fewer connections | [NGINX `random two`](https://nginx.org/en/docs/http/ngx_http_upstream_module.html) |

Two corrections to a common description. Weights in weighted round robin are set in the load balancer's own configuration, not in DNS records (DNS has its own weighted records, a separate thing). And in least connections, a server's capacity only comes into it if you give servers weights.

Hashing has a catch: with a plain hash, adding or removing one server moves most keys to a different server. [Consistent hashing](/learn/system-design/consistent-hashing) is the fix.

### Measuring the difference

Whether the choice matters depends on how different your servers and requests are. This simulation sends 200,000 requests to ten servers kept 80% busy. Each server works on one request at a time, and request sizes vary randomly around 10 ms. It compares four algorithms with all servers equal, then with one server five times slower:

```bash
python3 - 1 <<'EOF'
import heapq, random, sys
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 1

def simulate(pick, servers=10, load=0.8, slow=None, requests=200_000, seed=1):
    rng = random.Random(seed)
    mean = 10.0                                   # ms of work per request on a healthy server
    speed = [1.0] * servers
    if slow is not None: speed[slow] = 5.0        # one server five times slower
    busy_until = [0.0] * servers                  # each server works one request at a time, FIFO
    done = [[] for _ in range(servers)]           # finish times of requests still on each server
    rate = load * servers / mean                  # arrivals per ms
    t, times, rr = 0.0, [], 0
    for _ in range(requests):
        t += rng.expovariate(rate)
        for q in done:                            # forget requests that finished before now
            while q and q[0] <= t: heapq.heappop(q)
        open_ = [len(q) for q in done]
        s, rr = pick(rng, open_, rr)
        start = max(t, busy_until[s])
        busy_until[s] = start + rng.expovariate(1 / mean) * speed[s]
        heapq.heappush(done[s], busy_until[s])
        times.append(busy_until[s] - t)
    times.sort()
    over = sum(x > 1000 for x in times) / len(times) * 100
    return times[len(times) // 2], times[int(len(times) * 0.99)], over

def round_robin(rng, open_, rr): return rr % len(open_), rr + 1
def random_pick(rng, open_, rr): return rng.randrange(len(open_)), rr
def least_conn(rng, open_, rr):  return min(range(len(open_)), key=open_.__getitem__), rr
def two_choices(rng, open_, rr):
    a, b = rng.sample(range(len(open_)), 2)
    return (a if open_[a] <= open_[b] else b), rr

for label, slow in (("all servers equal", None), ("one server 5x slower", 0)):
    print(label)
    for name, f in (("round robin", round_robin), ("random", random_pick),
                    ("least connections", least_conn), ("two random choices", two_choices)):
        p50, p99, over = simulate(f, slow=slow, seed=SEED)
        print(f"  {name:20s} p50 {p50:6.1f} ms   p99 {p99:9.1f} ms   over 1 s {over:5.1f}%")
EOF
```

On a MacBook (Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3), 7 December 2026, seed 1. Seeds 2 and 3 were within about 11% of these:

| | All equal: median | All equal: slowest 1% | One slow: median | One slow: slowest 1% | One slow: over 1 s |
|---|---|---|---|---|---|
| Round robin | 20.0 ms | 133.8 ms | 23.5 ms | 676,239 ms | 10.0% |
| Random | 33.7 ms | 214.5 ms | 39.6 ms | 660,544 ms | 9.9% |
| Least connections | 9.7 ms | 59.5 ms | 12.6 ms | 126.4 ms | 0.0% |
| Two random choices | 16.3 ms | 78.3 ms | 23.0 ms | 229.4 ms | 0.0% |

Three things to take from it:

- Even with identical servers, random request sizes make some queues longer than others. Algorithms that look at open requests avoid them; round robin and random don't, so their slowest requests are two to four times slower than with least connections.
- With one slow server, the algorithms that ignore server state send it a fixed share it can't keep up with. Its queue never stops growing, which is why that column reads in minutes.
- Least connections wins here because there's one load balancer that sees every request; this simulation doesn't model several. When many load balancers share the servers, each one only knows its own connections, and checking every server on every request gets expensive. That's where two random choices is used: Envoy's least-request balancer picks two hosts at random and takes the one with fewer active requests, citing research that this is "nearly as good as an O(N) full scan" ([Envoy docs](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/load_balancers)). Here it still kept every request under a second.

Here's the slow server's queue over the same run. Under round robin it grows by about 60 requests every second, because it's sent 80 a second and can finish 20; under least connections it never builds up:

![Line chart of open requests on the slow server over 250 simulated seconds: under round robin the count rises in a straight line to about 15,000; under least connections it stays near zero throughout](/diagrams/prep/load-balancers/queue.svg)

The chart is drawn by [`queue-chart.py`](/diagrams/prep/load-balancers/queue-chart.py), the same model with seed 1. This is a model, not a production system: one balancer, servers that do one thing at a time, and no network delay. It shows the shape of the difference, not the numbers you'll see.

## Health checks

Picking well among servers only matters if dead servers are out of the list. A load balancer finds them by sending each server a check, often an HTTP request to a path like `/healthz`, at a fixed interval. A server is taken out after a number of failed checks in a row and put back after a number of passes. In HAProxy, that looks like this:

```text
backend app
    balance leastconn
    option httpchk GET /healthz
    server app1 10.0.1.11:8080 check inter 5s fall 3 rise 2
    server app2 10.0.1.12:8080 check inter 5s fall 3 rise 2
    server app3 10.0.1.13:8080 check inter 5s fall 3 rise 2
```

`inter` is the time between checks, `fall` the number of failures in a row before a server is marked dead, and `rise` the number of passes before it's back ([HAProxy docs](https://docs.haproxy.org/3.0/configuration.html)). With these settings, a server that stops answering is out within about 15 seconds.

![Flowchart: clients connect to a load balancer that sends GET /healthz every 5 seconds to three app servers; servers 1 and 2 are healthy and receive traffic, and server 3, which failed 3 checks in a row, receives no traffic](/diagrams/prep/load-balancers/health.svg)

Not every load balancer does active checks. Open-source NGINX marks a server unavailable after failed real requests instead, controlled by `max_fails` and `fail_timeout` ([NGINX docs](https://nginx.org/en/docs/http/ngx_http_upstream_module.html)), so some users' requests have to fail before it notices.

## Advantages

Put together, a load balancer gives you:

- **Scalability:** add servers behind it as traffic grows.
- **Redundancy:** a failed server stops getting traffic instead of failing requests.
- **Flexibility:** take servers out for deploys or maintenance without clients noticing.
- **Efficiency:** spread work so no server sits idle while another is overloaded, as the table above shows.

## Redundant load balancers

Once every request goes through the load balancer, the load balancer is a single point of failure. The usual fix is to run two or more of them, with one taking over when another fails.

In the classic active-passive pair, both machines share a virtual IP address that clients connect to. The Virtual Router Redundancy Protocol, VRRP, elects which machine holds it: the master sends regular advertisements, and when they stop arriving the backup takes the address over ([RFC 5798](https://www.rfc-editor.org/rfc/rfc5798)). Tools like [keepalived](https://www.keepalived.org/) use VRRP for exactly this.

![Sequence diagram: load balancer A is master and holds the virtual IP that clients connect to, sending VRRP advertisements to load balancer B; A fails, B stops receiving advertisements and takes over the virtual IP, and clients' requests to the same virtual IP now go to B](/diagrams/prep/load-balancers/failover.svg)

Managed cloud load balancers do this for you across data centres; an AWS Application Load Balancer must be given subnets in at least two Availability Zones ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/application-load-balancers.html)). But managed doesn't mean it can't fail. On 24 December 2012, a maintenance process was "inadvertently run against the production ELB state data", the data that tracks which backend servers each load balancer should send traffic to. A portion of it was deleted at 12:24 PM PST, and it was 10:30 AM the next day before "almost all affected load balancers had been restored to full operation" ([AWS's summary](https://aws.amazon.com/message/680587/)). The servers behind them were fine. The load balancers had lost track of them.

## Features

Things load balancers commonly do besides picking a server:

- **Autoscaling:** an AWS Auto Scaling group can be attached to a load balancer, so new instances are registered with it ([AWS docs](https://docs.aws.amazon.com/autoscaling/ec2/userguide/autoscaling-load-balancer.html)).
- **Sticky sessions:** send one user's requests to the same server, usually with a cookie ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/sticky-sessions.html)). More on the cost below.
- **Health checks:** covered above.
- **Persistent connections:** pass long-lived connections such as WebSockets through to a server ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-listeners.html)).
- **Encryption:** end the TLS connection at the load balancer, so servers don't decrypt traffic themselves ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-listeners.html)).
- **Certificates:** present the site's certificate to clients, and check clients' certificates where mutual TLS is used ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/mutual-authentication.html)).
- **Compression:** compress responses on the way out ([NGINX gzip](https://nginx.org/en/docs/http/ngx_http_gzip_module.html)).
- **Caching:** keep copies of responses at the load balancer ([NGINX proxy cache](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)).
- **Logging:** record each request and response for audits and analytics ([ALB access logs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-access-logs.html)).
- **Request tracing:** tag each request with an ID; an ALB "adds or updates the X-Amzn-Trace-Id header before sending the request to the target" ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-request-tracing.html)).
- **Redirects** and **fixed responses:** answer some requests directly, such as redirecting HTTP to HTTPS or returning a maintenance page ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-action-types.html)).

### The trouble with sticky sessions

Sticky sessions make in-memory sessions work, but they undo some of what the load balancer is for: load spreads by user rather than by request, and when a server dies, its users' sessions go with it. The better default is a stateless app tier, with sessions in a shared store or a signed cookie, so any server can handle any request and stickiness becomes an optimisation rather than a requirement.

## Where it still breaks

- **Retries multiply load.** A load balancer that retries failed requests on another server hides one bad server, but in an overload it adds more work exactly when there's least room. Amazon's guidance puts it plainly: "retries are selfish" ([Amazon Builders' Library](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)). Retry only requests that are safe to repeat, and cap how many.
- **Removing a server cuts off requests in progress** unless the load balancer drains it first: no new requests, but time for current ones to finish. AWS's load balancers wait 300 seconds by default before finishing a deregistration ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-target-group-attributes.html)).
- **A new server can be swamped.** Least connections sees a fresh server with zero connections and sends it a burst of new requests before its caches are warm. Slow start ramps traffic up gradually: HAProxy's `slowstart` grows a returning server's share "linearly from 0 to 100%" over the time you set ([HAProxy docs](https://docs.haproxy.org/3.0/configuration.html)). ALB target groups have slow start too, but not with ALB's least outstanding requests algorithm ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-target-group-attributes.html)).
- **The load balancer's own state.** As the 2012 ELB event showed, a load balancer is only as good as its list of servers.

## Examples

- [Amazon Elastic Load Balancing](https://aws.amazon.com/elasticloadbalancing/)
- [Azure Load Balancer](https://azure.microsoft.com/products/load-balancer)
- [Google Cloud Load Balancing](https://cloud.google.com/load-balancing)
- [DigitalOcean Load Balancers](https://www.digitalocean.com/products/load-balancers)
- [NGINX](https://nginx.org/)
- [HAProxy](https://www.haproxy.org/)

## Questions interviewers ask

1. **How does a load balancer know a server is down?** Active health checks on an endpoint, taking the server out after several failures in a row and back after several passes; or, passively, by watching real requests fail.
2. **Layer 4 or layer 7?** Layer 7 when you need to route by path, host or header, or terminate TLS; layer 4 for raw throughput or protocols other than HTTP.
3. **Which algorithm, and why?** Least connections (or two random choices across many balancers) when request costs vary or servers differ; round robin only when both are uniform.
4. **Isn't the load balancer a single point of failure?** Yes, unless it's redundant: an active-passive pair with a virtual IP, or a managed service spread across zones.
5. **Why avoid sticky sessions?** They spread load by user rather than request and lose sessions when a server dies; keep session state in a shared store instead.

## Sources

- AWS, [Summary of the December 24, 2012 Amazon ELB Service Event](https://aws.amazon.com/message/680587/)
- NGINX, [ngx_http_upstream_module](https://nginx.org/en/docs/http/ngx_http_upstream_module.html): round robin, weights, least_conn, least_time, hash, ip_hash, random two, max_fails
- HAProxy, [configuration manual 3.0](https://docs.haproxy.org/3.0/configuration.html): leastconn, httpchk, inter, fall, rise, slowstart
- NetScaler, [least bandwidth method](https://docs.netscaler.com/en-us/citrix-adc/current-release/load-balancing/load-balancing-customizing-algorithms/leastbandwidth-method.html)
- Eisenbud et al., [Maglev: A Fast and Reliable Software Network Load Balancer](https://www.usenix.org/conference/nsdi16/technical-sessions/presentation/eisenbud), NSDI 2016
- [RFC 5798](https://www.rfc-editor.org/rfc/rfc5798), VRRP version 3
- AWS Elastic Load Balancing docs: [rule conditions](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-condition-types.html), [rule actions](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-action-types.html), [listeners](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-listeners.html), [sticky sessions](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/sticky-sessions.html), [target group attributes](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-target-group-attributes.html), [request tracing](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-request-tracing.html), [access logs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-access-logs.html), [mutual TLS](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/mutual-authentication.html), [ALB subnets](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/application-load-balancers.html), [Network Load Balancer](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html)
- AWS, [Route 53 DNS failover](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-configuring.html) and [Auto Scaling with ELB](https://docs.aws.amazon.com/autoscaling/ec2/userguide/autoscaling-load-balancer.html)
- Envoy, [supported load balancers](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/load_balancers) (power of two choices)
- Amazon Builders' Library, [Timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
- NGINX, [gzip module](https://nginx.org/en/docs/http/ngx_http_gzip_module.html) and [proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)
- Measurement: the simulation above, Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3, 7 December 2026, seeds 1 to 3
