---
title: Profiling
summary: >-
  Finding where a Go program really spends CPU, memory and waiting time:
  pprof's CPU, heap, allocation, block, mutex and goroutine profiles,
  reading flame graphs, execution traces, the flight recorder, and turning a
  profile into PGO.
status: published
updated: '2026-12-06'
level: intermediate
---

# Profiling

A service is using 70% CPU and the team is sure the culprit is the new pricing algorithm. They spend a week rewriting it to be twice as fast. CPU drops to 68%. A thirty-second CPU profile, taken afterwards, shows the pricing code at 3% and `runtime.mallocgc` plus the garbage collector's mark workers at 41%: the real cost was allocation, spread thinly over the whole request path.

Intuition about performance is usually wrong. Go ships profilers in the runtime that are cheap enough to run in production, so there's rarely a reason to guess. Measure first, then change one thing, then measure again.

## Turning profiling on

For a service, import `net/http/pprof` and serve it on an internal port:

```go
import _ "net/http/pprof" // registers handlers under /debug/pprof/

go func() {
	log.Println(http.ListenAndServe("localhost:6060", nil)) // never on the public port
}()
```

Then fetch a profile and open the web viewer:

```bash
go tool pprof -http=:8081 'http://localhost:6060/debug/pprof/profile?seconds=30' # CPU
go tool pprof -http=:8081 http://localhost:6060/debug/pprof/heap                 # memory
```

From a benchmark: `go test -bench=Encode -cpuprofile=cpu.out -memprofile=mem.out`, then `go tool pprof cpu.out`. From a command-line program: `pprof.StartCPUProfile` and `pprof.WriteHeapProfile` in `runtime/pprof`.

## The profiles

| Profile | Answers | Notes |
|---|---|---|
| **CPU** | Where does CPU time go? | The OS interrupts the program 100 times a second; the runtime records the stack. |
| **Heap, `inuse_space`** | What is holding memory *now*? | Samples about one allocation per 512 KB allocated. |
| **Heap, `alloc_space`** | What allocates the most, including garbage already freed? | The view for reducing GC pressure. |
| **Goroutine** | What is every goroutine doing? | Thousands with the same stack means a leak. `?debug=2` gives full text. |
| **Goroutine leak** | Which goroutines are blocked forever? | `/debug/pprof/goroutineleak`, Go 1.27. See [goroutine leaks](/learn/go/goroutine-leaks). |
| **Block** | Where do goroutines wait on channels, `select`, `WaitGroup`? | Off by default: `runtime.SetBlockProfileRate(n)`. |
| **Mutex** | Which locks are contended? | Off by default: `runtime.SetMutexProfileFraction(n)`. Reports where the lock was *held* while others waited. |

Enable block and mutex profiling at a low rate, and only when you're investigating; they add overhead.

## Reading a profile

In the terminal viewer, `top` lists the costliest functions and `list FuncName` shows cost line by line. Two columns matter:

- **flat**: time spent in the function itself.
- **cum**: time including everything it calls.

A function with a high `cum` but low `flat` is a coordinator; follow it down. A high `flat` is where the work actually happens.

The web viewer's **flame graph** is usually faster to read. Each box is a function, its width is its share of the resource, and the boxes above it are what it calls. Look for wide plateaus. Some names are signs worth recognising:

| Hot function | Usually means |
|---|---|
| `runtime.mallocgc`, `runtime.gcBgMarkWorker`, `gcDrain` | Too much allocation. Switch to `alloc_space` in the heap profile to find it. |
| `runtime.mapaccess…`, `runtime.mapassign…` | Map-heavy code; maybe a slice would do, or a map is being rebuilt per request. |
| `encoding/json`… | Serialisation. Consider the faster engine in Go 1.27, fewer fields, or a different format. |
| `regexp`… | A regular expression compiled per call, or one doing work `strings` could. |
| `syscall`, `runtime.futex` | Waiting on the OS or locks: look at block and mutex profiles. |

To find growth, compare two heap snapshots taken minutes apart: `go tool pprof -diff_base=before.pb.gz after.pb.gz`.

## Execution traces: when the CPU isn't the problem

A request takes 300 ms but its CPU profile shows almost nothing. Profiles answer "where did this resource go?". They can't answer "why was this request slow while the CPU sat idle?". An **execution trace** can: it records every scheduling decision, GC phase, system call and network wait on a timeline per processor.

```bash
curl -o trace.out 'http://localhost:6060/debug/pprof/trace?seconds=5'
go tool trace trace.out
```

You'll see things like a goroutine that sat runnable for 30 ms waiting for a processor (CPU starvation or throttling), or one stalled in a GC mark assist. Annotate your own code so the viewer groups work by operation:

```go
ctx, task := trace.NewTask(ctx, "checkout")
defer task.End()

defer trace.StartRegion(ctx, "db.query").End()
trace.Log(ctx, "orderID", id)
```

### The flight recorder (Go 1.25)

Tracing continuously is too expensive, and the slow request you care about never happens while you're watching. The flight recorder keeps the last few seconds of trace in an in-memory ring buffer, cheaply, and lets you save it when something goes wrong:

```go
fr := trace.NewFlightRecorder(trace.FlightRecorderConfig{MinAge: 5 * time.Second})
fr.Start()

// in a request handler
if time.Since(start) > 500*time.Millisecond {
	f, _ := os.Create("slow.trace")
	fr.WriteTo(f) // the seconds leading up to this slow request
	f.Close()
}
```

## Continuous profiling

The profile you need is the one from *before* the incident. Continuous profilers (Pyroscope, Parca, cloud providers' profilers) collect profiles from production all the time, so that data already exists when you go looking.

## Profiles feed the compiler: PGO

A CPU profile from production also makes the build faster. Save a representative one as `default.pgo` in the main package's directory, and `go build` uses it automatically to inline hot calls more aggressively and devirtualise hot interface calls. Typical gains are 2–14%, with no code change. Refresh the profile now and then as the code evolves; a stale one still helps, just less. The [compiler lesson](/learn/go/compiler-internals) explains what it does.

![Flowchart: a CPU profile collected in production is saved as default.pgo in the main package directory; go build picks it up automatically to inline hot calls and devirtualise hot interface calls, giving a binary typically 2 to 14 percent faster with no code change](/diagrams/go/profiling-optimization.svg)

## A routine for any slowdown

1. **Is it CPU?** CPU profile. If one function dominates, you're nearly done.
2. **Memory footprint?** Heap `inuse_space`, compared with a baseline.
3. **GC running constantly?** Heap `alloc_space`, plus `GOGC` and `GOMEMLIMIT` from the [GC lesson](/learn/go/garbage-collector).
4. **Goroutines piling up?** Goroutine profile, grouped by stack, and the leak profile.
5. **Contention?** Mutex and block profiles, briefly.
6. **Slow with no resource used?** An execution trace, or the flight recorder.

## Questions interviewers ask

- **How do you profile a running Go service?** Import `net/http/pprof`, serve it on an internal port, and fetch profiles with `go tool pprof`.
- **What's the difference between `inuse_space` and `alloc_space`?** Memory held now versus everything allocated, including freed garbage. Use `alloc_space` to reduce GC load.
- **What do flat and cum mean?** Time in the function itself versus including its callees.
- **What does `runtime.mallocgc` at the top of a CPU profile tell you?** The program allocates too much; find where with the allocation profile.
- **When do you need an execution trace instead of a profile?** When a request is slow but uses little CPU: scheduling delays, blocking, GC assists.
- **What is the flight recorder?** A Go 1.25 feature that keeps the last seconds of trace in memory so you can save them when something goes wrong.
- **How does PGO use profiles?** A production CPU profile in `default.pgo` guides inlining and devirtualisation at build time.
