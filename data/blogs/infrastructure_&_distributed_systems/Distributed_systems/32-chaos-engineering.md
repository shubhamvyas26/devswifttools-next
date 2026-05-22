---
title: "Chaos Engineering - Building Confidence Through Controlled Destruction"
description: "Testing system resilience by injecting failures, measuring impact, and strengthening fault tolerance with practical Go implementations."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["chaos-engineering", "resilience", "fault-tolerance", "testing", "reliability"]
date: "2024-03-04"
author: "DevSwiftTools"
readtime: "45"
---

# Part 32: Chaos Engineering - Building Confidence Through Controlled Destruction

---

## 🔥 The Problem

We built what we thought was a resilient e-commerce platform. We had redundant databases, multiple service replicas, circuit breakers, and timeouts. Our load tests showed the system handling 10,000 requests per second. Everything looked solid.

Then came Black Friday.

At 9:47 AM, one of our six API servers experienced a memory leak and crashed. The load balancer detected this and routed traffic to the remaining five servers. But here's what we didn't know: our connection pool settings were configured for a six-server cluster. When traffic redistributed, each remaining server received 20% more connections than configured. Connection queues filled up. Timeouts cascaded. The circuit breakers opened—all of them, simultaneously.

Within 3 minutes, our "resilient" system was returning errors to 73% of requests. Recovery took 47 minutes. We lost an estimated $2.3 million in sales during the peak shopping hour.

**The painful reality:**
- 68% of outages are caused by changes that passed all tests
- Mean time to detect failures in complex systems: 15-45 minutes without proactive testing
- The average cost of downtime for e-commerce: $5,600 per minute
- 94% of companies have experienced an outage due to a failure mode they never anticipated

**The questions that haunt every engineer:**
- How does our system actually behave when a server dies under load?
- What happens when our database becomes slow instead of completely unavailable?
- Will our retry logic help or hurt during partial failures?
- Are our monitoring alerts actually actionable?

These questions can't be answered by reading code or running unit tests. We need to make things fail—deliberately, systematically, and in controlled conditions.

---

## 💡 Inspiration

### The Birth of Chaos Monkey (2010)

When Netflix migrated to AWS in 2010, they faced a fundamental problem. Cloud infrastructure was less reliable than their previous data center. Instead of fighting this reality, Netflix embraced it.

Engineers Greg Orzell and Jesse Robbins created Chaos Monkey—a tool that randomly terminated EC2 instances in production. Not staging. Not testing. Production, where real customers watched real movies.

The name came from the image of a monkey loose in a data center, randomly pulling cables and destroying servers. But this wasn't random destruction—it was systematic inoculation against failure.

### The Simian Army

Chaos Monkey evolved into the Simian Army:
- **Chaos Monkey**: Terminates random instances
- **Latency Monkey**: Injects artificial delays in RESTful communications
- **Conformity Monkey**: Finds instances that don't adhere to best practices
- **Doctor Monkey**: Detects unhealthy instances
- **Janitor Monkey**: Ensures cloud environments are clean of clutter
- **Security Monkey**: Finds security vulnerabilities or improper configurations
- **Chaos Gorilla**: Simulates an entire Amazon availability zone outage

### The Evolution to Chaos Engineering

By 2014, Netflix formalized these practices into the discipline of Chaos Engineering. They published the "Principles of Chaos Engineering" which codified the scientific approach:

1. Start by defining "steady state" as some measurable output of a system
2. Hypothesize that this steady state will continue in both the control group and experimental group
3. Introduce variables that reflect real-world events
4. Try to disprove the hypothesis by looking for differences in steady state

This transformed "breaking stuff" into rigorous scientific experimentation.

### Industry Adoption

Today, chaos engineering is practiced by thousands of organizations:
- **Amazon**: Game days simulating region failures
- **Google**: DiRT (Disaster Recovery Testing) exercises
- **Microsoft**: Fault injection testing across Azure services
- **Slack**: Regular chaos exercises to test messaging reliability
- **Capital One**: Chaos engineering for financial services compliance

---

## 🛠️ The Solution

Chaos engineering is the discipline of experimenting on a system to build confidence in its capability to withstand turbulent conditions in production.

### Chaos Engineering Overview

| Component | Purpose | Techniques |
|-----------|---------|------------|
| **Experiment Definition** | What to test | Hypotheses, steady-state metrics, scope |
| **Failure Injection** | How to break | Infrastructure, network, application faults |
| **Observation** | What to measure | Latency, errors, throughput, business metrics |
| **Analysis** | What to learn | Hypothesis validation, unexpected behaviors |
| **Automation** | When to run | Continuous experiments, game days |

### Types of Failure Injection

| Category | Examples | What It Tests |
|----------|----------|---------------|
| **Infrastructure** | Server crash, disk failure, OOM | Auto-scaling, failover, redundancy |
| **Network** | Latency, packet loss, partition | Timeouts, retries, circuit breakers |
| **Application** | Exception injection, slow responses | Error handling, graceful degradation |
| **Resource** | CPU stress, memory exhaustion | Resource limits, backpressure |
| **Dependency** | Service unavailability, slow responses | Fallbacks, caching, isolation |

---

## 🔍 Detailed Explanation

### Building a Chaos Engineering Framework

Let's build a complete chaos engineering framework in Go that supports defining experiments, injecting faults, observing metrics, and analyzing results.

```go
// Filename: chaos/experiment.go
package chaos

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// ExperimentState represents the current state of an experiment
type ExperimentState string

const (
    StateIdle       ExperimentState = "idle"
    StateRunning    ExperimentState = "running"
    StatePaused     ExperimentState = "paused"
    StateCompleted  ExperimentState = "completed"
    StateAborted    ExperimentState = "aborted"
)

// Hypothesis defines what we expect to happen during the experiment
type Hypothesis struct {
    Description     string                 // Human-readable description
    SteadyState     map[string]float64     // Expected metric values
    Tolerance       map[string]float64     // Acceptable deviation percentages
    MaxDuration     time.Duration          // Maximum experiment duration
}

// Experiment represents a chaos engineering experiment
type Experiment struct {
    ID              string
    Name            string
    Description     string
    Hypothesis      Hypothesis
    TargetSelector  TargetSelector
    FaultInjector   FaultInjector
    MetricsCollector MetricsCollector
    AbortConditions []AbortCondition

    state           ExperimentState
    startTime       time.Time
    endTime         time.Time
    results         *ExperimentResults
    mu              sync.RWMutex
    cancelFunc      context.CancelFunc
}

// TargetSelector identifies what to inject faults into
type TargetSelector interface {
    Select(ctx context.Context) ([]Target, error)
}

// Target represents something we can inject faults into
type Target struct {
    ID       string
    Type     string            // "instance", "pod", "service", "network"
    Address  string
    Metadata map[string]string
}

// FaultInjector defines how to inject and revert faults
type FaultInjector interface {
    Name() string
    Inject(ctx context.Context, target Target) error
    Revert(ctx context.Context, target Target) error
    Validate(target Target) error
}

// MetricsCollector gathers system metrics during experiments
type MetricsCollector interface {
    CollectBaseline(ctx context.Context, duration time.Duration) (map[string]float64, error)
    CollectCurrent(ctx context.Context) (map[string]float64, error)
    Stream(ctx context.Context) (<-chan MetricsSample, error)
}

// MetricsSample represents a point-in-time metrics reading
type MetricsSample struct {
    Timestamp time.Time
    Metrics   map[string]float64
}

// AbortCondition defines when to automatically stop an experiment
type AbortCondition interface {
    Name() string
    ShouldAbort(current map[string]float64) (bool, string)
}

// ExperimentResults captures the outcome of an experiment
type ExperimentResults struct {
    ExperimentID     string
    StartTime        time.Time
    EndTime          time.Time
    State            ExperimentState
    BaselineMetrics  map[string]float64
    FinalMetrics     map[string]float64
    MetricsTimeline  []MetricsSample
    HypothesisValid  bool
    Deviations       map[string]float64
    Observations     []Observation
    AbortReason      string
    Errors           []error
}

// Observation records notable events during the experiment
type Observation struct {
    Timestamp   time.Time
    Type        string  // "info", "warning", "error", "anomaly"
    Description string
    Metrics     map[string]float64
}

// NewExperiment creates a new chaos experiment
func NewExperiment(config ExperimentConfig) *Experiment {
    return &Experiment{
        ID:              config.ID,
        Name:            config.Name,
        Description:     config.Description,
        Hypothesis:      config.Hypothesis,
        TargetSelector:  config.TargetSelector,
        FaultInjector:   config.FaultInjector,
        MetricsCollector: config.MetricsCollector,
        AbortConditions: config.AbortConditions,
        state:           StateIdle,
        results:         &ExperimentResults{ExperimentID: config.ID},
    }
}

type ExperimentConfig struct {
    ID               string
    Name             string
    Description      string
    Hypothesis       Hypothesis
    TargetSelector   TargetSelector
    FaultInjector    FaultInjector
    MetricsCollector MetricsCollector
    AbortConditions  []AbortCondition
}

// Run executes the chaos experiment
func (e *Experiment) Run(ctx context.Context) (*ExperimentResults, error) {
    e.mu.Lock()
    if e.state != StateIdle {
        e.mu.Unlock()
        return nil, fmt.Errorf("experiment already running or completed")
    }

    ctx, e.cancelFunc = context.WithTimeout(ctx, e.Hypothesis.MaxDuration)
    e.state = StateRunning
    e.startTime = time.Now()
    e.results.StartTime = e.startTime
    e.mu.Unlock()

    defer func() {
        e.mu.Lock()
        e.endTime = time.Now()
        e.results.EndTime = e.endTime
        e.mu.Unlock()
    }()

    // Phase 1: Collect baseline metrics
    fmt.Printf("[%s] Phase 1: Collecting baseline metrics...\n", e.ID)
    baseline, err := e.MetricsCollector.CollectBaseline(ctx, 30*time.Second)
    if err != nil {
        return e.failExperiment(fmt.Errorf("baseline collection failed: %w", err))
    }
    e.results.BaselineMetrics = baseline
    e.addObservation("info", "Baseline collected", baseline)

    // Phase 2: Select targets
    fmt.Printf("[%s] Phase 2: Selecting targets...\n", e.ID)
    targets, err := e.TargetSelector.Select(ctx)
    if err != nil {
        return e.failExperiment(fmt.Errorf("target selection failed: %w", err))
    }

    if len(targets) == 0 {
        return e.failExperiment(fmt.Errorf("no targets selected"))
    }

    e.addObservation("info", fmt.Sprintf("Selected %d targets", len(targets)), nil)

    // Phase 3: Validate targets
    fmt.Printf("[%s] Phase 3: Validating targets...\n", e.ID)
    for _, target := range targets {
        if err := e.FaultInjector.Validate(target); err != nil {
            return e.failExperiment(fmt.Errorf("target validation failed for %s: %w", target.ID, err))
        }
    }

    // Phase 4: Start metrics streaming
    fmt.Printf("[%s] Phase 4: Starting metrics stream...\n", e.ID)
    metricsStream, err := e.MetricsCollector.Stream(ctx)
    if err != nil {
        return e.failExperiment(fmt.Errorf("metrics streaming failed: %w", err))
    }

    // Background goroutine to collect metrics and check abort conditions
    abortChan := make(chan string, 1)
    go e.monitorMetrics(ctx, metricsStream, abortChan)

    // Phase 5: Inject faults
    fmt.Printf("[%s] Phase 5: Injecting faults using %s...\n", e.ID, e.FaultInjector.Name())
    injectedTargets := make([]Target, 0)

    for _, target := range targets {
        if err := e.FaultInjector.Inject(ctx, target); err != nil {
            e.addObservation("error", fmt.Sprintf("Injection failed for %s: %v", target.ID, err), nil)
            // Revert already injected faults
            e.revertFaults(ctx, injectedTargets)
            return e.failExperiment(fmt.Errorf("fault injection failed: %w", err))
        }
        injectedTargets = append(injectedTargets, target)
        e.addObservation("info", fmt.Sprintf("Fault injected into %s", target.ID), nil)
    }

    // Phase 6: Wait and observe
    fmt.Printf("[%s] Phase 6: Observing system behavior...\n", e.ID)
    select {
    case <-ctx.Done():
        // Experiment completed normally or timed out
        e.addObservation("info", "Observation period completed", nil)
    case reason := <-abortChan:
        // Abort condition triggered
        e.mu.Lock()
        e.state = StateAborted
        e.results.AbortReason = reason
        e.mu.Unlock()
        e.addObservation("warning", fmt.Sprintf("Experiment aborted: %s", reason), nil)
    }

    // Phase 7: Revert faults
    fmt.Printf("[%s] Phase 7: Reverting faults...\n", e.ID)
    e.revertFaults(ctx, injectedTargets)

    // Phase 8: Collect final metrics
    fmt.Printf("[%s] Phase 8: Collecting final metrics...\n", e.ID)
    // Allow system to stabilize
    time.Sleep(10 * time.Second)

    finalMetrics, err := e.MetricsCollector.CollectCurrent(context.Background())
    if err != nil {
        e.addObservation("warning", fmt.Sprintf("Final metrics collection failed: %v", err), nil)
    } else {
        e.results.FinalMetrics = finalMetrics
    }

    // Phase 9: Analyze results
    fmt.Printf("[%s] Phase 9: Analyzing results...\n", e.ID)
    e.analyzeResults()

    e.mu.Lock()
    if e.state != StateAborted {
        e.state = StateCompleted
    }
    e.results.State = e.state
    e.mu.Unlock()

    return e.results, nil
}

// monitorMetrics watches metrics and checks abort conditions
func (e *Experiment) monitorMetrics(ctx context.Context, stream <-chan MetricsSample, abortChan chan<- string) {
    for {
        select {
        case <-ctx.Done():
            return
        case sample, ok := <-stream:
            if !ok {
                return
            }

            e.mu.Lock()
            e.results.MetricsTimeline = append(e.results.MetricsTimeline, sample)
            e.mu.Unlock()

            // Check abort conditions
            for _, condition := range e.AbortConditions {
                if shouldAbort, reason := condition.ShouldAbort(sample.Metrics); shouldAbort {
                    select {
                    case abortChan <- fmt.Sprintf("%s: %s", condition.Name(), reason):
                    default:
                    }
                    return
                }
            }
        }
    }
}

// revertFaults reverts all injected faults
func (e *Experiment) revertFaults(ctx context.Context, targets []Target) {
    for _, target := range targets {
        if err := e.FaultInjector.Revert(ctx, target); err != nil {
            e.addObservation("error", fmt.Sprintf("Revert failed for %s: %v", target.ID, err), nil)
        } else {
            e.addObservation("info", fmt.Sprintf("Fault reverted for %s", target.ID), nil)
        }
    }
}

// analyzeResults compares actual behavior against hypothesis
func (e *Experiment) analyzeResults() {
    e.results.Deviations = make(map[string]float64)
    e.results.HypothesisValid = true

    for metric, expectedValue := range e.Hypothesis.SteadyState {
        tolerance := e.Hypothesis.Tolerance[metric]
        if tolerance == 0 {
            tolerance = 10.0 // Default 10% tolerance
        }

        // Calculate average from timeline
        var sum float64
        var count int
        for _, sample := range e.results.MetricsTimeline {
            if val, ok := sample.Metrics[metric]; ok {
                sum += val
                count++
            }
        }

        if count == 0 {
            continue
        }

        actualValue := sum / float64(count)
        deviation := ((actualValue - expectedValue) / expectedValue) * 100
        e.results.Deviations[metric] = deviation

        if deviation > tolerance || deviation < -tolerance {
            e.results.HypothesisValid = false
            e.addObservation("anomaly",
                fmt.Sprintf("Metric %s deviated %.2f%% (tolerance: %.2f%%)",
                    metric, deviation, tolerance),
                map[string]float64{"expected": expectedValue, "actual": actualValue})
        }
    }
}

func (e *Experiment) failExperiment(err error) (*ExperimentResults, error) {
    e.mu.Lock()
    e.state = StateAborted
    e.results.State = StateAborted
    e.results.Errors = append(e.results.Errors, err)
    e.mu.Unlock()
    return e.results, err
}

func (e *Experiment) addObservation(obsType, description string, metrics map[string]float64) {
    e.mu.Lock()
    defer e.mu.Unlock()
    e.results.Observations = append(e.results.Observations, Observation{
        Timestamp:   time.Now(),
        Type:        obsType,
        Description: description,
        Metrics:     metrics,
    })
}

// Abort stops the experiment immediately
func (e *Experiment) Abort() {
    e.mu.Lock()
    defer e.mu.Unlock()

    if e.cancelFunc != nil {
        e.cancelFunc()
    }
    e.state = StateAborted
    e.results.AbortReason = "manual abort"
}

// State returns the current experiment state
func (e *Experiment) State() ExperimentState {
    e.mu.RLock()
    defer e.mu.RUnlock()
    return e.state
}
```

### Fault Injectors

Now let's implement various fault injectors for different failure scenarios.

```go
// Filename: chaos/injectors.go
package chaos

import (
    "context"
    "fmt"
    "math/rand"
    "net/http"
    "os/exec"
    "strings"
    "sync"
    "time"
)

// LatencyInjector adds artificial latency to network requests
type LatencyInjector struct {
    MinLatency  time.Duration
    MaxLatency  time.Duration
    Jitter      time.Duration

    // Internal state
    activeRules map[string]string // target -> tc rule ID
    mu          sync.Mutex
}

func NewLatencyInjector(min, max, jitter time.Duration) *LatencyInjector {
    return &LatencyInjector{
        MinLatency:  min,
        MaxLatency:  max,
        Jitter:      jitter,
        activeRules: make(map[string]string),
    }
}

func (l *LatencyInjector) Name() string {
    return fmt.Sprintf("LatencyInjector[%v-%v±%v]", l.MinLatency, l.MaxLatency, l.Jitter)
}

func (l *LatencyInjector) Validate(target Target) error {
    if target.Type != "network" && target.Type != "service" {
        return fmt.Errorf("LatencyInjector requires network or service target, got %s", target.Type)
    }
    return nil
}

func (l *LatencyInjector) Inject(ctx context.Context, target Target) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    // Calculate latency parameters
    avgLatency := (l.MinLatency + l.MaxLatency) / 2

    // Using tc (traffic control) to inject latency
    // This is a simplified example - production implementations would use more sophisticated approaches
    iface := target.Metadata["interface"]
    if iface == "" {
        iface = "eth0"
    }

    ruleID := fmt.Sprintf("chaos-%s-%d", target.ID, time.Now().UnixNano())

    // tc qdisc add dev eth0 root netem delay 100ms 20ms distribution normal
    cmd := exec.CommandContext(ctx, "tc", "qdisc", "add", "dev", iface,
        "root", "handle", "1:", "netem", "delay",
        fmt.Sprintf("%dms", avgLatency.Milliseconds()),
        fmt.Sprintf("%dms", l.Jitter.Milliseconds()),
        "distribution", "normal")

    if output, err := cmd.CombinedOutput(); err != nil {
        return fmt.Errorf("failed to inject latency: %w, output: %s", err, string(output))
    }

    l.activeRules[target.ID] = ruleID
    return nil
}

func (l *LatencyInjector) Revert(ctx context.Context, target Target) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    iface := target.Metadata["interface"]
    if iface == "" {
        iface = "eth0"
    }

    cmd := exec.CommandContext(ctx, "tc", "qdisc", "del", "dev", iface, "root")
    if output, err := cmd.CombinedOutput(); err != nil {
        return fmt.Errorf("failed to revert latency: %w, output: %s", err, string(output))
    }

    delete(l.activeRules, target.ID)
    return nil
}

// PacketLossInjector drops network packets randomly
type PacketLossInjector struct {
    LossPercentage float64 // 0-100
    Correlation    float64 // 0-100, correlation with previous packet

    activeRules map[string]bool
    mu          sync.Mutex
}

func NewPacketLossInjector(lossPercent, correlation float64) *PacketLossInjector {
    return &PacketLossInjector{
        LossPercentage: lossPercent,
        Correlation:    correlation,
        activeRules:    make(map[string]bool),
    }
}

func (p *PacketLossInjector) Name() string {
    return fmt.Sprintf("PacketLossInjector[%.1f%%]", p.LossPercentage)
}

func (p *PacketLossInjector) Validate(target Target) error {
    if target.Type != "network" {
        return fmt.Errorf("PacketLossInjector requires network target")
    }
    return nil
}

func (p *PacketLossInjector) Inject(ctx context.Context, target Target) error {
    p.mu.Lock()
    defer p.mu.Unlock()

    iface := target.Metadata["interface"]
    if iface == "" {
        iface = "eth0"
    }

    // tc qdisc add dev eth0 root netem loss 5% 25%
    cmd := exec.CommandContext(ctx, "tc", "qdisc", "add", "dev", iface,
        "root", "netem", "loss",
        fmt.Sprintf("%.1f%%", p.LossPercentage),
        fmt.Sprintf("%.1f%%", p.Correlation))

    if output, err := cmd.CombinedOutput(); err != nil {
        return fmt.Errorf("failed to inject packet loss: %w, output: %s", err, string(output))
    }

    p.activeRules[target.ID] = true
    return nil
}

func (p *PacketLossInjector) Revert(ctx context.Context, target Target) error {
    p.mu.Lock()
    defer p.mu.Unlock()

    iface := target.Metadata["interface"]
    if iface == "" {
        iface = "eth0"
    }

    cmd := exec.CommandContext(ctx, "tc", "qdisc", "del", "dev", iface, "root")
    cmd.CombinedOutput()

    delete(p.activeRules, target.ID)
    return nil
}

// ProcessKiller terminates processes/instances
type ProcessKiller struct {
    GracePeriod time.Duration // Time to allow graceful shutdown
    Signal      string        // SIGTERM, SIGKILL, etc.

    killedTargets map[string]time.Time
    mu            sync.Mutex
}

func NewProcessKiller(gracePeriod time.Duration, signal string) *ProcessKiller {
    return &ProcessKiller{
        GracePeriod:   gracePeriod,
        Signal:        signal,
        killedTargets: make(map[string]time.Time),
    }
}

func (p *ProcessKiller) Name() string {
    return fmt.Sprintf("ProcessKiller[%s]", p.Signal)
}

func (p *ProcessKiller) Validate(target Target) error {
    if target.Type != "instance" && target.Type != "pod" && target.Type != "process" {
        return fmt.Errorf("ProcessKiller requires instance, pod, or process target")
    }
    return nil
}

func (p *ProcessKiller) Inject(ctx context.Context, target Target) error {
    p.mu.Lock()
    defer p.mu.Unlock()

    var cmd *exec.Cmd

    switch target.Type {
    case "pod":
        // Kubernetes pod
        namespace := target.Metadata["namespace"]
        if namespace == "" {
            namespace = "default"
        }
        cmd = exec.CommandContext(ctx, "kubectl", "delete", "pod", target.ID,
            "-n", namespace, "--grace-period", fmt.Sprintf("%d", int(p.GracePeriod.Seconds())))

    case "instance":
        // Cloud instance (AWS example)
        cmd = exec.CommandContext(ctx, "aws", "ec2", "terminate-instances",
            "--instance-ids", target.ID)

    case "process":
        // Local process
        signal := "TERM"
        if p.Signal != "" {
            signal = strings.TrimPrefix(p.Signal, "SIG")
        }
        cmd = exec.CommandContext(ctx, "kill", fmt.Sprintf("-%s", signal), target.ID)
    }

    if output, err := cmd.CombinedOutput(); err != nil {
        return fmt.Errorf("failed to kill target: %w, output: %s", err, string(output))
    }

    p.killedTargets[target.ID] = time.Now()
    return nil
}

func (p *ProcessKiller) Revert(ctx context.Context, target Target) error {
    // For process killer, revert means waiting for auto-recovery
    // The system's orchestration should restart the process
    p.mu.Lock()
    delete(p.killedTargets, target.ID)
    p.mu.Unlock()
    return nil
}

// CPUStressor consumes CPU resources
type CPUStressor struct {
    TargetPercent int           // Target CPU utilization (0-100)
    Duration      time.Duration // How long to stress
    NumCores      int           // Number of cores to stress

    stopChannels map[string]chan struct{}
    mu           sync.Mutex
}

func NewCPUStressor(targetPercent int, cores int) *CPUStressor {
    return &CPUStressor{
        TargetPercent: targetPercent,
        NumCores:      cores,
        stopChannels:  make(map[string]chan struct{}),
    }
}

func (c *CPUStressor) Name() string {
    return fmt.Sprintf("CPUStressor[%d%%×%d cores]", c.TargetPercent, c.NumCores)
}

func (c *CPUStressor) Validate(target Target) error {
    return nil // CPU stressor works on any target with compute
}

func (c *CPUStressor) Inject(ctx context.Context, target Target) error {
    c.mu.Lock()
    defer c.mu.Unlock()

    stopChan := make(chan struct{})
    c.stopChannels[target.ID] = stopChan

    // Start CPU-intensive goroutines
    for i := 0; i < c.NumCores; i++ {
        go func() {
            for {
                select {
                case <-stopChan:
                    return
                case <-ctx.Done():
                    return
                default:
                    // Busy work
                    start := time.Now()
                    workDuration := time.Duration(c.TargetPercent) * time.Millisecond / 100
                    for time.Since(start) < workDuration {
                        _ = rand.Float64() * rand.Float64()
                    }
                    // Sleep for remainder of 10ms cycle
                    sleepDuration := 10*time.Millisecond - workDuration
                    if sleepDuration > 0 {
                        time.Sleep(sleepDuration)
                    }
                }
            }
        }()
    }

    return nil
}

func (c *CPUStressor) Revert(ctx context.Context, target Target) error {
    c.mu.Lock()
    defer c.mu.Unlock()

    if stopChan, exists := c.stopChannels[target.ID]; exists {
        close(stopChan)
        delete(c.stopChannels, target.ID)
    }

    return nil
}

// MemoryStressor consumes memory
type MemoryStressor struct {
    TargetMB   int // Target memory to consume
    GrowthRate int // MB per second

    allocations map[string][][]byte
    stopChannels map[string]chan struct{}
    mu          sync.Mutex
}

func NewMemoryStressor(targetMB, growthRate int) *MemoryStressor {
    return &MemoryStressor{
        TargetMB:     targetMB,
        GrowthRate:   growthRate,
        allocations:  make(map[string][][]byte),
        stopChannels: make(map[string]chan struct{}),
    }
}

func (m *MemoryStressor) Name() string {
    return fmt.Sprintf("MemoryStressor[%dMB]", m.TargetMB)
}

func (m *MemoryStressor) Validate(target Target) error {
    return nil
}

func (m *MemoryStressor) Inject(ctx context.Context, target Target) error {
    m.mu.Lock()
    defer m.mu.Unlock()

    stopChan := make(chan struct{})
    m.stopChannels[target.ID] = stopChan
    m.allocations[target.ID] = make([][]byte, 0)

    go func() {
        allocated := 0
        ticker := time.NewTicker(time.Second)
        defer ticker.Stop()

        for {
            select {
            case <-stopChan:
                return
            case <-ctx.Done():
                return
            case <-ticker.C:
                if allocated >= m.TargetMB {
                    continue
                }

                toAllocate := m.GrowthRate
                if allocated+toAllocate > m.TargetMB {
                    toAllocate = m.TargetMB - allocated
                }

                // Allocate memory in 1MB chunks
                for i := 0; i < toAllocate; i++ {
                    chunk := make([]byte, 1024*1024) // 1MB
                    // Touch the memory to ensure it's actually allocated
                    for j := 0; j < len(chunk); j += 4096 {
                        chunk[j] = byte(j)
                    }
                    m.mu.Lock()
                    m.allocations[target.ID] = append(m.allocations[target.ID], chunk)
                    m.mu.Unlock()
                }
                allocated += toAllocate
            }
        }
    }()

    return nil
}

func (m *MemoryStressor) Revert(ctx context.Context, target Target) error {
    m.mu.Lock()
    defer m.mu.Unlock()

    if stopChan, exists := m.stopChannels[target.ID]; exists {
        close(stopChan)
        delete(m.stopChannels, target.ID)
    }

    // Clear allocations to allow GC
    delete(m.allocations, target.ID)

    return nil
}

// HTTPFaultInjector injects faults at the HTTP layer
type HTTPFaultInjector struct {
    FaultType      string  // "error", "timeout", "corrupt"
    FaultRate      float64 // 0-1, probability of fault
    ErrorCode      int     // HTTP error code for "error" type
    TimeoutSeconds int     // Timeout duration for "timeout" type

    originalHandler http.Handler
    faultedServers  map[string]bool
    mu              sync.Mutex
}

func NewHTTPFaultInjector(faultType string, faultRate float64) *HTTPFaultInjector {
    return &HTTPFaultInjector{
        FaultType:      faultType,
        FaultRate:      faultRate,
        ErrorCode:      500,
        TimeoutSeconds: 30,
        faultedServers: make(map[string]bool),
    }
}

func (h *HTTPFaultInjector) Name() string {
    return fmt.Sprintf("HTTPFaultInjector[%s@%.0f%%]", h.FaultType, h.FaultRate*100)
}

func (h *HTTPFaultInjector) Validate(target Target) error {
    if target.Type != "service" && target.Type != "endpoint" {
        return fmt.Errorf("HTTPFaultInjector requires service or endpoint target")
    }
    return nil
}

func (h *HTTPFaultInjector) Inject(ctx context.Context, target Target) error {
    h.mu.Lock()
    defer h.mu.Unlock()

    // In a real implementation, this would configure a sidecar proxy
    // or service mesh to inject faults
    h.faultedServers[target.ID] = true

    return nil
}

func (h *HTTPFaultInjector) Revert(ctx context.Context, target Target) error {
    h.mu.Lock()
    defer h.mu.Unlock()

    delete(h.faultedServers, target.ID)
    return nil
}

// Middleware returns an HTTP middleware that injects faults
func (h *HTTPFaultInjector) Middleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        // Check if fault should be injected
        if rand.Float64() < h.FaultRate {
            switch h.FaultType {
            case "error":
                http.Error(w, "Chaos: Injected Error", h.ErrorCode)
                return
            case "timeout":
                time.Sleep(time.Duration(h.TimeoutSeconds) * time.Second)
                http.Error(w, "Chaos: Timeout", http.StatusGatewayTimeout)
                return
            case "corrupt":
                w.Header().Set("Content-Type", "application/json")
                w.WriteHeader(http.StatusOK)
                w.Write([]byte(`{"chaos": "corrupted_response", "data": null`)) // Invalid JSON
                return
            }
        }

        next.ServeHTTP(w, r)
    })
}
```

### Target Selectors

Let's implement target selectors for different environments.

```go
// Filename: chaos/selectors.go
package chaos

import (
    "context"
    "encoding/json"
    "fmt"
    "math/rand"
    "os/exec"
    "strings"
)

// KubernetesSelector selects pods in a Kubernetes cluster
type KubernetesSelector struct {
    Namespace     string
    LabelSelector string
    MaxTargets    int
    Mode          string // "random", "all", "oldest", "newest"
}

func NewKubernetesSelector(namespace, labelSelector string, maxTargets int) *KubernetesSelector {
    return &KubernetesSelector{
        Namespace:     namespace,
        LabelSelector: labelSelector,
        MaxTargets:    maxTargets,
        Mode:          "random",
    }
}

func (k *KubernetesSelector) Select(ctx context.Context) ([]Target, error) {
    // Get pods using kubectl
    args := []string{"get", "pods", "-o", "json"}

    if k.Namespace != "" {
        args = append(args, "-n", k.Namespace)
    } else {
        args = append(args, "-A")
    }

    if k.LabelSelector != "" {
        args = append(args, "-l", k.LabelSelector)
    }

    cmd := exec.CommandContext(ctx, "kubectl", args...)
    output, err := cmd.Output()
    if err != nil {
        return nil, fmt.Errorf("kubectl failed: %w", err)
    }

    var podList struct {
        Items []struct {
            Metadata struct {
                Name      string            `json:"name"`
                Namespace string            `json:"namespace"`
                Labels    map[string]string `json:"labels"`
            } `json:"metadata"`
            Status struct {
                PodIP string `json:"podIP"`
                Phase string `json:"phase"`
            } `json:"status"`
        } `json:"items"`
    }

    if err := json.Unmarshal(output, &podList); err != nil {
        return nil, fmt.Errorf("failed to parse pod list: %w", err)
    }

    // Filter to running pods
    var targets []Target
    for _, pod := range podList.Items {
        if pod.Status.Phase != "Running" {
            continue
        }

        targets = append(targets, Target{
            ID:      pod.Metadata.Name,
            Type:    "pod",
            Address: pod.Status.PodIP,
            Metadata: map[string]string{
                "namespace": pod.Metadata.Namespace,
            },
        })
    }

    // Apply selection mode
    switch k.Mode {
    case "random":
        rand.Shuffle(len(targets), func(i, j int) {
            targets[i], targets[j] = targets[j], targets[i]
        })
    case "oldest":
        // Already sorted by creation time by kubectl
    case "newest":
        // Reverse the order
        for i, j := 0, len(targets)-1; i < j; i, j = i+1, j-1 {
            targets[i], targets[j] = targets[j], targets[i]
        }
    }

    // Limit to max targets
    if k.MaxTargets > 0 && len(targets) > k.MaxTargets {
        targets = targets[:k.MaxTargets]
    }

    return targets, nil
}

// PercentageSelector wraps another selector and selects a percentage
type PercentageSelector struct {
    Inner      TargetSelector
    Percentage float64 // 0-100
    MinTargets int
}

func NewPercentageSelector(inner TargetSelector, percentage float64) *PercentageSelector {
    return &PercentageSelector{
        Inner:      inner,
        Percentage: percentage,
        MinTargets: 1,
    }
}

func (p *PercentageSelector) Select(ctx context.Context) ([]Target, error) {
    allTargets, err := p.Inner.Select(ctx)
    if err != nil {
        return nil, err
    }

    // Calculate how many to select
    numToSelect := int(float64(len(allTargets)) * p.Percentage / 100)
    if numToSelect < p.MinTargets {
        numToSelect = p.MinTargets
    }
    if numToSelect > len(allTargets) {
        numToSelect = len(allTargets)
    }

    // Shuffle and take first N
    rand.Shuffle(len(allTargets), func(i, j int) {
        allTargets[i], allTargets[j] = allTargets[j], allTargets[i]
    })

    return allTargets[:numToSelect], nil
}

// ServiceSelector selects instances of a specific service
type ServiceSelector struct {
    ServiceName   string
    InstanceCount int
    Source        string // "consul", "kubernetes", "eureka"
}

func NewServiceSelector(serviceName string, count int, source string) *ServiceSelector {
    return &ServiceSelector{
        ServiceName:   serviceName,
        InstanceCount: count,
        Source:        source,
    }
}

func (s *ServiceSelector) Select(ctx context.Context) ([]Target, error) {
    switch s.Source {
    case "kubernetes":
        return s.selectFromKubernetes(ctx)
    case "consul":
        return s.selectFromConsul(ctx)
    default:
        return nil, fmt.Errorf("unknown source: %s", s.Source)
    }
}

func (s *ServiceSelector) selectFromKubernetes(ctx context.Context) ([]Target, error) {
    selector := NewKubernetesSelector("", fmt.Sprintf("app=%s", s.ServiceName), s.InstanceCount)
    return selector.Select(ctx)
}

func (s *ServiceSelector) selectFromConsul(ctx context.Context) ([]Target, error) {
    // Query Consul for service instances
    cmd := exec.CommandContext(ctx, "curl", "-s",
        fmt.Sprintf("http://localhost:8500/v1/health/service/%s?passing=true", s.ServiceName))

    output, err := cmd.Output()
    if err != nil {
        return nil, fmt.Errorf("consul query failed: %w", err)
    }

    var services []struct {
        Service struct {
            ID      string `json:"ID"`
            Address string `json:"Address"`
            Port    int    `json:"Port"`
        } `json:"Service"`
        Node struct {
            Address string `json:"Address"`
        } `json:"Node"`
    }

    if err := json.Unmarshal(output, &services); err != nil {
        return nil, fmt.Errorf("failed to parse consul response: %w", err)
    }

    var targets []Target
    for _, svc := range services {
        addr := svc.Service.Address
        if addr == "" {
            addr = svc.Node.Address
        }

        targets = append(targets, Target{
            ID:      svc.Service.ID,
            Type:    "service",
            Address: fmt.Sprintf("%s:%d", addr, svc.Service.Port),
            Metadata: map[string]string{
                "service": s.ServiceName,
            },
        })
    }

    // Randomly select up to InstanceCount
    rand.Shuffle(len(targets), func(i, j int) {
        targets[i], targets[j] = targets[j], targets[i]
    })

    if s.InstanceCount > 0 && len(targets) > s.InstanceCount {
        targets = targets[:s.InstanceCount]
    }

    return targets, nil
}

// NetworkSegmentSelector selects network segments for partition testing
type NetworkSegmentSelector struct {
    Segments []string // CIDR ranges or interface names
}

func NewNetworkSegmentSelector(segments []string) *NetworkSegmentSelector {
    return &NetworkSegmentSelector{Segments: segments}
}

func (n *NetworkSegmentSelector) Select(ctx context.Context) ([]Target, error) {
    var targets []Target

    for _, segment := range n.Segments {
        targets = append(targets, Target{
            ID:      segment,
            Type:    "network",
            Address: segment,
            Metadata: map[string]string{
                "interface": extractInterface(segment),
            },
        })
    }

    return targets, nil
}

func extractInterface(segment string) string {
    if strings.Contains(segment, "/") {
        return "eth0" // CIDR notation, use default interface
    }
    return segment // Assume it's an interface name
}
```

### Abort Conditions

Let's implement abort conditions that automatically stop experiments when thresholds are exceeded.

```go
// Filename: chaos/abort.go
package chaos

import (
    "fmt"
)

// ThresholdAbortCondition aborts when a metric exceeds a threshold
type ThresholdAbortCondition struct {
    MetricName  string
    MaxValue    float64
    MinValue    float64
    CheckMin    bool
}

func NewMaxThresholdAbort(metric string, max float64) *ThresholdAbortCondition {
    return &ThresholdAbortCondition{
        MetricName: metric,
        MaxValue:   max,
    }
}

func NewMinThresholdAbort(metric string, min float64) *ThresholdAbortCondition {
    return &ThresholdAbortCondition{
        MetricName: metric,
        MinValue:   min,
        CheckMin:   true,
    }
}

func (t *ThresholdAbortCondition) Name() string {
    if t.CheckMin {
        return fmt.Sprintf("MinThreshold(%s<%.2f)", t.MetricName, t.MinValue)
    }
    return fmt.Sprintf("MaxThreshold(%s>%.2f)", t.MetricName, t.MaxValue)
}

func (t *ThresholdAbortCondition) ShouldAbort(current map[string]float64) (bool, string) {
    value, exists := current[t.MetricName]
    if !exists {
        return false, ""
    }

    if t.CheckMin && value < t.MinValue {
        return true, fmt.Sprintf("%s dropped to %.2f (min: %.2f)", t.MetricName, value, t.MinValue)
    }

    if !t.CheckMin && value > t.MaxValue {
        return true, fmt.Sprintf("%s exceeded %.2f (max: %.2f)", t.MetricName, value, t.MaxValue)
    }

    return false, ""
}

// RateOfChangeAbortCondition aborts when a metric changes too quickly
type RateOfChangeAbortCondition struct {
    MetricName       string
    MaxChangePercent float64
    WindowSeconds    int
    previousValues   []float64
}

func NewRateOfChangeAbort(metric string, maxChange float64, windowSec int) *RateOfChangeAbortCondition {
    return &RateOfChangeAbortCondition{
        MetricName:       metric,
        MaxChangePercent: maxChange,
        WindowSeconds:    windowSec,
        previousValues:   make([]float64, 0, windowSec),
    }
}

func (r *RateOfChangeAbortCondition) Name() string {
    return fmt.Sprintf("RateOfChange(%s>%.1f%%/%ds)", r.MetricName, r.MaxChangePercent, r.WindowSeconds)
}

func (r *RateOfChangeAbortCondition) ShouldAbort(current map[string]float64) (bool, string) {
    value, exists := current[r.MetricName]
    if !exists {
        return false, ""
    }

    r.previousValues = append(r.previousValues, value)
    if len(r.previousValues) > r.WindowSeconds {
        r.previousValues = r.previousValues[1:]
    }

    if len(r.previousValues) < 2 {
        return false, ""
    }

    oldest := r.previousValues[0]
    if oldest == 0 {
        return false, ""
    }

    changePercent := ((value - oldest) / oldest) * 100

    if changePercent > r.MaxChangePercent || changePercent < -r.MaxChangePercent {
        return true, fmt.Sprintf("%s changed %.1f%% in %ds (max: %.1f%%)",
            r.MetricName, changePercent, r.WindowSeconds, r.MaxChangePercent)
    }

    return false, ""
}

// CompositeAbortCondition combines multiple conditions with AND/OR logic
type CompositeAbortCondition struct {
    Conditions []AbortCondition
    RequireAll bool // true = AND, false = OR
}

func NewAnyAbort(conditions ...AbortCondition) *CompositeAbortCondition {
    return &CompositeAbortCondition{
        Conditions: conditions,
        RequireAll: false,
    }
}

func NewAllAbort(conditions ...AbortCondition) *CompositeAbortCondition {
    return &CompositeAbortCondition{
        Conditions: conditions,
        RequireAll: true,
    }
}

func (c *CompositeAbortCondition) Name() string {
    operator := "ANY"
    if c.RequireAll {
        operator = "ALL"
    }
    return fmt.Sprintf("Composite(%s)", operator)
}

func (c *CompositeAbortCondition) ShouldAbort(current map[string]float64) (bool, string) {
    var reasons []string
    triggered := 0

    for _, condition := range c.Conditions {
        if shouldAbort, reason := condition.ShouldAbort(current); shouldAbort {
            triggered++
            reasons = append(reasons, reason)
        }
    }

    if c.RequireAll {
        if triggered == len(c.Conditions) {
            return true, fmt.Sprintf("All conditions triggered: %v", reasons)
        }
    } else {
        if triggered > 0 {
            return true, reasons[0]
        }
    }

    return false, ""
}

// ErrorBudgetAbortCondition aborts when error budget is exhausted
type ErrorBudgetAbortCondition struct {
    ErrorMetric       string
    TotalMetric       string
    BudgetPercent     float64 // Allowed error percentage
    accumulatedErrors float64
    accumulatedTotal  float64
}

func NewErrorBudgetAbort(errorMetric, totalMetric string, budgetPercent float64) *ErrorBudgetAbortCondition {
    return &ErrorBudgetAbortCondition{
        ErrorMetric:   errorMetric,
        TotalMetric:   totalMetric,
        BudgetPercent: budgetPercent,
    }
}

func (e *ErrorBudgetAbortCondition) Name() string {
    return fmt.Sprintf("ErrorBudget(%.2f%%)", e.BudgetPercent)
}

func (e *ErrorBudgetAbortCondition) ShouldAbort(current map[string]float64) (bool, string) {
    errors, hasErrors := current[e.ErrorMetric]
    total, hasTotal := current[e.TotalMetric]

    if !hasErrors || !hasTotal || total == 0 {
        return false, ""
    }

    e.accumulatedErrors += errors
    e.accumulatedTotal += total

    errorRate := (e.accumulatedErrors / e.accumulatedTotal) * 100

    if errorRate > e.BudgetPercent {
        return true, fmt.Sprintf("Error budget exhausted: %.2f%% (budget: %.2f%%)",
            errorRate, e.BudgetPercent)
    }

    return false, ""
}
```

### Metrics Collector

Now let's implement a metrics collector that integrates with Prometheus.

```go
// Filename: chaos/metrics.go
package chaos

import (
    "context"
    "encoding/json"
    "fmt"
    "net/http"
    "net/url"
    "time"
)

// PrometheusCollector collects metrics from Prometheus
type PrometheusCollector struct {
    PrometheusURL string
    Queries       map[string]string // metric name -> PromQL query
    client        *http.Client
}

func NewPrometheusCollector(promURL string, queries map[string]string) *PrometheusCollector {
    return &PrometheusCollector{
        PrometheusURL: promURL,
        Queries:       queries,
        client: &http.Client{
            Timeout: 10 * time.Second,
        },
    }
}

func (p *PrometheusCollector) CollectBaseline(ctx context.Context, duration time.Duration) (map[string]float64, error) {
    // Collect samples over the baseline period
    samples := make([]map[string]float64, 0)
    ticker := time.NewTicker(time.Second)
    defer ticker.Stop()

    endTime := time.Now().Add(duration)

    for time.Now().Before(endTime) {
        select {
        case <-ctx.Done():
            return nil, ctx.Err()
        case <-ticker.C:
            sample, err := p.CollectCurrent(ctx)
            if err != nil {
                continue // Skip failed samples
            }
            samples = append(samples, sample)
        }
    }

    if len(samples) == 0 {
        return nil, fmt.Errorf("no baseline samples collected")
    }

    // Calculate averages
    result := make(map[string]float64)
    counts := make(map[string]int)

    for _, sample := range samples {
        for metric, value := range sample {
            result[metric] += value
            counts[metric]++
        }
    }

    for metric := range result {
        result[metric] /= float64(counts[metric])
    }

    return result, nil
}

func (p *PrometheusCollector) CollectCurrent(ctx context.Context) (map[string]float64, error) {
    result := make(map[string]float64)

    for name, query := range p.Queries {
        value, err := p.queryPrometheus(ctx, query)
        if err != nil {
            continue // Skip failed queries
        }
        result[name] = value
    }

    return result, nil
}

func (p *PrometheusCollector) queryPrometheus(ctx context.Context, query string) (float64, error) {
    u, _ := url.Parse(p.PrometheusURL)
    u.Path = "/api/v1/query"
    q := u.Query()
    q.Set("query", query)
    u.RawQuery = q.Encode()

    req, err := http.NewRequestWithContext(ctx, "GET", u.String(), nil)
    if err != nil {
        return 0, err
    }

    resp, err := p.client.Do(req)
    if err != nil {
        return 0, err
    }
    defer resp.Body.Close()

    var promResp struct {
        Status string `json:"status"`
        Data   struct {
            ResultType string `json:"resultType"`
            Result     []struct {
                Value []interface{} `json:"value"`
            } `json:"result"`
        } `json:"data"`
    }

    if err := json.NewDecoder(resp.Body).Decode(&promResp); err != nil {
        return 0, err
    }

    if promResp.Status != "success" || len(promResp.Data.Result) == 0 {
        return 0, fmt.Errorf("no data")
    }

    // Value is [timestamp, value]
    valueStr, ok := promResp.Data.Result[0].Value[1].(string)
    if !ok {
        return 0, fmt.Errorf("invalid value format")
    }

    var value float64
    fmt.Sscanf(valueStr, "%f", &value)
    return value, nil
}

func (p *PrometheusCollector) Stream(ctx context.Context) (<-chan MetricsSample, error) {
    ch := make(chan MetricsSample, 100)

    go func() {
        defer close(ch)
        ticker := time.NewTicker(time.Second)
        defer ticker.Stop()

        for {
            select {
            case <-ctx.Done():
                return
            case <-ticker.C:
                metrics, err := p.CollectCurrent(ctx)
                if err != nil {
                    continue
                }

                sample := MetricsSample{
                    Timestamp: time.Now(),
                    Metrics:   metrics,
                }

                select {
                case ch <- sample:
                default:
                    // Drop sample if channel full
                }
            }
        }
    }()

    return ch, nil
}
```

### Experiment Scheduler

Let's create a scheduler for running experiments automatically.

```go
// Filename: chaos/scheduler.go
package chaos

import (
    "context"
    "fmt"
    "math/rand"
    "sync"
    "time"
)

// Scheduler manages automated chaos experiments
type Scheduler struct {
    experiments  map[string]*ScheduledExperiment
    results      chan *ExperimentResults
    running      bool
    mu           sync.RWMutex
    cancelFunc   context.CancelFunc
}

// ScheduledExperiment wraps an experiment with scheduling metadata
type ScheduledExperiment struct {
    Experiment      *Experiment
    Schedule        Schedule
    Enabled         bool
    LastRun         time.Time
    NextRun         time.Time
    ConsecutiveFails int
    MaxConsecutiveFails int
}

// Schedule defines when experiments run
type Schedule interface {
    NextRun(from time.Time) time.Time
    Description() string
}

// PeriodicSchedule runs at fixed intervals
type PeriodicSchedule struct {
    Interval time.Duration
    Jitter   time.Duration // Random jitter to add/subtract
}

func (p *PeriodicSchedule) NextRun(from time.Time) time.Time {
    jitter := time.Duration(0)
    if p.Jitter > 0 {
        jitter = time.Duration(rand.Int63n(int64(p.Jitter)*2) - int64(p.Jitter))
    }
    return from.Add(p.Interval + jitter)
}

func (p *PeriodicSchedule) Description() string {
    return fmt.Sprintf("every %v (±%v)", p.Interval, p.Jitter)
}

// CronSchedule runs on a cron-like schedule
type CronSchedule struct {
    Hours    []int // Hours of day (0-23)
    Weekdays []int // Days of week (0-6, 0=Sunday)
}

func (c *CronSchedule) NextRun(from time.Time) time.Time {
    next := from.Add(time.Minute)

    for i := 0; i < 7*24*60; i++ { // Search up to a week
        hour := next.Hour()
        weekday := int(next.Weekday())

        hourOK := len(c.Hours) == 0 || contains(c.Hours, hour)
        weekdayOK := len(c.Weekdays) == 0 || contains(c.Weekdays, weekday)

        if hourOK && weekdayOK {
            return next
        }

        next = next.Add(time.Hour)
    }

    return from.Add(24 * time.Hour)
}

func (c *CronSchedule) Description() string {
    return fmt.Sprintf("at hours %v on days %v", c.Hours, c.Weekdays)
}

func contains(slice []int, val int) bool {
    for _, v := range slice {
        if v == val {
            return true
        }
    }
    return false
}

// BusinessHoursSchedule only runs during business hours
type BusinessHoursSchedule struct {
    StartHour int           // 9 = 9 AM
    EndHour   int           // 17 = 5 PM
    Timezone  *time.Location
    Interval  time.Duration
}

func (b *BusinessHoursSchedule) NextRun(from time.Time) time.Time {
    if b.Timezone == nil {
        b.Timezone = time.UTC
    }

    next := from.In(b.Timezone).Add(b.Interval)

    for i := 0; i < 7*24; i++ { // Search up to a week
        hour := next.Hour()
        weekday := next.Weekday()

        // Skip weekends
        if weekday == time.Saturday || weekday == time.Sunday {
            next = next.Add(24 * time.Hour)
            continue
        }

        // Check business hours
        if hour >= b.StartHour && hour < b.EndHour {
            return next
        }

        // Jump to next business day start
        if hour >= b.EndHour {
            next = time.Date(next.Year(), next.Month(), next.Day()+1,
                b.StartHour, 0, 0, 0, b.Timezone)
        } else {
            next = time.Date(next.Year(), next.Month(), next.Day(),
                b.StartHour, 0, 0, 0, b.Timezone)
        }
    }

    return from.Add(24 * time.Hour)
}

func (b *BusinessHoursSchedule) Description() string {
    return fmt.Sprintf("every %v during %d:00-%d:00", b.Interval, b.StartHour, b.EndHour)
}

// NewScheduler creates a new experiment scheduler
func NewScheduler() *Scheduler {
    return &Scheduler{
        experiments: make(map[string]*ScheduledExperiment),
        results:     make(chan *ExperimentResults, 100),
    }
}

// Register adds an experiment to the scheduler
func (s *Scheduler) Register(exp *Experiment, schedule Schedule) {
    s.mu.Lock()
    defer s.mu.Unlock()

    s.experiments[exp.ID] = &ScheduledExperiment{
        Experiment:          exp,
        Schedule:            schedule,
        Enabled:             true,
        NextRun:             schedule.NextRun(time.Now()),
        MaxConsecutiveFails: 3,
    }
}

// Start begins the scheduler
func (s *Scheduler) Start(ctx context.Context) {
    s.mu.Lock()
    if s.running {
        s.mu.Unlock()
        return
    }

    ctx, s.cancelFunc = context.WithCancel(ctx)
    s.running = true
    s.mu.Unlock()

    go s.runLoop(ctx)
}

// Stop halts the scheduler
func (s *Scheduler) Stop() {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.cancelFunc != nil {
        s.cancelFunc()
    }
    s.running = false
}

// Results returns a channel of experiment results
func (s *Scheduler) Results() <-chan *ExperimentResults {
    return s.results
}

func (s *Scheduler) runLoop(ctx context.Context) {
    ticker := time.NewTicker(time.Minute)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            s.checkAndRunExperiments(ctx)
        }
    }
}

func (s *Scheduler) checkAndRunExperiments(ctx context.Context) {
    s.mu.RLock()
    experiments := make([]*ScheduledExperiment, 0)
    for _, exp := range s.experiments {
        experiments = append(experiments, exp)
    }
    s.mu.RUnlock()

    now := time.Now()

    for _, scheduled := range experiments {
        if !scheduled.Enabled {
            continue
        }

        if now.Before(scheduled.NextRun) {
            continue
        }

        // Check if too many consecutive failures
        if scheduled.ConsecutiveFails >= scheduled.MaxConsecutiveFails {
            fmt.Printf("[Scheduler] Experiment %s disabled due to %d consecutive failures\n",
                scheduled.Experiment.ID, scheduled.ConsecutiveFails)
            scheduled.Enabled = false
            continue
        }

        // Run the experiment
        go s.runExperiment(ctx, scheduled)
    }
}

func (s *Scheduler) runExperiment(ctx context.Context, scheduled *ScheduledExperiment) {
    fmt.Printf("[Scheduler] Running experiment: %s\n", scheduled.Experiment.ID)

    // Create a fresh experiment instance with the same config
    freshExp := NewExperiment(ExperimentConfig{
        ID:               scheduled.Experiment.ID,
        Name:             scheduled.Experiment.Name,
        Description:      scheduled.Experiment.Description,
        Hypothesis:       scheduled.Experiment.Hypothesis,
        TargetSelector:   scheduled.Experiment.TargetSelector,
        FaultInjector:    scheduled.Experiment.FaultInjector,
        MetricsCollector: scheduled.Experiment.MetricsCollector,
        AbortConditions:  scheduled.Experiment.AbortConditions,
    })

    results, err := freshExp.Run(ctx)

    s.mu.Lock()
    scheduled.LastRun = time.Now()
    scheduled.NextRun = scheduled.Schedule.NextRun(time.Now())

    if err != nil || (results != nil && results.State == StateAborted) {
        scheduled.ConsecutiveFails++
    } else {
        scheduled.ConsecutiveFails = 0
    }
    s.mu.Unlock()

    if results != nil {
        select {
        case s.results <- results:
        default:
            // Results channel full, drop oldest
        }
    }
}

// GetStatus returns the current status of all scheduled experiments
func (s *Scheduler) GetStatus() []ScheduledExperimentStatus {
    s.mu.RLock()
    defer s.mu.RUnlock()

    statuses := make([]ScheduledExperimentStatus, 0, len(s.experiments))

    for id, exp := range s.experiments {
        statuses = append(statuses, ScheduledExperimentStatus{
            ExperimentID:     id,
            ExperimentName:   exp.Experiment.Name,
            Enabled:          exp.Enabled,
            Schedule:         exp.Schedule.Description(),
            LastRun:          exp.LastRun,
            NextRun:          exp.NextRun,
            ConsecutiveFails: exp.ConsecutiveFails,
        })
    }

    return statuses
}

type ScheduledExperimentStatus struct {
    ExperimentID     string
    ExperimentName   string
    Enabled          bool
    Schedule         string
    LastRun          time.Time
    NextRun          time.Time
    ConsecutiveFails int
}
```

### Putting It All Together

Let's create a complete example that demonstrates the chaos engineering framework.

```go
// Filename: chaos/example_test.go
package chaos

import (
    "context"
    "fmt"
    "time"
)

func ExampleChaosExperiment() {
    // Define the hypothesis
    hypothesis := Hypothesis{
        Description: "Killing one API server instance should not increase p99 latency by more than 20%",
        SteadyState: map[string]float64{
            "request_latency_p99_ms": 150.0,
            "error_rate_percent":     0.1,
            "requests_per_second":    1000.0,
        },
        Tolerance: map[string]float64{
            "request_latency_p99_ms": 20.0, // 20% tolerance
            "error_rate_percent":     500,  // Allow up to 0.5% errors (5x baseline)
            "requests_per_second":    10.0, // 10% tolerance
        },
        MaxDuration: 5 * time.Minute,
    }

    // Create target selector
    selector := NewKubernetesSelector("production", "app=api-server", 1)

    // Create fault injector
    injector := NewProcessKiller(30*time.Second, "SIGTERM")

    // Create metrics collector
    metricsCollector := NewPrometheusCollector(
        "http://prometheus:9090",
        map[string]string{
            "request_latency_p99_ms": `histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket[1m])) by (le)) * 1000`,
            "error_rate_percent":     `sum(rate(http_requests_total{status=~"5.."}[1m])) / sum(rate(http_requests_total[1m])) * 100`,
            "requests_per_second":    `sum(rate(http_requests_total[1m]))`,
        },
    )

    // Create abort conditions
    abortConditions := []AbortCondition{
        NewMaxThresholdAbort("error_rate_percent", 1.0),      // Abort if errors exceed 1%
        NewMaxThresholdAbort("request_latency_p99_ms", 500),  // Abort if latency exceeds 500ms
        NewMinThresholdAbort("requests_per_second", 500),     // Abort if throughput drops below 500 RPS
    }

    // Create the experiment
    experiment := NewExperiment(ExperimentConfig{
        ID:               "api-server-kill-test-001",
        Name:             "API Server Instance Kill Test",
        Description:      "Test that the system handles the loss of a single API server instance",
        Hypothesis:       hypothesis,
        TargetSelector:   selector,
        FaultInjector:    injector,
        MetricsCollector: metricsCollector,
        AbortConditions:  abortConditions,
    })

    // Run the experiment
    ctx := context.Background()
    results, err := experiment.Run(ctx)

    if err != nil {
        fmt.Printf("Experiment failed: %v\n", err)
        return
    }

    // Print results
    fmt.Printf("\n=== Experiment Results ===\n")
    fmt.Printf("Experiment: %s\n", results.ExperimentID)
    fmt.Printf("Duration: %v\n", results.EndTime.Sub(results.StartTime))
    fmt.Printf("State: %s\n", results.State)
    fmt.Printf("Hypothesis Valid: %v\n", results.HypothesisValid)

    fmt.Printf("\nBaseline Metrics:\n")
    for metric, value := range results.BaselineMetrics {
        fmt.Printf("  %s: %.2f\n", metric, value)
    }

    fmt.Printf("\nFinal Metrics:\n")
    for metric, value := range results.FinalMetrics {
        fmt.Printf("  %s: %.2f\n", metric, value)
    }

    fmt.Printf("\nDeviations:\n")
    for metric, deviation := range results.Deviations {
        fmt.Printf("  %s: %.2f%%\n", metric, deviation)
    }

    fmt.Printf("\nObservations:\n")
    for _, obs := range results.Observations {
        fmt.Printf("  [%s] %s: %s\n", obs.Timestamp.Format("15:04:05"), obs.Type, obs.Description)
    }

    if results.AbortReason != "" {
        fmt.Printf("\nAbort Reason: %s\n", results.AbortReason)
    }
}

func ExampleScheduledChaos() {
    scheduler := NewScheduler()

    // Create experiments
    latencyExperiment := createLatencyExperiment()
    killExperiment := createKillExperiment()

    // Schedule experiments
    // Latency injection every 2 hours during business hours
    scheduler.Register(latencyExperiment, &BusinessHoursSchedule{
        StartHour: 9,
        EndHour:   17,
        Timezone:  time.UTC,
        Interval:  2 * time.Hour,
    })

    // Instance kill every 4 hours with 30-minute jitter
    scheduler.Register(killExperiment, &PeriodicSchedule{
        Interval: 4 * time.Hour,
        Jitter:   30 * time.Minute,
    })

    // Start the scheduler
    ctx := context.Background()
    scheduler.Start(ctx)

    // Listen for results
    go func() {
        for result := range scheduler.Results() {
            handleExperimentResult(result)
        }
    }()

    // Print status periodically
    for {
        time.Sleep(time.Minute)
        statuses := scheduler.GetStatus()
        for _, status := range statuses {
            fmt.Printf("[%s] Next run: %v, Consecutive fails: %d\n",
                status.ExperimentName, status.NextRun, status.ConsecutiveFails)
        }
    }
}

func createLatencyExperiment() *Experiment {
    return NewExperiment(ExperimentConfig{
        ID:   "latency-injection-001",
        Name: "Database Latency Injection",
        Hypothesis: Hypothesis{
            Description: "Adding 100ms latency to database calls should not affect user-facing latency by more than 50%",
            SteadyState: map[string]float64{
                "api_latency_p99_ms": 200,
            },
            Tolerance: map[string]float64{
                "api_latency_p99_ms": 50,
            },
            MaxDuration: 10 * time.Minute,
        },
        TargetSelector: NewNetworkSegmentSelector([]string{"db-network"}),
        FaultInjector:  NewLatencyInjector(80*time.Millisecond, 120*time.Millisecond, 20*time.Millisecond),
        MetricsCollector: NewPrometheusCollector("http://prometheus:9090", map[string]string{
            "api_latency_p99_ms": `histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket[1m])) by (le)) * 1000`,
        }),
        AbortConditions: []AbortCondition{
            NewMaxThresholdAbort("api_latency_p99_ms", 500),
        },
    })
}

func createKillExperiment() *Experiment {
    return NewExperiment(ExperimentConfig{
        ID:   "instance-kill-001",
        Name: "Worker Instance Kill",
        Hypothesis: Hypothesis{
            Description: "Killing a worker instance should not cause job processing delays",
            SteadyState: map[string]float64{
                "job_queue_depth": 100,
            },
            Tolerance: map[string]float64{
                "job_queue_depth": 100, // Allow doubling
            },
            MaxDuration: 15 * time.Minute,
        },
        TargetSelector: NewKubernetesSelector("production", "app=worker", 1),
        FaultInjector:  NewProcessKiller(30*time.Second, "SIGTERM"),
        MetricsCollector: NewPrometheusCollector("http://prometheus:9090", map[string]string{
            "job_queue_depth": `sum(job_queue_pending_total)`,
        }),
        AbortConditions: []AbortCondition{
            NewMaxThresholdAbort("job_queue_depth", 500),
        },
    })
}

func handleExperimentResult(result *ExperimentResults) {
    // Log to observability system
    fmt.Printf("Experiment %s completed: hypothesis_valid=%v\n",
        result.ExperimentID, result.HypothesisValid)

    // Alert if hypothesis violated
    if !result.HypothesisValid {
        // Send alert
        fmt.Printf("ALERT: Chaos experiment %s found system weakness!\n", result.ExperimentID)
    }
}
```

---

## 🏗️ Architecture

### Chaos Engineering Framework Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     CHAOS CONTROL PLANE                         │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │  Scheduler  │  │  Experiment │  │   Results   │             │
│  │             │  │   Registry  │  │   Store     │             │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │
│         │                │                │                     │
│         ▼                ▼                ▼                     │
│  ┌────────────────────────────────────────────────────────┐    │
│  │                 EXPERIMENT ENGINE                       │    │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────┐ │    │
│  │  │ Baseline │──│  Inject  │──│ Observe  │──│Analyze │ │    │
│  │  │ Collect  │  │  Faults  │  │ Metrics  │  │Results │ │    │
│  │  └──────────┘  └──────────┘  └──────────┘  └────────┘ │    │
│  └────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   INJECTORS  │     │  SELECTORS   │     │  COLLECTORS  │
├──────────────┤     ├──────────────┤     ├──────────────┤
│ • Latency    │     │ • Kubernetes │     │ • Prometheus │
│ • Packet Loss│     │ • Consul     │     │ • Datadog    │
│ • Process    │     │ • AWS        │     │ • Custom     │
│ • CPU/Memory │     │ • Percentage │     │              │
│ • HTTP Fault │     │ • Network    │     │              │
└──────┬───────┘     └──────┬───────┘     └──────┬───────┘
       │                    │                    │
       ▼                    ▼                    ▼
┌─────────────────────────────────────────────────────────────────┐
│                      TARGET ENVIRONMENT                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐            │
│  │ API-1   │  │ API-2   │  │ API-3   │  │ API-4   │            │
│  │  ████   │  │  ████   │  │  ████   │  │  ████   │   ← Pods   │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘            │
│       │            │            │            │                  │
│  ┌────┴────────────┴────────────┴────────────┴────┐            │
│  │              Load Balancer                      │            │
│  └───────────────────┬────────────────────────────┘            │
│                      │                                          │
│  ┌───────────────────┴────────────────────────────┐            │
│  │                Database Cluster                 │            │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐        │            │
│  │  │ Primary │  │ Replica │  │ Replica │        │            │
│  │  └─────────┘  └─────────┘  └─────────┘        │            │
│  └────────────────────────────────────────────────┘            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Experiment Lifecycle Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    EXPERIMENT LIFECYCLE                          │
└─────────────────────────────────────────────────────────────────┘

     ┌─────────┐
     │  IDLE   │ ◄── Initial State
     └────┬────┘
          │ Run()
          ▼
┌─────────────────┐
│ COLLECT BASELINE│ ◄── 30 seconds of normal metrics
│  (30 seconds)   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ SELECT TARGETS  │ ◄── Find instances to inject faults
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│VALIDATE TARGETS │ ◄── Ensure targets are valid for injector
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ INJECT FAULTS   │ ◄── Apply failure conditions
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────┐
│                    OBSERVATION PHASE                     │
│  ┌──────────────────────────────────────────────────┐   │
│  │         Monitor Metrics Continuously              │   │
│  │                                                   │   │
│  │  ┌─────────────────────────────────────────┐     │   │
│  │  │  For each metric sample:                │     │   │
│  │  │  1. Record in timeline                  │     │   │
│  │  │  2. Check abort conditions              │     │   │
│  │  │  3. If abort triggered → ABORT STATE    │     │   │
│  │  └─────────────────────────────────────────┘     │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────┬───────────────────────────────────┘
                      │
         ┌────────────┴────────────┐
         │                         │
    Normal End               Abort Triggered
         │                         │
         ▼                         ▼
┌─────────────────┐       ┌─────────────────┐
│  REVERT FAULTS  │       │  REVERT FAULTS  │
└────────┬────────┘       └────────┬────────┘
         │                         │
         ▼                         ▼
┌─────────────────┐       ┌─────────────────┐
│ COLLECT FINAL   │       │ COLLECT FINAL   │
│    METRICS      │       │    METRICS      │
└────────┬────────┘       └────────┬────────┘
         │                         │
         ▼                         ▼
┌─────────────────┐       ┌─────────────────┐
│ANALYZE RESULTS  │       │ANALYZE RESULTS  │
│                 │       │                 │
│ Compare actual  │       │ Record abort    │
│ vs hypothesis   │       │ reason          │
└────────┬────────┘       └────────┬────────┘
         │                         │
         ▼                         ▼
┌─────────────────┐       ┌─────────────────┐
│   COMPLETED     │       │    ABORTED      │
│                 │       │                 │
│ hypothesis:     │       │ abort_reason:   │
│ true/false      │       │ "error > 1%"    │
└─────────────────┘       └─────────────────┘
```

### Blast Radius Progression

```
┌─────────────────────────────────────────────────────────────────┐
│                 BLAST RADIUS PROGRESSION                         │
│            Start small, expand as confidence grows               │
└─────────────────────────────────────────────────────────────────┘

Level 1: Component                 Level 2: Service
┌─────────────────────┐           ┌─────────────────────┐
│    Single Instance  │           │   Multiple Instances│
│                     │           │                     │
│  ┌───┐ ┌───┐ ┌───┐ │           │  ┌───┐ ┌───┐ ┌───┐ │
│  │ █ │ │   │ │   │ │           │  │ █ │ │ █ │ │   │ │
│  └───┘ └───┘ └───┘ │           │  └───┘ └───┘ └───┘ │
│    ▲                │           │    ▲     ▲        │
│    │                │           │    │     │        │
│    Kill 1 pod       │           │    Kill 2 pods    │
└─────────────────────┘           └─────────────────────┘
      │                                 │
      │  After success                  │  After success
      ▼                                 ▼

Level 3: Cluster                  Level 4: Region
┌─────────────────────┐           ┌─────────────────────┐
│  Entire Service     │           │  Availability Zone  │
│                     │           │                     │
│  ┌───┐ ┌───┐ ┌───┐ │           │  ┌─────────────────┐│
│  │ █ │ │ █ │ │ █ │ │           │  │  Zone A (DOWN)  ││
│  └───┘ └───┘ └───┘ │           │  │  ████████████   ││
│    ▲     ▲     ▲   │           │  └─────────────────┘│
│    │     │     │   │           │  ┌─────────────────┐│
│    Kill service    │           │  │  Zone B (UP)    ││
└─────────────────────┘           │  │  ░░░░░░░░░░░░   ││
                                  │  └─────────────────┘│
                                  └─────────────────────┘

Level 5: Multi-Region (Game Day)
┌─────────────────────────────────────────────────────────────────┐
│                    SIMULATED DISASTER                            │
│                                                                  │
│  ┌─────────────────┐     ┌─────────────────┐                    │
│  │  US-WEST (DOWN) │     │  US-EAST (UP)   │                    │
│  │  ██████████████ │     │  ░░░░░░░░░░░░░░ │                    │
│  │  ██████████████ │────▶│  ░░░░░░░░░░░░░░ │ Traffic failover  │
│  │  ██████████████ │     │  ░░░░░░░░░░░░░░ │                    │
│  └─────────────────┘     └─────────────────┘                    │
│                                                                  │
│  Objectives:                                                     │
│  • Validate cross-region failover                               │
│  • Test DNS failover timing                                     │
│  • Verify data consistency after recovery                       │
│  • Exercise incident response procedures                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Chaos Engineering Approaches

| Approach | Advantages | Disadvantages | Best For |
|----------|------------|---------------|----------|
| **Manual Experiments** | Full control, easy to start | Time-consuming, not repeatable | Initial exploration |
| **Automated Continuous** | Catches regressions, low overhead | May miss edge cases | Mature systems |
| **Game Days** | Tests organizational response | High coordination overhead | Critical systems |
| **Production Only** | Tests real behavior | Risk of user impact | High-confidence teams |
| **Staging First** | Lower risk | May not reflect production | Building confidence |

### Fault Injection Methods

| Method | Pros | Cons | Use Case |
|--------|------|------|----------|
| **Process Kill** | Simple, definitive | No graceful shutdown testing | Pod failure simulation |
| **Network Latency** | Tests timeout handling | May not reflect real latency patterns | Slow dependency testing |
| **Packet Loss** | Tests retry logic | Hard to correlate with app behavior | Network resilience |
| **Resource Exhaustion** | Tests limits | Can be hard to control | Capacity planning |
| **Application Faults** | Precise control | Requires code changes | Error handling testing |

### When to Use Chaos Engineering

| Scenario | Use Chaos Engineering | Alternative Approach |
|----------|----------------------|---------------------|
| New service launch | Yes, before production traffic | Integration tests in staging |
| Major refactoring | Yes, after basic testing | Canary deployments |
| Dependency upgrade | Yes, validates compatibility | Contract testing |
| Capacity planning | Yes, find breaking points | Load testing |
| Incident prevention | Yes, continuous experimentation | Post-incident reviews |
| Compliance testing | Maybe, document results | Formal DR exercises |

---

## 📝 Summary

Chaos engineering transforms our approach to system reliability. Instead of hoping our systems will handle failures gracefully, we prove they will through systematic experimentation.

**Key principles:**
1. **Define steady state** - Know what "normal" looks like before injecting failures
2. **Vary real-world events** - Test failures that actually happen in production
3. **Run in production** - Staging can never fully replicate production behavior
4. **Automate continuously** - A single test is a data point; continuous testing reveals trends
5. **Minimize blast radius** - Start small, expand as confidence grows

**Implementation strategy:**
1. Start with observability - You can't test what you can't measure
2. Define hypotheses clearly - "Error rate will remain below X%" not "system will be fine"
3. Build abort conditions - Automatic safeguards prevent experiments from causing outages
4. Expand gradually - Single pod → multiple pods → service → zone → region
5. Learn from every experiment - Validated hypotheses build confidence; violated ones reveal improvements

**Cultural transformation:**
- Failure becomes expected, not exceptional
- Teams gain confidence through experience, not hope
- Incidents become learning opportunities
- Resilience becomes a feature, not an afterthought

The goal is not to create chaos—it's to discover the chaos that already exists, hidden in the complexity of our systems, waiting for the worst possible moment to reveal itself.

---

## ❓ Questions to Think About

### 1. An experiment that always passes is useless, but experiments that always fail indicate a different problem. How do you calibrate chaos experiments to find the sweet spot where they occasionally reveal weaknesses?

The calibration challenge reflects a fundamental tension in chaos engineering. Experiments that never fail either aren't testing anything meaningful or indicate an extremely robust system—but how do you tell which? Experiments that always fail indicate your system isn't ready for chaos engineering yet.

The calibration approach involves starting with your weakest hypotheses and tightening them. Begin by asserting error rate stays below 10%, then 5%, then 1%, then 0.1%. Find where the hypothesis starts failing. That boundary represents your actual resilience level versus your desired level.

Use baseline variance to set realistic tolerances. If your p99 latency normally varies by ±15% minute-to-minute, a hypothesis allowing only 10% deviation will fail randomly. Your tolerance should account for natural variance plus the expected impact of the injected fault.

Monitor your "false positive" rate—experiments that fail due to unrelated issues like noisy neighbors or external dependencies. High false positive rates erode trust in the practice. Either fix the environmental issues or adjust hypotheses to account for them.

Consider the "finding rate" metric: what percentage of experiments reveal actionable improvements? If it's too low (under 5%), you might be testing scenarios you've already hardened against. If it's too high (over 50%), your system probably needs basic resilience work before chaos engineering adds value.

The sweet spot is experiments that pass most of the time but occasionally reveal unexpected behaviors—maybe 10-20% finding rate. This indicates you're testing at the edge of your current resilience capabilities.

### 2. Network partitions are particularly insidious because they can be partial or asymmetric. How do you test for "split-brain" scenarios where different parts of your system have inconsistent views?

Split-brain testing requires simulating situations where parts of your system can communicate with external resources but not with each other, leading to conflicting decisions.

The classic scenario: two replicas both believe they're the leader because they can't communicate with each other but can both reach clients. Each processes writes independently, creating conflicting state.

To test this, create asymmetric partition rules. Node A can reach Node B but B cannot reach A. Or partition your cluster so nodes 1 and 2 are in one partition, nodes 3 and 4 in another, each partition retaining quorum for some operations.

Monitor for the specific symptoms of split-brain: duplicate primary elections, conflicting writes to the same keys, inconsistent read results depending on which replica you query, data that "disappears" and "reappears."

Test your consensus mechanisms explicitly. If using Raft, verify that a partitioned minority cannot elect a leader. If using gossip, verify that partitioned nodes are marked as failed within expected timeframes.

Test the healing process too. When the partition resolves, how does the system reconcile conflicting states? Does it detect the conflict? Does it merge, pick a winner, or surface an error? The healing behavior is often more complex than the failure behavior.

Design experiments around your specific consistency guarantees. If you promise "read your writes," partition a client from the replica it just wrote to and verify it reads from another replica with the same data. If you promise linearizability, verify that concurrent operations across a partition boundary are correctly sequenced when the partition heals.

### 3. Chaos engineering in financial services has regulatory implications. How do you document and report chaos experiments to satisfy auditors while maintaining the experimental culture?

Financial services chaos engineering requires treating experiments as controlled operational events with audit trails. This doesn't mean killing the experimental culture—it means formalizing it.

Document every experiment with: hypothesis statement, approval chain (who authorized this experiment), target scope, expected blast radius, abort conditions, metrics collected, actual results, remediation actions if issues found. This documentation serves both operational and compliance purposes.

Establish a chaos engineering policy approved by risk management. The policy should define: acceptable experiment types and scopes, required approvals for different risk levels, mandatory safeguards and monitoring, incident escalation procedures, documentation requirements.

Classify experiments by risk tier. Tier 1 (low risk): latency injection under 100ms, single non-critical pod kill. Tier 2 (medium risk): service disruption, database failover testing. Tier 3 (high risk): multi-zone failures, core service disruption. Different tiers require different approval levels.

Time experiments appropriately. Run high-risk experiments during maintenance windows when customer impact is already expected and communicated. Document that the maintenance window was used for controlled resilience testing.

Integrate chaos results into existing risk frameworks. If you have operational risk reporting, chaos experiment findings fit naturally as leading indicators—problems you found and fixed before they caused incidents.

Frame chaos engineering positively for regulators: this is proactive risk management, catching problems before they cause regulatory events. Regulators increasingly expect financial institutions to test their recovery capabilities actively, not just document them.

### 4. How do you handle the "observer effect" where knowing an experiment is running changes system behavior—either through engineer intervention or automatic scaling responses?

The observer effect manifests in several ways. Engineers watching dashboards might intervene faster than they would during a real incident. Auto-scaling might respond to the experiment's impact in ways that wouldn't happen for gradual degradation. Circuit breakers might trip at different rates when monitoring is heightened.

For engineer intervention, consider running experiments without announcing the specific timing. The team knows experiments will happen this week, but not exactly when. This tests detection capabilities alongside resilience.

For automated responses, this is actually useful information. If auto-scaling masks a resilience problem, that's worth knowing—but you should also test what happens when auto-scaling is saturated or slow. Run experiments with auto-scaling disabled occasionally to reveal underlying weaknesses.

Use "dark experiments" that inject faults but compare against a control group without faults rather than against baseline. This accounts for temporal variations—traffic patterns, external events—that might coincide with your experiment.

Record time-to-detection as a distinct metric from time-to-recovery. If detection is faster during known experiments, that indicates your alerting is too weak for real incidents.

Consider periodic "stealth" experiments run by automation without human announcement. These test true organic response. Balance this against the safety of having humans ready to abort—perhaps start with low-risk experiments in stealth mode.

The observer effect isn't always bad. If heightened observation during experiments reveals problems that wouldn't be caught normally, that indicates monitoring gaps to fix. The experiment has provided value even if the observer effect is present.

### 5. Stateful systems like databases are particularly risky for chaos experiments because corrupted state can persist after the experiment ends. How do you safely test database resilience?

Database chaos requires extra precautions because the consequences persist. A corrupted transaction log doesn't heal when the experiment ends.

Use replica or follower nodes for destructive experiments. Kill followers, not primaries. Inject latency on read replicas first. This tests failover and resilience while protecting the canonical data source.

For experiments affecting primaries, ensure point-in-time recovery capabilities are verified and recent. Your backup should be restorable to a point before the experiment started if something goes wrong.

Test at the query layer before the storage layer. Inject faults in database clients or proxies rather than the database itself. This tests application resilience to database problems without risking the database.

Use synthetic data environments for high-risk experiments. A read replica restored from production backup with personally identifiable information masked provides realistic conditions without risking production data.

Test recovery procedures, not just failure handling. Can you actually restore from backup? Does failover actually work? These are chaos experiments targeting your recovery capabilities rather than your runtime resilience.

Monitor data integrity during and after experiments. Use checksums, row counts, and consistency checks to verify no corruption occurred. Don't assume the experiment was safe—verify it.

Implement "read-only" experiment modes that test failure detection and alerting without actually impacting the database. Your application should detect and alert on database problems even if you don't actually cause them.

### 6. How do you measure the ROI of chaos engineering to justify the investment—especially the potential customer impact?

ROI measurement for chaos engineering is notoriously difficult because the primary value is incidents that don't happen. How do you count non-events?

Track "findings"—weaknesses discovered through experiments that were subsequently fixed. Each finding represents an avoided incident. Estimate the cost of that incident based on similar past incidents: duration, severity, customer impact, engineering hours to resolve.

Compare incident rates before and after adopting chaos engineering. This requires controlling for other changes, but organizations consistently report 30-50% reduction in production incidents after mature chaos engineering adoption.

Measure "time to detect" and "time to recover" for actual incidents. Chaos engineering should improve both through practice and process refinement. These improvements are directly measurable.

Calculate the cost of chaos experiments themselves: engineering time to run them, any customer impact, infrastructure costs. Compare against the value of improvements driven by findings.

Track confidence metrics. Survey engineering teams on their confidence in system resilience before and after chaos engineering. Confidence has value—it enables faster shipping, reduces on-call burnout, improves decision-making during incidents.

For customer impact concerns, calculate the expected annual customer-minutes-of-impact from chaos experiments versus the expected reduction in customer-minutes-of-impact from prevented incidents. If experiments cause 100 customer-minutes per year but prevent incidents that would cause 10,000 customer-minutes, the ROI is clear.

Frame chaos engineering as insurance: small, predictable costs that protect against large, unpredictable ones. The premium is the experiment overhead; the payout is avoided outages.

### 7. Microservices create complex failure domains where a problem in one service cascades to many others. How do you design chaos experiments that reveal cascade failures without causing actual cascades?

Cascade testing is one of the most valuable but risky forms of chaos engineering. The goal is to find cascade paths and verify that bulkheads stop them.

Start with dependency mapping. Before testing cascades, understand your dependency graph. Which services call which other services? What are the critical paths? Where are the single points of failure?

Use "traffic shadowing" to explore cascades safely. Mirror real traffic to a shadow environment where you inject faults aggressively. The cascade happens in the shadow environment while production remains unaffected.

Test cascade resistance at each layer independently first. Service A should have circuit breakers for Service B before you test what happens when B fails. If A doesn't have circuit breakers, testing the cascade is pointless—fix the missing bulkhead first.

Implement "fallback verification" experiments. Instead of failing the dependency, verify the fallback works by temporarily forcing the fallback path. This tests cascade resistance without actually cascading.

Use progressive failure injection. Start with one instance of the dependency failing, measure propagation, then two instances, and so on. Stop when you see cascade indicators without waiting for full cascade.

Monitor cascade metrics specifically: queue depths, connection pool exhaustion, thread pool saturation, retry rates. These early indicators trigger abort conditions before cascades complete.

Test "bulkhead breaker" scenarios where you intentionally exhaust one bulkhead to verify it doesn't affect others. If the order service uses all its connections to the payment service, does the inventory service connection pool remain healthy?

After discovering cascade paths, create regression tests that verify bulkheads prevent those specific cascades. Re-run these regularly to catch regressions.

### 8. Game days require significant coordination and carry higher risk than continuous experiments. How do you structure a game day to maximize learning while minimizing organizational disruption?

Effective game days balance ambition with safety through careful planning and clear structure.

Define objectives before designing scenarios. Are you testing technical resilience, incident response processes, communication channels, decision-making under pressure, or all of these? Different objectives require different game day designs.

Choose scenarios that align with real risks. Use your incident history and risk assessments to select scenarios that could actually happen. Don't simulate earthquakes if you're not in an earthquake zone—simulate the dependency failures that actually occur.

Brief all participants extensively. Everyone should understand the game day objectives, their role, the scenarios being tested, the escalation procedures, and the abort criteria. Surprises reduce learning and increase risk.

Have observers separate from participants. Observers document what happens without intervening—how long detection took, what communication happened, what decisions were made and why. This documentation is crucial for retrospectives.

Implement "injects" throughout the game day. Beyond the initial scenario, inject complications: "The primary on-call engineer is unreachable" or "The runbook link is broken." These test adaptability, not just checklist-following.

Define multiple abort levels. Level 1: pause the game day, stabilize, resume. Level 2: abort the current scenario, move to the next. Level 3: abort the entire game day. Different severities warrant different responses.

Schedule the retrospective immediately after, while memories are fresh. Go through the timeline event by event. What worked? What didn't? What surprised people? What would we do differently?

Document action items with owners and deadlines. A game day without follow-up actions is just an expensive fire drill. The value comes from improvements driven by findings.

Start with "announced" game days where everyone knows the scenario. Progress to "unannounced" game days as maturity increases. The highest maturity: game days triggered automatically by systems detecting that conditions are favorable.

### 9. Third-party dependencies are outside your control but critical to your system. How do you test resilience to third-party failures without actually depending on the third party to fail?

Third-party resilience testing requires simulating third-party behavior without requiring third-party cooperation.

Use failure injection at your service boundary. Insert a proxy or middleware between your service and the third party that can inject failures. The third party continues operating normally; your service experiences simulated failures.

Test multiple failure modes: complete unavailability (connection refused), slow responses (added latency), error responses (5xx errors), invalid responses (malformed data), partial failures (some requests succeed, others fail).

Use recorded traffic for realistic simulation. Record actual third-party responses over time, including edge cases and error patterns. Replay these recordings with injected failures for realistic testing.

Monitor third-party behavior patterns to inform your simulations. If the third party occasionally returns 503s during their deployments, simulate that pattern. Your simulations should reflect actual third-party behavior.

Test rate limiting and quota exhaustion. Many third parties implement rate limits. Simulate hitting those limits to verify your service degrades gracefully.

Consider "chaos contracts" with critical third parties. Some vendors will coordinate resilience testing, intentionally degrading service during agreed windows. This is rare but valuable for critical dependencies.

Implement third-party circuit breakers that you can force-open without actual failures. Testing circuit breaker behavior doesn't require actually tripping the circuit breaker through failures.

Maintain mock third-party services that can switch between "healthy" and various "degraded" modes. Route a percentage of traffic to mocks to test resilience without affecting production third-party interactions.

### 10. As systems grow more resilient through chaos engineering, experiments that previously found issues stop finding them. How do you evolve your chaos program to continue providing value?

Chaos engineering maturity requires progressively sophisticated experiments as basic resilience improves.

Expand blast radius progressively. When single-pod kill experiments always pass, move to multiple pods, then entire services, then availability zones, then regions. Each expansion tests previously untested failure modes.

Increase fault complexity. Simple faults (process kill) evolve to complex faults (gradual degradation, partial failures, Byzantine failures). Real incidents often involve complex, multi-factor failures.

Test combinations of failures. Single failures might be handled, but what about database slowness plus elevated traffic plus cache miss rate increase? Combinatorial experiments reveal emergent weaknesses.

Shift from infrastructure to application chaos. Once network and instance failures are well-handled, inject application-level faults: exception injection, data corruption, clock skew, resource leaks.

Test recovery, not just failure handling. Your system handles failures well—but how quickly does it recover? Can it recover from cascaded failures? Does performance return to baseline after recovery?

Target your newest and least-tested code paths. New features haven't been chaos-tested extensively. Focus experiments on recent changes.

Use chaos experiments to validate capacity planning. If you think you can handle 2x traffic, use chaos experiments to generate that load and verify. If you think you can lose a region, actually simulate losing that region.

Implement "chaos scorecard" metrics that track resilience improvement over time. Categories might include: instance resilience, network resilience, dependency resilience, data resilience, organizational resilience. As scores improve in one category, focus experiments on lower-scoring categories.

The ultimate evolution: chaos as continuous quality signal. Rather than discrete experiments, chaos becomes a constant background presence in production, with automated responses to detected weaknesses. The system continuously tests and improves itself.
