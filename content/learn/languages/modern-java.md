---
title: Modern Java
summary: >-
  The Java you write today is not the Java of 2014: records, sealed types,
  pattern matching, virtual threads and the Java 25 LTS changes, with the
  migration traps that bite teams moving off Java 8 and 11.
status: published
updated: '2026-12-11'
level: intermediate
---

# Modern Java

A Spring Boot service on Java 17 handles a few hundred requests per second before its 200-thread pool is exhausted: every thread is blocked waiting on a slow downstream API. The team plans a rewrite to reactive WebFlux, which means a different programming style and a new set of bugs.

On Java 21 or later, one setting does most of that job: `spring.threads.virtual.enabled=true`. Each request gets a **virtual thread**, the blocking code stays exactly as it is, and the JVM parks waiting threads instead of tying up OS threads. Java has changed a lot since Java 8, and many teams still write it as if it hadn't.

## What changed since Java 8

![Flowchart of long-term support releases: Java 11 brought var, HttpClient and single-file programs; Java 17 brought records, sealed types and text blocks; Java 21 brought virtual threads and pattern matching in switch; Java 25 brought compact source files and scoped values](/diagrams/lang-java/versions.svg)

Java now ships a release every six months and a **long-term support** (LTS) release every two years: 17, 21 and 25 (September 2025). Production teams move between LTS releases. Anything older than 17 is behind on language features, performance and garbage collectors.

## Data and logic, the modern way

**Records** replace the getter, setter, `equals` and `hashCode` boilerplate for plain data:

```java
record Money(long cents, String currency) {
    Money { if (cents < 0) throw new IllegalArgumentException("negative"); }
}
```

**Sealed types** plus **pattern matching** give you discriminated unions with exhaustive checks, like the TypeScript lesson:

```java
sealed interface Payment permits Card, Bank, Wallet {}
record Card(String last4) implements Payment {}
record Bank(String iban) implements Payment {}
record Wallet(String provider) implements Payment {}

String describe(Payment p) {
    return switch (p) {            // no default: the compiler checks every case
        case Card c   -> "card ending " + c.last4();
        case Bank b   -> "bank " + b.iban();
        case Wallet w -> w.provider();
    };
}
```

Add a fourth payment type and every `switch` that misses it stops compiling. Also useful: `var` for local variables, text blocks (`"""`) for multi-line strings, and `Stream.toList()`. Java 25 made **compact source files** final, so a script is just `void main() { IO.println("hi"); }` with no class around it.

## Virtual threads

![Flowchart: 10,000 virtual threads, one per request running plain blocking code, are mounted on a few carrier threads, one per core, managed by the JVM; when a virtual thread makes a blocking call such as a JDBC query, HTTP request or sleep, it unmounts and is parked on the heap, freeing the carrier for another thread; when the data is ready it is remounted](/diagrams/lang-java/vthreads.svg)

Virtual threads (final in Java 21) are cheap, JVM-managed threads. You can have millions. When one blocks on I/O, the JVM unmounts it from its **carrier** OS thread and runs another, so plain blocking code scales like async code.

What to know:

- Don't pool them. Create one per task: `Executors.newVirtualThreadPerTaskExecutor()`.
- Before Java 24, blocking inside a `synchronized` block **pinned** the carrier thread. Java 24 fixed that (JEP 491), which is one more reason to be on 25.
- They don't make CPU-bound work faster. They help when threads mostly wait.
- Limit access to scarce resources (database connections) with a semaphore or the pool itself, because you'll now have far more concurrent tasks.

**Scoped values** (final in Java 25) are the virtual-thread-friendly replacement for `ThreadLocal` when passing request context down a call chain.

## Runtime choices that matter

- **Garbage collector**: G1 is the default and a good one. For large heaps with tight latency goals, use **Generational ZGC** (`-XX:+UseZGC`), which keeps pauses under a millisecond.
- **Containers**: the JVM reads cgroup limits. Size the heap as a percentage (`-XX:MaxRAMPercentage=75`) so memory outside the heap still fits.
- **Startup**: for serverless and fast scaling, look at GraalVM Native Image, CRaC, or the AOT cache work in recent JDKs.

## Questions interviewers ask

- **What is a record?** A concise immutable data class with generated constructor, accessors, `equals`, `hashCode` and `toString`.
- **What are sealed classes for?** Restricting which classes can extend a type, so `switch` can check every case.
- **What are virtual threads?** Lightweight JVM-scheduled threads that park on blocking I/O instead of holding an OS thread.
- **When don't virtual threads help?** CPU-bound work, or when the bottleneck is a limited resource like a connection pool.
- **Which GC would you choose for low latency?** Generational ZGC, with sub-millisecond pauses on large heaps.
- **Why move from Java 8 or 11?** Language features, better GCs, container awareness, virtual threads and security support.
