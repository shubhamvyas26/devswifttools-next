---
title: Memory management
summary: >-
  How JavaScript frees memory for you and how programs still leak:
  reachability and generational garbage collection, the common leaks
  (listeners, timers, closures, caches, detached DOM), finding them with
  heap snapshots, and WeakMap, WeakRef and FinalizationRegistry used
  correctly.
status: published
updated: '2026-12-06'
level: advanced
---

# Memory management

A single-page app's tab grows to 2 GB after an afternoon of use. Each time a dashboard panel opens, it subscribes to live updates:

```js
function openPanel(data) {
  const rows = buildRows(data); // a large array
  store.subscribe(() => render(rows));
}
```

Closing the panel removes it from the page but never unsubscribes. The store keeps every listener, each listener's closure keeps its `rows`, and every panel ever opened stays in memory. In a quick Node experiment, twenty such listeners each closing over a million-element array held about 160 MB; clearing the listener list brought the heap back down to 4 MB.

JavaScript has automatic garbage collection, so you never free memory yourself. But the collector can only free what's **unreachable**, and anything your program still references, however accidentally, stays. Leaks in JavaScript are references you forgot to drop.

## Reachability

![Graph: the garbage collector starts from the roots, globals and the current stack, and marks every object it can reach through references; the cache and user objects are reachable; an old session object that nothing points to any more is unreachable and is freed](/diagrams/javascript/memory-management.svg)

The garbage collector starts from **roots**: global variables, the current call stack, and handles the host holds (active timers, registered event listeners, pending promises). Everything reachable from a root by following references is kept; everything else can be freed. Cycles aren't a problem: two objects referencing only each other are unreachable and get collected.

So the question for any memory problem is: *what path keeps this object reachable?*

## How V8 collects

Most objects die young: temporaries created while handling one request or one event. V8's collector is **generational**:

| Generation | Holds | Collected by |
|---|---|---|
| Young (nursery) | New objects | A fast scavenger that copies survivors out; runs often, takes about a millisecond |
| Old | Objects that survived two scavenges | Mostly concurrent and incremental mark-and-sweep, with compaction |

Most of the marking happens on background threads, so pauses are short. Allocating lots of short-lived objects is cheap; keeping lots of objects alive for a long time makes old-generation collections more expensive.

In Node, the old generation has a size limit; when the heap can't fit, the process crashes with `JavaScript heap out of memory`. `--max-old-space-size=4096` raises it (in megabytes), but fix the leak first.

## Common leaks

| Leak | How it happens | Fix |
|---|---|---|
| Event listeners | Added on mount, never removed; the listener's closure keeps data alive | Remove them; pass `{ signal }` from an `AbortController` and abort on teardown |
| Subscriptions | Store, socket or observable subscriptions never cancelled | Keep the unsubscribe function and call it |
| Timers | `setInterval` never cleared keeps its callback and closure | `clearInterval` on teardown |
| Caches | A `Map` that only grows | Bound it (LRU), expire entries, or use a `WeakMap` keyed by object |
| Detached DOM nodes | Removed from the page but still referenced from JavaScript | Drop the references |
| Globals | Accidental globals in sloppy scripts, or module-level arrays that collect data | Modules and strict mode; don't accumulate in module state |
| Closures | A long-lived function closing over a large object it doesn't need | Copy out only what's needed before creating the closure |

The `AbortController` pattern cleans up many listeners at once:

```js
const controller = new AbortController();
window.addEventListener("resize", onResize, { signal: controller.signal });
socket.addEventListener("message", onMessage, { signal: controller.signal });
// on teardown:
controller.abort(); // removes both
```

## Finding a leak

1. **Confirm** the heap keeps growing across repeated actions (open and close a panel ten times), not just after one.
2. **Take heap snapshots** before and after, in Chrome DevTools' Memory panel, or in Node with `node --inspect` and DevTools, or `v8.writeHeapSnapshot()`.
3. **Compare** them: sort by objects allocated between the snapshots and still alive.
4. **Read the retainer path**: DevTools shows the chain of references from a root to the leaked object. The last link you own is usually the bug: a listener array, a cache, a closure.

In browsers, filter for "Detached" to find DOM nodes that left the page but are still held. In Node, a heap that grows under steady load and never drops after GC is the sign.

## Weak references

Sometimes you want to refer to an object *without* keeping it alive.

**WeakMap and WeakSet** hold their keys weakly: attaching data to an object, such as a DOM node or a request, doesn't stop the object being collected, and the entry disappears with it ([collections](/learn/javascript/collections)). This covers most needs.

**WeakRef** holds a single object weakly; `ref.deref()` returns it or `undefined`. **FinalizationRegistry** calls back some time after a registered object is collected:

```js
const cache = new Map();
const registry = new FinalizationRegistry(key => {
  if (!cache.get(key)?.deref()) cache.delete(key);
});

function remember(key, value) {
  cache.set(key, new WeakRef(value));
  registry.register(value, key);
}
```

Use these sparingly. When collection happens is deliberately unspecified: an object may stay alive long after its last use (engines keep `deref()`'d targets alive at least until the current job ends), finalisers may run late or never, and behaviour differs between engines. Never use them for essential cleanup, such as closing files or releasing locks. Use `try`/`finally` or `using` declarations for that ([async/await](/learn/javascript/async-await-mastery)).

## Questions interviewers ask

- **How does JavaScript decide what to free?** Objects unreachable from the roots (globals, the stack, host-held handles) are collected.
- **Can reference cycles leak in JavaScript?** No; unreachable cycles are collected.
- **What is generational garbage collection?** New objects are collected often and cheaply; survivors move to an old generation collected less often.
- **What are the most common JavaScript memory leaks?** Forgotten listeners, subscriptions and timers, unbounded caches, detached DOM nodes, and closures holding large data.
- **How do you find a memory leak?** Repeat the action, compare heap snapshots, and follow the retainer path to the reference you own.
- **When should you use a `WeakMap`?** To attach data to objects without preventing their collection.
- **Why shouldn't `FinalizationRegistry` close files?** Finalisers may run late or never; cleanup must be deterministic.
