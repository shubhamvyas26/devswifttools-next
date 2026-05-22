---
title: "Retry Strategies and Exponential Backoff"
description: "Designing safe retry mechanisms, avoiding retry storms, and implementing backoff strategies."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate"
tags: ["retry", "backoff", "resilience", "distributed-systems"]
date: "2024-02-24"
author: "DevSwiftTools"
readtime: "45"
---

# Module 24: Retry Strategies and Exponential Backoff

---

## 🔥 The Problem

It's Black Friday at 2:47 AM. Our payment service deploys a routine update. The deployment takes 8 seconds—during which the service is unavailable. No big deal, right?

During those 8 seconds, 12,000 payment requests fail. Each client immediately retries. Now we have 24,000 requests hitting a service that just came back online. Half of those timeout. Each timeout triggers another retry. Within 45 seconds, we're handling 180,000 requests per second—ten times our normal peak load. The payment service crashes. The database connection pool is exhausted. The load balancer marks all instances as unhealthy.

What started as an 8-second blip has become a 23-minute outage. We lost $2.8 million in failed transactions.

**This is a retry storm**—and it's one of the most common ways distributed systems fail catastrophically.

### The Retry Paradox

Retries exist to improve reliability. A temporary network glitch shouldn't fail your user's payment. A brief database hiccup shouldn't lose their shopping cart. Retries smooth over these bumps.

But retries are also **amplifiers**. When a service is struggling, retries multiply the load. A service handling 1,000 requests per second suddenly receives 3,000 (because each failed request is retried twice). The additional load causes more failures, which causes more retries, which causes more load.

**Here's the math that kills systems:**

```
Normal load: 10,000 requests/second
Service has 5-second outage

Without retries:
  - 50,000 requests fail
  - Users see errors, maybe refresh manually
  - Service recovers, handles normal load

With naive retries (3 retries each, no delay):
  - Second 1: 10,000 fail → 10,000 retry immediately
  - Second 2: 20,000 fail → 40,000 pending retries
  - Second 3: 40,000 fail → 120,000 pending retries
  - Second 5: Service comes back to 200,000+ pending requests
  - Service immediately overwhelmed, crashes again

Cascade continues...
```

### Real Retry Disasters

**Amazon's 2004 Book Ordering Outage**: A database failover caused orders to fail. Retry logic kicked in, but without proper backoff. The backup database received 10x normal load and failed. The cascade took down ordering for 4 hours.

**GitHub's 2012 Database Incident**: A routine database migration caused brief unavailability. Aggressive retries from git clients created a feedback loop that extended a 2-minute migration into a 5-hour partial outage.

**Stripe's 2019 API Degradation**: A network partition caused increased latency. Client retries from millions of merchants amplified load. The cascade required 4 hours to fully resolve.

**The pattern is always the same**: temporary failure → retries → amplified load → extended failure → more retries → cascading failure.

---

## 💡 Inspiration

### The Origins: Ethernet's Collision Problem

The first sophisticated retry strategy came from an unexpected place: **Ethernet networking in the 1970s**.

Early Ethernet networks had a problem. Multiple computers shared a single wire. When two computers transmitted simultaneously, their signals collided and corrupted each other. The obvious solution: retry the transmission.

But if both computers retry immediately, they'll collide again. And again. And again. Bob Metcalfe and David Boggs at Xerox PARC solved this with **exponential backoff**: each computer waits a random time before retrying, and that random range doubles after each collision.

```
First collision:  Wait random(0, 1) time slots
Second collision: Wait random(0, 3) time slots
Third collision:  Wait random(0, 7) time slots
Fourth collision: Wait random(0, 15) time slots
...
```

This elegantly distributes retries over time and prevents synchronized storms. The algorithm is so effective that it's still used in modern WiFi and Ethernet, 50 years later.

### From Networks to Services

The insight transferred to distributed systems in the 1990s as services became networked. Early RPC frameworks like CORBA and DCOM included retry mechanisms, though often simplistic (fixed delays, limited attempts).

**Google's Chubby paper (2006)** formalized exponential backoff for distributed locks. They observed that without proper backoff, lock contention during failures created positive feedback loops that prevented recovery.

**AWS's architecture principles** elevated retry design to a first-class concern. Their 2015 blog post on exponential backoff and jitter became the industry standard, recommending "decorrelated jitter" for the best load distribution.

### The Jitter Revolution

Pure exponential backoff still has a problem: **synchronized retries**. If 1,000 clients fail at the same moment, they all calculate the same backoff (say, 4 seconds). Four seconds later, all 1,000 retry simultaneously.

**Jitter**—adding randomness to the delay—solves this. Instead of all clients retrying at exactly 4 seconds, they retry at 3.2, 3.8, 4.1, 4.6, etc. The load spreads out.

AWS's analysis showed that different jitter approaches have dramatically different performance:

| Strategy | Load Spike at Recovery | Client Completion Time |
|----------|----------------------|----------------------|
| No jitter | 100% (all at once) | Fast but risky |
| Full jitter | 14% of no-jitter | Slightly slower |
| Equal jitter | 25% of no-jitter | Middle ground |
| Decorrelated jitter | 8% of no-jitter | Best distribution |

---

## 🛠️ The Solution

We need a retry system that:
- **Recovers from transient failures** (the whole point)
- **Doesn't amplify failures** (exponential backoff)
- **Spreads load over time** (jitter)
- **Knows when to stop** (circuit breaker integration)
- **Preserves correctness** (idempotency)
- **Provides visibility** (metrics and logging)

### Solution Overview

| Component | Purpose | Key Insight |
|-----------|---------|-------------|
| **Retry Classification** | Decide what to retry | Not all errors are transient |
| **Backoff Strategy** | Calculate wait times | Exponential prevents stampedes |
| **Jitter** | Distribute retries | Randomness prevents synchronization |
| **Budgets** | Limit retry amplification | Cap the damage retries can do |
| **Idempotency** | Make retries safe | Same request, same result |
| **Hedging** | Reduce latency | Speculative retries for slow requests |

---

## 🔍 Detailed Explanation

### Part 1: Retry Classification — Knowing What to Retry

The first rule of retries: **don't retry permanent failures**. If a user sends invalid JSON, retrying won't fix the JSON. If they're unauthorized, retrying won't grant them access.

```go
package retry

import (
    "context"
    "errors"
    "fmt"
    "io"
    "net"
    "net/http"
    "strings"
    "syscall"
)

// ErrorClassification categorizes errors for retry decisions.
// We need to distinguish between transient failures (worth retrying)
// and permanent failures (retrying would waste resources).
type ErrorClassification int

const (
    // ClassRetryable means the error is likely temporary.
    // Examples: network timeout, 503 Service Unavailable, connection reset.
    // We should retry these with backoff.
    ClassRetryable ErrorClassification = iota

    // ClassNonRetryable means the error is permanent.
    // Examples: 400 Bad Request, 401 Unauthorized, 404 Not Found.
    // Retrying would be pointless—the same input will produce the same error.
    ClassNonRetryable

    // ClassThrottled means we're being rate limited.
    // We should retry, but with longer delays and respect Retry-After headers.
    ClassThrottled

    // ClassCircuitOpen means we've detected an unhealthy dependency.
    // We should fail fast without even attempting the request.
    ClassCircuitOpen
)

// ErrorClassifier examines errors and determines retry strategy.
// A good classifier is critical—misclassifying a permanent error as
// retryable wastes resources; misclassifying a transient error as
// permanent causes unnecessary user-facing failures.
type ErrorClassifier struct {
    // customRules allows applications to add domain-specific classification.
    // For example, a payment system might classify "insufficient funds" as
    // non-retryable even though the API returns 500.
    customRules []ClassificationRule
}

// ClassificationRule defines custom error classification logic.
type ClassificationRule struct {
    Name      string
    Matcher   func(error) bool
    Class     ErrorClassification
    // Priority determines rule evaluation order. Higher priority rules
    // are checked first. This allows specific rules to override general ones.
    Priority  int
}

// NewErrorClassifier creates a classifier with default rules.
// Default rules handle common HTTP and network error patterns.
func NewErrorClassifier() *ErrorClassifier {
    return &ErrorClassifier{
        customRules: make([]ClassificationRule, 0),
    }
}

// AddRule adds a custom classification rule.
// Rules are evaluated in priority order (highest first).
func (c *ErrorClassifier) AddRule(rule ClassificationRule) {
    c.customRules = append(c.customRules, rule)
    // Sort by priority descending
    for i := len(c.customRules) - 1; i > 0; i-- {
        if c.customRules[i].Priority > c.customRules[i-1].Priority {
            c.customRules[i], c.customRules[i-1] = c.customRules[i-1], c.customRules[i]
        }
    }
}

// Classify determines how to handle an error.
// It returns both the classification and a human-readable reason,
// which is useful for logging and debugging retry decisions.
func (c *ErrorClassifier) Classify(err error) (ErrorClassification, string) {
    if err == nil {
        return ClassNonRetryable, "no error"
    }

    // Check custom rules first (allows overriding default behavior)
    for _, rule := range c.customRules {
        if rule.Matcher(err) {
            return rule.Class, rule.Name
        }
    }

    // Check for context errors
    if errors.Is(err, context.Canceled) {
        // Request was deliberately canceled—don't retry
        return ClassNonRetryable, "context canceled"
    }
    if errors.Is(err, context.DeadlineExceeded) {
        // Timeout—this is usually retryable, but the new attempt
        // needs a fresh deadline
        return ClassRetryable, "deadline exceeded"
    }

    // Check for network errors
    var netErr net.Error
    if errors.As(err, &netErr) {
        if netErr.Timeout() {
            return ClassRetryable, "network timeout"
        }
        // Other network errors (connection refused, reset, etc.)
        // are usually transient
        return ClassRetryable, "network error"
    }

    // Check for specific syscall errors
    if errors.Is(err, syscall.ECONNREFUSED) {
        // Service might be starting up
        return ClassRetryable, "connection refused"
    }
    if errors.Is(err, syscall.ECONNRESET) {
        // Connection was reset, often due to server-side issues
        return ClassRetryable, "connection reset"
    }
    if errors.Is(err, syscall.EPIPE) {
        // Broken pipe—usually means server closed connection
        return ClassRetryable, "broken pipe"
    }
    if errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
        // Connection closed unexpectedly
        return ClassRetryable, "unexpected EOF"
    }

    // Check for HTTP-specific errors
    var httpErr *HTTPError
    if errors.As(err, &httpErr) {
        return c.classifyHTTPStatus(httpErr.StatusCode)
    }

    // Check error message for common patterns
    // This is a fallback for errors that don't use standard types
    errMsg := strings.ToLower(err.Error())
    if strings.Contains(errMsg, "connection reset") ||
       strings.Contains(errMsg, "connection refused") ||
       strings.Contains(errMsg, "no such host") ||
       strings.Contains(errMsg, "temporary failure") {
        return ClassRetryable, "error message indicates transient failure"
    }

    // Default: assume non-retryable to be safe
    // It's better to surface an error to the user than to
    // silently retry something that will never succeed
    return ClassNonRetryable, "unknown error type"
}

// classifyHTTPStatus determines retry behavior based on HTTP status codes.
// HTTP semantics provide clear guidance on which errors are transient.
func (c *ErrorClassifier) classifyHTTPStatus(status int) (ErrorClassification, string) {
    switch {
    // 2xx Success—no retry needed
    case status >= 200 && status < 300:
        return ClassNonRetryable, "success"

    // 3xx Redirects—typically handled by HTTP client, but if we see
    // them as errors, they're not transient
    case status >= 300 && status < 400:
        return ClassNonRetryable, "redirect (not an error)"

    // Specific 4xx errors
    case status == http.StatusRequestTimeout: // 408
        // Server didn't receive complete request in time—transient
        return ClassRetryable, "request timeout"

    case status == http.StatusTooManyRequests: // 429
        // Rate limited—should retry with longer delay
        return ClassThrottled, "rate limited"

    // General 4xx—client errors, permanent
    case status >= 400 && status < 500:
        return ClassNonRetryable, fmt.Sprintf("client error: %d", status)

    // Specific 5xx errors
    case status == http.StatusBadGateway,           // 502
         status == http.StatusServiceUnavailable,    // 503
         status == http.StatusGatewayTimeout:        // 504
        // Infrastructure issues—usually transient
        return ClassRetryable, fmt.Sprintf("infrastructure error: %d", status)

    // General 5xx—server errors
    case status >= 500 && status < 600:
        // Could be transient (overload) or permanent (bug).
        // We err on the side of retrying since server errors
        // are often transient in distributed systems.
        return ClassRetryable, fmt.Sprintf("server error: %d", status)

    default:
        return ClassNonRetryable, fmt.Sprintf("unexpected status: %d", status)
    }
}

// HTTPError wraps HTTP status codes as errors for classification.
type HTTPError struct {
    StatusCode int
    Status     string
    Body       string
}

func (e *HTTPError) Error() string {
    return fmt.Sprintf("HTTP %d: %s", e.StatusCode, e.Status)
}

// NewHTTPError creates an HTTPError from a response.
// It reads a limited amount of the body for error messages.
func NewHTTPError(resp *http.Response) *HTTPError {
    body := ""
    if resp.Body != nil {
        // Read limited body for error context
        limitedBody := make([]byte, 1024)
        n, _ := resp.Body.Read(limitedBody)
        body = string(limitedBody[:n])
    }
    return &HTTPError{
        StatusCode: resp.StatusCode,
        Status:     resp.Status,
        Body:       body,
    }
}
```

### Part 2: Backoff Strategies — The Math of Waiting

The backoff strategy determines how long to wait between retry attempts. Get this wrong, and you either:
- Wait too little → amplify failures (retry storms)
- Wait too long → poor user experience

```go
package retry

import (
    "math"
    "math/rand"
    "sync"
    "time"
)

// BackoffStrategy calculates delay between retry attempts.
// Different strategies make different tradeoffs between
// recovery speed and load distribution.
type BackoffStrategy interface {
    // NextDelay returns the delay to wait before the given attempt.
    // Attempt numbers start at 0 (first retry = attempt 0).
    NextDelay(attempt int) time.Duration

    // Reset clears any internal state (for strategies that track history).
    Reset()
}

// ------------------------------------------------------------------
// Fixed Delay Strategy
// ------------------------------------------------------------------

// FixedBackoff waits the same duration between all attempts.
// Simple but suboptimal: doesn't adapt to failure severity,
// and causes synchronized retries (thundering herd).
//
// Use case: Simple applications, debugging, or when jitter
// is added externally.
type FixedBackoff struct {
    Delay time.Duration
}

func NewFixedBackoff(delay time.Duration) *FixedBackoff {
    return &FixedBackoff{Delay: delay}
}

func (f *FixedBackoff) NextDelay(attempt int) time.Duration {
    return f.Delay
}

func (f *FixedBackoff) Reset() {}

// ------------------------------------------------------------------
// Linear Backoff Strategy
// ------------------------------------------------------------------

// LinearBackoff increases delay linearly with each attempt.
// delay = initial + (increment * attempt)
//
// Less aggressive than exponential, useful when you want
// gradual increase without rapid escalation.
type LinearBackoff struct {
    InitialDelay time.Duration
    Increment    time.Duration
    MaxDelay     time.Duration
}

func NewLinearBackoff(initial, increment, max time.Duration) *LinearBackoff {
    return &LinearBackoff{
        InitialDelay: initial,
        Increment:    increment,
        MaxDelay:     max,
    }
}

func (l *LinearBackoff) NextDelay(attempt int) time.Duration {
    delay := l.InitialDelay + (l.Increment * time.Duration(attempt))
    if delay > l.MaxDelay {
        return l.MaxDelay
    }
    return delay
}

func (l *LinearBackoff) Reset() {}

// ------------------------------------------------------------------
// Exponential Backoff Strategy
// ------------------------------------------------------------------

// ExponentialBackoff doubles the delay with each attempt.
// delay = min(initial * multiplier^attempt, max)
//
// This is the classic approach from Ethernet's collision handling.
// Fast initial retries, then backs off quickly as failures persist.
//
// The multiplier is typically 2, giving delays of:
// 100ms, 200ms, 400ms, 800ms, 1.6s, 3.2s, 6.4s, ...
type ExponentialBackoff struct {
    // InitialDelay is the delay for the first retry (attempt 0).
    InitialDelay time.Duration

    // MaxDelay caps the delay to prevent unreasonably long waits.
    MaxDelay time.Duration

    // Multiplier determines how quickly delays grow.
    // 2.0 is standard (doubling), but you might use 1.5 for
    // gentler growth or 3.0 for faster backoff.
    Multiplier float64
}

// NewExponentialBackoff creates an exponential backoff with sensible defaults.
// Initial: 100ms, Max: 30s, Multiplier: 2.0
func NewExponentialBackoff() *ExponentialBackoff {
    return &ExponentialBackoff{
        InitialDelay: 100 * time.Millisecond,
        MaxDelay:     30 * time.Second,
        Multiplier:   2.0,
    }
}

func (e *ExponentialBackoff) NextDelay(attempt int) time.Duration {
    // Calculate: initial * multiplier^attempt
    delay := float64(e.InitialDelay) * math.Pow(e.Multiplier, float64(attempt))

    // Apply maximum cap
    if delay > float64(e.MaxDelay) {
        return e.MaxDelay
    }

    return time.Duration(delay)
}

func (e *ExponentialBackoff) Reset() {}

// ------------------------------------------------------------------
// Exponential Backoff with Full Jitter
// ------------------------------------------------------------------

// FullJitterBackoff adds randomization to exponential backoff.
// delay = random(0, min(initial * multiplier^attempt, max))
//
// This provides the best load distribution. The delay is
// completely random between 0 and the exponential ceiling.
//
// AWS analysis shows this reduces contention by ~86% compared
// to no jitter, at the cost of occasionally longer completion times.
type FullJitterBackoff struct {
    InitialDelay time.Duration
    MaxDelay     time.Duration
    Multiplier   float64

    // randMu protects the random number generator
    randMu sync.Mutex
    rng    *rand.Rand
}

func NewFullJitterBackoff() *FullJitterBackoff {
    return &FullJitterBackoff{
        InitialDelay: 100 * time.Millisecond,
        MaxDelay:     30 * time.Second,
        Multiplier:   2.0,
        rng:          rand.New(rand.NewSource(time.Now().UnixNano())),
    }
}

func (f *FullJitterBackoff) NextDelay(attempt int) time.Duration {
    // Calculate exponential ceiling
    ceiling := float64(f.InitialDelay) * math.Pow(f.Multiplier, float64(attempt))
    if ceiling > float64(f.MaxDelay) {
        ceiling = float64(f.MaxDelay)
    }

    // Full jitter: random between 0 and ceiling
    f.randMu.Lock()
    delay := f.rng.Float64() * ceiling
    f.randMu.Unlock()

    return time.Duration(delay)
}

func (f *FullJitterBackoff) Reset() {}

// ------------------------------------------------------------------
// Exponential Backoff with Equal Jitter
// ------------------------------------------------------------------

// EqualJitterBackoff splits the delay between a fixed and random component.
// delay = (ceiling / 2) + random(0, ceiling / 2)
//
// This guarantees at least half the exponential delay while
// still adding randomization. A middle ground between
// pure exponential (predictable but synchronized) and
// full jitter (well-distributed but potentially slow).
type EqualJitterBackoff struct {
    InitialDelay time.Duration
    MaxDelay     time.Duration
    Multiplier   float64

    randMu sync.Mutex
    rng    *rand.Rand
}

func NewEqualJitterBackoff() *EqualJitterBackoff {
    return &EqualJitterBackoff{
        InitialDelay: 100 * time.Millisecond,
        MaxDelay:     30 * time.Second,
        Multiplier:   2.0,
        rng:          rand.New(rand.NewSource(time.Now().UnixNano())),
    }
}

func (e *EqualJitterBackoff) NextDelay(attempt int) time.Duration {
    // Calculate exponential ceiling
    ceiling := float64(e.InitialDelay) * math.Pow(e.Multiplier, float64(attempt))
    if ceiling > float64(e.MaxDelay) {
        ceiling = float64(e.MaxDelay)
    }

    // Equal jitter: half fixed + half random
    fixed := ceiling / 2
    e.randMu.Lock()
    jitter := e.rng.Float64() * (ceiling / 2)
    e.randMu.Unlock()

    return time.Duration(fixed + jitter)
}

func (e *EqualJitterBackoff) Reset() {}

// ------------------------------------------------------------------
// Decorrelated Jitter (AWS Recommended)
// ------------------------------------------------------------------

// DecorrelatedJitterBackoff implements AWS's recommended algorithm.
// delay = min(max, random(base, lastDelay * 3))
//
// Unlike other strategies, this one depends on the PREVIOUS delay,
// not just the attempt number. This creates more varied delay
// sequences across clients, providing the best load distribution.
//
// AWS analysis shows this reduces contention by ~92% compared
// to no jitter—the best of all strategies tested.
type DecorrelatedJitterBackoff struct {
    BaseDelay time.Duration
    MaxDelay  time.Duration

    mu        sync.Mutex
    lastDelay time.Duration
    rng       *rand.Rand
}

func NewDecorrelatedJitterBackoff() *DecorrelatedJitterBackoff {
    return &DecorrelatedJitterBackoff{
        BaseDelay: 100 * time.Millisecond,
        MaxDelay:  30 * time.Second,
        rng:       rand.New(rand.NewSource(time.Now().UnixNano())),
    }
}

func (d *DecorrelatedJitterBackoff) NextDelay(attempt int) time.Duration {
    d.mu.Lock()
    defer d.mu.Unlock()

    // First attempt starts with base delay
    if attempt == 0 || d.lastDelay == 0 {
        d.lastDelay = d.BaseDelay
        return d.BaseDelay
    }

    // Subsequent attempts: random between base and 3x last delay
    minDelay := float64(d.BaseDelay)
    maxDelay := float64(d.lastDelay) * 3

    // Cap at maximum
    if maxDelay > float64(d.MaxDelay) {
        maxDelay = float64(d.MaxDelay)
    }

    // Ensure min <= max
    if minDelay > maxDelay {
        minDelay = maxDelay
    }

    // Random in range [min, max]
    delay := minDelay + d.rng.Float64()*(maxDelay-minDelay)
    d.lastDelay = time.Duration(delay)

    return d.lastDelay
}

func (d *DecorrelatedJitterBackoff) Reset() {
    d.mu.Lock()
    d.lastDelay = 0
    d.mu.Unlock()
}

// ------------------------------------------------------------------
// Comparison and Selection
// ------------------------------------------------------------------

/*
Strategy Comparison (based on AWS simulation with 100 competing clients):

| Strategy              | Work Completed | Total API Calls | Avg Completion Time |
|-----------------------|----------------|-----------------|---------------------|
| No backoff            | 100%           | 15,000+         | Fast but risky      |
| Fixed delay           | 100%           | 2,800           | Slow, synchronized  |
| Exponential           | 100%           | 2,100           | Fast, synchronized  |
| Exponential + Full    | 100%           | 1,500           | Moderate            |
| Exponential + Equal   | 100%           | 1,600           | Moderate            |
| Decorrelated          | 100%           | 1,400           | Best distribution   |

Key insights:
- Without jitter, clients synchronize their retries
- Full jitter provides good distribution but can be slow (sometimes picks near-0)
- Decorrelated jitter provides best overall balance
- All strategies eventually complete; the difference is system impact
*/
```

### Part 3: The Retryer — Orchestrating Retry Logic

Now we combine classification and backoff into a complete retry system:

```go
package retry

import (
    "context"
    "errors"
    "fmt"
    "log"
    "sync/atomic"
    "time"
)

// Retryer orchestrates retry attempts with configurable strategies.
// It handles the full retry lifecycle: classification, backoff,
// callbacks, and termination conditions.
type Retryer struct {
    // backoff determines wait times between attempts
    backoff BackoffStrategy

    // classifier determines which errors to retry
    classifier *ErrorClassifier

    // maxAttempts limits total retry attempts.
    // This includes the initial attempt, so maxAttempts=3 means
    // 1 initial + 2 retries maximum.
    maxAttempts int

    // maxElapsed limits total time spent retrying.
    // Useful for user-facing requests where total latency matters
    // more than individual attempt latency.
    maxElapsed time.Duration

    // onRetry is called before each retry attempt.
    // Useful for logging, metrics, or custom logic.
    onRetry func(attempt int, err error, delay time.Duration)

    // onExhausted is called when all retries are exhausted.
    onExhausted func(lastErr error, attempts int, elapsed time.Duration)

    // name identifies this retryer in logs and metrics
    name string

    // metrics tracks retry statistics
    metrics *RetryMetrics
}

// RetryMetrics tracks retry behavior for observability.
type RetryMetrics struct {
    TotalAttempts   int64
    TotalSuccesses  int64
    TotalFailures   int64
    TotalRetries    int64
    TotalExhausted  int64
}

// RetryerOption configures a Retryer.
type RetryerOption func(*Retryer)

// WithMaxAttempts sets the maximum number of attempts.
func WithMaxAttempts(n int) RetryerOption {
    return func(r *Retryer) {
        r.maxAttempts = n
    }
}

// WithMaxElapsed sets the maximum total retry duration.
func WithMaxElapsed(d time.Duration) RetryerOption {
    return func(r *Retryer) {
        r.maxElapsed = d
    }
}

// WithClassifier sets a custom error classifier.
func WithClassifier(c *ErrorClassifier) RetryerOption {
    return func(r *Retryer) {
        r.classifier = c
    }
}

// WithOnRetry sets the retry callback.
func WithOnRetry(fn func(attempt int, err error, delay time.Duration)) RetryerOption {
    return func(r *Retryer) {
        r.onRetry = fn
    }
}

// WithOnExhausted sets the exhaustion callback.
func WithOnExhausted(fn func(lastErr error, attempts int, elapsed time.Duration)) RetryerOption {
    return func(r *Retryer) {
        r.onExhausted = fn
    }
}

// WithName sets a name for logging and metrics.
func WithName(name string) RetryerOption {
    return func(r *Retryer) {
        r.name = name
    }
}

// NewRetryer creates a Retryer with the given backoff strategy.
func NewRetryer(backoff BackoffStrategy, opts ...RetryerOption) *Retryer {
    r := &Retryer{
        backoff:     backoff,
        classifier:  NewErrorClassifier(),
        maxAttempts: 5,
        maxElapsed:  2 * time.Minute,
        name:        "default",
        metrics:     &RetryMetrics{},
    }

    for _, opt := range opts {
        opt(r)
    }

    return r
}

// RetryResult contains detailed information about retry execution.
type RetryResult struct {
    // Success indicates whether the operation eventually succeeded
    Success bool

    // Attempts is the total number of attempts made
    Attempts int

    // Elapsed is the total time spent (including waits)
    Elapsed time.Duration

    // LastError is the final error (if failed)
    LastError error

    // Errors contains all errors encountered
    Errors []error

    // WasRetried indicates whether any retries occurred
    WasRetried bool
}

// Do executes the function with retries.
func (r *Retryer) Do(fn func() error) *RetryResult {
    return r.DoContext(context.Background(), func(ctx context.Context) error {
        return fn()
    })
}

// DoContext executes the function with retries and context support.
// The context can be used to cancel retries or impose deadlines.
func (r *Retryer) DoContext(ctx context.Context, fn func(context.Context) error) *RetryResult {
    result := &RetryResult{
        Errors: make([]error, 0),
    }

    // Reset backoff state for this execution
    r.backoff.Reset()

    startTime := time.Now()

    for attempt := 0; attempt < r.maxAttempts; attempt++ {
        atomic.AddInt64(&r.metrics.TotalAttempts, 1)
        result.Attempts = attempt + 1

        // Check context before attempting
        if ctx.Err() != nil {
            result.LastError = ctx.Err()
            result.Errors = append(result.Errors, ctx.Err())
            break
        }

        // Check elapsed time
        elapsed := time.Since(startTime)
        if elapsed >= r.maxElapsed {
            result.LastError = fmt.Errorf("retry timeout after %v", elapsed)
            break
        }

        // Execute the operation
        err := fn(ctx)

        if err == nil {
            // Success!
            atomic.AddInt64(&r.metrics.TotalSuccesses, 1)
            result.Success = true
            result.Elapsed = time.Since(startTime)
            return result
        }

        // Record the error
        result.Errors = append(result.Errors, err)
        result.LastError = err

        // Classify the error
        class, reason := r.classifier.Classify(err)

        // Check if we should retry
        if class == ClassNonRetryable {
            // Permanent error—don't retry
            log.Printf("[%s] Non-retryable error on attempt %d: %v (reason: %s)",
                r.name, attempt+1, err, reason)
            atomic.AddInt64(&r.metrics.TotalFailures, 1)
            break
        }

        if class == ClassCircuitOpen {
            // Circuit breaker is open—fail fast
            log.Printf("[%s] Circuit open, failing fast on attempt %d", r.name, attempt+1)
            atomic.AddInt64(&r.metrics.TotalFailures, 1)
            break
        }

        // Check if we've exhausted attempts
        if attempt >= r.maxAttempts-1 {
            log.Printf("[%s] Exhausted all %d attempts", r.name, r.maxAttempts)
            atomic.AddInt64(&r.metrics.TotalExhausted, 1)
            if r.onExhausted != nil {
                r.onExhausted(err, attempt+1, time.Since(startTime))
            }
            break
        }

        // Calculate delay
        delay := r.backoff.NextDelay(attempt)

        // For throttled errors, check for Retry-After hints
        if class == ClassThrottled {
            // Could extract Retry-After header here
            // For now, use a minimum delay for throttled requests
            minThrottleDelay := 5 * time.Second
            if delay < minThrottleDelay {
                delay = minThrottleDelay
            }
        }

        // Log the retry
        log.Printf("[%s] Attempt %d failed: %v (reason: %s). Retrying in %v",
            r.name, attempt+1, err, reason, delay)

        // Call retry callback
        if r.onRetry != nil {
            r.onRetry(attempt+1, err, delay)
        }

        atomic.AddInt64(&r.metrics.TotalRetries, 1)
        result.WasRetried = true

        // Wait with context
        select {
        case <-ctx.Done():
            result.LastError = ctx.Err()
            result.Errors = append(result.Errors, ctx.Err())
            result.Elapsed = time.Since(startTime)
            return result
        case <-time.After(delay):
            // Continue to next attempt
        }
    }

    atomic.AddInt64(&r.metrics.TotalFailures, 1)
    result.Elapsed = time.Since(startTime)
    return result
}

// DoWithResult executes a function that returns a result and error.
func (r *Retryer) DoWithResult(fn func() (interface{}, error)) (interface{}, *RetryResult) {
    var result interface{}

    retryResult := r.Do(func() error {
        var err error
        result, err = fn()
        return err
    })

    return result, retryResult
}

// GetMetrics returns a copy of the retry metrics.
func (r *Retryer) GetMetrics() RetryMetrics {
    return RetryMetrics{
        TotalAttempts:  atomic.LoadInt64(&r.metrics.TotalAttempts),
        TotalSuccesses: atomic.LoadInt64(&r.metrics.TotalSuccesses),
        TotalFailures:  atomic.LoadInt64(&r.metrics.TotalFailures),
        TotalRetries:   atomic.LoadInt64(&r.metrics.TotalRetries),
        TotalExhausted: atomic.LoadInt64(&r.metrics.TotalExhausted),
    }
}
```

### Part 4: Retry Budgets — Limiting Amplification

Even with good backoff, retries amplify load. Retry budgets cap how much amplification is allowed:

```go
package retry

import (
    "sync"
    "sync/atomic"
    "time"
)

// RetryBudget limits the rate of retries relative to successes.
// This prevents retry amplification from overwhelming services.
//
// The concept: for every N successful requests, allow M retries.
// If retries exceed this budget, additional failures fail fast
// without retry, giving the system breathing room.
//
// Example: With ratio=0.1 (10%), if you have 100 successful
// requests per second, you're allowed 10 retries per second.
// If failures spike and you'd exceed 10 retries/second, the
// excess requests fail immediately instead of retrying.
type RetryBudget struct {
    // ratio is the maximum ratio of retries to successes.
    // 0.1 means 10% of requests can be retries.
    ratio float64

    // minRetries ensures some retries are always allowed,
    // even during low-traffic periods.
    minRetries int64

    // window is the time window for calculating ratios.
    window time.Duration

    mu            sync.Mutex
    successes     *slidingCounter
    retriesUsed   *slidingCounter
    totalRequests int64
}

// slidingCounter tracks counts over a sliding time window.
// It divides the window into buckets for efficient updates.
type slidingCounter struct {
    buckets    []int64
    bucketSize time.Duration
    numBuckets int
    currentIdx int
    lastUpdate time.Time
    mu         sync.Mutex
}

func newSlidingCounter(window time.Duration, numBuckets int) *slidingCounter {
    return &slidingCounter{
        buckets:    make([]int64, numBuckets),
        bucketSize: window / time.Duration(numBuckets),
        numBuckets: numBuckets,
        lastUpdate: time.Now(),
    }
}

func (c *slidingCounter) add(delta int64) {
    c.mu.Lock()
    defer c.mu.Unlock()

    c.advance()
    c.buckets[c.currentIdx] += delta
}

func (c *slidingCounter) sum() int64 {
    c.mu.Lock()
    defer c.mu.Unlock()

    c.advance()

    var total int64
    for _, v := range c.buckets {
        total += v
    }
    return total
}

func (c *slidingCounter) advance() {
    now := time.Now()
    elapsed := now.Sub(c.lastUpdate)

    // Calculate how many buckets to advance
    bucketsToAdvance := int(elapsed / c.bucketSize)

    if bucketsToAdvance >= c.numBuckets {
        // Clear all buckets
        for i := range c.buckets {
            c.buckets[i] = 0
        }
        c.currentIdx = 0
    } else {
        // Clear and advance
        for i := 0; i < bucketsToAdvance; i++ {
            c.currentIdx = (c.currentIdx + 1) % c.numBuckets
            c.buckets[c.currentIdx] = 0
        }
    }

    c.lastUpdate = now
}

// NewRetryBudget creates a retry budget.
// ratio: maximum retries as a fraction of successes (e.g., 0.1 for 10%)
// minRetries: minimum retries allowed per window
// window: time window for calculating the budget
func NewRetryBudget(ratio float64, minRetries int64, window time.Duration) *RetryBudget {
    return &RetryBudget{
        ratio:       ratio,
        minRetries:  minRetries,
        window:      window,
        successes:   newSlidingCounter(window, 10),
        retriesUsed: newSlidingCounter(window, 10),
    }
}

// RecordSuccess records a successful request.
// This increases the retry budget.
func (b *RetryBudget) RecordSuccess() {
    b.successes.add(1)
    atomic.AddInt64(&b.totalRequests, 1)
}

// TryAcquire attempts to acquire a retry permit.
// Returns true if a retry is allowed, false if the budget is exhausted.
func (b *RetryBudget) TryAcquire() bool {
    successes := b.successes.sum()
    retriesUsed := b.retriesUsed.sum()

    // Calculate allowed retries
    // allowed = max(minRetries, successes * ratio)
    allowed := int64(float64(successes) * b.ratio)
    if allowed < b.minRetries {
        allowed = b.minRetries
    }

    // Check if we have budget remaining
    if retriesUsed >= allowed {
        return false
    }

    // Acquire the retry
    b.retriesUsed.add(1)
    atomic.AddInt64(&b.totalRequests, 1)

    return true
}

// Available returns the number of retries currently available.
func (b *RetryBudget) Available() int64 {
    successes := b.successes.sum()
    retriesUsed := b.retriesUsed.sum()

    allowed := int64(float64(successes) * b.ratio)
    if allowed < b.minRetries {
        allowed = b.minRetries
    }

    remaining := allowed - retriesUsed
    if remaining < 0 {
        return 0
    }
    return remaining
}

// Stats returns current budget statistics.
type BudgetStats struct {
    Successes      int64
    RetriesUsed    int64
    RetriesAllowed int64
    Remaining      int64
    Ratio          float64
}

func (b *RetryBudget) Stats() BudgetStats {
    successes := b.successes.sum()
    retriesUsed := b.retriesUsed.sum()

    allowed := int64(float64(successes) * b.ratio)
    if allowed < b.minRetries {
        allowed = b.minRetries
    }

    remaining := allowed - retriesUsed
    if remaining < 0 {
        remaining = 0
    }

    actualRatio := float64(0)
    if successes > 0 {
        actualRatio = float64(retriesUsed) / float64(successes)
    }

    return BudgetStats{
        Successes:      successes,
        RetriesUsed:    retriesUsed,
        RetriesAllowed: allowed,
        Remaining:      remaining,
        Ratio:          actualRatio,
    }
}

// BudgetedRetryer wraps a Retryer with retry budget enforcement.
type BudgetedRetryer struct {
    retryer *Retryer
    budget  *RetryBudget
}

// NewBudgetedRetryer creates a retryer that respects a retry budget.
func NewBudgetedRetryer(backoff BackoffStrategy, budget *RetryBudget, opts ...RetryerOption) *BudgetedRetryer {
    return &BudgetedRetryer{
        retryer: NewRetryer(backoff, opts...),
        budget:  budget,
    }
}

// Do executes with budget-constrained retries.
func (b *BudgetedRetryer) Do(fn func() error) *RetryResult {
    return b.DoContext(context.Background(), func(ctx context.Context) error {
        return fn()
    })
}

// DoContext executes with budget-constrained retries and context.
func (b *BudgetedRetryer) DoContext(ctx context.Context, fn func(context.Context) error) *RetryResult {
    result := &RetryResult{
        Errors: make([]error, 0),
    }

    startTime := time.Now()

    for attempt := 0; attempt < b.retryer.maxAttempts; attempt++ {
        result.Attempts = attempt + 1

        // Check context
        if ctx.Err() != nil {
            result.LastError = ctx.Err()
            result.Elapsed = time.Since(startTime)
            return result
        }

        // Execute
        err := fn(ctx)

        if err == nil {
            // Success!
            b.budget.RecordSuccess()
            result.Success = true
            result.Elapsed = time.Since(startTime)
            return result
        }

        result.Errors = append(result.Errors, err)
        result.LastError = err

        // Check if error is retryable
        class, _ := b.retryer.classifier.Classify(err)
        if class == ClassNonRetryable {
            break
        }

        // Check if we've exhausted attempts
        if attempt >= b.retryer.maxAttempts-1 {
            break
        }

        // Try to acquire retry budget
        if !b.budget.TryAcquire() {
            // Budget exhausted—fail fast
            result.LastError = fmt.Errorf("retry budget exhausted: %w", err)
            break
        }

        result.WasRetried = true

        // Wait with backoff
        delay := b.retryer.backoff.NextDelay(attempt)
        select {
        case <-ctx.Done():
            result.LastError = ctx.Err()
            result.Elapsed = time.Since(startTime)
            return result
        case <-time.After(delay):
        }
    }

    result.Elapsed = time.Since(startTime)
    return result
}
```

### Part 5: Idempotency — Making Retries Safe

Retries are only safe if the operation is idempotent—repeating it produces the same result. For operations with side effects (payments, orders), we need idempotency keys:

```go
package retry

import (
    "context"
    "crypto/sha256"
    "encoding/hex"
    "encoding/json"
    "errors"
    "fmt"
    "sync"
    "time"
)

// IdempotencyKey uniquely identifies an operation.
// The same key should always produce the same result.
type IdempotencyKey string

// IdempotencyRecord stores the result of an idempotent operation.
type IdempotencyRecord struct {
    Key        IdempotencyKey `json:"key"`
    Status     string         `json:"status"` // "pending", "completed", "failed"
    Response   []byte         `json:"response"`
    Error      string         `json:"error,omitempty"`
    CreatedAt  time.Time      `json:"created_at"`
    CompletedAt time.Time     `json:"completed_at,omitempty"`
    ExpiresAt  time.Time      `json:"expires_at"`
    // Fingerprint validates that retry requests match the original
    Fingerprint string        `json:"fingerprint"`
}

// IdempotencyStore persists idempotency records.
// In production, use Redis or a database for distributed systems.
type IdempotencyStore interface {
    // Get retrieves a record by key. Returns nil if not found.
    Get(ctx context.Context, key IdempotencyKey) (*IdempotencyRecord, error)

    // Create atomically creates a new record if the key doesn't exist.
    // Returns ErrKeyExists if the key already exists.
    Create(ctx context.Context, record *IdempotencyRecord) error

    // Update updates an existing record.
    Update(ctx context.Context, record *IdempotencyRecord) error

    // Delete removes a record.
    Delete(ctx context.Context, key IdempotencyKey) error
}

var ErrKeyExists = errors.New("idempotency key already exists")
var ErrFingerprintMismatch = errors.New("request fingerprint doesn't match original")

// InMemoryIdempotencyStore provides a simple in-memory implementation.
// Use only for testing or single-instance deployments.
type InMemoryIdempotencyStore struct {
    mu      sync.RWMutex
    records map[IdempotencyKey]*IdempotencyRecord
}

func NewInMemoryIdempotencyStore() *InMemoryIdempotencyStore {
    store := &InMemoryIdempotencyStore{
        records: make(map[IdempotencyKey]*IdempotencyRecord),
    }
    // Start cleanup goroutine
    go store.periodicCleanup()
    return store
}

func (s *InMemoryIdempotencyStore) Get(ctx context.Context, key IdempotencyKey) (*IdempotencyRecord, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    record, exists := s.records[key]
    if !exists {
        return nil, nil
    }

    // Check expiration
    if time.Now().After(record.ExpiresAt) {
        return nil, nil
    }

    // Return a copy to prevent mutation
    recordCopy := *record
    return &recordCopy, nil
}

func (s *InMemoryIdempotencyStore) Create(ctx context.Context, record *IdempotencyRecord) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    if existing, exists := s.records[record.Key]; exists {
        if time.Now().Before(existing.ExpiresAt) {
            return ErrKeyExists
        }
        // Expired, allow overwrite
    }

    s.records[record.Key] = record
    return nil
}

func (s *InMemoryIdempotencyStore) Update(ctx context.Context, record *IdempotencyRecord) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    s.records[record.Key] = record
    return nil
}

func (s *InMemoryIdempotencyStore) Delete(ctx context.Context, key IdempotencyKey) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    delete(s.records, key)
    return nil
}

func (s *InMemoryIdempotencyStore) periodicCleanup() {
    ticker := time.NewTicker(time.Minute)
    for range ticker.C {
        s.mu.Lock()
        now := time.Now()
        for key, record := range s.records {
            if now.After(record.ExpiresAt) {
                delete(s.records, key)
            }
        }
        s.mu.Unlock()
    }
}

// IdempotentExecutor ensures operations are executed exactly once.
// Even if the same request is received multiple times (due to
// retries, network issues, or user double-clicks), the operation
// runs only once and all requests receive the same response.
type IdempotentExecutor struct {
    store IdempotencyStore
    ttl   time.Duration
}

func NewIdempotentExecutor(store IdempotencyStore, ttl time.Duration) *IdempotentExecutor {
    return &IdempotentExecutor{
        store: store,
        ttl:   ttl,
    }
}

// OperationResult contains the result of an idempotent operation.
type OperationResult struct {
    Response    []byte
    Error       error
    WasCached   bool
    WasExecuted bool
}

// Execute runs an operation idempotently.
// If the key has been seen before, returns the cached result.
// If new, executes the operation and caches the result.
//
// The fingerprint should be a hash of the request parameters.
// If a retry comes in with a different fingerprint (different
// parameters but same idempotency key), execution is refused.
func (e *IdempotentExecutor) Execute(
    ctx context.Context,
    key IdempotencyKey,
    fingerprint string,
    operation func(ctx context.Context) ([]byte, error),
) (*OperationResult, error) {
    // Check for existing record
    record, err := e.store.Get(ctx, key)
    if err != nil {
        return nil, fmt.Errorf("failed to check idempotency store: %w", err)
    }

    if record != nil {
        // Validate fingerprint matches
        if record.Fingerprint != fingerprint {
            return nil, ErrFingerprintMismatch
        }

        // Return based on status
        switch record.Status {
        case "completed":
            return &OperationResult{
                Response:  record.Response,
                WasCached: true,
            }, nil

        case "failed":
            return &OperationResult{
                Error:     errors.New(record.Error),
                WasCached: true,
            }, nil

        case "pending":
            // Another request is processing. Wait and check again.
            // In production, you might poll or use notifications.
            return nil, errors.New("operation in progress")
        }
    }

    // Create pending record to prevent concurrent execution
    newRecord := &IdempotencyRecord{
        Key:         key,
        Status:      "pending",
        Fingerprint: fingerprint,
        CreatedAt:   time.Now(),
        ExpiresAt:   time.Now().Add(e.ttl),
    }

    err = e.store.Create(ctx, newRecord)
    if err != nil {
        if errors.Is(err, ErrKeyExists) {
            // Race condition—another request claimed the key
            // Retry logic should handle this
            return nil, errors.New("operation claimed by another request")
        }
        return nil, fmt.Errorf("failed to create idempotency record: %w", err)
    }

    // Execute the operation
    response, execErr := operation(ctx)

    // Update record with result
    if execErr != nil {
        newRecord.Status = "failed"
        newRecord.Error = execErr.Error()
    } else {
        newRecord.Status = "completed"
        newRecord.Response = response
    }
    newRecord.CompletedAt = time.Now()

    // Update store (best effort—operation already completed)
    if updateErr := e.store.Update(ctx, newRecord); updateErr != nil {
        // Log but don't fail—the operation succeeded
        fmt.Printf("warning: failed to update idempotency record: %v\n", updateErr)
    }

    return &OperationResult{
        Response:    response,
        Error:       execErr,
        WasExecuted: true,
    }, nil
}

// GenerateKey creates an idempotency key from components.
// Use consistent components: user ID, operation type, and
// a client-provided nonce or request parameters.
func GenerateKey(components ...string) IdempotencyKey {
    hash := sha256.New()
    for _, c := range components {
        hash.Write([]byte(c))
        hash.Write([]byte{0}) // Separator
    }
    return IdempotencyKey(hex.EncodeToString(hash.Sum(nil))[:32])
}

// GenerateFingerprint creates a fingerprint from request data.
func GenerateFingerprint(data interface{}) (string, error) {
    bytes, err := json.Marshal(data)
    if err != nil {
        return "", err
    }
    hash := sha256.Sum256(bytes)
    return hex.EncodeToString(hash[:])[:16], nil
}
```

### Part 6: HTTP Client with Retries

Let's put it all together in a production-ready HTTP client:

```go
package retry

import (
    "bytes"
    "context"
    "fmt"
    "io"
    "net/http"
    "strconv"
    "time"
)

// RetryableHTTPClient wraps http.Client with retry capabilities.
type RetryableHTTPClient struct {
    client     *http.Client
    retryer    *Retryer
    budget     *RetryBudget
}

// HTTPClientConfig configures the retryable HTTP client.
type HTTPClientConfig struct {
    Timeout     time.Duration
    MaxAttempts int
    Backoff     BackoffStrategy

    // RetryBudgetRatio limits retries as a fraction of successes.
    // Set to 0 to disable retry budgeting.
    RetryBudgetRatio float64
}

// DefaultHTTPClientConfig returns sensible defaults.
func DefaultHTTPClientConfig() HTTPClientConfig {
    return HTTPClientConfig{
        Timeout:          30 * time.Second,
        MaxAttempts:      4,
        Backoff:          NewDecorrelatedJitterBackoff(),
        RetryBudgetRatio: 0.2, // 20% retry budget
    }
}

// NewRetryableHTTPClient creates an HTTP client with retry support.
func NewRetryableHTTPClient(config HTTPClientConfig) *RetryableHTTPClient {
    classifier := NewErrorClassifier()

    retryer := NewRetryer(
        config.Backoff,
        WithMaxAttempts(config.MaxAttempts),
        WithClassifier(classifier),
        WithName("http-client"),
    )

    var budget *RetryBudget
    if config.RetryBudgetRatio > 0 {
        budget = NewRetryBudget(config.RetryBudgetRatio, 10, time.Minute)
    }

    return &RetryableHTTPClient{
        client: &http.Client{
            Timeout: config.Timeout,
        },
        retryer: retryer,
        budget:  budget,
    }
}

// Do performs an HTTP request with automatic retries.
func (c *RetryableHTTPClient) Do(req *http.Request) (*http.Response, error) {
    var resp *http.Response
    var bodyBytes []byte

    // Read and buffer the body for potential retries
    if req.Body != nil {
        var err error
        bodyBytes, err = io.ReadAll(req.Body)
        if err != nil {
            return nil, fmt.Errorf("failed to read request body: %w", err)
        }
        req.Body.Close()
    }

    result := c.retryer.DoContext(req.Context(), func(ctx context.Context) error {
        // Clone request for this attempt
        reqCopy := req.Clone(ctx)

        // Reset body for retry
        if bodyBytes != nil {
            reqCopy.Body = io.NopCloser(bytes.NewReader(bodyBytes))
            reqCopy.ContentLength = int64(len(bodyBytes))
        }

        var err error
        resp, err = c.client.Do(reqCopy)
        if err != nil {
            return err
        }

        // Check if status indicates retry
        if isRetryableStatus(resp.StatusCode) {
            // Check retry budget before allowing retry
            if c.budget != nil && !c.budget.TryAcquire() {
                // Budget exhausted—accept the error response
                return nil
            }

            // Handle Retry-After header
            if retryAfter := resp.Header.Get("Retry-After"); retryAfter != "" {
                if delay := parseRetryAfter(retryAfter); delay > 0 {
                    time.Sleep(delay)
                }
            }

            // Drain body to allow connection reuse
            io.Copy(io.Discard, resp.Body)
            resp.Body.Close()

            return &HTTPError{
                StatusCode: resp.StatusCode,
                Status:     resp.Status,
            }
        }

        // Record success for retry budget
        if c.budget != nil {
            c.budget.RecordSuccess()
        }

        return nil
    })

    if !result.Success {
        if resp != nil {
            // Return the response even on "failure"—it might be
            // a legitimate 4xx that the caller should handle
            return resp, nil
        }
        return nil, result.LastError
    }

    return resp, nil
}

// Get performs a GET request with retries.
func (c *RetryableHTTPClient) Get(ctx context.Context, url string) (*http.Response, error) {
    req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
    if err != nil {
        return nil, err
    }
    return c.Do(req)
}

// Post performs a POST request with retries.
// Note: POST is only safe to retry if the endpoint is idempotent.
// Use idempotency keys when appropriate.
func (c *RetryableHTTPClient) Post(
    ctx context.Context,
    url string,
    contentType string,
    body []byte,
) (*http.Response, error) {
    req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
    if err != nil {
        return nil, err
    }
    req.Header.Set("Content-Type", contentType)
    return c.Do(req)
}

// PostIdempotent performs a POST with idempotency key.
func (c *RetryableHTTPClient) PostIdempotent(
    ctx context.Context,
    url string,
    contentType string,
    body []byte,
    idempotencyKey string,
) (*http.Response, error) {
    req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
    if err != nil {
        return nil, err
    }
    req.Header.Set("Content-Type", contentType)
    req.Header.Set("Idempotency-Key", idempotencyKey)
    return c.Do(req)
}

func isRetryableStatus(status int) bool {
    switch status {
    case http.StatusRequestTimeout,      // 408
         http.StatusTooManyRequests,      // 429
         http.StatusBadGateway,           // 502
         http.StatusServiceUnavailable,   // 503
         http.StatusGatewayTimeout:       // 504
        return true
    default:
        return false
    }
}

func parseRetryAfter(value string) time.Duration {
    // Try parsing as seconds
    if seconds, err := strconv.Atoi(value); err == nil {
        return time.Duration(seconds) * time.Second
    }

    // Try parsing as HTTP-date
    if t, err := http.ParseTime(value); err == nil {
        delay := time.Until(t)
        if delay > 0 {
            return delay
        }
    }

    return 0
}
```

### Part 7: Request Hedging — Speculative Retries for Latency

Sometimes the first request isn't failing—it's just slow. Hedging sends speculative retries before the first request completes:

```go
package retry

import (
    "context"
    "sync"
    "time"
)

// Hedger performs hedged requests for latency reduction.
// If the first request is taking too long, it speculatively
// sends additional requests. The first successful response wins.
//
// This is different from retry (which waits for failure):
// - Retry: request fails → wait → retry
// - Hedge: request is slow → send another while first is still pending
//
// Use hedging for read-only, idempotent operations where latency
// matters more than resource efficiency.
type Hedger struct {
    // hedgeDelay is how long to wait before sending a hedge request.
    // This should be based on your P95 or P99 latency.
    hedgeDelay time.Duration

    // maxHedges is the maximum number of hedge requests.
    // With maxHedges=2, you might have up to 3 concurrent requests.
    maxHedges int

    // budget limits hedging when the system is under stress.
    budget *RetryBudget
}

func NewHedger(hedgeDelay time.Duration, maxHedges int) *Hedger {
    return &Hedger{
        hedgeDelay: hedgeDelay,
        maxHedges:  maxHedges,
        // Small budget since hedges are speculative
        budget:     NewRetryBudget(0.05, 5, time.Minute),
    }
}

// HedgedResult contains the result of a hedged execution.
type HedgedResult struct {
    Value       interface{}
    Error       error
    HedgeIndex  int           // Which attempt succeeded (0 = original)
    TotalTime   time.Duration
    WasHedged   bool
}

// Do executes a function with hedging.
// The function should be safe to call concurrently and should
// respect context cancellation.
func (h *Hedger) Do(
    ctx context.Context,
    fn func(ctx context.Context) (interface{}, error),
) *HedgedResult {
    startTime := time.Now()

    // Create a cancellable context for all attempts
    ctx, cancel := context.WithCancel(ctx)
    defer cancel()

    // Channel to receive results
    type attemptResult struct {
        value interface{}
        err   error
        index int
    }
    resultCh := make(chan attemptResult, h.maxHedges+1)

    // Track active goroutines
    var wg sync.WaitGroup

    // Launch initial request
    wg.Add(1)
    go func() {
        defer wg.Done()
        value, err := fn(ctx)
        select {
        case resultCh <- attemptResult{value, err, 0}:
        case <-ctx.Done():
        }
    }()

    hedgeCount := 0
    hedgeTimer := time.NewTimer(h.hedgeDelay)
    defer hedgeTimer.Stop()

    for {
        select {
        case result := <-resultCh:
            // Got a result
            if result.err == nil {
                // Success! Cancel other attempts
                cancel()
                return &HedgedResult{
                    Value:      result.value,
                    HedgeIndex: result.index,
                    TotalTime:  time.Since(startTime),
                    WasHedged:  result.index > 0,
                }
            }
            // Failure—continue waiting for other attempts
            // If all attempts fail, we'll return the last error

        case <-hedgeTimer.C:
            // Time to hedge
            if hedgeCount < h.maxHedges {
                // Check budget
                if h.budget.TryAcquire() {
                    hedgeCount++
                    idx := hedgeCount

                    wg.Add(1)
                    go func() {
                        defer wg.Done()
                        value, err := fn(ctx)
                        select {
                        case resultCh <- attemptResult{value, err, idx}:
                        case <-ctx.Done():
                        }
                    }()

                    // Reset timer for next potential hedge
                    hedgeTimer.Reset(h.hedgeDelay)
                }
            }

        case <-ctx.Done():
            return &HedgedResult{
                Error:     ctx.Err(),
                TotalTime: time.Since(startTime),
            }
        }
    }
}

// HedgedHTTPClient applies hedging to HTTP requests.
type HedgedHTTPClient struct {
    client *RetryableHTTPClient
    hedger *Hedger
}

func NewHedgedHTTPClient(config HTTPClientConfig, hedgeDelay time.Duration) *HedgedHTTPClient {
    return &HedgedHTTPClient{
        client: NewRetryableHTTPClient(config),
        hedger: NewHedger(hedgeDelay, 2),
    }
}

// Get performs a hedged GET request.
func (c *HedgedHTTPClient) Get(ctx context.Context, url string) (*http.Response, error) {
    result := c.hedger.Do(ctx, func(ctx context.Context) (interface{}, error) {
        return c.client.Get(ctx, url)
    })

    if result.Error != nil {
        return nil, result.Error
    }
    return result.Value.(*http.Response), nil
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        RETRY ARCHITECTURE                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                        APPLICATION                                │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │   │
│  │  │  Service A  │  │  Service B  │  │  Service C  │              │   │
│  │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘              │   │
│  │         │                │                │                      │   │
│  └─────────┼────────────────┼────────────────┼──────────────────────┘   │
│            │                │                │                          │
│            ▼                ▼                ▼                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                    RETRY LAYER                                    │   │
│  │                                                                   │   │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────────┐  │   │
│  │  │   Classifier    │  │    Backoff      │  │     Budget       │  │   │
│  │  │                 │  │                 │  │                  │  │   │
│  │  │ • HTTP Status   │  │ • Exponential   │  │ • Success Count  │  │   │
│  │  │ • Network Error │  │ • Jitter        │  │ • Retry Count    │  │   │
│  │  │ • Timeout       │  │ • Decorrelated  │  │ • Rate Limit     │  │   │
│  │  │ • Custom Rules  │  │                 │  │                  │  │   │
│  │  └────────┬────────┘  └────────┬────────┘  └────────┬─────────┘  │   │
│  │           │                    │                    │            │   │
│  │           ▼                    ▼                    ▼            │   │
│  │  ┌────────────────────────────────────────────────────────────┐  │   │
│  │  │                      RETRYER                               │  │   │
│  │  │                                                            │  │   │
│  │  │  Request ──┬──► Attempt 1 ──► Success? ──► Return         │  │   │
│  │  │            │         │                                     │  │   │
│  │  │            │         ▼ (fail)                              │  │   │
│  │  │            │   Classify Error                              │  │   │
│  │  │            │         │                                     │  │   │
│  │  │            │    ┌────┴────┐                                │  │   │
│  │  │            │    │Retryable│──No──► Return Error            │  │   │
│  │  │            │    └────┬────┘                                │  │   │
│  │  │            │         │ Yes                                 │  │   │
│  │  │            │    ┌────┴────┐                                │  │   │
│  │  │            │    │ Budget  │──No──► Return Error            │  │   │
│  │  │            │    │Available│       (budget exhausted)       │  │   │
│  │  │            │    └────┬────┘                                │  │   │
│  │  │            │         │ Yes                                 │  │   │
│  │  │            │   Calculate Backoff                           │  │   │
│  │  │            │         │                                     │  │   │
│  │  │            │      Wait...                                  │  │   │
│  │  │            │         │                                     │  │   │
│  │  │            └─────────┼───► Attempt 2 ──► ...               │  │   │
│  │  │                      │                                     │  │   │
│  │  └──────────────────────┼─────────────────────────────────────┘  │   │
│  │                         │                                        │   │
│  └─────────────────────────┼────────────────────────────────────────┘   │
│                            │                                            │
│                            ▼                                            │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                    IDEMPOTENCY LAYER                              │   │
│  │                                                                   │   │
│  │   Request ──► Check Key ──┬──► Found? ──► Return Cached          │   │
│  │              in Store     │                                       │   │
│  │                           │                                       │   │
│  │                           ▼ (not found)                           │   │
│  │                      Create Pending                               │   │
│  │                           │                                       │   │
│  │                      Execute Op                                   │   │
│  │                           │                                       │   │
│  │                      Store Result                                 │   │
│  │                           │                                       │   │
│  │                      Return Response                              │   │
│  │                                                                   │   │
│  └───────────────────────────────────────────────────────────────────┘   │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘


BACKOFF COMPARISON
==================

Attempt  │ Fixed   │ Linear  │ Exponential │ With Jitter │ Decorrelated
─────────┼─────────┼─────────┼─────────────┼─────────────┼──────────────
  1      │ 1000ms  │ 1000ms  │   100ms     │  0-100ms    │   100ms
  2      │ 1000ms  │ 1500ms  │   200ms     │  0-200ms    │  100-300ms
  3      │ 1000ms  │ 2000ms  │   400ms     │  0-400ms    │  100-600ms*
  4      │ 1000ms  │ 2500ms  │   800ms     │  0-800ms    │  100-1200ms*
  5      │ 1000ms  │ 3000ms  │  1600ms     │  0-1600ms   │  100-2400ms*

* Decorrelated: range depends on previous actual delay


JITTER VISUALIZATION
====================

100 clients, all fail simultaneously, retry after 1 second base:

No Jitter:
t=0.0s  │████████████████████████████████████████████████████████████│
t=1.0s  │████████████████████████████████████████████████████████████│
t=2.0s  │████████████████████████████████████████████████████████████│
        └──────────────────────────────────────────────────────────────
        All clients synchronized - thundering herd!

Full Jitter:
t=0.0s  │████████████████████████████████████████████████████████████│
t=0.2s  │████                                                         │
t=0.4s  │██████                                                       │
t=0.6s  │████████                                                     │
t=0.8s  │█████████                                                    │
t=1.0s  │████████                                                     │
        └──────────────────────────────────────────────────────────────
        Retries spread over full window - no spike!
```

---

## ⚖️ Tradeoffs

| Strategy | Pros | Cons | When to Use |
|----------|------|------|-------------|
| **No Retry** | Simple, no amplification | Any transient failure visible to user | User-initiated actions with clear feedback |
| **Fixed Backoff** | Simple, predictable | Thundering herd, doesn't adapt | Simple apps, debugging |
| **Exponential** | Adapts to severity | Still synchronized | Internal services with low concurrency |
| **Full Jitter** | Best distribution | Sometimes very short delays | High-concurrency systems |
| **Decorrelated** | Best overall | Complex, stateful | Production distributed systems |
| **Hedging** | Lower latency | Higher resource usage | Latency-critical reads |

| Decision | Option A | Option B | Recommendation |
|----------|----------|----------|----------------|
| Retry budget | Strict (10%) | Lenient (50%) | Start strict, measure, adjust |
| Max attempts | Few (3) | Many (10) | 3-5 for user-facing, more for background |
| Initial delay | Short (100ms) | Long (1s) | Short for known-fast services |
| Max delay | Short (10s) | Long (5min) | Match your timeout expectations |
| Idempotency TTL | Short (1h) | Long (24h) | Match your retry window + margin |

---

## 📝 Summary

Retry strategies transform temporary failures into transparent recovery—but require careful design to avoid making failures worse.

**Core principles:**
1. **Classify errors**: Only retry transient failures. Permanent errors should fail fast.
2. **Exponential backoff**: Start fast, slow down as failures persist. This reduces load on struggling services.
3. **Add jitter**: Randomize delays to prevent synchronized retry storms. Decorrelated jitter provides the best distribution.
4. **Budget retries**: Cap amplification. If you're doing more retries than successes, something is wrong.
5. **Ensure idempotency**: Retries must be safe. Use idempotency keys for operations with side effects.
6. **Consider hedging**: For latency-sensitive reads, speculative retries can reduce tail latency.

**Implementation checklist:**
- [ ] Error classification that distinguishes retryable from permanent
- [ ] Exponential backoff with decorrelated jitter
- [ ] Respect for Retry-After headers
- [ ] Retry budget enforcement
- [ ] Idempotency key support for non-idempotent operations
- [ ] Metrics: retry rate, success rate, latency by attempt
- [ ] Circuit breaker integration (fail fast when downstream is unhealthy)
- [ ] Context cancellation support

---

## ❓ Questions to Think About

### 1. How would you handle a "poison request" that always fails but keeps retrying across restarts?

A poison request is one that fails consistently—maybe due to a bug triggered by specific input—but retries forever because the error looks transient.

**Detection approaches:**
- **Request fingerprinting**: Hash the request and track failure counts per hash. After N failures of the same fingerprint, quarantine it.
- **Dead letter queue**: After exhausting retries, send to a DLQ for human inspection rather than discarding.
- **Circuit breaker per request type**: If a specific operation type (e.g., "import large file") has high failure rates, circuit-break that operation.

**Prevention approaches:**
- **Idempotency with failure recording**: If the same idempotency key fails repeatedly, the stored result is the failure—don't re-execute.
- **Request TTL**: Include an "expires at" timestamp. If the request is too old when it finally succeeds, reject it anyway.

**The key insight**: not all "transient" errors are transient. A 500 caused by a database timeout is different from a 500 caused by a code bug. The former will recover; the latter won't.

### 2. Should you retry writes differently than reads?

Yes, fundamentally differently.

**Reads** are naturally idempotent—reading the same data twice gives the same result (assuming no concurrent writes). Retrying a failed read is always safe.

**Writes** change state. Retrying a write without idempotency guarantees can cause duplicates:
- Double payment
- Duplicate order
- Double message send

**Strategy for writes:**
1. **Require idempotency key**: Client provides a unique ID for the operation
2. **Server-side deduplication**: Check if key was seen before, return cached result
3. **Careful status code mapping**: A 500 after the write succeeded is dangerous—the client shouldn't retry

**Strategy for reads:**
- Can retry more aggressively
- Can use hedging
- No idempotency concerns

### 3. How would you implement "exactly-once" semantics across multiple services?

True exactly-once in distributed systems is impossible (see: Two Generals Problem). But we can achieve "effectively-once" through careful design:

**Producer side:**
- Generate unique message ID before sending
- Persist "in-flight" status before sending
- Mark complete after acknowledgment
- On recovery, retry any in-flight messages (dedup on consumer side)

**Consumer side:**
- Track processed message IDs
- Before processing, check if already processed
- Process and record completion atomically (if possible)
- If not atomic: use idempotent operations

**Cross-service coordination:**
```
Service A                    Service B
    │                            │
    │ 1. Generate ID: "msg-123"  │
    │ 2. Persist intent          │
    │                            │
    │──── msg-123 ────────────►  │
    │                            │ 3. Check: seen msg-123?
    │                            │ 4. No: process + record
    │◄─── ack ─────────────────  │
    │                            │
    │ 5. Mark complete           │
    │                            │
    │──── msg-123 ────────────►  │ (retry due to timeout)
    │                            │ 6. Check: seen msg-123?
    │◄─── ack (from cache) ────  │ 7. Yes: return cached
```

### 4. What's the right retry strategy for a payment system?

Payments require extreme care because failures can mean lost money (under-charging) or double-charging (over-charging).

**Strategy:**

1. **Pre-authorization**: Create a pending record before attempting payment. Never retry without checking this record.

2. **Idempotency at every layer:**
   - Client → API: Client-provided idempotency key
   - API → Payment processor: Our internal transaction ID
   - Payment processor: Their dedup mechanism

3. **Conservative retry policy:**
   - Fewer retries (3 max)
   - Longer delays (start at 1s, not 100ms)
   - Only retry on clear transient errors (network timeout, 503)
   - Never retry ambiguous failures (timeout during processing)

4. **Reconciliation:**
   - Scheduled job compares our records with payment processor
   - Catches any discrepancies (we think paid, they say not)
   - Human review for mismatches

5. **Timeouts that acknowledge reality:**
   - If payment processor doesn't respond in 30s, don't retry
   - Instead, record as "unknown" and reconcile later

### 5. How do you prevent retry storms during partial outages?

Partial outages are particularly dangerous because they combine high failure rates with enough successes to keep systems "trying."

**Prevention strategies:**

1. **Adaptive retry budgets:**
   - Normal: 20% of successes can be retries
   - When success rate drops below 50%: Reduce to 5%
   - When success rate drops below 10%: Stop retries entirely

2. **Distributed circuit breakers:**
   - Propagate circuit state across instances
   - If 3+ instances see failures, all should open their circuits
   - Prevents the "one healthy instance gets all traffic" problem

3. **Request shedding:**
   - When detecting overload, reject requests at ingress
   - Better to fail fast for some users than slow for all users

4. **Queue-based load leveling:**
   - During partial outage, queue requests instead of retrying
   - Process queue when healthy, with rate limiting
   - Prevents retry amplification

5. **Coordinated backoff:**
   - Use consistent hashing on request ID for jitter seed
   - Same request always gets same jitter
   - Prevents "new jitter each retry" from eventually synchronizing

### 6. When should you use hedging vs. retries?

Hedging (speculative parallel requests) and retries (sequential after failure) serve different purposes:

**Use hedging when:**
- Operation is read-only
- Latency matters more than resource efficiency
- Variance is high (some requests randomly slow)
- You have capacity headroom

**Use retries when:**
- Operation has side effects
- Resources are constrained
- Failures are clear (not just slow)
- Sequential execution is required

**Hybrid approach:**
```
Request comes in
│
├─► Start request A
│   │
│   └─► Timer (P99 latency)
│       │
│       └─► Start hedge B (if A not done)
│           │
│           ├─► A or B succeeds → Return, cancel other
│           │
│           └─► Both fail → Retry with backoff
```

**Warning signs you're over-hedging:**
- CPU usage spikes during normal operation
- Success rate > 150% of request rate
- Downstream services complaining about load

### 7. How do you handle retries for operations that partially succeeded?

Partial success is the nightmare scenario: we sent a request, part of it worked, part failed. Retrying might duplicate the successful part.

**Example**: Order creation that sends email confirmation:
- Database insert: Success
- Inventory update: Success
- Email send: Failure

If we retry the whole operation, we might create duplicate orders.

**Strategies:**

1. **Saga pattern with compensation:**
   - Each step has a compensating action
   - On failure, run compensating actions for completed steps
   - Retry from the beginning

2. **Checkpoint-based retry:**
   - Record each successful step
   - On retry, skip completed steps
   - Requires idempotent steps OR exclusive execution

3. **Atomic operations:**
   - Restructure to make the operation atomic
   - Use database transactions
   - Move non-critical work (email) to background queue

4. **Eventual consistency:**
   - Accept partial success
   - Separate background process reconciles state
   - "Missing email" is handled by "resend confirmation" job

### 8. What metrics should you track for retry health?

**Core metrics:**

1. **Retry rate**: `retries / total_requests`
   - Alert if > 5%
   - Investigate if > 1%

2. **Success-after-retry rate**: `(requests_that_needed_retry AND succeeded) / retries`
   - If low, retries aren't helping

3. **Retry exhaustion rate**: `requests_that_exhausted_retries / requests_that_retried`
   - If high, either max attempts is too low or failures are permanent

4. **Latency by attempt**:
   - P50/P95/P99 for first attempt
   - P50/P95/P99 for requests that required retry
   - Difference shows retry cost

5. **Budget utilization**: `retries_used / retries_allowed`
   - If consistently near 100%, budget too low or something's wrong

**Dashboard example:**
```
┌────────────────────────────────────────────────┐
│ Payment Service Retry Health                    │
├────────────────────────────────────────────────┤
│ Retry Rate:           2.3% ✓                   │
│ Success After Retry:  87% ✓                    │
│ Exhaustion Rate:      0.4% ✓                   │
│ Budget Utilization:   34% ✓                    │
│ Avg Latency (no retry): 45ms                   │
│ Avg Latency (with retry): 890ms                │
└────────────────────────────────────────────────┘
```

### 9. How do you handle retries in a serverless/Lambda environment?

Serverless adds unique constraints:
- Cold starts affect timing
- Concurrent instances don't share state
- Platform may have built-in retries

**Considerations:**

1. **Coordinate with platform retries:**
   - AWS Lambda retries on failure automatically (for async invocations)
   - Your retries + platform retries = double retries
   - Either disable platform retries OR make your code idempotent

2. **Stateless retry state:**
   - Can't use in-memory retry budgets
   - Use external store (Redis, DynamoDB) for state
   - Or use request-scoped budgets (less effective)

3. **Cold start aware backoff:**
   - First request to cold Lambda is slow
   - Hedge or timeout should account for cold start time
   - Or use provisioned concurrency

4. **Cost awareness:**
   - Each retry is another Lambda invocation (and bill)
   - Retry budgets protect your wallet too

### 10. How would you implement retries in a event-driven/message queue architecture?

Message queues have built-in retry semantics (redelivery), but you need to manage them carefully:

**Key considerations:**

1. **Visibility timeout = retry window:**
   - Message is invisible while processing
   - If not acknowledged, it returns (automatic retry)
   - Set visibility timeout > expected processing time

2. **Dead letter queues:**
   - After N failed deliveries, move to DLQ
   - DLQ messages require human inspection
   - Monitor DLQ size as a health metric

3. **Poison message handling:**
   - Track delivery count in message attributes
   - After N deliveries without success, send to DLQ preemptively
   - Don't wait for queue's automatic DLQ

4. **Backoff in queue-based systems:**
   - Some queues support delay on redelivery
   - Or: send to "delay queue" with scheduled delivery
   - Or: track last attempt time, reject if too soon

**Example flow:**
```
Producer → Main Queue → Consumer
              │            │
              │            ├─► Process success → Delete from queue
              │            │
              │            └─► Process fails
              │                     │
              │                     ├─► Delivery count < max
              │                     │         │
              │                     │         └─► (auto redelivery)
              │                     │
              │                     └─► Delivery count >= max
              │                               │
              └─────────────────────────────── Dead Letter Queue
```

---

**Next Module: [Module 25 - Bulkhead Pattern](/output/blogs/distributed-systems-course/25-bulkhead-pattern.md)**

**Previous Module: [Module 23 - Circuit Breakers](/output/blogs/distributed-systems-course/23-circuit-breakers.md)**
