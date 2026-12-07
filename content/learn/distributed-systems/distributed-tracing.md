---
title: Distributed tracing
summary: >-
  Follow one request across every service it touches: traces, spans and
  context propagation, the W3C traceparent header, OpenTelemetry,
  sampling strategies, and how to read a trace, with a runnable
  traceparent parser and propagator in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## Slow, but where?

Checkout's p99 latency jumped from 400 ms to 2.5 seconds. The checkout service called eight other services; each team's dashboard showed their own service as healthy and their own p99 as normal. Logs had no shared ID, so nobody could line up what happened to one slow request across services. It took two days to find that a pricing call, normally skipped by a cache, was being made once per cart item for carts with more than 20 items.

A **trace** records the path of one request through the system: every service call, database query and queue hop, with timings, connected into one tree. With it, the slow checkout shows a waterfall of 23 sequential pricing calls in one picture.

## Traces and spans

- A **span** is one timed operation: "POST /checkout in checkout-service", "SELECT from orders", "publish order.created". It has a start time, a duration, a status, attributes (user tier, cart size, HTTP status) and the ID of its parent span.
- A **trace** is all the spans for one request, sharing one **trace ID**. Parent IDs connect them into a tree.

```text
trace 4bf92f35…                                0 ms                     2,500 ms
checkout-service   POST /checkout              ████████████████████████████████
  cart-service     GET /cart                   ██
  pricing-service  POST /price  (×23, sequential)  ███████████████████████
  payment-service  POST /charge                                          ████
```

Reading a trace usually answers the question directly: which span is long, what's sequential that could be parallel, and which calls are repeated.

## Context propagation

Spans can only be connected if each service passes the trace context to the next. The standard is the **W3C Trace Context** header, `traceparent`, which every major tracing system now supports:

```text
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             │  │                                │                │
             │  trace id (16 bytes, hex)         parent span id   flags (01 = sampled)
             version
```

A service receiving a request reads `traceparent`, creates its own span as a child of the parent span ID, and sends a new `traceparent` with the same trace ID and **its own** span ID to everything it calls. The same context must travel through message queues (as message headers) and through thread pools and async callbacks inside a service, which is where propagation most often breaks.

![Sequence diagram: the browser calls checkout-service, which starts span A in a new trace; it calls pricing-service with a traceparent header carrying the trace id and span A, so pricing creates span B as A's child; checkout then publishes order.created to Kafka with traceparent in the message headers, and the email worker that consumes it creates span C in the same trace](/diagrams/tracing/propagation.svg)

## A traceparent propagator

The code parses an incoming `traceparent`, rejecting malformed ones (wrong lengths, uppercase or non-hex characters, an all-zero ID, or the reserved version `ff`) and makes the header for an outgoing call: same trace ID, the new span's ID, same sampling flag. If the incoming header is missing or invalid, a service starts a new trace. Span IDs are passed in so the tests are repeatable; real code generates them randomly.


```go
package main

import (
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

type Context struct {
	TraceID, SpanID string
	Sampled         bool
}

var (
	ErrInvalid = errors.New("invalid traceparent")
	header     = regexp.MustCompile(`^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$`)
)

// Parse reads a W3C traceparent header.
func Parse(h string) (Context, error) {
	m := header.FindStringSubmatch(h)
	if m == nil || m[1] == "ff" || strings.Trim(m[2], "0") == "" || strings.Trim(m[3], "0") == "" {
		return Context{}, ErrInvalid // malformed, reserved version, or an all-zero id
	}
	flags, _ := strconv.ParseUint(m[4], 16, 8)
	return Context{TraceID: m[2], SpanID: m[3], Sampled: flags&1 == 1}, nil
}

// Child is the header to send downstream: same trace, our span as the parent.
func Child(parent Context, spanID string) string {
	flags := "00"
	if parent.Sampled {
		flags = "01"
	}
	return fmt.Sprintf("00-%s-%s-%s", parent.TraceID, spanID, flags)
}

// --- tests ---
func main() {
	in := "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
	ctx, err := Parse(in)
	if err != nil || ctx.TraceID != "4bf92f3577b34da6a3ce929d0e0e4736" || ctx.SpanID != "00f067aa0ba902b7" || !ctx.Sampled {
		panic(fmt.Sprint(ctx, err))
	}
	if out := Child(ctx, "b7ad6b7169203331"); out != "00-4bf92f3577b34da6a3ce929d0e0e4736-b7ad6b7169203331-01" {
		panic(out)
	}
	if c, _ := Parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00"); c.Sampled {
		panic("flag 00 is not sampled")
	}
	if c, _ := Parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-0b"); !c.Sampled {
		panic("0b has the sampled bit set")
	}
	for _, bad := range []string{
		"",
		"00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01", // uppercase
		"00-00000000000000000000000000000000-00f067aa0ba902b7-01", // all-zero trace id
		"00-4bf92f3577b34da6a3ce929d0e0e4736-0000000000000000-01", // all-zero span id
		"ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01", // reserved version
		"00-4bf92f3577b34da6a3ce929d0e0e473-00f067aa0ba902b7-01",  // short trace id
		"00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-zz",
	} {
		if _, err := Parse(bad); err == nil {
			panic("accepted " + bad)
		}
	}
	fmt.Println("ok")
}
```

```java
import java.util.List;
import java.util.Optional;

record TraceContext(String traceId, String spanId, boolean sampled) {
    private static boolean isHex(String s, int n) {
        return s.length() == n && s.matches("[0-9a-f]+") && !s.matches("0+"); // right length, lowercase hex, not all zeros
    }

    /** Reads a W3C traceparent header; empty if it is missing or invalid. */
    static Optional<TraceContext> parse(String h) {
        String[] p = h.split("-", -1);
        if (p.length != 4 || p[0].length() != 2 || p[0].equals("ff") || !isHex(p[1], 32) || !isHex(p[2], 16)
            || !p[3].matches("[0-9a-f]{2}")) {
            return Optional.empty();
        }
        return Optional.of(new TraceContext(p[1], p[2], (Integer.parseInt(p[3], 16) & 1) == 1));
    }

    /** The header to send downstream: same trace, our span as the parent. */
    String child(String spanId) {
        return "00-" + traceId + "-" + spanId + (sampled ? "-01" : "-00");
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        TraceContext ctx = TraceContext.parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01").orElseThrow();
        if (!ctx.traceId().equals("4bf92f3577b34da6a3ce929d0e0e4736") || !ctx.sampled()) throw new RuntimeException("parse");
        if (!ctx.child("b7ad6b7169203331").equals("00-4bf92f3577b34da6a3ce929d0e0e4736-b7ad6b7169203331-01")) {
            throw new RuntimeException("child");
        }
        if (TraceContext.parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00").orElseThrow().sampled()) {
            throw new RuntimeException("flag 00 is not sampled");
        }
        if (!TraceContext.parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-0b").orElseThrow().sampled()) {
            throw new RuntimeException("0b has the sampled bit set");
        }
        for (String bad : List.of(
                "",
                "00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01",
                "00-00000000000000000000000000000000-00f067aa0ba902b7-01",
                "00-4bf92f3577b34da6a3ce929d0e0e4736-0000000000000000-01",
                "ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
                "00-4bf92f3577b34da6a3ce929d0e0e473-00f067aa0ba902b7-01",
                "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-zz")) {
            if (TraceContext.parse(bad).isPresent()) throw new RuntimeException("accepted " + bad);
        }
        System.out.println("ok");
    }
}
```

```python
import re
from typing import NamedTuple, Optional

HEADER = re.compile(r"([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})")


class TraceContext(NamedTuple):
    trace_id: str
    span_id: str
    sampled: bool

    def child(self, span_id):
        """The header to send downstream: same trace, our span as the parent."""
        return f"00-{self.trace_id}-{span_id}-{'01' if self.sampled else '00'}"


def parse(header) -> Optional[TraceContext]:
    """Reads a W3C traceparent header; None if it is missing or invalid."""
    m = HEADER.fullmatch(header or "")
    if not m:
        return None
    version, trace_id, span_id, flags = m.groups()
    if version == "ff" or set(trace_id) == {"0"} or set(span_id) == {"0"}:
        return None
    return TraceContext(trace_id, span_id, int(flags, 16) & 1 == 1)

# --- tests ---
ctx = parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01")
assert ctx == ("4bf92f3577b34da6a3ce929d0e0e4736", "00f067aa0ba902b7", True)
assert ctx.child("b7ad6b7169203331") == "00-4bf92f3577b34da6a3ce929d0e0e4736-b7ad6b7169203331-01"
assert not parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00").sampled
assert parse("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-0b").sampled
for bad in [
    "",
    "00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01",
    "00-00000000000000000000000000000000-00f067aa0ba902b7-01",
    "00-4bf92f3577b34da6a3ce929d0e0e4736-0000000000000000-01",
    "ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
    "00-4bf92f3577b34da6a3ce929d0e0e473-00f067aa0ba902b7-01",
    "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-zz",
]:
    assert parse(bad) is None, bad
print("ok")
```

```javascript
const HEADER = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;

// Reads a W3C traceparent header; null if it is missing or invalid.
function parse(header) {
  const m = HEADER.exec(header ?? '');
  if (!m) return null;
  const [, version, traceId, spanId, flags] = m;
  if (version === 'ff' || /^0+$/.test(traceId) || /^0+$/.test(spanId)) return null;
  return { traceId, spanId, sampled: (parseInt(flags, 16) & 1) === 1 };
}

// The header to send downstream: same trace, our span as the parent.
const child = (parent, spanId) => `00-${parent.traceId}-${spanId}-${parent.sampled ? '01' : '00'}`;

// --- tests ---
const ctx = parse('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');
if (ctx.traceId !== '4bf92f3577b34da6a3ce929d0e0e4736' || !ctx.sampled) throw new Error('parse');
if (child(ctx, 'b7ad6b7169203331') !== '00-4bf92f3577b34da6a3ce929d0e0e4736-b7ad6b7169203331-01') throw new Error('child');
if (parse('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00').sampled) throw new Error('flag 00 is not sampled');
if (!parse('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-0b').sampled) throw new Error('0b is sampled');
for (const bad of [
  '',
  '00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01',
  '00-00000000000000000000000000000000-00f067aa0ba902b7-01',
  '00-4bf92f3577b34da6a3ce929d0e0e4736-0000000000000000-01',
  'ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
  '00-4bf92f3577b34da6a3ce929d0e0e473-00f067aa0ba902b7-01',
  '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-zz',
]) {
  if (parse(bad) !== null) throw new Error(`accepted ${bad}`);
}
console.log('ok');
```

You won't usually write this yourself. **OpenTelemetry**, the CNCF standard for traces, metrics and logs, provides SDKs for every major language that create spans, propagate `traceparent` automatically through common HTTP clients, servers, gRPC and messaging libraries, and export to any backend: Jaeger, Grafana Tempo, Zipkin, or commercial tools such as Datadog and Honeycomb. Knowing the header format helps when propagation breaks at a hop the SDK doesn't cover, such as a custom queue.

## Sampling

Tracing every request in a busy system is expensive to send and store. **Sampling** keeps a subset:

| Strategy | How | Trade-off |
|---|---|---|
| Head-based | decide at the first service (say 1%), carry the decision in the sampled flag | cheap and consistent; misses most rare errors |
| Tail-based | keep all spans briefly in a collector, decide when the trace is complete | can keep every error and every slow trace; needs a collector holding spans in memory |
| Rate-limited | at most N traces per second per service | predictable cost; uneven coverage |

A common setup keeps **all** traces with errors or high latency (tail-based in the OpenTelemetry Collector) plus a small random share of normal ones for baselines.

## Traces, metrics and logs together

Metrics tell you **that** something is wrong (p99 went up); traces tell you **where** (which span); logs tell you **why** (the error message). Connect them: put the trace ID in every log line, and attach example trace IDs (**exemplars**) to latency metrics so a spike on a graph links straight to a trace from that moment. See [logging](/learn/distributed-systems/logging-log-aggregation) and [metrics and monitoring](/learn/distributed-systems/metrics-monitoring).

## Key takeaways

- A trace is one request's tree of timed spans across services, joined by a shared trace ID.
- Propagate context with the W3C `traceparent` header, through HTTP, messages and async code.
- Use OpenTelemetry for instrumentation and export.
- Sample: keep all errors and slow traces, plus a small share of normal ones.
- Put trace IDs in logs and exemplars in metrics to move between the three.

## Questions interviewers ask

- **What is a span?** One timed operation, with attributes, a status and its parent span's ID.
- **How do services connect their spans into one trace?** By passing trace context, the trace ID and parent span ID, in a header such as `traceparent`.
- **Where does propagation usually break?** Message queues, thread pools and async callbacks, where the context isn't carried automatically.
- **Head-based or tail-based sampling?** Head-based is cheap but misses rare errors; tail-based decides after seeing the whole trace, so it can keep all errors.
- **How do metrics, logs and traces fit together?** Metrics detect the problem, traces locate it, logs explain it; trace IDs link them.
