---
title: Design a logging library
summary: >-
  A small structured logger: levels that filter cheaply, several
  destinations behind one interface, child loggers that carry context
  such as a request id, safe use from many threads, and working code in
  four languages.
status: published
updated: '2026-12-07'
level: beginner
---
## The problem

During an outage, an on-call engineer searched the logs for one failing order. Every service printed plain text with `print`, so the lines for that order were mixed with thousands of others and had nothing in common to search for. Debug messages nobody needed filled the disk, and two threads writing at once sometimes produced half-lines glued together.

A logging library is a favourite LLD question because it's small but touches the classic ideas: filtering, interchangeable outputs, adding context, and thread safety.

## Requirements

### What it must do

1. Log at four **levels**: DEBUG, INFO, WARN, ERROR. A logger set to INFO drops DEBUG messages.
2. Write each record to one or more **sinks**: the console, a file, memory (for tests). Sinks can be added without changing the logger.
3. Records are **structured**: a level, a message and key-value fields, written as one JSON line.
4. **Child loggers** carry fields: `log.with(request_id="r-42")` adds that field to every line it writes.
5. Lines from different threads must never interleave.

### What it must be good at

- **Cheap when filtered:** a dropped DEBUG call does almost no work.
- **Testable:** the clock is passed in and a memory sink captures output.

### Out of scope

Log rotation, shipping logs to a central server, and sampling (covered under extensions).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `Level` | DEBUG < INFO < WARN < ERROR | compares |
| `Record` | time, level, message, fields | — |
| `Sink` (interface) | where records go | `write(record)` |
| `Logger` | minimum level, sinks, base fields, clock | `debug`, `info`, `warn`, `error`, `with` |

## Class diagram

```text
Logger (level, fields, clock) ──writes to many──▶ Sink (interface: write(record))
   │ with(fields) → child Logger                    ▲            ▲
   │   (shares sinks, adds fields)              ConsoleSink   MemorySink
   └──builds──▶ Record (time, level, msg, fields)
```

### Why children share sinks

`with` returns a **new** logger with more fields, sharing the parent's sinks and level. The parent isn't changed, so a request handler can make a child per request without the fields leaking into other requests. This is the same immutable-builder idea as in the [builder pattern](/learn/lld/builder-pattern).

### Where the lock goes

Each sink writes one finished line at a time under its **own** lock. The logger itself holds no mutable state after creation, so it needs no lock at all.

## Design patterns used, and why

- **Strategy / observer for sinks:** the logger sends each record to every sink without knowing what they are, like the [observer pattern](/learn/lld/observer-pattern).
- **Immutable child loggers:** `with` copies rather than changes, so loggers can be shared freely between threads.

## The code

The tests check level filtering, JSON output with fields, child loggers adding context without changing the parent, two sinks receiving the same record, and many threads writing whole lines.


```go
package main

import (
	"encoding/json"
	"fmt"
	"maps"
	"strings"
	"sync"
)

type Level int

const (
	Debug Level = iota
	Info
	Warn
	Error
)

var names = [...]string{"DEBUG", "INFO", "WARN", "ERROR"}

type Record struct {
	Time   int64
	Level  Level
	Msg    string
	Fields map[string]any
}

type Sink interface{ Write(Record) }

// MemorySink keeps JSON lines; its lock keeps lines whole.
type MemorySink struct {
	mu    sync.Mutex
	Lines []string
}

func (m *MemorySink) Write(r Record) {
	line := map[string]any{"t": r.Time, "level": names[r.Level], "msg": r.Msg}
	maps.Copy(line, r.Fields)
	b, _ := json.Marshal(line) // Go sorts map keys, so output is repeatable
	m.mu.Lock()
	m.Lines = append(m.Lines, string(b))
	m.mu.Unlock()
}

type Logger struct {
	min    Level
	sinks  []Sink
	fields map[string]any
	now    func() int64
}

func New(min Level, now func() int64, sinks ...Sink) *Logger {
	return &Logger{min, sinks, map[string]any{}, now}
}

// With returns a child logger with extra fields; the parent is unchanged.
func (l *Logger) With(kv ...any) *Logger {
	f := maps.Clone(l.fields)
	for i := 0; i+1 < len(kv); i += 2 {
		f[fmt.Sprint(kv[i])] = kv[i+1]
	}
	return &Logger{l.min, l.sinks, f, l.now}
}

func (l *Logger) log(lv Level, msg string, kv ...any) {
	if lv < l.min {
		return // filtered: no record is built
	}
	r := Record{l.now(), lv, msg, l.With(kv...).fields}
	for _, s := range l.sinks {
		s.Write(r)
	}
}

func (l *Logger) Debug(msg string, kv ...any) { l.log(Debug, msg, kv...) }
func (l *Logger) Info(msg string, kv ...any)  { l.log(Info, msg, kv...) }
func (l *Logger) Warn(msg string, kv ...any)  { l.log(Warn, msg, kv...) }
func (l *Logger) Error(msg string, kv ...any) { l.log(Error, msg, kv...) }

// --- tests ---
func main() {
	mem, audit := &MemorySink{}, &MemorySink{}
	log := New(Info, func() int64 { return 1700 }, mem, audit)

	log.Debug("cache miss") // below INFO: dropped
	log.Info("server started", "port", 8080)
	req := log.With("request_id", "r-42")
	req.Error("payment failed", "order", 7)
	log.Warn("disk 90% full")

	want := []string{
		`{"level":"INFO","msg":"server started","port":8080,"t":1700}`,
		`{"level":"ERROR","msg":"payment failed","order":7,"request_id":"r-42","t":1700}`,
		`{"level":"WARN","msg":"disk 90% full","t":1700}`,
	}
	if strings.Join(mem.Lines, "\n") != strings.Join(want, "\n") || len(audit.Lines) != 3 {
		panic(strings.Join(mem.Lines, "\n"))
	}

	many := &MemorySink{}
	l := New(Info, func() int64 { return 0 }, many)
	var wg sync.WaitGroup
	for i := range 500 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			l.With("worker", i).Info("tick")
		}()
	}
	wg.Wait()
	for _, line := range many.Lines {
		var v map[string]any
		if json.Unmarshal([]byte(line), &v) != nil {
			panic("broken line: " + line)
		}
	}
	if len(many.Lines) != 500 {
		panic(len(many.Lines))
	}
	fmt.Println("ok")
}
```

```javascript
const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };

class MemorySink {
  lines = [];
  write(record) {
    // One synchronous push per record: JavaScript can't interleave two of them.
    this.lines.push(JSON.stringify(record));
  }
}

class Logger {
  #min;
  #sinks;
  #fields;
  #now;

  constructor(level, now, sinks, fields = {}) {
    this.#min = LEVELS[level];
    this.#sinks = sinks;
    this.#fields = Object.freeze({ ...fields });
    this.#now = now;
  }

  // A child logger with extra fields; the parent is unchanged.
  with(fields) {
    const name = Object.keys(LEVELS)[this.#min];
    return new Logger(name, this.#now, this.#sinks, { ...this.#fields, ...fields });
  }

  #log(level, msg, fields = {}) {
    if (LEVELS[level] < this.#min) return; // filtered: no record is built
    const record = { t: this.#now(), level: level.toUpperCase(), msg, ...this.#fields, ...fields };
    for (const sink of this.#sinks) sink.write(record);
  }

  debug(msg, fields) { this.#log('debug', msg, fields); }
  info(msg, fields) { this.#log('info', msg, fields); }
  warn(msg, fields) { this.#log('warn', msg, fields); }
  error(msg, fields) { this.#log('error', msg, fields); }
}

// --- tests ---
const mem = new MemorySink(), audit = new MemorySink();
const log = new Logger('info', () => 1700, [mem, audit]);
log.debug('cache miss'); // below INFO: dropped
log.info('server started', { port: 8080 });
const req = log.with({ request_id: 'r-42' });
req.error('payment failed', { order: 7 });
log.warn('disk 90% full');

const want = [
  '{"t":1700,"level":"INFO","msg":"server started","port":8080}',
  '{"t":1700,"level":"ERROR","msg":"payment failed","request_id":"r-42","order":7}',
  '{"t":1700,"level":"WARN","msg":"disk 90% full"}',
];
if (mem.lines.join('\n') !== want.join('\n') || audit.lines.length !== 3) throw new Error(mem.lines.join('\n'));

const many = new MemorySink();
const l = new Logger('info', () => 0, [many]);
await Promise.all(Array.from({ length: 500 }, async (_, i) => l.with({ worker: i }).info('tick')));
if (many.lines.length !== 500 || !many.lines.every((s) => JSON.parse(s).msg === 'tick')) throw new Error('lines');
console.log('ok');
```

```python
import json
import threading
from enum import IntEnum
from types import MappingProxyType


class Level(IntEnum):
    DEBUG = 0
    INFO = 1
    WARN = 2
    ERROR = 3


class MemorySink:
    def __init__(self):
        self.lines = []
        self._lock = threading.Lock()

    def write(self, record):
        line = json.dumps(record)
        with self._lock:  # one whole line at a time
            self.lines.append(line)


class Logger:
    def __init__(self, level, now, sinks, fields=None):
        self._min, self._now, self._sinks = level, now, tuple(sinks)
        self._fields = MappingProxyType(dict(fields or {}))

    def with_(self, **fields):
        """A child logger with extra fields; the parent is unchanged."""
        return Logger(self._min, self._now, self._sinks, {**self._fields, **fields})

    def _log(self, level, msg, fields):
        if level < self._min:
            return  # filtered: no record is built
        record = {"t": self._now(), "level": level.name, "msg": msg, **self._fields, **fields}
        for sink in self._sinks:
            sink.write(record)

    def debug(self, msg, **f): self._log(Level.DEBUG, msg, f)
    def info(self, msg, **f): self._log(Level.INFO, msg, f)
    def warn(self, msg, **f): self._log(Level.WARN, msg, f)
    def error(self, msg, **f): self._log(Level.ERROR, msg, f)

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

mem, audit = MemorySink(), MemorySink()
log = Logger(Level.INFO, lambda: 1700, [mem, audit])
log.debug("cache miss")  # below INFO: dropped
log.info("server started", port=8080)
req = log.with_(request_id="r-42")
req.error("payment failed", order=7)
log.warn("disk 90% full")
assert mem.lines == [
    '{"t": 1700, "level": "INFO", "msg": "server started", "port": 8080}',
    '{"t": 1700, "level": "ERROR", "msg": "payment failed", "request_id": "r-42", "order": 7}',
    '{"t": 1700, "level": "WARN", "msg": "disk 90% full"}',
], mem.lines
assert len(audit.lines) == 3

many = MemorySink()
l = Logger(Level.INFO, lambda: 0, [many])
with ThreadPoolExecutor(16) as ex:
    list(ex.map(lambda i: l.with_(worker=i).info("tick"), range(500)))
assert len(many.lines) == 500 and all(json.loads(s)["msg"] == "tick" for s in many.lines)
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;
import java.util.stream.Collectors;

enum Level { DEBUG, INFO, WARN, ERROR }

interface Sink {
    void write(Map<String, Object> record);
}

class MemorySink implements Sink {
    final List<String> lines = Collections.synchronizedList(new ArrayList<>()); // one whole line at a time

    public void write(Map<String, Object> record) {
        lines.add(record.entrySet().stream()
            .map(e -> "\"" + e.getKey() + "\":" + (e.getValue() instanceof String s ? "\"" + s + "\"" : e.getValue()))
            .collect(Collectors.joining(",", "{", "}")));
    }
}

final class Logger {
    private final Level min;
    private final LongSupplier now;
    private final List<Sink> sinks;
    private final Map<String, Object> fields;

    Logger(Level min, LongSupplier now, List<Sink> sinks) { this(min, now, sinks, Map.of()); }

    private Logger(Level min, LongSupplier now, List<Sink> sinks, Map<String, Object> fields) {
        this.min = min;
        this.now = now;
        this.sinks = List.copyOf(sinks);
        this.fields = Collections.unmodifiableMap(new LinkedHashMap<>(fields));
    }

    /** A child logger with extra fields; the parent is unchanged. */
    Logger with(String key, Object value) {
        Map<String, Object> f = new LinkedHashMap<>(fields);
        f.put(key, value);
        return new Logger(min, now, sinks, f);
    }

    private void log(Level level, String msg, Object... kv) {
        if (level.compareTo(min) < 0) return; // filtered: no record is built
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("t", now.getAsLong());
        r.put("level", level.name());
        r.put("msg", msg);
        r.putAll(fields);
        for (int i = 0; i + 1 < kv.length; i += 2) r.put(String.valueOf(kv[i]), kv[i + 1]);
        for (Sink s : sinks) s.write(r);
    }

    void debug(String msg, Object... kv) { log(Level.DEBUG, msg, kv); }
    void info(String msg, Object... kv) { log(Level.INFO, msg, kv); }
    void warn(String msg, Object... kv) { log(Level.WARN, msg, kv); }
    void error(String msg, Object... kv) { log(Level.ERROR, msg, kv); }
}

// --- tests ---
class Main {
    public static void main(String[] args) throws Exception {
        MemorySink mem = new MemorySink(), audit = new MemorySink();
        Logger log = new Logger(Level.INFO, () -> 1700, List.of(mem, audit));
        log.debug("cache miss"); // below INFO: dropped
        log.info("server started", "port", 8080);
        Logger req = log.with("request_id", "r-42");
        req.error("payment failed", "order", 7);
        log.warn("disk 90% full");
        List<String> want = List.of(
            "{\"t\":1700,\"level\":\"INFO\",\"msg\":\"server started\",\"port\":8080}",
            "{\"t\":1700,\"level\":\"ERROR\",\"msg\":\"payment failed\",\"request_id\":\"r-42\",\"order\":7}",
            "{\"t\":1700,\"level\":\"WARN\",\"msg\":\"disk 90% full\"}");
        if (!mem.lines.equals(want) || audit.lines.size() != 3) throw new RuntimeException(String.join("\n", mem.lines));

        MemorySink many = new MemorySink();
        Logger l = new Logger(Level.INFO, () -> 0, List.of(many));
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 500; i++) {
            int k = i;
            threads.add(Thread.ofVirtual().start(() -> l.with("worker", k).info("tick")));
        }
        for (Thread t : threads) t.join();
        if (many.lines.size() != 500 || !many.lines.stream().allMatch(s -> s.contains("\"msg\":\"tick\""))) {
            throw new RuntimeException("lines");
        }
        System.out.println("ok");
    }
}
```

## How the code works

**Filter first.** `log` compares the level with the logger's minimum before building anything, so a dropped DEBUG call costs one comparison. In the tests, "cache miss" never reaches a sink.

**One record, many sinks.** The record is built once and handed to every sink; the tests attach two and check both received all three lines. A file or network sink is just another class with `write`.

**Children carry context.** `with` copies the parent's fields, adds the new ones, and returns a new logger sharing the same sinks. The child's "payment failed" line has `request_id`, and the parent's later "disk 90% full" line doesn't: the parent was never changed. Searching for `r-42` now finds every line from that request.

**Whole lines only.** Each sink serialises the record to a complete line first, then adds it under its own lock (a synchronized list in Java). The logger holds no lock, because after it's created nothing about it changes. Five hundred threads each logging once produce 500 lines that all parse.

The Java tab writes JSON by hand to stay dependency-free; a real project would use a JSON library to escape quotes in values.

## Extensions and follow-ups

### "Logging is slowing requests down"

Make the sink **asynchronous**: `write` puts the record on a bounded queue and a background thread writes to disk. Decide what happens when the queue is full: drop DEBUG first, or block. Flush the queue on shutdown so the last lines aren't lost.

### "Rotate log files daily, keep seven"

A `RotatingFileSink` checks the date on each write and opens a new file when it changes, deleting files older than seven days. The logger doesn't change.

### "Too many logs from a hot loop"

Add a sampling decorator around a sink: pass every ERROR, one in a hundred DEBUG lines. That's the [decorator pattern](/learn/lld/decorator-pattern) wrapping a `Sink`.

### "Change the level without restarting"

Store the minimum level in an atomic variable shared by a logger and its children, and expose an admin endpoint to change it.

## Questions interviewers ask

- **How do you keep filtered calls cheap?** Check the level before building the record or formatting the message.
- **How do you add a new output?** Implement the sink interface; the logger sends records to every sink it has.
- **Why are child loggers immutable?** So per-request context can't leak between requests or threads.
- **How do you stop lines from interleaving?** Build the whole line first, then write it under the sink's lock.
- **How do you keep logging off the request path?** An asynchronous sink with a bounded queue and a background writer.
