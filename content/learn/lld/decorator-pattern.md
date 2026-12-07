---
title: Decorator pattern
summary: >-
  Add behaviour such as caching, retries or logging around an object
  without changing its class or multiplying subclasses: a price lookup
  wrapped layer by layer, each layer with the same interface as the
  thing it wraps.
status: published
updated: '2026-12-07'
level: intermediate
---
## The change request

A shop reads prices from a remote pricing service through a `PriceClient` with one method, `price(sku)`. Three requests arrive in the same sprint:

- **Cache** prices for a minute; the pricing service is slow.
- **Retry** failed calls, because the service drops about one request in fifty.
- **Log** every call in staging, but not in production.

Doing it with subclasses gives `CachingPriceClient`, `RetryingPriceClient`, `CachingRetryingPriceClient`, `LoggingCachingRetryingPriceClient`… one class per combination, and the order of the layers is baked into each name. Editing `PriceClient` itself mixes three unrelated concerns into one class and makes logging impossible to switch off per environment.

## The pattern

A **decorator** is an object that has the **same interface** as the object it wraps. It holds the wrapped object, does a little extra work, and passes the call through. Because a decorator *is* a `PriceClient`, decorators can wrap each other in any order, and the code that uses the client can't tell how many layers there are.

![Flowchart: the caller calls price(sku) on Logging, which wraps Retrying, which wraps Caching, which wraps the RemotePriceClient; all four implement the same price(sku) method](/diagrams/lld/decorator-pattern.svg)

Layers are chosen when the object is **assembled**, usually at startup: production might use `Retrying(Caching(remote))` and staging `Logging(Retrying(Caching(remote)))`.

## The code

`Remote` stands in for the network: it counts its calls and fails the first `failures` of them. The tests check that caching avoids repeat calls, that retrying hides a failure, and that layers stack in either order.


```go
package main

import (
	"errors"
	"fmt"
)

type PriceClient interface {
	Price(sku string) (int, error)
}

// Remote stands in for the pricing service.
type Remote struct {
	Calls, failures int
}

func (r *Remote) Price(sku string) (int, error) {
	r.Calls++
	if r.failures > 0 {
		r.failures--
		return 0, errors.New("connection reset")
	}
	return len(sku) * 100, nil
}

// Caching remembers successful answers.
type Caching struct {
	inner PriceClient
	cache map[string]int
}

func NewCaching(inner PriceClient) *Caching { return &Caching{inner, map[string]int{}} }

func (c *Caching) Price(sku string) (int, error) {
	if p, ok := c.cache[sku]; ok {
		return p, nil
	}
	p, err := c.inner.Price(sku)
	if err == nil {
		c.cache[sku] = p
	}
	return p, err
}

// Retrying tries up to attempts times.
type Retrying struct {
	inner    PriceClient
	attempts int
}

func (r Retrying) Price(sku string) (p int, err error) {
	for range r.attempts {
		if p, err = r.inner.Price(sku); err == nil {
			return p, nil
		}
	}
	return 0, err
}

// Logging records each call.
type Logging struct {
	inner PriceClient
	Log   *[]string
}

func (l Logging) Price(sku string) (int, error) {
	p, err := l.inner.Price(sku)
	*l.Log = append(*l.Log, fmt.Sprintf("price(%s) = %d, %v", sku, p, err))
	return p, err
}

// --- tests ---
func main() {
	remote := &Remote{failures: 1}
	var log []string
	client := Logging{Retrying{NewCaching(remote), 3}, &log}

	for range 3 {
		if p, err := client.Price("ABC"); err != nil || p != 300 {
			panic(fmt.Sprint(p, err))
		}
	}
	// one failed call + one successful call; the other two hit the cache
	if remote.Calls != 2 || len(log) != 3 {
		panic(fmt.Sprint(remote.Calls, log))
	}

	// Without retries, the same failure reaches the caller.
	bare := NewCaching(&Remote{failures: 1})
	if _, err := bare.Price("ABC"); err == nil {
		panic("expected an error")
	}
	fmt.Println("ok")
}
```

```javascript
class Remote {
  constructor(failures = 0) {
    this.calls = 0;
    this.failures = failures;
  }
  async price(sku) {
    this.calls++;
    if (this.failures > 0) {
      this.failures--;
      throw new Error('connection reset');
    }
    return sku.length * 100;
  }
}

class Caching {
  #cache = new Map();
  constructor(inner) {
    this.inner = inner;
  }
  async price(sku) {
    if (this.#cache.has(sku)) return this.#cache.get(sku);
    const p = await this.inner.price(sku);
    this.#cache.set(sku, p);
    return p;
  }
}

class Retrying {
  constructor(inner, attempts) {
    this.inner = inner;
    this.attempts = attempts;
  }
  async price(sku) {
    let lastError;
    for (let i = 0; i < this.attempts; i++) {
      try {
        return await this.inner.price(sku);
      } catch (e) {
        lastError = e;
      }
    }
    throw lastError;
  }
}

class Logging {
  constructor(inner, log) {
    this.inner = inner;
    this.log = log;
  }
  async price(sku) {
    try {
      const p = await this.inner.price(sku);
      this.log.push(`price(${sku}) = ${p}`);
      return p;
    } catch (e) {
      this.log.push(`price(${sku}) failed: ${e.message}`);
      throw e;
    }
  }
}

// --- tests ---
const remote = new Remote(1);
const log = [];
const client = new Logging(new Retrying(new Caching(remote), 3), log);
for (let i = 0; i < 3; i++) {
  if ((await client.price('ABC')) !== 300) throw new Error('price');
}
if (remote.calls !== 2 || log.length !== 3) throw new Error(`${remote.calls} ${log}`);

let failed = false;
try {
  await new Caching(new Remote(1)).price('ABC');
} catch {
  failed = true;
}
if (!failed) throw new Error('expected an error');
console.log('ok');
```

```python
class Remote:
    def __init__(self, failures=0):
        self.calls = 0
        self.failures = failures

    def price(self, sku):
        self.calls += 1
        if self.failures > 0:
            self.failures -= 1
            raise ConnectionError("connection reset")
        return len(sku) * 100


class Caching:
    def __init__(self, inner):
        self.inner = inner
        self._cache = {}

    def price(self, sku):
        if sku not in self._cache:
            self._cache[sku] = self.inner.price(sku)
        return self._cache[sku]


class Retrying:
    def __init__(self, inner, attempts):
        self.inner = inner
        self.attempts = attempts

    def price(self, sku):
        for attempt in range(self.attempts):
            try:
                return self.inner.price(sku)
            except ConnectionError:
                if attempt == self.attempts - 1:
                    raise


class Logging:
    def __init__(self, inner, log):
        self.inner = inner
        self.log = log

    def price(self, sku):
        try:
            p = self.inner.price(sku)
            self.log.append(f"price({sku}) = {p}")
            return p
        except Exception as e:
            self.log.append(f"price({sku}) failed: {e}")
            raise

# --- tests ---
remote = Remote(failures=1)
log = []
client = Logging(Retrying(Caching(remote), attempts=3), log)
for _ in range(3):
    assert client.price("ABC") == 300
assert remote.calls == 2 and len(log) == 3, (remote.calls, log)

try:
    Caching(Remote(failures=1)).price("ABC")
    raise AssertionError("expected an error")
except ConnectionError:
    pass
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

interface PriceClient {
    int price(String sku);
}

class Remote implements PriceClient {
    int calls, failures;
    Remote(int failures) { this.failures = failures; }
    public int price(String sku) {
        calls++;
        if (failures > 0) {
            failures--;
            throw new IllegalStateException("connection reset");
        }
        return sku.length() * 100;
    }
}

class Caching implements PriceClient {
    private final PriceClient inner;
    private final Map<String, Integer> cache = new HashMap<>();
    Caching(PriceClient inner) { this.inner = inner; }
    public int price(String sku) {
        Integer hit = cache.get(sku);
        if (hit != null) return hit;
        int p = inner.price(sku);
        cache.put(sku, p);
        return p;
    }
}

class Retrying implements PriceClient {
    private final PriceClient inner;
    private final int attempts;
    Retrying(PriceClient inner, int attempts) { this.inner = inner; this.attempts = attempts; }
    public int price(String sku) {
        RuntimeException last = null;
        for (int i = 0; i < attempts; i++) {
            try {
                return inner.price(sku);
            } catch (IllegalStateException e) {
                last = e;
            }
        }
        throw last;
    }
}

class Logging implements PriceClient {
    private final PriceClient inner;
    private final List<String> log;
    Logging(PriceClient inner, List<String> log) { this.inner = inner; this.log = log; }
    public int price(String sku) {
        try {
            int p = inner.price(sku);
            log.add("price(" + sku + ") = " + p);
            return p;
        } catch (RuntimeException e) {
            log.add("price(" + sku + ") failed: " + e.getMessage());
            throw e;
        }
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Remote remote = new Remote(1);
        List<String> log = new ArrayList<>();
        PriceClient client = new Logging(new Retrying(new Caching(remote), 3), log);
        for (int i = 0; i < 3; i++) {
            if (client.price("ABC") != 300) throw new RuntimeException("price");
        }
        if (remote.calls != 2 || log.size() != 3) throw new RuntimeException(remote.calls + " " + log);
        try {
            new Caching(new Remote(1)).price("ABC");
            throw new RuntimeException("expected an error");
        } catch (IllegalStateException expected) {
            // without Retrying, the failure reaches the caller
        }
        System.out.println("ok");
    }
}
```

## How the code works

Each layer implements `price(sku)` and holds an `inner` client. `Caching` answers from its map when it can and only calls inward on a miss; it caches **successes only**, so a failure isn't remembered as a price. `Retrying` calls inward up to `attempts` times and rethrows the last error if all fail. `Logging` records the outcome and passes results and errors through unchanged.

The assembled client `Logging(Retrying(Caching(remote)))` produced this on three calls: the first call failed once inside, was retried and succeeded, and was cached; the second and third were served by the cache. So the remote service saw 2 calls, and the log has 3 lines, one per caller request. The order matters, and that's a design choice: with `Caching(Retrying(remote))` instead, the effect is the same here, but with `Retrying(Logging(...))` the log would show each individual attempt.

## Watch out for

- **Order changes meaning.** Logging outside retries logs one line per request; inside, one per attempt. Decide which you want.
- **Interfaces with many methods.** A decorator must forward every method, even the ones it doesn't change. Keep wrapped interfaces small, or use a base class that forwards everything by default.
- **Identity checks.** A decorated object isn't `==` to the object it wraps, and `instanceof Remote` is false for the wrapper. Code that checks concrete types breaks.

## Where you've seen it

- Java's I/O streams: `new BufferedReader(new InputStreamReader(new FileInputStream(f)))`.
- HTTP middleware in Express, Go's `net/http` handlers and Python's WSGI/ASGI: each middleware wraps the next handler.
- Python's `@decorator` syntax is related: it wraps a **function** in another function with the same call signature, such as `@functools.cache`.

## Related patterns

- **Proxy** also wraps an object with the same interface, but to **control access** to it (lazy loading, permissions, remote calls) rather than add features.
- **Adapter** wraps an object to give it a **different** interface.
- **Strategy** swaps the inside of an object; decorator adds layers around the outside.

## Questions interviewers ask

- **Why use a decorator instead of a subclass?** Layers combine freely at runtime, instead of one subclass per combination.
- **What must a decorator have in common with what it wraps?** The same interface, so callers can't tell the difference.
- **Does the order of decorators matter?** Yes: retries inside logging log once per request; outside, once per attempt.
- **Decorator versus proxy?** Same shape; a decorator adds behaviour, a proxy controls access.
- **Where is it used in real code?** Middleware chains, I/O stream wrappers, caching and retry wrappers around clients.
