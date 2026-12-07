---
title: Builder pattern
summary: >-
  Create objects with many optional settings without unreadable
  constructors: a request type whose eight positional arguments got
  swapped in production, rebuilt with a builder that names every setting
  and validates once, plus each language's idiomatic alternative.
status: published
updated: '2026-12-07'
level: beginner
---
## The bug

An HTTP client's request type took its settings in its constructor:

```python
class Request:
    def __init__(self, url, method, timeout_s, retries, follow_redirects, headers):
        self.url, self.method, self.timeout_s = url, method, timeout_s
        self.retries, self.follow_redirects, self.headers = retries, follow_redirects, headers

# The caller meant timeout 3 seconds and 30 retries... or did they?
r = Request("https://api.example.com", "GET", 30, 3, True, {})

# --- tests ---
assert r.timeout_s == 30 and r.retries == 3
print("ok")
```

Someone swapped `timeout_s` and `retries` in a call: 30-second timeouts and 3 retries became 3-second timeouts and 30 retries. Both are numbers, so nothing complained, and a slow partner API was hammered with retries. Positional arguments of the same type are easy to swap and hard to spot in review. And most callers want the defaults for most settings, but have to pass all of them anyway.

## The pattern

A **builder** is a separate object that collects settings one named step at a time, then creates the finished object in a final `build()` call. Each setting is a method with a name (`timeout(3)`, `retries(30)`), so swapped values are visible. Defaults fill in anything not set. `build()` is the one place to check that the settings make sense together, and it can return an **immutable** object, so the request can't change after it's checked.

```text
Request.builder("https://api.example.com")   ← required settings go here
       .method("POST")
       .timeout(3)
       .retries(2)
       .header("Accept", "application/json")
       .build()                               ← validate, then create
```

![Flowchart: instead of a six-argument constructor, the caller starts a RequestBuilder with the URL, sets each option by name with timeout, retries and header calls, and build validates everything once and returns an immutable Request](/diagrams/lld/builder-pattern.svg)

## Each language's version

The builder is classic in Java, where constructors have no named arguments. Other languages have built-in features that solve the same problem, and using them is more idiomatic than copying Java's shape:

- **Go:** *functional options*: `NewRequest(url, WithTimeout(3), WithRetries(2))`, where each option is a function that sets one field.
- **JavaScript:** an *options object* with defaults: `new Request(url, { timeout: 3, retries: 2 })`.
- **Python:** *keyword-only arguments* (after `*`) with defaults: `Request(url, timeout_s=3, retries=2)`; a call can't pass them by position at all.
- **Java:** a builder class, as shown above.

All four validate in one place and produce a request that can't be changed afterwards. The tests check defaults, named settings, and that bad settings are rejected.


```go
package main

import (
	"errors"
	"fmt"
	"maps"
	"strings"
)

type Request struct {
	url, method     string
	timeoutS        int
	retries         int
	followRedirects bool
	headers         map[string]string
}

// Option is a functional option: it sets one field.
type Option func(*Request)

func WithMethod(m string) Option    { return func(r *Request) { r.method = m } }
func WithTimeout(s int) Option      { return func(r *Request) { r.timeoutS = s } }
func WithRetries(n int) Option      { return func(r *Request) { r.retries = n } }
func NoRedirects() Option           { return func(r *Request) { r.followRedirects = false } }
func WithHeader(k, v string) Option { return func(r *Request) { r.headers[k] = v } }

func NewRequest(url string, opts ...Option) (Request, error) {
	r := Request{url: url, method: "GET", timeoutS: 10, retries: 0, followRedirects: true, headers: map[string]string{}}
	for _, opt := range opts {
		opt(&r)
	}
	switch {
	case !strings.HasPrefix(r.url, "https://"):
		return Request{}, errors.New("url must use https")
	case r.timeoutS <= 0:
		return Request{}, errors.New("timeout must be positive")
	case r.method == "POST" && r.retries > 0 && r.headers["Idempotency-Key"] == "":
		return Request{}, errors.New("retried POSTs need an Idempotency-Key header")
	}
	r.headers = maps.Clone(r.headers) // the caller can't change it afterwards
	return r, nil
}

func (r Request) Timeout() int { return r.timeoutS }
func (r Request) Retries() int { return r.retries }

// --- tests ---
func main() {
	r, err := NewRequest("https://api.example.com")
	if err != nil || r.method != "GET" || r.Timeout() != 10 || !r.followRedirects {
		panic("defaults")
	}
	r, err = NewRequest("https://api.example.com", WithTimeout(3), WithRetries(30))
	if err != nil || r.Timeout() != 3 || r.Retries() != 30 {
		panic("named settings")
	}
	for _, bad := range [][]Option{{WithTimeout(0)}, {WithMethod("POST"), WithRetries(2)}} {
		if _, err := NewRequest("https://api.example.com", bad...); err == nil {
			panic("should reject")
		}
	}
	if _, err := NewRequest("http://api.example.com"); err == nil {
		panic("should reject http")
	}
	_, err = NewRequest("https://api.example.com", WithMethod("POST"), WithRetries(2), WithHeader("Idempotency-Key", "k1"))
	if err != nil {
		panic(err)
	}
	fmt.Println("ok")
}
```

```javascript
class Request {
  constructor(url, { method = 'GET', timeoutS = 10, retries = 0, followRedirects = true, headers = {} } = {}) {
    if (!url.startsWith('https://')) throw new Error('url must use https');
    if (!(timeoutS > 0)) throw new Error('timeout must be positive');
    if (method === 'POST' && retries > 0 && !headers['Idempotency-Key']) {
      throw new Error('retried POSTs need an Idempotency-Key header');
    }
    Object.assign(this, { url, method, timeoutS, retries, followRedirects });
    this.headers = Object.freeze({ ...headers });
    Object.freeze(this); // can't be changed after it's checked
  }
}

// --- tests ---
const d = new Request('https://api.example.com');
if (d.method !== 'GET' || d.timeoutS !== 10 || !d.followRedirects) throw new Error('defaults');
const r = new Request('https://api.example.com', { timeoutS: 3, retries: 30 });
if (r.timeoutS !== 3 || r.retries !== 30) throw new Error('named settings');
for (const bad of [{ timeoutS: 0 }, { method: 'POST', retries: 2 }]) {
  let threw = false;
  try {
    new Request('https://api.example.com', bad);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error(`should reject ${JSON.stringify(bad)}`);
}
new Request('https://api.example.com', { method: 'POST', retries: 2, headers: { 'Idempotency-Key': 'k1' } });
let frozen = true;
try {
  Object.defineProperty(r, 'retries', { value: 99 });
  frozen = false;
} catch {
  // a frozen object refuses changes
}
if (!frozen || r.retries !== 30) throw new Error('should be frozen');
console.log('ok');
```

```python
from dataclasses import KW_ONLY, dataclass, field
from types import MappingProxyType


@dataclass(frozen=True)
class Request:
    url: str
    _: KW_ONLY  # every field after this must be passed by name
    method: str = "GET"
    timeout_s: int = 10
    retries: int = 0
    follow_redirects: bool = True
    headers: dict = field(default_factory=dict)

    def __post_init__(self):
        if not self.url.startswith("https://"):
            raise ValueError("url must use https")
        if self.timeout_s <= 0:
            raise ValueError("timeout must be positive")
        if self.method == "POST" and self.retries > 0 and "Idempotency-Key" not in self.headers:
            raise ValueError("retried POSTs need an Idempotency-Key header")
        # frozen=True blocks normal assignment, so use object.__setattr__ once here
        object.__setattr__(self, "headers", MappingProxyType(dict(self.headers)))

# --- tests ---
from dataclasses import FrozenInstanceError

d = Request("https://api.example.com")
assert (d.method, d.timeout_s, d.follow_redirects) == ("GET", 10, True)
r = Request("https://api.example.com", timeout_s=3, retries=30)
assert (r.timeout_s, r.retries) == (3, 30)
for bad in ({"timeout_s": 0}, {"method": "POST", "retries": 2}):
    try:
        Request("https://api.example.com", **bad)
        raise AssertionError(f"should reject {bad}")
    except ValueError:
        pass
try:
    Request("https://api.example.com", "GET", 30, 3)  # positional settings are refused
    raise AssertionError("positional settings should fail")
except TypeError:
    pass
Request("https://api.example.com", method="POST", retries=2, headers={"Idempotency-Key": "k1"})
try:
    r.retries = 99
    raise AssertionError("should be frozen")
except FrozenInstanceError:
    pass
print("ok")
```

```java
import java.util.HashMap;
import java.util.Map;

final class Request {
    final String url, method;
    final int timeoutS, retries;
    final boolean followRedirects;
    final Map<String, String> headers;

    private Request(Builder b) {
        url = b.url;
        method = b.method;
        timeoutS = b.timeoutS;
        retries = b.retries;
        followRedirects = b.followRedirects;
        headers = Map.copyOf(b.headers); // an unmodifiable copy
    }

    static Builder builder(String url) { return new Builder(url); }

    static final class Builder {
        private final String url;
        private String method = "GET";
        private int timeoutS = 10, retries = 0;
        private boolean followRedirects = true;
        private final Map<String, String> headers = new HashMap<>();

        private Builder(String url) { this.url = url; }
        Builder method(String m) { method = m; return this; }
        Builder timeout(int seconds) { timeoutS = seconds; return this; }
        Builder retries(int n) { retries = n; return this; }
        Builder noRedirects() { followRedirects = false; return this; }
        Builder header(String k, String v) { headers.put(k, v); return this; }

        Request build() {
            if (!url.startsWith("https://")) throw new IllegalStateException("url must use https");
            if (timeoutS <= 0) throw new IllegalStateException("timeout must be positive");
            if (method.equals("POST") && retries > 0 && !headers.containsKey("Idempotency-Key")) {
                throw new IllegalStateException("retried POSTs need an Idempotency-Key header");
            }
            return new Request(this);
        }
    }
}

// --- tests ---
class Main {
    static void expectFailure(Request.Builder b) {
        try {
            b.build();
            throw new RuntimeException("should reject");
        } catch (IllegalStateException expected) {
            // rejected, as it should be
        }
    }

    public static void main(String[] args) {
        Request d = Request.builder("https://api.example.com").build();
        if (!d.method.equals("GET") || d.timeoutS != 10 || !d.followRedirects) throw new RuntimeException("defaults");
        Request r = Request.builder("https://api.example.com").timeout(3).retries(30).build();
        if (r.timeoutS != 3 || r.retries != 30) throw new RuntimeException("named settings");
        expectFailure(Request.builder("https://api.example.com").timeout(0));
        expectFailure(Request.builder("https://api.example.com").method("POST").retries(2));
        expectFailure(Request.builder("http://api.example.com"));
        Request.builder("https://api.example.com").method("POST").retries(2).header("Idempotency-Key", "k1").build();
        try {
            r.headers.put("x", "y");
            throw new RuntimeException("headers should be unmodifiable");
        } catch (UnsupportedOperationException expected) {
            // Map.copyOf returns an unmodifiable map
        }
        System.out.println("ok");
    }
}
```

## How the code works

Every version does the same three things.

1. **Names every optional setting.** `WithTimeout(3)`, `{ timeoutS: 3 }`, `timeout_s=3` and `.timeout(3)` can't be confused with a retry count. The Python tab's `KW_ONLY` marker makes passing them by position a `TypeError`, so the original bug can't be written at all.
2. **Validates once, together.** Some rules involve several settings: retrying a `POST` is only safe with an idempotency key, so the server can recognise a repeated request. That check belongs in one place, run after every setting is known: `build()`, the constructor, or `__post_init__`.
3. **Returns an object that can't change.** Java's `final` fields and `Map.copyOf`, Python's `frozen=True` and `MappingProxyType`, JavaScript's `Object.freeze`, and Go's unexported fields with a copied map mean a validated request stays valid.

The Java builder's setters return `this`, so calls chain. The required setting, `url`, goes into `builder(url)` itself, so a request without one can't even be started.

## When not to use it

- **Few settings.** Two or three required arguments with distinct types are fine as a plain constructor.
- **Languages with named arguments.** In Python, Kotlin or Swift, a constructor with keyword arguments and defaults already gives you most of the benefit; a separate builder class is extra code.
- **When objects are built step by step over time.** A builder is for one creation. An object that genuinely changes over its life needs methods, not a builder.

## Related patterns

- **Factory** decides *which* class to create; builder decides *how* to configure one. They combine: a factory can return a pre-configured builder.
- **Fluent interfaces** (methods returning `this` to chain calls) are how builders usually read, but chaining alone doesn't make a builder.
- **Telescoping constructors** (one constructor per combination of settings) are the problem builders replace.

## Questions interviewers ask

- **What problem does a builder solve?** Many optional settings, readable named setup, validation in one place, and an immutable result.
- **Why validate in `build()` instead of in each setter?** Some rules involve several settings, which are only all known at the end.
- **What's the Go equivalent?** Functional options: variadic functions that each set one field.
- **Do you need a builder in Python?** Usually not; keyword-only arguments with defaults and a frozen dataclass do the same job.
- **Why make the built object immutable?** So it stays valid after validation and is safe to share between threads.
