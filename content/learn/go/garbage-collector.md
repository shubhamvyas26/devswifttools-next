---
title: The garbage collector
summary: >-
  How Go's concurrent tri-color collector finds garbage while your code
  runs, what the write barrier and mark assists do, tuning with GOGC and
  GOMEMLIMIT, and Green Tea, the new default collector since Go 1.26.
status: published
updated: '2026-12-06'
level: advanced
---

# The garbage collector

A service runs in a container with a 1 GB memory limit. It holds about 600 MB of live data and gets OOM-killed every few hours. The heap never *needs* more than 600 MB. But with the default settings, Go lets the heap grow to roughly double the live data before collecting again: a target of about 1.2 GB, past the container's limit. The kernel kills the process before the collector ever runs.

One environment variable fixes it: `GOMEMLIMIT=900MiB`. Knowing why it works means knowing when Go's collector runs, what it does while it runs, and what it costs.

## What counts as garbage

A heap object is garbage when no chain of pointers leads to it from a **root**: a global variable, or a local variable on some goroutine's stack. Finding everything reachable from the roots is the collector's whole job; everything else can be freed.

Go's collector is:

- **Mark and sweep**: first mark every reachable object, then sweep memory and reuse what wasn't marked.
- **Concurrent**: marking and sweeping run alongside your goroutines. Only two very short pauses stop everything.
- **Non-moving**: objects never change address, which keeps pointers into C and `unsafe` code simple.
- **Non-generational**: it doesn't separate young objects from old ones, unlike the JVM's collectors.

## Tri-color marking

To mark while your code keeps running, the collector puts every object in one of three sets:

![Marking progresses from the roots: grey objects are found but not yet scanned, black objects are scanned and kept, and white objects that are never reached, like an orphan, are swept.](/diagrams/go-blogs/garbage-collector/diagram-03.svg)

1. Everything starts **white**: not seen yet.
2. Objects the roots point to become **grey**: found, but their own pointers not yet followed.
3. Repeatedly take a grey object, colour everything white it points to grey, then colour it **black**: scanned and kept.
4. When no grey objects remain, black objects are live and white ones are garbage.

This is correct as long as a black object never points to a white one that nothing grey leads to. But your program changes pointers in the middle of marking, and could store a white object into a black one and drop the last grey path to it.

### The write barrier

While marking runs, the compiler-inserted **write barrier** runs a few extra instructions on every pointer write to the heap. Go's hybrid barrier (since Go 1.8) shades both the old pointer being overwritten and the new one being stored, so nothing can hide. Because of it, stacks don't need to be scanned again at the end of marking, which is what brought Go's pauses well under a millisecond. Objects allocated during marking start out black.

## One cycle

![A GC cycle: a short stop-the-world sweep termination, concurrent marking while the program runs with the write barrier on, a short stop-the-world mark termination, then concurrent sweeping.](/diagrams/go-blogs/garbage-collector/diagram-04.svg)

| Phase | Stops the world? | What happens |
|---|---|---|
| Sweep termination | Yes, very briefly | Bring goroutines to a safe point; finish leftover sweeping. |
| Mark | No | Turn on the write barrier, scan stacks and globals, drain the grey list. Uses about 25% of `GOMAXPROCS`, plus idle processors. |
| Mark termination | Yes, very briefly | Confirm marking is done, turn off the barrier, set the next heap target. |
| Sweep | No | Unmarked slots go back to the allocator, lazily as allocation needs them and in the background. |

Pauses are typically tens to a few hundred microseconds. When the GC shows up in your request latency, it's rarely the pauses. It's two other things:

- **Mark assists.** If a goroutine allocates faster than the background workers can mark, it's made to do some marking itself before its allocation proceeds. That keeps the heap from outrunning the collector, and it lands on whatever request happened to allocate.
- **CPU.** The 25% the collector uses during marking is CPU your code wanted.

Objects that contain no pointers, such as `[]byte` and `[]int`, are marked "noscan" and never scanned. A 100 MB byte buffer costs the collector almost nothing to mark; a 100 MB tree of small structs full of pointers costs a lot.

## When a cycle starts: GOGC and GOMEMLIMIT

The **pacer** starts each cycle so that marking finishes just as the heap reaches its target. The target comes from `GOGC`:

```text
target ≈ live heap + (live heap + roots) × GOGC / 100
```

With the default `GOGC=100`, the GC runs when the heap has roughly doubled since the last cycle. `GOGC=200` collects less often and uses more memory; `GOGC=50` the opposite; `GOGC=off` disables the collector. A cycle also starts if two minutes pass without one.

`GOGC` alone knows nothing about how much memory you have, which is the opening bug. **`GOMEMLIMIT`** (Go 1.19) is a soft limit on the runtime's total memory. As memory approaches it, the GC runs more often, whatever `GOGC` says:

![Without GOMEMLIMIT the heap grows until the container is OOM-killed. With it, as the heap nears the limit the GC collects more aggressively and memory stays under the limit.](/diagrams/go-blogs/garbage-collector/diagram-06.svg)

It's soft on purpose. If live data really exceeds the limit, collecting constantly wouldn't help, so the GC caps itself at about 50% of CPU and lets memory go over rather than grinding the program to a halt. Both can be changed at run time with `debug.SetGCPercent` and `debug.SetMemoryLimit`.

## Tuning, in order

1. **Measure.** `GODEBUG=gctrace=1` prints a line per cycle: heap before and after, pause times, CPU used. `go tool pprof -sample_index=alloc_space` shows who allocates.
2. **Allocate less.** Garbage you never create beats every setting. See [memory management](/learn/go/memory-management).
3. **In a container, set `GOMEMLIMIT` to 80–90% of the memory limit.** The GC then uses the memory you have instead of collecting eagerly, and works harder only when it must.
4. **Raise `GOGC`** (200–400) if you have spare memory and want less GC CPU. With `GOMEMLIMIT` as the safety net, some services run `GOGC=off` and let the limit drive collection.
5. **Don't call `runtime.GC()` in production, and drop any "heap ballast".** `GOMEMLIMIT` replaced that trick.

## Green Tea (default since Go 1.26)

Go 1.26 made the **Green Tea** collector the default, the biggest change to Go's GC in years. The algorithm above is unchanged: still concurrent, tri-color, mark and sweep, with the same write barrier, `GOGC` and `GOMEMLIMIT`. What changed is the *order* memory is visited in.

The classic marker followed pointers object by object, jumping all over the heap. On big machines, most of its time went into waiting for memory to arrive from RAM. Green Tea queues work by page instead: for small objects, when it finds a pointer into an 8 KB span, it notes the object in the span's metadata and queues the span. By the time the span comes up, several of its objects usually need scanning, and they're scanned together in one sequential pass.

The Go team expects 10–40% less GC CPU in programs that use the GC heavily, and about 10% more on recent x86 CPUs where span scanning uses AVX-512 vector instructions. Services with many small, pointer-rich objects on many cores gain most; programs with small heaps or mostly big byte buffers see little change. You don't need to change anything. It can be switched off at build time with `GOEXPERIMENT=nogreenteagc`, an escape hatch the Go team plans to remove.

## Finalizers, cleanups and weak pointers

`runtime.SetFinalizer` is legacy: unpredictable timing, one per object, it delays freeing by a cycle, and cycles of finalized objects never get freed. Use `runtime.AddCleanup` (Go 1.24), and `weak.Pointer` for caches that shouldn't keep objects alive. Both are covered in [memory management](/learn/go/memory-management). Neither replaces an explicit `Close`.

## Questions interviewers ask

- **What kind of garbage collector does Go have?** Concurrent, tri-color, mark and sweep; non-moving and non-generational.
- **Explain tri-color marking.** White is unseen, grey is found but not scanned, black is scanned. Scan grey objects until none remain; white objects are garbage.
- **Why does Go need a write barrier?** So your code can't hide a white object behind a black one while marking runs concurrently.
- **Where does GC latency really come from?** Mostly mark assists and CPU contention during marking, not the stop-the-world pauses.
- **What does `GOGC` control?** How much the heap may grow past the live data before the next cycle. 100 means about double.
- **What is `GOMEMLIMIT`, and why is it soft?** A memory target that makes the GC work harder as it's approached. It's soft so a program over the limit doesn't thrash.
- **How should you configure the GC in a container?** Set `GOMEMLIMIT` to 80–90% of the memory limit, then tune `GOGC` for CPU.
- **What is Green Tea?** The default collector since Go 1.26: same algorithm, but it marks small objects span by span for better memory locality, cutting GC CPU by 10–40% in GC-heavy programs.
