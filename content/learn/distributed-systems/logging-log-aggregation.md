---
title: Logging and log aggregation
summary: >-
  Make logs useful across many services: structured logs, levels, trace
  IDs, keeping secrets and personal data out, shipping logs to a central
  store, retention and cost, with a runnable structured logger with
  redaction in four languages.
status: published
updated: '2026-12-07'
level: beginner
---
## grep across forty machines

A customer reported a failed payment at 14:02. The engineer on call opened a terminal on one of forty API servers and ran `grep` on the log file. The request had gone to a different server. After logging in to eleven machines, they found the line, `Payment failed`, with no order ID, no user ID, and no error detail. Meanwhile, another team noticed that card numbers had been written in full to the same logs for months.

Logs answer **why** something happened. To be useful in a distributed system, they must be collected in one place, searchable by fields, connected across services, and safe to store.

## Structured logs

Write logs as **key-value pairs**, not sentences, so they can be filtered and aggregated:

```text
unstructured:  Payment failed for order 8812 user 42 after 3 attempts
structured:    level=error msg="payment failed" order_id=8812 user_id=42 attempts=3 psp_code=card_declined trace_id=4bf92f35…
```

The structured line lets you ask "how many `payment failed` with `psp_code=card_declined` in the last hour, by `psp`?" JSON is the most common format; **logfmt** (the `key=value` form above) is easier for people to read and used by Heroku and Grafana Loki. Pick one format for the whole organisation.

Always include:

- a **timestamp** in UTC, with milliseconds;
- the **level**;
- the **service name, version and instance**;
- the **trace ID** (and span ID), so a log line links to its trace; see [distributed tracing](/learn/distributed-systems/distributed-tracing);
- the **IDs of the thing being worked on**: order, user, job.

## Levels

| Level | Use for | In production |
|---|---|---|
| DEBUG | detail for developers | off, or on for one service or request while investigating |
| INFO | normal significant events: started, order placed | on, but not one line per loop iteration |
| WARN | something unexpected that was handled: a retry, a fallback | on |
| ERROR | an operation failed and someone may need to act | on; should be rare enough that each is meaningful |

Logging every request at INFO in a high-traffic service can cost more than the service itself. Log events, not noise; use [metrics](/learn/distributed-systems/metrics-monitoring) for counts and rates.

## What never goes in logs

Passwords, tokens, API keys, session cookies, full card numbers (PCI DSS forbids storing them unmasked), and personal data beyond what you need, such as full addresses and national ID numbers. Logs are copied to many systems and kept for months, and are read by many people. India's DPDP Act and Europe's GDPR both apply to personal data in logs. Redact in the logger itself, so a careless call site can't leak.

## A structured logger with redaction

The logger below writes logfmt lines: level and message first, then the fields in sorted order, so output is stable. It drops lines below the configured level, replaces values of sensitive keys with `[REDACTED]`, masks anything that looks like a card number (13 to 19 digits) down to its last four digits, and quotes values containing spaces, `=` or quotes.


```go
package main

import (
	"fmt"
	"slices"
	"strings"
)

var levels = map[string]int{"debug": 0, "info": 1, "warn": 2, "error": 3}
var secretKeys = []string{"authorization", "password", "secret", "token"}

func isCardLike(v string) bool {
	if len(v) < 13 || len(v) > 19 {
		return false
	}
	for _, c := range v {
		if c < '0' || c > '9' {
			return false
		}
	}
	return true
}

func clean(key, v string) string {
	switch {
	case slices.Contains(secretKeys, key):
		return "[REDACTED]"
	case isCardLike(v):
		return strings.Repeat("*", len(v)-4) + v[len(v)-4:]
	case strings.ContainsAny(v, " =\""):
		return `"` + strings.ReplaceAll(v, `"`, `\"`) + `"`
	}
	return v
}

// Line formats one log entry, or returns "" if it is below the minimum level.
func Line(min, level, msg string, fields map[string]string) string {
	if levels[level] < levels[min] {
		return ""
	}
	parts := []string{"level=" + level, "msg=" + clean("msg", msg)}
	keys := make([]string, 0, len(fields))
	for k := range fields {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	for _, k := range keys {
		parts = append(parts, k+"="+clean(k, fields[k]))
	}
	return strings.Join(parts, " ")
}

// --- tests ---
func main() {
	got := Line("info", "error", "payment failed", map[string]string{
		"order_id": "8812", "card": "4111111111111111", "password": "hunter2", "trace_id": "4bf92f35", "note": `said "hi"`,
	})
	want := `level=error msg="payment failed" card=************1111 note="said \"hi\"" order_id=8812 password=[REDACTED] trace_id=4bf92f35`
	if got != want {
		panic(got)
	}
	if Line("info", "debug", "cache miss", nil) != "" {
		panic("debug is dropped at info level")
	}
	if Line("info", "warn", "retrying", map[string]string{"phone": "9876543210"}) != "level=warn msg=retrying phone=9876543210" {
		panic("10 digits is not a card number")
	}
	fmt.Println("ok")
}
```

```java
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

class Logfmt {
    static final List<String> LEVELS = List.of("debug", "info", "warn", "error");
    static final List<String> SECRET_KEYS = List.of("authorization", "password", "secret", "token");

    static String clean(String key, String v) {
        if (SECRET_KEYS.contains(key)) return "[REDACTED]";
        if (v.matches("\\d{13,19}")) return "*".repeat(v.length() - 4) + v.substring(v.length() - 4);
        if (v.matches(".*[ =\"].*")) return "\"" + v.replace("\"", "\\\"") + "\"";
        return v;
    }

    /** Formats one log entry, or returns null if it is below the minimum level. */
    static String line(String min, String level, String msg, Map<String, String> fields) {
        if (LEVELS.indexOf(level) < LEVELS.indexOf(min)) return null;
        StringBuilder sb = new StringBuilder("level=" + level + " msg=" + clean("msg", msg));
        new TreeMap<>(fields).forEach((k, v) -> sb.append(' ').append(k).append('=').append(clean(k, v)));
        return sb.toString();
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String got = Logfmt.line("info", "error", "payment failed", Map.of(
            "order_id", "8812", "card", "4111111111111111", "password", "hunter2", "trace_id", "4bf92f35", "note", "said \"hi\""));
        String want = "level=error msg=\"payment failed\" card=************1111 note=\"said \\\"hi\\\"\" order_id=8812 password=[REDACTED] trace_id=4bf92f35";
        if (!got.equals(want)) throw new RuntimeException(got);
        if (Logfmt.line("info", "debug", "cache miss", Map.of()) != null) throw new RuntimeException("debug is dropped");
        if (!Logfmt.line("info", "warn", "retrying", Map.of("phone", "9876543210")).equals("level=warn msg=retrying phone=9876543210")) {
            throw new RuntimeException("10 digits is not a card number");
        }
        System.out.println("ok");
    }
}
```

```python
import re

LEVELS = ["debug", "info", "warn", "error"]
SECRET_KEYS = {"authorization", "password", "secret", "token"}


def clean(key, v):
    if key in SECRET_KEYS:
        return "[REDACTED]"
    if re.fullmatch(r"\d{13,19}", v):
        return "*" * (len(v) - 4) + v[-4:]
    if re.search(r'[ ="]', v):
        return '"' + v.replace('"', '\\"') + '"'
    return v


def line(min_level, level, msg, fields=None):
    """Formats one log entry, or returns None if it is below the minimum level."""
    if LEVELS.index(level) < LEVELS.index(min_level):
        return None
    parts = [f"level={level}", f"msg={clean('msg', msg)}"]
    parts += [f"{k}={clean(k, v)}" for k, v in sorted((fields or {}).items())]
    return " ".join(parts)

# --- tests ---
got = line("info", "error", "payment failed", {
    "order_id": "8812", "card": "4111111111111111", "password": "hunter2", "trace_id": "4bf92f35", "note": 'said "hi"',
})
assert got == r'level=error msg="payment failed" card=************1111 note="said \"hi\"" order_id=8812 password=[REDACTED] trace_id=4bf92f35', got
assert line("info", "debug", "cache miss") is None
assert line("info", "warn", "retrying", {"phone": "9876543210"}) == "level=warn msg=retrying phone=9876543210"
print("ok")
```

```javascript
const LEVELS = ['debug', 'info', 'warn', 'error'];
const SECRET_KEYS = new Set(['authorization', 'password', 'secret', 'token']);

function clean(key, v) {
  if (SECRET_KEYS.has(key)) return '[REDACTED]';
  if (/^\d{13,19}$/.test(v)) return '*'.repeat(v.length - 4) + v.slice(-4);
  if (/[ ="]/.test(v)) return `"${v.replaceAll('"', '\\"')}"`;
  return v;
}

// Formats one log entry, or returns null if it is below the minimum level.
function line(min, level, msg, fields = {}) {
  if (LEVELS.indexOf(level) < LEVELS.indexOf(min)) return null;
  const parts = [`level=${level}`, `msg=${clean('msg', msg)}`];
  for (const k of Object.keys(fields).sort()) parts.push(`${k}=${clean(k, fields[k])}`);
  return parts.join(' ');
}

// --- tests ---
const got = line('info', 'error', 'payment failed', {
  order_id: '8812', card: '4111111111111111', password: 'hunter2', trace_id: '4bf92f35', note: 'said "hi"',
});
const want = String.raw`level=error msg="payment failed" card=************1111 note="said \"hi\"" order_id=8812 password=[REDACTED] trace_id=4bf92f35`;
if (got !== want) throw new Error(got);
if (line('info', 'debug', 'cache miss') !== null) throw new Error('debug is dropped at info level');
if (line('info', 'warn', 'retrying', { phone: '9876543210' }) !== 'level=warn msg=retrying phone=9876543210') throw new Error('not a card');
console.log('ok');
```

Use your language's structured logging library rather than writing your own: Go's `log/slog`, Java's SLF4J with Logback or Log4j 2 and a JSON encoder, Python's `logging` with `structlog` or a JSON formatter, Node's `pino`. All support redaction hooks like the one here.

## Aggregation

```text
service ──stdout──▶ node agent (Fluent Bit, Vector, OpenTelemetry Collector)
                        │ parse, add labels (service, pod, zone), drop noise, redact
                        ▼
                 buffer (Kafka, optional) ──▶ store + search (Elasticsearch/OpenSearch, Loki, ClickHouse, a vendor)
                                                    │
                                                    ▼
                                         search UI, alerts on log patterns
```

- Services write to **stdout**; the platform's agent collects, so services don't need to know where logs go.
- The agent adds labels, parses formats, and can drop or sample noisy lines before they cost money.
- A **buffer** such as Kafka absorbs bursts so an incident's log spike doesn't overload the store when you need it most.
- Stores differ: Elasticsearch and OpenSearch index every field (fast, flexible search; expensive at volume); **Loki** indexes only labels and scans the text (much cheaper; slower for arbitrary searches); ClickHouse-based stores are strong for analytical queries over huge volumes.

## Retention and cost

Logs are often the largest observability bill. Keep recent logs (7–30 days) searchable, move older ones to cheap object storage for compliance, and delete them on a schedule. Sample high-volume success logs, keep every error, and set a per-service volume budget with an alert when a deploy suddenly multiplies log output.

## Key takeaways

- Log structured key-value events with a timestamp, level, service, trace ID and business IDs.
- Use levels with discipline; use metrics, not logs, for counts.
- Redact secrets, card numbers and unnecessary personal data in the logger itself.
- Write to stdout and let an agent ship logs to a central, searchable store.
- Control cost with retention tiers, sampling and per-service budgets.

## Questions interviewers ask

- **Why structured logs?** Fields can be filtered and aggregated reliably; free text can only be grepped.
- **How do you follow one request through many services' logs?** Put the trace ID in every log line and search by it.
- **What must never be logged?** Passwords, tokens, keys, full card numbers and unnecessary personal data.
- **How do logs get from services to a central store?** Services write to stdout, an agent collects and ships them, often through a buffer.
- **Elasticsearch or Loki?** Elasticsearch indexes everything for fast flexible search at higher cost; Loki indexes labels only and is much cheaper.
