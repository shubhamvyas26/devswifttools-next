---
title: Production-ready services
summary: >-
  A checklist for taking a service to production: health checks,
  graceful shutdown, timeouts everywhere, capacity and load testing,
  observability, safe deploys, data protection and ownership, with a
  runnable graceful-shutdown drainer in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## It worked in staging

A new recommendations service passed every test and ran perfectly in staging. In its first week in production: every deploy caused a burst of 502 errors, because pods were killed mid-request; a slow downstream call with no timeout held all its threads one evening; nobody got paged because no alerts existed; and when the on-call engineer finally looked, the logs had no request IDs and the dashboard showed only CPU.

None of these were bugs in the feature. They were missing production readiness: the unglamorous work that lets a service survive deploys, failures, load and the people operating it. Many companies (Google's SRE launch reviews, for example) use a readiness checklist before a service takes real traffic. This lesson is that checklist, with links to the lessons that cover each part in depth.

## Health checks

Kubernetes, and most load balancers, use two different questions:

| Probe | Question | If it fails | Should check |
|---|---|---|---|
| Liveness | is this process stuck beyond repair? | restart the container | only the process itself: can it respond at all |
| Readiness | should this instance receive traffic right now? | remove from load balancing, don't restart | start-up finished, caches warm, not draining |
| Startup | has a slow-starting app finished starting? | wait; liveness checks begin afterwards | the app's own initialisation |

The common mistake is making **liveness** check dependencies like the database. When the database blips, every instance fails liveness and restarts at once, turning a short blip into a full outage. Check dependencies, if at all, in readiness, and carefully.

## Graceful shutdown

On every deploy, scale-in and node drain, instances are told to stop (SIGTERM in Kubernetes), and then killed after a grace period (30 seconds by default). A service that exits immediately drops in-flight requests. The sequence that avoids errors:

1. On SIGTERM, start **draining**: fail readiness so load balancers stop sending new requests.
2. Keep serving for a few seconds, because load balancers and other callers take time to notice.
3. Refuse new work politely (503, or close keep-alive connections), and finish requests already in progress.
4. Stop consumers from taking new messages, finish or release the current ones.
5. Exit when in-flight work reaches zero, or when the deadline arrives, whichever is first.

![Sequence diagram: Kubernetes sends SIGTERM; the service fails its readiness check so the load balancer stops routing to it, keeps serving for a few seconds while callers notice, finishes the request already in flight, answers a late new request with 503, stops its consumers, and exits once in-flight work reaches zero, before the 30-second grace period ends](/diagrams/production/graceful-shutdown.svg)

The drainer below tracks in-flight requests. Once draining starts, readiness reports false, new requests are refused, and the service may exit as soon as the last request finishes.


```go
package main

import (
	"fmt"
	"sync"
)

type Drainer struct {
	mu       sync.Mutex
	inFlight int
	draining bool
}

// Begin admits a request unless the service is draining; call End when it finishes.
func (d *Drainer) Begin() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.draining {
		return false // reply 503 so the caller retries another instance
	}
	d.inFlight++
	return true
}

func (d *Drainer) End() {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.inFlight--
}

// Drain is called on SIGTERM.
func (d *Drainer) Drain() {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.draining = true
}

// Ready is what the readiness probe reports.
func (d *Drainer) Ready() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	return !d.draining
}

// Done reports whether the process may exit now.
func (d *Drainer) Done() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.draining && d.inFlight == 0
}

// --- tests ---
func main() {
	var d Drainer
	d.Begin()
	d.Begin() // two requests in progress
	if !d.Ready() || d.Done() {
		panic("serving normally")
	}
	d.Drain()
	if d.Ready() || d.Begin() {
		panic("draining: not ready, new requests refused")
	}
	d.End()
	if d.Done() {
		panic("one request is still running")
	}
	d.End()
	if !d.Done() {
		panic("safe to exit")
	}
	fmt.Println("ok")
}
```

```java
class Drainer {
    private int inFlight;
    private boolean draining;

    /** Admits a request unless the service is draining; call end() when it finishes. */
    synchronized boolean begin() {
        if (draining) return false; // reply 503 so the caller retries another instance
        inFlight++;
        return true;
    }

    synchronized void end() { inFlight--; }

    /** Called on SIGTERM, for example from a shutdown hook. */
    synchronized void drain() { draining = true; }

    /** What the readiness probe reports. */
    synchronized boolean ready() { return !draining; }

    /** Whether the process may exit now. */
    synchronized boolean done() { return draining && inFlight == 0; }
}

// --- tests ---
class Main {
    static void check(boolean c, String what) { if (!c) throw new RuntimeException(what); }

    public static void main(String[] args) {
        Drainer d = new Drainer();
        d.begin();
        d.begin(); // two requests in progress
        check(d.ready() && !d.done(), "serving normally");
        d.drain();
        check(!d.ready() && !d.begin(), "draining: not ready, new requests refused");
        d.end();
        check(!d.done(), "one request is still running");
        d.end();
        check(d.done(), "safe to exit");
        System.out.println("ok");
    }
}
```

```python
import threading


class Drainer:
    def __init__(self):
        self.in_flight, self.draining = 0, False
        self._lock = threading.Lock()

    def begin(self):
        """Admits a request unless the service is draining; call end() when it finishes."""
        with self._lock:
            if self.draining:
                return False  # reply 503 so the caller retries another instance
            self.in_flight += 1
            return True

    def end(self):
        with self._lock:
            self.in_flight -= 1

    def drain(self):
        """Called on SIGTERM, for example from a signal handler."""
        with self._lock:
            self.draining = True

    def ready(self):
        """What the readiness probe reports."""
        return not self.draining

    def done(self):
        """Whether the process may exit now."""
        with self._lock:
            return self.draining and self.in_flight == 0

# --- tests ---
d = Drainer()
d.begin()
d.begin()  # two requests in progress
assert d.ready() and not d.done()
d.drain()
assert not d.ready() and not d.begin(), "draining: not ready, new requests refused"
d.end()
assert not d.done(), "one request is still running"
d.end()
assert d.done(), "safe to exit"
print("ok")
```

```javascript
class Drainer {
  #inFlight = 0;
  #draining = false;

  // Admits a request unless the service is draining; call end() when it finishes.
  begin() {
    if (this.#draining) return false; // reply 503 so the caller retries another instance
    this.#inFlight++;
    return true;
  }
  end() {
    this.#inFlight--;
  }
  // Called on SIGTERM: process.on('SIGTERM', () => drainer.drain())
  drain() {
    this.#draining = true;
  }
  ready() {
    return !this.#draining; // what the readiness probe reports
  }
  done() {
    return this.#draining && this.#inFlight === 0; // whether the process may exit now
  }
}

// --- tests ---
const d = new Drainer();
d.begin();
d.begin(); // two requests in progress
if (!d.ready() || d.done()) throw new Error('serving normally');
d.drain();
if (d.ready() || d.begin()) throw new Error('draining: not ready, new requests refused');
d.end();
if (d.done()) throw new Error('one request is still running');
d.end();
if (!d.done()) throw new Error('safe to exit');
console.log('ok');
```

Most frameworks do this for you if you let them: Go's `http.Server.Shutdown(ctx)`, Spring Boot's `server.shutdown=graceful`, Node's `server.close()`, and Gunicorn and Uvicorn's graceful timeouts. Set the grace period longer than your longest normal request, and in Kubernetes add a short `preStop` sleep so endpoints are removed before the app stops accepting.

## The checklist

| Area | Ready means | More |
|---|---|---|
| Timeouts | every network call has a timeout, shorter than the caller's | [retries](/learn/distributed-systems/retry-strategies) |
| Retries | only for idempotent operations, with backoff, jitter and a cap | [retries](/learn/distributed-systems/retry-strategies) |
| Overload | circuit breakers and bulkheads for each dependency, rate limits on the API, load shedding | [circuit breakers](/learn/distributed-systems/circuit-breakers), [bulkheads](/learn/distributed-systems/bulkhead-pattern) |
| Capacity | load-tested to at least twice the expected peak; autoscaling configured; limits known | [performance tuning](/learn/distributed-systems/performance-tuning) |
| Redundancy | at least three instances across zones; no single point of failure, including dependencies | [multi-region](/learn/distributed-systems/multi-region-architecture) |
| Observability | golden-signal metrics, structured logs with trace IDs, tracing, a dashboard | [metrics](/learn/distributed-systems/metrics-monitoring), [logging](/learn/distributed-systems/logging-log-aggregation), [tracing](/learn/distributed-systems/distributed-tracing) |
| Alerting | SLOs defined; burn-rate alerts route to an on-call rotation; runbooks linked | [metrics](/learn/distributed-systems/metrics-monitoring), [incidents](/learn/distributed-systems/incident-response) |
| Deploys | automated, gradual (canary or rolling), one-step rollback, backward-compatible schema changes | [deployment strategies](/learn/distributed-systems/deployment-strategies) |
| Config and secrets | validated config, last-known-good, secrets in a secret manager | [configuration](/learn/distributed-systems/configuration-management) |
| Data | backups taken **and restore tested**; retention and deletion rules; personal data minimised | |
| Security | authenticated and authorised calls, mTLS, dependency scanning, least-privilege credentials | [security](/learn/distributed-systems/security) |
| Ownership | a named owning team, on-call, documentation and an architecture diagram | |

Two items are skipped most often and hurt most: **tested restores** (a backup you have never restored is a hope, not a backup), and **timeouts on every call** (a missing timeout turns a slow dependency into your outage).

## Key takeaways

- Liveness checks the process only; readiness decides traffic; never restart everything because a dependency blipped.
- Drain on shutdown: fail readiness, finish in-flight work, then exit.
- Put timeouts on every call and protect each dependency with breakers and bulkheads.
- Load-test, spread across zones, observe golden signals and alert on SLOs.
- Test restores, deploy gradually, and give every service an owner.

## Questions interviewers ask

- **Liveness versus readiness?** Liveness restarts a stuck process; readiness removes an instance from traffic without restarting it.
- **Why shouldn't liveness check the database?** A database blip would restart every instance at once and make the outage worse.
- **How do you shut down without dropping requests?** Fail readiness, wait for traffic to move, finish in-flight requests, then exit before the grace period ends.
- **What's the most commonly missing protection?** Timeouts on outgoing calls.
- **How do you know backups work?** Restore them regularly, into a real environment, and check the data.
- **What would you check before launching a new service?** Health checks, graceful shutdown, timeouts, capacity tests, observability and alerts, safe deploys, backups, security and an owner.
