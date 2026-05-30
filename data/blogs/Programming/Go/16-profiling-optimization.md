---
title: "Chapter 16: Go Profiling and Performance Optimization"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming Language"
description: "Master CPU, memory, and goroutine profiling to build high-performance Go applications"
tags: ["go", "golang", "profiling", "performance", "pprof", "optimization"]
difficulty: "Advanced"
readtime: "25"
---

# Chapter 16: Go Profiling and Performance Optimization

Performance optimization without measurement is just guessing. Go provides powerful built-in profiling tools that help you identify bottlenecks, memory leaks, and concurrency issues. This chapter covers how to use these tools effectively.

## Introduction

Go ships with pprof, one of the most powerful profiling tools available in any language. Understanding how to use it separates good Go developers from great ones. We will cover CPU profiling, memory profiling, goroutine analysis, and practical optimization techniques.

## CPU Profiling

CPU profiling shows where your program spends its time. It samples the call stack at regular intervals (typically 100 times per second) to build a statistical picture of execution time.

### Basic CPU Profiling

```go
package main

import (
    "os"
    "runtime/pprof"
    "log"
)

func main() {
    // Create CPU profile file
    f, err := os.Create("cpu.prof")
    if err != nil {
        log.Fatal(err)
    }
    defer f.Close()

    // Start CPU profiling
    if err := pprof.StartCPUProfile(f); err != nil {
        log.Fatal(err)
    }
    defer pprof.StopCPUProfile()

    // Your program logic here
    runExpensiveOperation()
}

func runExpensiveOperation() {
    // Simulate work
    result := 0
    for i := 0; i < 100000000; i++ {
        result += i * i
    }
}
```

### HTTP-Based Profiling for Long-Running Services

```go
package main

import (
    "log"
    "net/http"
    _ "net/http/pprof" // Import for side effects
)

func main() {
    // pprof endpoints are automatically registered:
    // /debug/pprof/
    // /debug/pprof/cmdline
    // /debug/pprof/profile
    // /debug/pprof/symbol
    // /debug/pprof/trace
    // /debug/pprof/heap
    // /debug/pprof/goroutine
    // /debug/pprof/block
    // /debug/pprof/mutex

    go func() {
        // Separate port for profiling (security best practice)
        log.Println(http.ListenAndServe("localhost:6060", nil))
    }()

    // Your main application
    runServer()
}

func runServer() {
    http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
        w.Write([]byte("Hello, World!"))
    })
    log.Fatal(http.ListenAndServe(":8080", nil))
}
```

### Analyzing CPU Profiles

```bash
# Collect a 30-second CPU profile
go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30

# Or analyze a saved profile
go tool pprof cpu.prof

# Common pprof commands:
# top         - Show top functions by CPU time
# top10       - Show top 10 functions
# list <func> - Show source code for function
# web         - Open interactive graph in browser
# png         - Generate PNG flame graph
# svg         - Generate SVG flame graph
```

### Understanding pprof Output

```
(pprof) top10
Showing nodes accounting for 4.5s, 90% of 5s total
      flat  flat%   sum%        cum   cum%
      2.5s 50.00% 50.00%       2.5s 50.00%  runtime.memmove
      1.0s 20.00% 70.00%       3.5s 70.00%  main.processData
      0.5s 10.00% 80.00%       0.5s 10.00%  runtime.mallocgc
      0.3s  6.00% 86.00%       0.3s  6.00%  runtime.scanobject
      0.2s  4.00% 90.00%       4.0s 80.00%  main.handleRequest
```

Key metrics:
- **flat**: Time spent in the function itself (excluding calls to other functions)
- **cum**: Cumulative time including all called functions
- **sum%**: Running total percentage

## Memory Profiling

Memory profiling helps identify allocations, potential memory leaks, and opportunities to reduce GC pressure.

### Heap Profiling

```go
package main

import (
    "os"
    "runtime"
    "runtime/pprof"
    "log"
)

func main() {
    // Your application logic
    processLargeDataset()

    // Write heap profile
    f, err := os.Create("heap.prof")
    if err != nil {
        log.Fatal(err)
    }
    defer f.Close()

    // Force GC to get accurate picture
    runtime.GC()

    if err := pprof.WriteHeapProfile(f); err != nil {
        log.Fatal(err)
    }
}

func processLargeDataset() {
    data := make([][]byte, 10000)
    for i := range data {
        data[i] = make([]byte, 1024)
    }
    // Process data...
}
```

### Memory Profile Types

```go
package profiler

import (
    "os"
    "runtime"
    "runtime/pprof"
)

type MemoryProfileType int

const (
    HeapAlloc MemoryProfileType = iota
    HeapInUse
    AllocObjects
    AllocSpace
)

func WriteMemoryProfile(filename string, profileType MemoryProfileType) error {
    f, err := os.Create(filename)
    if err != nil {
        return err
    }
    defer f.Close()

    // Set the profile rate for allocation profiling
    // Default is 512KB, lower values give more precision but higher overhead
    runtime.MemProfileRate = 512 * 1024

    runtime.GC() // Get accurate memory stats

    // Write the appropriate profile
    switch profileType {
    case HeapAlloc, HeapInUse:
        return pprof.Lookup("heap").WriteTo(f, 0)
    case AllocObjects, AllocSpace:
        return pprof.Lookup("allocs").WriteTo(f, 0)
    }

    return nil
}
```

### Analyzing Memory Profiles

```bash
# Heap profile (memory in use)
go tool pprof -inuse_space heap.prof

# Allocation profile (total allocations)
go tool pprof -alloc_space heap.prof

# Object count
go tool pprof -inuse_objects heap.prof

# Compare two profiles
go tool pprof -diff_base=before.prof after.prof
```

### Finding Memory Leaks

```go
package main

import (
    "fmt"
    "runtime"
    "time"
)

func printMemStats() {
    var m runtime.MemStats
    runtime.ReadMemStats(&m)

    fmt.Printf("Alloc = %v MiB", bToMb(m.Alloc))
    fmt.Printf("\tTotalAlloc = %v MiB", bToMb(m.TotalAlloc))
    fmt.Printf("\tSys = %v MiB", bToMb(m.Sys))
    fmt.Printf("\tNumGC = %v\n", m.NumGC)
}

func bToMb(b uint64) uint64 {
    return b / 1024 / 1024
}

// Memory leak detector
type LeakDetector struct {
    baseline uint64
    samples  []uint64
}

func NewLeakDetector() *LeakDetector {
    runtime.GC()
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    return &LeakDetector{
        baseline: m.Alloc,
        samples:  make([]uint64, 0),
    }
}

func (ld *LeakDetector) Sample() {
    runtime.GC()
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    ld.samples = append(ld.samples, m.Alloc)
}

func (ld *LeakDetector) Report() {
    if len(ld.samples) < 2 {
        fmt.Println("Not enough samples")
        return
    }

    growth := int64(ld.samples[len(ld.samples)-1]) - int64(ld.baseline)
    fmt.Printf("Memory growth: %d bytes (%d MiB)\n", growth, growth/1024/1024)

    // Check for consistent growth (potential leak)
    increasing := 0
    for i := 1; i < len(ld.samples); i++ {
        if ld.samples[i] > ld.samples[i-1] {
            increasing++
        }
    }

    if float64(increasing)/float64(len(ld.samples)-1) > 0.8 {
        fmt.Println("WARNING: Consistent memory growth detected - possible leak")
    }
}
```

## Goroutine Profiling

Goroutine profiling helps identify blocked goroutines, deadlocks, and concurrency issues.

### Goroutine Dump

```go
package main

import (
    "os"
    "runtime/pprof"
    "log"
)

func writeGoroutineProfile() {
    f, err := os.Create("goroutine.prof")
    if err != nil {
        log.Fatal(err)
    }
    defer f.Close()

    // Write goroutine profile
    pprof.Lookup("goroutine").WriteTo(f, 1)
}

// For debugging, you can also dump to stderr
func dumpGoroutines() {
    pprof.Lookup("goroutine").WriteTo(os.Stderr, 2)
}
```

### Block Profiling

Block profiling shows where goroutines block waiting on synchronization primitives.

```go
package main

import (
    "os"
    "runtime"
    "runtime/pprof"
    "sync"
    "time"
)

func main() {
    // Enable block profiling
    // Rate of 1 means profile every blocking event
    runtime.SetBlockProfileRate(1)

    // Run your program
    runBlockingOperations()

    // Write block profile
    f, err := os.Create("block.prof")
    if err != nil {
        panic(err)
    }
    defer f.Close()

    pprof.Lookup("block").WriteTo(f, 0)
}

func runBlockingOperations() {
    var mu sync.Mutex
    var wg sync.WaitGroup

    for i := 0; i < 100; i++ {
        wg.Add(1)
        go func() {
            defer wg.Done()
            mu.Lock()
            time.Sleep(time.Millisecond)
            mu.Unlock()
        }()
    }

    wg.Wait()
}
```

### Mutex Profiling

```go
package main

import (
    "os"
    "runtime"
    "runtime/pprof"
    "sync"
)

func main() {
    // Enable mutex profiling
    // Fraction of 1 means profile every mutex event
    runtime.SetMutexProfileFraction(1)

    // Run code with mutex contention
    runMutexContention()

    // Write mutex profile
    f, err := os.Create("mutex.prof")
    if err != nil {
        panic(err)
    }
    defer f.Close()

    pprof.Lookup("mutex").WriteTo(f, 0)
}

func runMutexContention() {
    var mu sync.Mutex
    var wg sync.WaitGroup

    for i := 0; i < 1000; i++ {
        wg.Add(1)
        go func() {
            defer wg.Done()
            mu.Lock()
            // Simulate work
            sum := 0
            for j := 0; j < 1000; j++ {
                sum += j
            }
            mu.Unlock()
        }()
    }

    wg.Wait()
}
```

## Execution Tracing

Execution tracing provides a detailed timeline of program execution.

```go
package main

import (
    "os"
    "runtime/trace"
    "log"
)

func main() {
    f, err := os.Create("trace.out")
    if err != nil {
        log.Fatal(err)
    }
    defer f.Close()

    if err := trace.Start(f); err != nil {
        log.Fatal(err)
    }
    defer trace.Stop()

    // Your program logic
    runProgram()
}

func runProgram() {
    // Traced operations
    done := make(chan bool)

    go func() {
        // Some work
        done <- true
    }()

    <-done
}
```

### Analyzing Traces

```bash
# View trace in browser
go tool trace trace.out

# The trace viewer shows:
# - Goroutine analysis
# - Network blocking profile
# - Synchronization blocking profile
# - Syscall blocking profile
# - Scheduler latency profile
```

## Benchmarking

Go has built-in benchmarking support that integrates with profiling.

### Writing Benchmarks

```go
package mypackage

import (
    "testing"
)

// Benchmark function must start with Benchmark
func BenchmarkFunctionName(b *testing.B) {
    // Setup code here (not counted)

    b.ResetTimer() // Reset timer after setup

    for i := 0; i < b.N; i++ {
        // Code to benchmark
        FunctionToTest()
    }
}

// Benchmark with sub-benchmarks
func BenchmarkComparison(b *testing.B) {
    b.Run("Implementation1", func(b *testing.B) {
        for i := 0; i < b.N; i++ {
            Implementation1()
        }
    })

    b.Run("Implementation2", func(b *testing.B) {
        for i := 0; i < b.N; i++ {
            Implementation2()
        }
    })
}

// Benchmark with different input sizes
func BenchmarkWithSizes(b *testing.B) {
    sizes := []int{10, 100, 1000, 10000}

    for _, size := range sizes {
        b.Run(fmt.Sprintf("size-%d", size), func(b *testing.B) {
            data := generateData(size)
            b.ResetTimer()

            for i := 0; i < b.N; i++ {
                ProcessData(data)
            }
        })
    }
}

// Benchmark memory allocations
func BenchmarkMemory(b *testing.B) {
    b.ReportAllocs() // Report memory allocations

    for i := 0; i < b.N; i++ {
        AllocatingFunction()
    }
}

// Parallel benchmark
func BenchmarkParallel(b *testing.B) {
    b.RunParallel(func(pb *testing.PB) {
        for pb.Next() {
            ConcurrentFunction()
        }
    })
}
```

### Running Benchmarks

```bash
# Run all benchmarks
go test -bench=.

# Run specific benchmark
go test -bench=BenchmarkFunctionName

# With memory stats
go test -bench=. -benchmem

# With CPU profile
go test -bench=. -cpuprofile=cpu.prof

# With memory profile
go test -bench=. -memprofile=mem.prof

# Multiple iterations for stability
go test -bench=. -count=5

# Compare benchmarks using benchstat
go test -bench=. -count=10 > old.txt
# Make changes
go test -bench=. -count=10 > new.txt
benchstat old.txt new.txt
```

### Benchmark Output Explained

```
BenchmarkSort-8    1000000    1234 ns/op    256 B/op    3 allocs/op
```

- **BenchmarkSort-8**: Name and GOMAXPROCS
- **1000000**: Number of iterations
- **1234 ns/op**: Nanoseconds per operation
- **256 B/op**: Bytes allocated per operation
- **3 allocs/op**: Allocations per operation

## Optimization Techniques

### Reducing Allocations

```go
// Bad: Creates new slice on each call
func processItemsBad(items []Item) []Result {
    results := make([]Result, 0)
    for _, item := range items {
        results = append(results, process(item))
    }
    return results
}

// Good: Pre-allocate slice
func processItemsGood(items []Item) []Result {
    results := make([]Result, 0, len(items))
    for _, item := range items {
        results = append(results, process(item))
    }
    return results
}

// Better: Reuse slice with sync.Pool
var resultPool = sync.Pool{
    New: func() interface{} {
        return make([]Result, 0, 100)
    },
}

func processItemsBest(items []Item) []Result {
    results := resultPool.Get().([]Result)
    results = results[:0] // Reset length, keep capacity

    for _, item := range items {
        results = append(results, process(item))
    }

    // Return to pool when done (caller's responsibility)
    return results
}
```

### String Building

```go
// Bad: O(n^2) allocations
func buildStringBad(parts []string) string {
    result := ""
    for _, part := range parts {
        result += part
    }
    return result
}

// Good: O(n) allocations
func buildStringGood(parts []string) string {
    var builder strings.Builder

    // Pre-calculate size
    size := 0
    for _, part := range parts {
        size += len(part)
    }
    builder.Grow(size)

    for _, part := range parts {
        builder.WriteString(part)
    }
    return builder.String()
}

// Alternative: bytes.Buffer for binary data
func buildBytes(parts [][]byte) []byte {
    var buf bytes.Buffer
    for _, part := range parts {
        buf.Write(part)
    }
    return buf.Bytes()
}
```

### Avoiding Interface Conversions

```go
// Interface conversions have overhead

// Bad: Type assertion in hot path
func processBad(data interface{}) int {
    return data.(int) * 2
}

// Good: Use concrete types when possible
func processGood(data int) int {
    return data * 2
}

// If you must use interfaces, consider type switches
func processInterface(data interface{}) int {
    switch v := data.(type) {
    case int:
        return v * 2
    case int64:
        return int(v * 2)
    default:
        return 0
    }
}
```

### Escape Analysis

```go
// Understanding escape analysis helps reduce heap allocations

// go build -gcflags="-m" to see escape analysis decisions

// Escapes to heap (pointer returned)
func createValueBad() *int {
    x := 42
    return &x // x escapes to heap
}

// Stays on stack (value returned)
func createValueGood() int {
    x := 42
    return x // x stays on stack
}

// Large objects may escape regardless
func createLargeObject() [1000000]int {
    var arr [1000000]int
    return arr // May escape due to size
}
```

### Compiler Directives

```go
// go:noinline prevents inlining (useful for benchmarking)
//go:noinline
func noInline() int {
    return 42
}

// go:nosplit prevents stack split checks (dangerous, use rarely)
//go:nosplit
func noSplit() {}

// go:linkname links to private runtime functions (very dangerous)
// Only use when absolutely necessary
```

## Profiling in Production

### Continuous Profiling Setup

```go
package profiler

import (
    "context"
    "net/http"
    _ "net/http/pprof"
    "os"
    "runtime"
    "runtime/pprof"
    "time"
)

type ContinuousProfiler struct {
    profileDir string
    interval   time.Duration
    duration   time.Duration
    stopChan   chan struct{}
}

func NewContinuousProfiler(dir string, interval, duration time.Duration) *ContinuousProfiler {
    return &ContinuousProfiler{
        profileDir: dir,
        interval:   interval,
        duration:   duration,
        stopChan:   make(chan struct{}),
    }
}

func (cp *ContinuousProfiler) Start(ctx context.Context) {
    go cp.runCPUProfiler(ctx)
    go cp.runHeapProfiler(ctx)
}

func (cp *ContinuousProfiler) runCPUProfiler(ctx context.Context) {
    ticker := time.NewTicker(cp.interval)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            cp.collectCPUProfile()
        }
    }
}

func (cp *ContinuousProfiler) collectCPUProfile() {
    filename := fmt.Sprintf("%s/cpu-%s.prof",
        cp.profileDir,
        time.Now().Format("2006-01-02-15-04-05"))

    f, err := os.Create(filename)
    if err != nil {
        log.Printf("Failed to create CPU profile: %v", err)
        return
    }
    defer f.Close()

    if err := pprof.StartCPUProfile(f); err != nil {
        log.Printf("Failed to start CPU profile: %v", err)
        return
    }

    time.Sleep(cp.duration)
    pprof.StopCPUProfile()

    log.Printf("CPU profile saved: %s", filename)
}

func (cp *ContinuousProfiler) runHeapProfiler(ctx context.Context) {
    ticker := time.NewTicker(cp.interval)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            cp.collectHeapProfile()
        }
    }
}

func (cp *ContinuousProfiler) collectHeapProfile() {
    filename := fmt.Sprintf("%s/heap-%s.prof",
        cp.profileDir,
        time.Now().Format("2006-01-02-15-04-05"))

    f, err := os.Create(filename)
    if err != nil {
        log.Printf("Failed to create heap profile: %v", err)
        return
    }
    defer f.Close()

    runtime.GC()
    if err := pprof.WriteHeapProfile(f); err != nil {
        log.Printf("Failed to write heap profile: %v", err)
        return
    }

    log.Printf("Heap profile saved: %s", filename)
}
```

### Secure pprof in Production

```go
package main

import (
    "net/http"
    "net/http/pprof"
)

func setupSecurePprof(mux *http.ServeMux, authToken string) {
    // Wrap pprof handlers with authentication
    authenticate := func(h http.HandlerFunc) http.HandlerFunc {
        return func(w http.ResponseWriter, r *http.Request) {
            token := r.Header.Get("Authorization")
            if token != "Bearer "+authToken {
                http.Error(w, "Unauthorized", http.StatusUnauthorized)
                return
            }
            h(w, r)
        }
    }

    mux.HandleFunc("/debug/pprof/", authenticate(pprof.Index))
    mux.HandleFunc("/debug/pprof/cmdline", authenticate(pprof.Cmdline))
    mux.HandleFunc("/debug/pprof/profile", authenticate(pprof.Profile))
    mux.HandleFunc("/debug/pprof/symbol", authenticate(pprof.Symbol))
    mux.HandleFunc("/debug/pprof/trace", authenticate(pprof.Trace))
}
```

## Summary

Effective profiling and optimization in Go requires:

1. **Measure first**: Never optimize without profiling data
2. **CPU profiling**: Identify hot functions and call paths
3. **Memory profiling**: Find allocations and potential leaks
4. **Goroutine profiling**: Debug concurrency issues
5. **Benchmarking**: Validate optimizations with reproducible tests
6. **Production profiling**: Set up safe, continuous profiling

Key tools:
- `go tool pprof` for analyzing profiles
- `go tool trace` for execution traces
- `go test -bench` for benchmarking
- `benchstat` for comparing benchmarks

## Questions to Consider

1. How do you balance profiling overhead with production stability?
2. When should you use block profiling versus mutex profiling?
3. How do you identify the difference between expected memory growth and a leak?
4. What is your strategy for continuous performance monitoring?
5. How do you handle profiling in distributed systems?
