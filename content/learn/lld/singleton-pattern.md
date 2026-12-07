---
title: Singleton pattern
summary: >-
  Make sure only one instance of something exists: a connection pool
  created on every request until the database ran out of connections,
  fixed with thread-safe lazy creation in each language, and why passing
  the one instance in usually beats reaching for a global.
status: published
updated: '2026-12-07'
level: beginner
---
## The incident

A web service created its database connection pool inside the request handler. Each pool opened 10 connections. Under load, 50 requests at once meant 500 connections, the database hit its connection limit, and every request started failing. The pool was meant to exist **once** per process, shared by every request.

The first fix was a global variable, set the first time it was needed:

```python
pool = None
created = 0

def get_pool():
    global pool, created
    if pool is None:        # two threads can both see None here...
        created += 1        # ...and both create a pool
        pool = object()
    return pool

# --- tests ---
get_pool(); get_pool()
assert created == 1   # fine with one thread; not guaranteed with many
print("ok")
```

That works with one thread. With many, two requests can both see `pool is None` before either assigns it, and two pools get created. The race is rare, which makes it the worst kind: it passes every test and fails in production.

## The pattern

A **singleton** guarantees that a class has exactly one instance and gives one way to reach it. The two hard parts are:

1. **Creating it exactly once**, even when many threads ask for it at the same moment.
2. **Creating it lazily**, only when first needed, if creation is expensive or depends on configuration loaded at startup.

Each language has a standard, safe way to do both. Hand-rolled "check, lock, check again" code is easy to get subtly wrong, so use the built-in tool.

| Language | Safe once-only creation |
|---|---|
| Go | `sync.Once` (or `sync.OnceValue`, Go 1.21+) |
| Java | the holder-class idiom, or an `enum` with one value |
| Python | a module-level object (modules are imported once), or `functools.cache` on a function plus a lock if creation must be lazy |
| JavaScript | a module-level object: ES modules are evaluated once, and the main thread runs one thing at a time |

## The code

Each version provides `getPool()`, which creates the pool on first use and returns the same one afterwards. The tests call it from many threads at once (or, in JavaScript, many async tasks) and check that exactly one pool was created.


```go
package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

type Pool struct{ size int }

var created atomic.Int32

// getPool creates the pool once, on first use, however many goroutines ask.
var getPool = sync.OnceValue(func() *Pool {
	created.Add(1)
	return &Pool{size: 10}
})

// --- tests ---
func main() {
	var wg sync.WaitGroup
	pools := make([]*Pool, 100)
	for i := range pools {
		wg.Add(1)
		go func() {
			defer wg.Done()
			pools[i] = getPool()
		}()
	}
	wg.Wait()
	for _, p := range pools {
		if p != pools[0] {
			panic("different pools")
		}
	}
	if created.Load() != 1 {
		panic(fmt.Sprint("created ", created.Load()))
	}
	fmt.Println("ok")
}
```

```javascript
// pool.js would export this; an ES module is evaluated once per process,
// so every importer shares the same object.
let pool = null;
let created = 0;
let creating = null;

async function getPool() {
  if (pool) return pool;
  // Several async callers can arrive while creation is in progress;
  // they all wait for the same promise instead of starting a second pool.
  creating ??= (async () => {
    await new Promise((r) => setTimeout(r, 5)); // pretend to connect
    created++;
    pool = { size: 10 };
    return pool;
  })();
  return creating;
}

// --- tests ---
const pools = await Promise.all(Array.from({ length: 100 }, () => getPool()));
if (!pools.every((p) => p === pools[0])) throw new Error('different pools');
if (created !== 1) throw new Error(`created ${created}`);
console.log('ok');
```

```python
import threading


class Pool:
    def __init__(self):
        self.size = 10


_pool = None
_lock = threading.Lock()
created = 0


def get_pool():
    global _pool, created
    if _pool is None:              # fast path: no lock once created
        with _lock:
            if _pool is None:      # check again: another thread may have won
                created += 1
                _pool = Pool()
    return _pool

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

barrier = threading.Barrier(50)

def worker(_):
    barrier.wait()  # release all threads at the same moment
    return get_pool()

with ThreadPoolExecutor(50) as ex:
    pools = list(ex.map(worker, range(50)))
assert all(p is pools[0] for p in pools)
assert created == 1, created
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;

final class Pool {
    static final AtomicInteger created = new AtomicInteger();
    final int size = 10;

    private Pool() { created.incrementAndGet(); }

    // The holder class is loaded, and the pool built, on the first call to get().
    // The JVM guarantees class initialisation happens exactly once, safely.
    private static final class Holder {
        static final Pool INSTANCE = new Pool();
    }

    static Pool get() { return Holder.INSTANCE; }
}

// --- tests ---
class Main {
    public static void main(String[] args) throws Exception {
        if (Pool.created.get() != 0) throw new RuntimeException("should be lazy");
        CountDownLatch start = new CountDownLatch(1);
        List<Thread> threads = new ArrayList<>();
        Pool[] pools = new Pool[100];
        for (int i = 0; i < pools.length; i++) {
            int k = i;
            Thread t = Thread.ofVirtual().start(() -> {
                try {
                    start.await();
                } catch (InterruptedException e) {
                    throw new RuntimeException(e);
                }
                pools[k] = Pool.get();
            });
            threads.add(t);
        }
        start.countDown();
        for (Thread t : threads) t.join();
        for (Pool p : pools) if (p != pools[0]) throw new RuntimeException("different pools");
        if (Pool.created.get() != 1) throw new RuntimeException("created " + Pool.created.get());
        System.out.println("ok");
    }
}
```

## How the code works

- **Go:** `sync.OnceValue` (Go 1.21) wraps a function so it runs once; every later call, from any goroutine, waits for that first run and returns its result. Before 1.21, the same thing was written with a `sync.Once` and a package variable.
- **Java:** the nested `Holder` class isn't loaded until `get()` first touches it, and the JVM runs a class's static initialiser exactly once, with its own locking. That gives lazy, thread-safe creation without writing any locks. The test checks `created` is still 0 before the first call, proving it's lazy.
- **Python:** "double-checked locking": check without the lock (fast, once the pool exists), take the lock, then **check again**, because another thread may have created the pool while this one waited for the lock. The test uses a `Barrier` so all 50 threads call `get_pool` at the same instant.
- **JavaScript:** there's only one thread, so a plain `if (!pool)` is safe for synchronous creation. Asynchronous creation reopens the race: 100 callers can all see `pool` empty while the first one is still connecting. Storing the in-progress **promise** and handing it to every caller fixes that. The code uses top-level `await`, which works in ES modules and Node's module scripts.

![Flowchart: the checkout, report and test code all call Config.instance() and get the same hidden object, so a test that changes it leaks into every later test](/diagrams/lld/singleton-pattern.svg)

## The case against singletons

Interviewers often ask for the downsides, and there are real ones:

- **Hidden dependencies.** A function that calls `Pool.get()` inside depends on the database, but its signature doesn't say so.
- **Hard to test.** Tests can't easily swap the real pool for a fake, and state leaks from one test to the next.
- **"One per process" is an assumption.** Later you need two pools, one per database, or one per tenant, and every `Pool.get()` call has to change.

The usual fix keeps the "only one" part and drops the global access: **create the one instance at startup and pass it in** to the code that needs it (dependency injection). The handler takes a `pool` parameter; production passes the single real pool, tests pass a fake. That's the [dependency inversion](/learn/lld/solid-principles) principle at work.

## When it's reasonable

- Something truly process-wide and stateless or read-only: a logger, loaded configuration, a metrics registry.
- Expensive shared resources (connection pools, caches) created once at startup, ideally then **passed in** rather than fetched globally.

## Questions interviewers ask

- **How do you make lazy creation thread-safe?** Use the language's once-only tool: `sync.Once`, the Java holder idiom, or a lock with double-checking.
- **Why check twice in double-checked locking?** Another thread may have created the instance while this one waited for the lock.
- **Why is the Java enum or holder idiom preferred?** The JVM guarantees one-time, thread-safe initialisation, with no hand-written locking.
- **What's wrong with singletons?** Hidden global dependencies, hard-to-isolate tests, and the assumption that there will only ever be one.
- **What would you do instead?** Create the one instance at startup and inject it where it's needed.
