---
title: "CDN and Edge Computing"
description: "Content delivery networks, edge caching, geo-distribution, edge computing patterns, and reducing global latency for distributed systems."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate"
tags: ["cdn", "edge-computing", "latency", "global-systems", "caching", "geo-distribution"]
date: "2024-02-16"
author: "DevSwiftTools"
readtime: "45"
---

# Module 16: CDN and Edge Computing

---

## 🔥 The Problem

Your e-commerce site serves customers globally. A user in Tokyo loads your product page. The request travels 15,000 kilometers to your servers in Virginia. Round-trip time: 180ms minimum (speed of light through fiber). Add server processing, database queries, and rendering the page takes 2.5 seconds to load.

Meanwhile, your competitor serves the same page in 400ms. Their secret: the content was already waiting 50ms away from that Tokyo user.

**Real latency impact:**

| User Location | Distance to Virginia | Min RTT (Physics) | Actual RTT | With CDN |
|---------------|---------------------|-------------------|------------|----------|
| New York | 400 km | 4ms | 15ms | 15ms (origin) |
| London | 5,900 km | 60ms | 85ms | 12ms |
| Tokyo | 10,900 km | 110ms | 180ms | 8ms |
| Sydney | 15,900 km | 160ms | 220ms | 15ms |
| São Paulo | 7,600 km | 76ms | 140ms | 18ms |

**The cascade effect of latency:**
- Every 100ms of added latency costs 1% conversion (Amazon study)
- A 2-second delay increases bounce rate by 103% (Google study)
- Mobile users on 4G add another 80-150ms network latency

**Origin server problems at global scale:**
- Single point of failure for the entire world
- Bandwidth costs concentrated at one location
- Server overload during traffic spikes
- No geographic resilience

---

## 💡 Inspiration

The solution came from content distribution networks, first deployed by Akamai in 1998. The insight was simple: if you can't make light travel faster, bring the content closer.

**Evolution of content delivery:**

| Era | Approach | Latency | Problems |
|-----|----------|---------|----------|
| **1995** | Single server | 200-500ms | Single point of failure |
| **1998** | Mirror sites | 100-200ms | Manual sync, stale content |
| **2000** | CDN caching | 20-50ms | Static content only |
| **2010** | Dynamic CDN | 10-30ms | Cache invalidation complexity |
| **2018** | Edge computing | 5-15ms | Code at the edge, not just content |
| **2023** | Edge-native | 1-10ms | Full applications at edge |

**Key insight**: Moving from "content near users" to "computation near users" opened new possibilities authentication, personalization, and real-time decisions happening milliseconds from users instead of continents away.

---

## 🛠️ The Solution

A Content Delivery Network (CDN) is a geographically distributed network of servers that delivers content from locations nearest to users. Edge computing extends this by running application code at those same edge locations.

**CDN architecture overview:**

| Component | Role | Count (Major CDN) |
|-----------|------|-------------------|
| **PoP (Point of Presence)** | Edge server clusters | 200-300 locations |
| **Edge Server** | Cache + serve content | 10-100 per PoP |
| **Origin Shield** | Mid-tier cache, protects origin | 5-10 regions |
| **Origin Server** | Source of truth | Your infrastructure |
| **GeoDNS** | Routes users to nearest PoP | Distributed |
| **Control Plane** | Config, purge, analytics | Centralized |

**What CDNs cache:**

| Content Type | Cache Duration | Strategy |
|--------------|----------------|----------|
| Static assets (JS, CSS, images) | 1 year | Immutable with hash |
| HTML pages | 0-5 minutes | stale-while-revalidate |
| API responses (lists) | 1-5 minutes | Vary by Accept-Language |
| User-specific data | Never | no-store |
| Real-time data | Never | Bypass CDN |

---

## 🔍 Detailed Explanation

### CDN Request Flow

When a user requests content, the CDN intercepts and potentially serves it without touching your origin:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           CDN REQUEST FLOW                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  User in Tokyo                                                              │
│       │                                                                     │
│       │ 1. DNS Query: cdn.example.com                                       │
│       ▼                                                                     │
│  ┌─────────────┐                                                           │
│  │   GeoDNS    │ ──► Returns IP of Tokyo PoP                               │
│  └─────────────┘                                                           │
│       │                                                                     │
│       │ 2. Request to Tokyo PoP (8ms RTT)                                  │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────┐               │
│  │                    TOKYO POP                             │               │
│  │  ┌───────────┐                                           │               │
│  │  │   Edge    │◄── Cache HIT? ────► Return cached (8ms)  │               │
│  │  │   Cache   │                                           │               │
│  │  └─────┬─────┘                                           │               │
│  │        │ Cache MISS                                      │               │
│  │        ▼                                                 │               │
│  │  ┌───────────┐                                           │               │
│  │  │  Shield   │◄── Shield HIT? ──► Return + cache locally│               │
│  │  │   Check   │                                           │               │
│  │  └─────┬─────┘                                           │               │
│  │        │ Shield MISS                                     │               │
│  └────────┼─────────────────────────────────────────────────┘               │
│           │                                                                 │
│           │ 3. Fetch from Origin Shield (Singapore, 60ms)                   │
│           ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────┐               │
│  │               SINGAPORE SHIELD                           │               │
│  │  ┌───────────┐                                           │               │
│  │  │  Shield   │◄── Cache HIT? ──► Return to Edge (68ms)  │               │
│  │  │   Cache   │                                           │               │
│  │  └─────┬─────┘                                           │               │
│  │        │ Cache MISS                                      │               │
│  └────────┼─────────────────────────────────────────────────┘               │
│           │                                                                 │
│           │ 4. Fetch from Origin (Virginia, 180ms)                          │
│           ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────┐               │
│  │                    ORIGIN (Virginia)                     │               │
│  │  Generate response ──► Return to Shield ──► Edge ──► User│               │
│  │  Total time on miss: 180 + 60 + 8 + processing = ~300ms │               │
│  └─────────────────────────────────────────────────────────┘               │
│                                                                             │
│  Subsequent requests: 8ms (edge hit)                                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Cache-Control Headers Deep Dive

HTTP caching relies on `Cache-Control` headers to communicate caching policy:

```go
package cdn

import (
    "context"
    "crypto/sha256"
    "encoding/hex"
    "fmt"
    "net/http"
    "path/filepath"
    "strings"
    "sync"
    "time"
)

// CacheDirective represents a Cache-Control directive
type CacheDirective struct {
    Public               bool
    Private              bool
    NoCache              bool          // Must revalidate before using
    NoStore              bool          // Never cache
    MaxAge               time.Duration // Browser + CDN cache duration
    SMaxAge              time.Duration // CDN-only cache duration (overrides MaxAge for CDN)
    Immutable            bool          // Content will never change
    StaleWhileRevalidate time.Duration // Serve stale while fetching fresh
    StaleIfError         time.Duration // Serve stale if origin fails
    MustRevalidate       bool          // Must revalidate when stale
    ProxyRevalidate      bool          // CDN must revalidate when stale
}

// String generates the Cache-Control header value
func (c CacheDirective) String() string {
    if c.NoStore {
        return "no-store"
    }

    var directives []string

    if c.NoCache {
        directives = append(directives, "no-cache")
    }

    if c.Public {
        directives = append(directives, "public")
    } else if c.Private {
        directives = append(directives, "private")
    }

    if c.MaxAge > 0 {
        directives = append(directives, fmt.Sprintf("max-age=%d", int(c.MaxAge.Seconds())))
    } else if c.MaxAge == 0 && !c.NoCache && !c.NoStore {
        directives = append(directives, "max-age=0")
    }

    if c.SMaxAge > 0 {
        directives = append(directives, fmt.Sprintf("s-maxage=%d", int(c.SMaxAge.Seconds())))
    }

    if c.Immutable {
        directives = append(directives, "immutable")
    }

    if c.MustRevalidate {
        directives = append(directives, "must-revalidate")
    }

    if c.ProxyRevalidate {
        directives = append(directives, "proxy-revalidate")
    }

    if c.StaleWhileRevalidate > 0 {
        directives = append(directives, fmt.Sprintf("stale-while-revalidate=%d", int(c.StaleWhileRevalidate.Seconds())))
    }

    if c.StaleIfError > 0 {
        directives = append(directives, fmt.Sprintf("stale-if-error=%d", int(c.StaleIfError.Seconds())))
    }

    return strings.Join(directives, ", ")
}

// Predefined cache policies for common use cases
var (
    // ImmutableAsset: Static files with content hash in filename
    // Example: app.a1b2c3d4.js, styles.x9y8z7.css
    // Cache for 1 year, immutable (browser won't even check for updates)
    ImmutableAsset = CacheDirective{
        Public:    true,
        MaxAge:    365 * 24 * time.Hour,
        Immutable: true,
    }

    // StaticAssetNoHash: Static files without hash (logo.png, favicon.ico)
    // Cache for 1 week, but revalidate with conditional request
    StaticAssetNoHash = CacheDirective{
        Public:         true,
        MaxAge:         7 * 24 * time.Hour,
        MustRevalidate: true,
    }

    // DynamicHTML: HTML pages that change frequently
    // Browser: don't cache without revalidation
    // CDN: cache for 60 seconds, serve stale for 5 min while updating
    DynamicHTML = CacheDirective{
        Public:               true,
        MaxAge:               0,
        SMaxAge:              60 * time.Second,
        StaleWhileRevalidate: 5 * time.Minute,
        StaleIfError:         1 * time.Hour,
    }

    // APIPublicList: Public API responses (product listings, search)
    // Cache for 1 minute, serve stale for 5 min on error
    APIPublicList = CacheDirective{
        Public:       true,
        MaxAge:       60 * time.Second,
        SMaxAge:      5 * time.Minute,
        StaleIfError: 5 * time.Minute,
    }

    // APIPrivate: User-specific API responses (cart, profile)
    // Never cache on CDN, browser can cache briefly
    APIPrivate = CacheDirective{
        Private:        true,
        MaxAge:         0,
        MustRevalidate: true,
    }

    // NeverCache: Sensitive data (auth tokens, payment info)
    NeverCache = CacheDirective{
        NoStore: true,
    }
)

// CachePolicy determines caching strategy based on request/response
type CachePolicy struct {
    policies map[string]CacheDirective
    mu       sync.RWMutex
}

func NewCachePolicy() *CachePolicy {
    return &CachePolicy{
        policies: make(map[string]CacheDirective),
    }
}

// RegisterPolicy sets a cache policy for a path pattern
func (cp *CachePolicy) RegisterPolicy(pattern string, directive CacheDirective) {
    cp.mu.Lock()
    defer cp.mu.Unlock()
    cp.policies[pattern] = directive
}

// GetPolicy returns the appropriate cache policy for a request
func (cp *CachePolicy) GetPolicy(r *http.Request) CacheDirective {
    path := r.URL.Path
    method := r.Method

    // Never cache non-GET/HEAD requests
    if method != http.MethodGet && method != http.MethodHead {
        return NeverCache
    }

    // Check for Authorization header - private by default
    if r.Header.Get("Authorization") != "" {
        return APIPrivate
    }

    // Check for cookies that indicate user session
    if _, err := r.Cookie("session"); err == nil {
        // Has session cookie, might be user-specific
        if !isPublicPath(path) {
            return APIPrivate
        }
    }

    // Check registered policies
    cp.mu.RLock()
    for pattern, directive := range cp.policies {
        if matched, _ := filepath.Match(pattern, path); matched {
            cp.mu.RUnlock()
            return directive
        }
    }
    cp.mu.RUnlock()

    // Determine by file extension
    ext := strings.ToLower(filepath.Ext(path))

    // Check for hashed filename pattern: name.hash.ext
    if isHashedFilename(path) {
        return ImmutableAsset
    }

    switch ext {
    case ".js", ".css", ".woff", ".woff2", ".ttf", ".eot":
        return StaticAssetNoHash
    case ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".ico":
        return StaticAssetNoHash
    case ".mp4", ".webm", ".mp3", ".ogg":
        return CacheDirective{
            Public: true,
            MaxAge: 30 * 24 * time.Hour,
        }
    case ".html", ".htm":
        return DynamicHTML
    case ".json":
        if strings.HasPrefix(path, "/api/") {
            return APIPublicList
        }
        return StaticAssetNoHash
    }

    // Default for unknown content
    return DynamicHTML
}

// isHashedFilename checks for patterns like: app.a1b2c3d4.js
func isHashedFilename(path string) bool {
    base := filepath.Base(path)
    parts := strings.Split(base, ".")

    if len(parts) < 3 {
        return false
    }

    // Check if second-to-last part looks like a hash
    potentialHash := parts[len(parts)-2]
    if len(potentialHash) >= 6 && len(potentialHash) <= 32 {
        // Check if it's hex characters
        for _, c := range potentialHash {
            if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
                return false
            }
        }
        return true
    }
    return false
}

func isPublicPath(path string) bool {
    publicPaths := []string{
        "/api/products",
        "/api/categories",
        "/api/search",
        "/api/static",
    }
    for _, p := range publicPaths {
        if strings.HasPrefix(path, p) {
            return true
        }
    }
    return false
}

// CacheMiddleware applies cache headers based on policy
type CacheMiddleware struct {
    policy *CachePolicy
}

func NewCacheMiddleware(policy *CachePolicy) *CacheMiddleware {
    return &CacheMiddleware{policy: policy}
}

func (cm *CacheMiddleware) Handler(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        directive := cm.policy.GetPolicy(r)

        // Set Cache-Control header
        w.Header().Set("Cache-Control", directive.String())

        // Set Vary header for proper cache keying
        vary := []string{"Accept-Encoding"}
        if directive.Private {
            vary = append(vary, "Authorization", "Cookie")
        }
        w.Header().Set("Vary", strings.Join(vary, ", "))

        next.ServeHTTP(w, r)
    })
}
```

### ETag and Conditional Requests

ETags enable efficient cache validation without transferring content:

```go
// ETagGenerator generates and validates ETags for responses
type ETagGenerator struct {
    weakETags bool // Use weak ETags (W/"...") for semantically equivalent content
}

func NewETagGenerator(weak bool) *ETagGenerator {
    return &ETagGenerator{weakETags: weak}
}

// Generate creates an ETag from content
func (e *ETagGenerator) Generate(content []byte) string {
    hash := sha256.Sum256(content)
    etag := hex.EncodeToString(hash[:8]) // Use first 8 bytes (16 hex chars)

    if e.weakETags {
        return fmt.Sprintf(`W/"%s"`, etag)
    }
    return fmt.Sprintf(`"%s"`, etag)
}

// GenerateFromModTime creates an ETag from modification time and size
func (e *ETagGenerator) GenerateFromModTime(modTime time.Time, size int64) string {
    data := fmt.Sprintf("%d-%d", modTime.UnixNano(), size)
    hash := sha256.Sum256([]byte(data))
    etag := hex.EncodeToString(hash[:8])

    if e.weakETags {
        return fmt.Sprintf(`W/"%s"`, etag)
    }
    return fmt.Sprintf(`"%s"`, etag)
}

// Match checks if client's If-None-Match header matches current ETag
func (e *ETagGenerator) Match(clientETags, currentETag string) bool {
    // Handle "*" (match any)
    if clientETags == "*" {
        return true
    }

    // Parse client ETags (can be comma-separated list)
    for _, clientETag := range strings.Split(clientETags, ",") {
        clientETag = strings.TrimSpace(clientETag)

        // Strip weak validator prefix for comparison
        clientCompare := strings.TrimPrefix(clientETag, `W/`)
        currentCompare := strings.TrimPrefix(currentETag, `W/`)

        if clientCompare == currentCompare {
            return true
        }
    }

    return false
}

// ConditionalMiddleware handles If-None-Match and If-Modified-Since
type ConditionalMiddleware struct {
    etagGen *ETagGenerator
}

func NewConditionalMiddleware() *ConditionalMiddleware {
    return &ConditionalMiddleware{
        etagGen: NewETagGenerator(false),
    }
}

func (cm *ConditionalMiddleware) Handler(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        // Wrap response writer to capture response
        wrapper := &conditionalResponseWriter{
            ResponseWriter: w,
            request:        r,
            etagGen:        cm.etagGen,
        }

        next.ServeHTTP(wrapper, r)
    })
}

type conditionalResponseWriter struct {
    http.ResponseWriter
    request    *http.Request
    etagGen    *ETagGenerator
    statusCode int
    buffer     []byte
    etag       string
}

func (w *conditionalResponseWriter) WriteHeader(statusCode int) {
    w.statusCode = statusCode
}

func (w *conditionalResponseWriter) Write(data []byte) (int, error) {
    if w.statusCode == 0 {
        w.statusCode = http.StatusOK
    }

    // Only process successful GET/HEAD responses
    if w.statusCode != http.StatusOK ||
       (w.request.Method != http.MethodGet && w.request.Method != http.MethodHead) {
        w.ResponseWriter.WriteHeader(w.statusCode)
        return w.ResponseWriter.Write(data)
    }

    // Generate ETag
    w.etag = w.etagGen.Generate(data)
    w.Header().Set("ETag", w.etag)

    // Check If-None-Match
    if clientETags := w.request.Header.Get("If-None-Match"); clientETags != "" {
        if w.etagGen.Match(clientETags, w.etag) {
            w.ResponseWriter.WriteHeader(http.StatusNotModified)
            return 0, nil
        }
    }

    // Check If-Modified-Since (if Last-Modified is set)
    if lastMod := w.Header().Get("Last-Modified"); lastMod != "" {
        if ims := w.request.Header.Get("If-Modified-Since"); ims != "" {
            imsTime, err1 := http.ParseTime(ims)
            lmTime, err2 := http.ParseTime(lastMod)
            if err1 == nil && err2 == nil && !lmTime.After(imsTime) {
                w.ResponseWriter.WriteHeader(http.StatusNotModified)
                return 0, nil
            }
        }
    }

    // Return full response
    w.ResponseWriter.WriteHeader(w.statusCode)
    return w.ResponseWriter.Write(data)
}
```

### CDN Cache Invalidation

When content changes, we need to invalidate CDN caches:

```go
// CDNPurger abstracts cache invalidation across CDN providers
type CDNPurger interface {
    // PurgeURL invalidates a single URL
    PurgeURL(ctx context.Context, url string) error

    // PurgeURLs invalidates multiple URLs (batched)
    PurgeURLs(ctx context.Context, urls []string) error

    // PurgeTags invalidates by surrogate key/cache tag
    PurgeTags(ctx context.Context, tags []string) error

    // PurgePrefix invalidates all URLs with prefix
    PurgePrefix(ctx context.Context, prefix string) error

    // PurgeAll invalidates entire cache (dangerous!)
    PurgeAll(ctx context.Context) error
}

// CloudflarePurger implements CDN purging for Cloudflare
type CloudflarePurger struct {
    zoneID     string
    apiToken   string
    client     *http.Client
    rateLimit  *RateLimiter
}

func NewCloudflarePurger(zoneID, apiToken string) *CloudflarePurger {
    return &CloudflarePurger{
        zoneID:    zoneID,
        apiToken:  apiToken,
        client:    &http.Client{Timeout: 30 * time.Second},
        rateLimit: NewRateLimiter(1000, time.Minute), // 1000 purges per minute
    }
}

func (c *CloudflarePurger) PurgeURLs(ctx context.Context, urls []string) error {
    // Cloudflare allows up to 30 URLs per request
    const batchSize = 30

    for i := 0; i < len(urls); i += batchSize {
        end := i + batchSize
        if end > len(urls) {
            end = len(urls)
        }

        batch := urls[i:end]
        if err := c.purgeBatch(ctx, batch); err != nil {
            return fmt.Errorf("failed to purge batch starting at %d: %w", i, err)
        }
    }

    return nil
}

func (c *CloudflarePurger) purgeBatch(ctx context.Context, urls []string) error {
    // Respect rate limits
    if err := c.rateLimit.Wait(ctx); err != nil {
        return err
    }

    payload := map[string]interface{}{
        "files": urls,
    }

    return c.apiRequest(ctx, "POST", "/purge_cache", payload)
}

func (c *CloudflarePurger) PurgeTags(ctx context.Context, tags []string) error {
    // Enterprise feature: purge by Cache-Tag header
    payload := map[string]interface{}{
        "tags": tags,
    }

    return c.apiRequest(ctx, "POST", "/purge_cache", payload)
}

func (c *CloudflarePurger) PurgePrefix(ctx context.Context, prefix string) error {
    // Enterprise feature: purge by prefix
    payload := map[string]interface{}{
        "prefixes": []string{prefix},
    }

    return c.apiRequest(ctx, "POST", "/purge_cache", payload)
}

func (c *CloudflarePurger) PurgeAll(ctx context.Context) error {
    payload := map[string]interface{}{
        "purge_everything": true,
    }

    return c.apiRequest(ctx, "POST", "/purge_cache", payload)
}

func (c *CloudflarePurger) apiRequest(ctx context.Context, method, endpoint string, payload interface{}) error {
    url := fmt.Sprintf("https://api.cloudflare.com/client/v4/zones/%s%s", c.zoneID, endpoint)

    body, err := json.Marshal(payload)
    if err != nil {
        return err
    }

    req, err := http.NewRequestWithContext(ctx, method, url, bytes.NewReader(body))
    if err != nil {
        return err
    }

    req.Header.Set("Authorization", "Bearer "+c.apiToken)
    req.Header.Set("Content-Type", "application/json")

    resp, err := c.client.Do(req)
    if err != nil {
        return err
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        respBody, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("CDN API error: %d - %s", resp.StatusCode, string(respBody))
    }

    return nil
}

// FastlyPurger implements CDN purging for Fastly
type FastlyPurger struct {
    serviceID string
    apiKey    string
    client    *http.Client
}

func NewFastlyPurger(serviceID, apiKey string) *FastlyPurger {
    return &FastlyPurger{
        serviceID: serviceID,
        apiKey:    apiKey,
        client:    &http.Client{Timeout: 30 * time.Second},
    }
}

func (f *FastlyPurger) PurgeURL(ctx context.Context, url string) error {
    req, err := http.NewRequestWithContext(ctx, "PURGE", url, nil)
    if err != nil {
        return err
    }

    req.Header.Set("Fastly-Key", f.apiKey)

    resp, err := f.client.Do(req)
    if err != nil {
        return err
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        return fmt.Errorf("Fastly purge failed: %d", resp.StatusCode)
    }

    return nil
}

func (f *FastlyPurger) PurgeTags(ctx context.Context, tags []string) error {
    // Fastly uses Surrogate-Key header for soft purge
    for _, tag := range tags {
        url := fmt.Sprintf("https://api.fastly.com/service/%s/purge/%s", f.serviceID, tag)

        req, err := http.NewRequestWithContext(ctx, "POST", url, nil)
        if err != nil {
            return err
        }

        req.Header.Set("Fastly-Key", f.apiKey)
        req.Header.Set("Fastly-Soft-Purge", "1") // Soft purge: mark stale, don't delete

        resp, err := f.client.Do(req)
        if err != nil {
            return err
        }
        resp.Body.Close()

        if resp.StatusCode != http.StatusOK {
            return fmt.Errorf("Fastly purge tag '%s' failed: %d", tag, resp.StatusCode)
        }
    }

    return nil
}

// CacheTagMiddleware adds cache tags to responses for granular invalidation
type CacheTagMiddleware struct{}

func (m *CacheTagMiddleware) Handler(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        // Wrap to capture tags
        wrapper := &tagResponseWriter{
            ResponseWriter: w,
            tags:           []string{},
        }

        // Store wrapper in context for handlers to add tags
        ctx := context.WithValue(r.Context(), cacheTagWriterKey, wrapper)

        next.ServeHTTP(wrapper, r.WithContext(ctx))

        // Set cache tag headers
        if len(wrapper.tags) > 0 {
            // Cloudflare: Cache-Tag
            w.Header().Set("Cache-Tag", strings.Join(wrapper.tags, ","))
            // Fastly: Surrogate-Key
            w.Header().Set("Surrogate-Key", strings.Join(wrapper.tags, " "))
        }
    })
}

type tagResponseWriter struct {
    http.ResponseWriter
    tags []string
}

func (w *tagResponseWriter) AddTag(tag string) {
    w.tags = append(w.tags, tag)
}

type contextKey string
const cacheTagWriterKey contextKey = "cacheTagWriter"

// AddCacheTag adds a cache tag to the current response
func AddCacheTag(ctx context.Context, tag string) {
    if tw, ok := ctx.Value(cacheTagWriterKey).(*tagResponseWriter); ok {
        tw.AddTag(tag)
    }
}

// Example: Product handler with cache tags
func ProductHandler(w http.ResponseWriter, r *http.Request) {
    ctx := r.Context()
    productID := r.URL.Query().Get("id")

    // Add cache tags for granular invalidation
    AddCacheTag(ctx, fmt.Sprintf("product-%s", productID))
    AddCacheTag(ctx, "products")

    // Fetch product...
    product := getProduct(productID)

    AddCacheTag(ctx, fmt.Sprintf("category-%s", product.CategoryID))

    // Return response
    json.NewEncoder(w).Encode(product)
}
```

### Edge Computing

Edge computing moves computation to CDN edge locations:

```go
// EdgeFunction represents code running at the edge
type EdgeFunction interface {
    // Handle processes requests at the edge
    // Returns response to send, or nil to continue to origin
    Handle(ctx context.Context, req *http.Request) (*http.Response, error)
}

// ABTestRouter routes users to different variants at the edge
type ABTestRouter struct {
    experiments map[string]*Experiment
    kvStore     EdgeKVStore
}

type Experiment struct {
    Name        string
    Variants    []Variant
    StickyKey   string // Cookie name for sticky sessions
    ExpiresAt   time.Time
}

type Variant struct {
    Name       string
    Weight     float64 // 0.0 to 1.0
    OriginPath string  // Path rewrite for this variant
}

func NewABTestRouter(kvStore EdgeKVStore) *ABTestRouter {
    return &ABTestRouter{
        experiments: make(map[string]*Experiment),
        kvStore:     kvStore,
    }
}

func (r *ABTestRouter) AddExperiment(exp *Experiment) {
    // Normalize weights
    total := 0.0
    for _, v := range exp.Variants {
        total += v.Weight
    }
    for i := range exp.Variants {
        exp.Variants[i].Weight /= total
    }

    r.experiments[exp.Name] = exp
}

func (r *ABTestRouter) Handle(ctx context.Context, req *http.Request) (*http.Response, error) {
    // Find applicable experiment
    exp := r.findExperiment(req)
    if exp == nil {
        return nil, nil // No experiment, continue to origin
    }

    // Check for existing assignment
    variant := r.getExistingAssignment(req, exp)
    if variant == nil {
        // Assign new variant
        variant = r.assignVariant(req, exp)
    }

    // Rewrite request for variant
    if variant.OriginPath != "" {
        req.URL.Path = variant.OriginPath + req.URL.Path
    }

    // Add headers for analytics
    req.Header.Set("X-Experiment", exp.Name)
    req.Header.Set("X-Variant", variant.Name)

    // Set cookie for sticky sessions
    cookie := &http.Cookie{
        Name:     exp.StickyKey,
        Value:    variant.Name,
        Path:     "/",
        Expires:  exp.ExpiresAt,
        HttpOnly: true,
        Secure:   true,
        SameSite: http.SameSiteLaxMode,
    }

    // We need to add Set-Cookie to response, so we'll forward to origin
    // and add the cookie header. Return nil to indicate "continue to origin"
    // but modify the request.
    return nil, nil
}

func (r *ABTestRouter) findExperiment(req *http.Request) *Experiment {
    // Match experiment based on path, user segment, etc.
    for _, exp := range r.experiments {
        if time.Now().Before(exp.ExpiresAt) {
            return exp
        }
    }
    return nil
}

func (r *ABTestRouter) getExistingAssignment(req *http.Request, exp *Experiment) *Variant {
    cookie, err := req.Cookie(exp.StickyKey)
    if err != nil {
        return nil
    }

    for i := range exp.Variants {
        if exp.Variants[i].Name == cookie.Value {
            return &exp.Variants[i]
        }
    }
    return nil
}

func (r *ABTestRouter) assignVariant(req *http.Request, exp *Experiment) *Variant {
    // Use consistent hashing based on user identifier
    // This ensures same user always gets same variant
    key := r.getUserKey(req)
    hash := sha256.Sum256([]byte(exp.Name + ":" + key))
    value := float64(binary.BigEndian.Uint32(hash[:4])) / float64(1<<32)

    cumulative := 0.0
    for i := range exp.Variants {
        cumulative += exp.Variants[i].Weight
        if value < cumulative {
            return &exp.Variants[i]
        }
    }

    return &exp.Variants[len(exp.Variants)-1]
}

func (r *ABTestRouter) getUserKey(req *http.Request) string {
    // Try user ID from cookie
    if cookie, err := req.Cookie("user_id"); err == nil {
        return cookie.Value
    }

    // Fall back to IP + User-Agent hash
    return req.RemoteAddr + req.UserAgent()
}

// JWTValidator validates JWT tokens at the edge
type JWTValidator struct {
    publicKey    []byte
    issuer       string
    audience     string
    allowedRoles map[string][]string // path pattern -> allowed roles
}

func NewJWTValidator(publicKey []byte, issuer, audience string) *JWTValidator {
    return &JWTValidator{
        publicKey:    publicKey,
        issuer:       issuer,
        audience:     audience,
        allowedRoles: make(map[string][]string),
    }
}

func (v *JWTValidator) AllowRoles(pathPattern string, roles ...string) {
    v.allowedRoles[pathPattern] = roles
}

func (v *JWTValidator) Handle(ctx context.Context, req *http.Request) (*http.Response, error) {
    // Skip auth for public paths
    if v.isPublicPath(req.URL.Path) {
        return nil, nil
    }

    // Extract token
    auth := req.Header.Get("Authorization")
    if !strings.HasPrefix(auth, "Bearer ") {
        return v.unauthorized("Missing token"), nil
    }

    token := strings.TrimPrefix(auth, "Bearer ")

    // Parse and validate JWT
    claims, err := v.validateToken(token)
    if err != nil {
        return v.unauthorized(err.Error()), nil
    }

    // Check roles
    if !v.hasRequiredRole(req.URL.Path, claims.Roles) {
        return v.forbidden("Insufficient permissions"), nil
    }

    // Add user context to request for origin
    req.Header.Set("X-User-ID", claims.Subject)
    req.Header.Set("X-User-Email", claims.Email)
    req.Header.Set("X-User-Roles", strings.Join(claims.Roles, ","))

    // Continue to origin
    return nil, nil
}

type JWTClaims struct {
    Subject   string   `json:"sub"`
    Email     string   `json:"email"`
    Roles     []string `json:"roles"`
    Issuer    string   `json:"iss"`
    Audience  string   `json:"aud"`
    ExpiresAt int64    `json:"exp"`
    IssuedAt  int64    `json:"iat"`
}

func (v *JWTValidator) validateToken(token string) (*JWTClaims, error) {
    parts := strings.Split(token, ".")
    if len(parts) != 3 {
        return nil, fmt.Errorf("invalid token format")
    }

    // Decode header
    headerJSON, err := base64.RawURLEncoding.DecodeString(parts[0])
    if err != nil {
        return nil, fmt.Errorf("invalid header encoding")
    }

    var header struct {
        Alg string `json:"alg"`
        Typ string `json:"typ"`
    }
    if err := json.Unmarshal(headerJSON, &header); err != nil {
        return nil, fmt.Errorf("invalid header")
    }

    if header.Alg != "RS256" && header.Alg != "ES256" {
        return nil, fmt.Errorf("unsupported algorithm: %s", header.Alg)
    }

    // Decode payload
    payloadJSON, err := base64.RawURLEncoding.DecodeString(parts[1])
    if err != nil {
        return nil, fmt.Errorf("invalid payload encoding")
    }

    var claims JWTClaims
    if err := json.Unmarshal(payloadJSON, &claims); err != nil {
        return nil, fmt.Errorf("invalid payload")
    }

    // Validate claims
    now := time.Now().Unix()

    if claims.ExpiresAt < now {
        return nil, fmt.Errorf("token expired")
    }

    if claims.IssuedAt > now+60 { // Allow 60s clock skew
        return nil, fmt.Errorf("token issued in future")
    }

    if claims.Issuer != v.issuer {
        return nil, fmt.Errorf("invalid issuer")
    }

    if claims.Audience != v.audience {
        return nil, fmt.Errorf("invalid audience")
    }

    // Verify signature (simplified - use proper crypto library)
    // In real implementation, use crypto/ecdsa or crypto/rsa
    // signature := parts[2]
    // signedData := parts[0] + "." + parts[1]
    // ... verify signature with public key ...

    return &claims, nil
}

func (v *JWTValidator) isPublicPath(path string) bool {
    publicPaths := []string{"/health", "/metrics", "/public/", "/api/v1/public/"}
    for _, p := range publicPaths {
        if strings.HasPrefix(path, p) {
            return true
        }
    }
    return false
}

func (v *JWTValidator) hasRequiredRole(path string, userRoles []string) bool {
    for pattern, allowedRoles := range v.allowedRoles {
        if matched, _ := filepath.Match(pattern, path); matched {
            for _, required := range allowedRoles {
                for _, have := range userRoles {
                    if have == required || have == "admin" {
                        return true
                    }
                }
            }
            return false
        }
    }
    return true // No role requirement for this path
}

func (v *JWTValidator) unauthorized(message string) *http.Response {
    body := fmt.Sprintf(`{"error": "unauthorized", "message": "%s"}`, message)
    return &http.Response{
        StatusCode: http.StatusUnauthorized,
        Header: http.Header{
            "Content-Type":     []string{"application/json"},
            "WWW-Authenticate": []string{"Bearer"},
        },
        Body: io.NopCloser(strings.NewReader(body)),
    }
}

func (v *JWTValidator) forbidden(message string) *http.Response {
    body := fmt.Sprintf(`{"error": "forbidden", "message": "%s"}`, message)
    return &http.Response{
        StatusCode: http.StatusForbidden,
        Header: http.Header{
            "Content-Type": []string{"application/json"},
        },
        Body: io.NopCloser(strings.NewReader(body)),
    }
}

// GeoRouter routes requests based on user location
type GeoRouter struct {
    regionOrigins  map[string]string // region -> origin URL
    defaultOrigin  string
    restrictedGeos map[string]bool   // Countries to block
}

func NewGeoRouter(defaultOrigin string) *GeoRouter {
    return &GeoRouter{
        regionOrigins:  make(map[string]string),
        defaultOrigin:  defaultOrigin,
        restrictedGeos: make(map[string]bool),
    }
}

func (g *GeoRouter) SetRegionOrigin(region, origin string) {
    g.regionOrigins[region] = origin
}

func (g *GeoRouter) BlockCountry(countryCode string) {
    g.restrictedGeos[countryCode] = true
}

func (g *GeoRouter) Handle(ctx context.Context, req *http.Request) (*http.Response, error) {
    // Get country from CDN headers
    country := g.getCountry(req)

    // Check geo restrictions
    if g.restrictedGeos[country] {
        return g.geoBlocked(), nil
    }

    // Get region for country
    region := g.countryToRegion(country)

    // Select origin
    origin, ok := g.regionOrigins[region]
    if !ok {
        origin = g.defaultOrigin
    }

    // Rewrite request to regional origin
    req.URL.Host = origin
    req.Host = origin

    // Add geo headers for origin
    req.Header.Set("X-Country-Code", country)
    req.Header.Set("X-Region", region)

    // Add city/coordinates if available
    if city := req.Header.Get("CF-IPCity"); city != "" {
        req.Header.Set("X-City", city)
    }
    if lat := req.Header.Get("CF-IPLatitude"); lat != "" {
        req.Header.Set("X-Latitude", lat)
    }
    if lon := req.Header.Get("CF-IPLongitude"); lon != "" {
        req.Header.Set("X-Longitude", lon)
    }

    return nil, nil
}

func (g *GeoRouter) getCountry(req *http.Request) string {
    // Cloudflare
    if country := req.Header.Get("CF-IPCountry"); country != "" {
        return country
    }
    // AWS CloudFront
    if country := req.Header.Get("CloudFront-Viewer-Country"); country != "" {
        return country
    }
    // Fastly
    if country := req.Header.Get("X-Country-Code"); country != "" {
        return country
    }
    return "US" // Default
}

func (g *GeoRouter) countryToRegion(country string) string {
    regions := map[string][]string{
        "us-east":    {"US", "CA"},
        "us-west":    {"MX"},
        "eu-west":    {"GB", "IE", "FR", "ES", "PT"},
        "eu-central": {"DE", "NL", "BE", "AT", "CH", "PL", "CZ"},
        "asia-east":  {"JP", "KR", "TW"},
        "asia-south": {"SG", "MY", "TH", "VN", "ID", "PH"},
        "oceania":    {"AU", "NZ"},
        "south-america": {"BR", "AR", "CL", "CO", "PE"},
    }

    for region, countries := range regions {
        for _, c := range countries {
            if c == country {
                return region
            }
        }
    }
    return "us-east" // Default region
}

func (g *GeoRouter) geoBlocked() *http.Response {
    body := `{"error": "service_unavailable", "message": "Service not available in your region"}`
    return &http.Response{
        StatusCode: http.StatusForbidden,
        Header: http.Header{
            "Content-Type": []string{"application/json"},
        },
        Body: io.NopCloser(strings.NewReader(body)),
    }
}

// EdgeRateLimiter implements rate limiting at the edge
type EdgeRateLimiter struct {
    store         EdgeKVStore
    requestsLimit int
    windowSize    time.Duration
    keyExtractor  func(*http.Request) string
}

type EdgeKVStore interface {
    Get(ctx context.Context, key string) (string, error)
    Put(ctx context.Context, key string, value string, ttl time.Duration) error
    Increment(ctx context.Context, key string, delta int64) (int64, error)
}

func NewEdgeRateLimiter(store EdgeKVStore, limit int, window time.Duration) *EdgeRateLimiter {
    return &EdgeRateLimiter{
        store:         store,
        requestsLimit: limit,
        windowSize:    window,
        keyExtractor:  defaultKeyExtractor,
    }
}

func defaultKeyExtractor(req *http.Request) string {
    // Use API key if present
    if apiKey := req.Header.Get("X-API-Key"); apiKey != "" {
        return "api:" + apiKey
    }

    // Fall back to IP
    ip := req.Header.Get("CF-Connecting-IP")
    if ip == "" {
        ip = req.Header.Get("X-Forwarded-For")
    }
    if ip == "" {
        ip = req.RemoteAddr
    }

    // Extract first IP if X-Forwarded-For has multiple
    if idx := strings.Index(ip, ","); idx != -1 {
        ip = strings.TrimSpace(ip[:idx])
    }

    return "ip:" + ip
}

func (r *EdgeRateLimiter) Handle(ctx context.Context, req *http.Request) (*http.Response, error) {
    key := r.keyExtractor(req)
    windowKey := fmt.Sprintf("ratelimit:%s:%d", key, time.Now().Unix()/int64(r.windowSize.Seconds()))

    // Increment counter
    count, err := r.store.Increment(ctx, windowKey, 1)
    if err != nil {
        // On error, allow request (fail open)
        return nil, nil
    }

    // Set TTL on first request in window
    if count == 1 {
        _ = r.store.Put(ctx, windowKey, "1", r.windowSize*2)
    }

    remaining := r.requestsLimit - int(count)
    if remaining < 0 {
        remaining = 0
    }

    // Add rate limit headers
    req.Header.Set("X-RateLimit-Limit", fmt.Sprintf("%d", r.requestsLimit))
    req.Header.Set("X-RateLimit-Remaining", fmt.Sprintf("%d", remaining))
    req.Header.Set("X-RateLimit-Reset", fmt.Sprintf("%d",
        time.Now().Add(r.windowSize).Unix()))

    // Check if over limit
    if count > int64(r.requestsLimit) {
        return r.rateLimited(remaining), nil
    }

    return nil, nil
}

func (r *EdgeRateLimiter) rateLimited(remaining int) *http.Response {
    retryAfter := int(r.windowSize.Seconds())
    body := fmt.Sprintf(`{"error": "rate_limit_exceeded", "retry_after": %d}`, retryAfter)

    return &http.Response{
        StatusCode: http.StatusTooManyRequests,
        Header: http.Header{
            "Content-Type":        []string{"application/json"},
            "Retry-After":         []string{fmt.Sprintf("%d", retryAfter)},
            "X-RateLimit-Limit":   []string{fmt.Sprintf("%d", r.requestsLimit)},
            "X-RateLimit-Remaining": []string{"0"},
        },
        Body: io.NopCloser(strings.NewReader(body)),
    }
}
```

---

## 🏗️ Architecture

### CDN Multi-Tier Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CDN MULTI-TIER ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                              ┌─────────────┐                                │
│                              │   GeoDNS    │                                │
│                              │   Anycast   │                                │
│                              └──────┬──────┘                                │
│                                     │                                       │
│         ┌───────────────────────────┼───────────────────────────┐          │
│         │                           │                           │          │
│         ▼                           ▼                           ▼          │
│  ┌─────────────┐             ┌─────────────┐             ┌─────────────┐   │
│  │  EDGE PoP   │             │  EDGE PoP   │             │  EDGE PoP   │   │
│  │   London    │             │   Tokyo     │             │   Sydney    │   │
│  │  ┌───────┐  │             │  ┌───────┐  │             │  ┌───────┐  │   │
│  │  │ Cache │  │             │  │ Cache │  │             │  │ Cache │  │   │
│  │  │ 100GB │  │             │  │ 100GB │  │             │  │ 100GB │  │   │
│  │  └───┬───┘  │             │  └───┬───┘  │             │  └───┬───┘  │   │
│  │  ┌───┴───┐  │             │  ┌───┴───┐  │             │  ┌───┴───┐  │   │
│  │  │ Edge  │  │             │  │ Edge  │  │             │  │ Edge  │  │   │
│  │  │Compute│  │             │  │Compute│  │             │  │Compute│  │   │
│  │  └───────┘  │             │  └───────┘  │             │  └───────┘  │   │
│  └──────┬──────┘             └──────┬──────┘             └──────┬──────┘   │
│         │                           │                           │          │
│         │         MISS              │         MISS              │   MISS   │
│         └───────────────────────────┼───────────────────────────┘          │
│                                     │                                       │
│                              ┌──────▼──────┐                                │
│                              │   SHIELD    │                                │
│                              │   LAYER     │                                │
│                              │  ┌───────┐  │                                │
│                              │  │ Cache │  │                                │
│                              │  │  1TB  │  │                                │
│                              │  └───────┘  │                                │
│                              └──────┬──────┘                                │
│                                     │                                       │
│                              MISS   │                                       │
│                                     │                                       │
│         ┌───────────────────────────┼───────────────────────────┐          │
│         │                           │                           │          │
│         ▼                           ▼                           ▼          │
│  ┌─────────────┐             ┌─────────────┐             ┌─────────────┐   │
│  │   ORIGIN    │             │   ORIGIN    │             │   ORIGIN    │   │
│  │  Virginia   │◄───────────►│   Dublin    │◄───────────►│  Singapore  │   │
│  │  (Primary)  │  Replicate  │  (Replica)  │  Replicate  │  (Replica)  │   │
│  └─────────────┘             └─────────────┘             └─────────────┘   │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  LATENCY BY LAYER:                                                          │
│  ┌────────────────┬──────────────────────────────────────────────────┐     │
│  │ Edge Hit       │ 5-20ms (nearest PoP)                             │     │
│  │ Shield Hit     │ 30-80ms (edge RTT + shield lookup)               │     │
│  │ Origin Miss    │ 100-300ms (full request path)                    │     │
│  │ Origin Fail    │ Stale content served (stale-if-error)            │     │
│  └────────────────┴──────────────────────────────────────────────────┘     │
│                                                                             │
│  CACHE HIT RATES (Target):                                                  │
│  ┌────────────────┬────────────┬─────────────────────────────────────┐     │
│  │ Content Type   │ Hit Rate   │ Strategy                            │     │
│  ├────────────────┼────────────┼─────────────────────────────────────┤     │
│  │ Static assets  │ 99%+       │ Immutable, 1-year TTL               │     │
│  │ Images         │ 95%+       │ Long TTL, hash-based invalidation   │     │
│  │ HTML pages     │ 80-90%     │ Short TTL + stale-while-revalidate  │     │
│  │ API responses  │ 60-80%     │ Vary headers, short TTL             │     │
│  │ Personalized   │ 0%         │ Bypass cache or ESI                 │     │
│  └────────────────┴────────────┴─────────────────────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Edge Computing Decision Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     EDGE VS ORIGIN DECISION FLOW                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                          ┌─────────────────┐                                │
│                          │  Request Arrives │                               │
│                          │    at Edge       │                               │
│                          └────────┬─────────┘                               │
│                                   │                                         │
│                                   ▼                                         │
│                    ┌──────────────────────────────┐                         │
│                    │ Rate Limit Check             │                         │
│                    │ (Edge KV lookup)             │                         │
│                    └──────────────┬───────────────┘                         │
│                                   │                                         │
│                         ┌─────────┴─────────┐                               │
│                         ▼                   ▼                               │
│                   ┌──────────┐        ┌──────────────┐                      │
│                   │ BLOCKED  │        │  Continue    │                      │
│                   │ 429      │        └──────┬───────┘                      │
│                   └──────────┘               │                              │
│                                              ▼                              │
│                          ┌───────────────────────────────┐                  │
│                          │ Authentication Required?       │                 │
│                          └───────────────┬───────────────┘                  │
│                                          │                                  │
│                           ┌──────────────┼──────────────┐                   │
│                           ▼              │              ▼                   │
│                    ┌────────────┐        │       ┌────────────┐             │
│                    │ Validate   │        │       │ Public     │             │
│                    │ JWT at Edge│        │       │ Continue   │             │
│                    └─────┬──────┘        │       └─────┬──────┘             │
│                          │               │             │                    │
│               ┌──────────┴────────┐      │             │                    │
│               ▼                   ▼      │             │                    │
│        ┌───────────┐       ┌──────────┐  │             │                    │
│        │ INVALID   │       │  Valid   │  │             │                    │
│        │ 401       │       │ Add User │  │             │                    │
│        └───────────┘       │ Headers  │  │             │                    │
│                            └────┬─────┘  │             │                    │
│                                 │        │             │                    │
│                                 └────────┼─────────────┘                    │
│                                          │                                  │
│                                          ▼                                  │
│                          ┌───────────────────────────────┐                  │
│                          │ A/B Test Active?              │                  │
│                          └───────────────┬───────────────┘                  │
│                                          │                                  │
│                           ┌──────────────┼──────────────┐                   │
│                           ▼                             ▼                   │
│                    ┌────────────┐                ┌────────────┐             │
│                    │ Assign     │                │  Continue  │             │
│                    │ Variant    │                │  to Cache  │             │
│                    │ Rewrite URL│                │  Lookup    │             │
│                    └─────┬──────┘                └─────┬──────┘             │
│                          │                             │                    │
│                          └──────────────┬──────────────┘                    │
│                                         │                                   │
│                                         ▼                                   │
│                          ┌───────────────────────────────┐                  │
│                          │ Cache Lookup                  │                  │
│                          │ (Check Edge → Shield)         │                  │
│                          └───────────────┬───────────────┘                  │
│                                          │                                  │
│                           ┌──────────────┼──────────────┐                   │
│                           ▼                             ▼                   │
│                    ┌────────────┐                ┌────────────┐             │
│                    │ CACHE HIT  │                │ CACHE MISS │             │
│                    │ Return     │                │ Forward to │             │
│                    │ Cached     │                │ Origin     │             │
│                    └────────────┘                └────────────┘             │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  EDGE COMPUTE LIMITS (typical):                                             │
│  ┌────────────────────┬──────────────────────────────────────────────┐     │
│  │ CPU Time           │ 10-50ms per request (soft limit)             │     │
│  │ Memory             │ 128MB - 1GB                                  │     │
│  │ KV Read Latency    │ 5-10ms                                       │     │
│  │ KV Write Latency   │ 10-50ms (async, eventual consistency)        │     │
│  │ Subrequest Limit   │ 50-1000 per request                          │     │
│  │ Response Size      │ 10MB - 100MB                                 │     │
│  └────────────────────┴──────────────────────────────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### CDN vs Direct Origin

| Aspect | CDN | Direct Origin |
|--------|-----|---------------|
| **Latency** | 5-50ms globally | 50-300ms globally |
| **Availability** | 99.99% (distributed) | 99.9% (single region) |
| **Cost** | Bandwidth fees + request fees | Egress only |
| **Cache Invalidation** | Complex (propagation delay) | Instant (no cache) |
| **Personalization** | Limited without edge compute | Full flexibility |
| **Security** | DDoS protection included | DIY |
| **Complexity** | Additional layer to manage | Simpler architecture |

### Edge Computing vs Origin Computing

| Aspect | Edge Compute | Origin Compute |
|--------|--------------|----------------|
| **Latency** | 5-20ms | 50-300ms |
| **CPU/Memory** | Limited (50ms, 128MB) | Unlimited |
| **Database Access** | No direct access | Full access |
| **State** | Edge KV (eventual) | Full consistency |
| **Cost** | Per request (higher) | Per compute time |
| **Cold Start** | <1ms (V8 isolates) | 100ms-5s (containers) |
| **Debugging** | Limited observability | Full access |

### Cache Invalidation Strategies

| Strategy | Freshness | Complexity | Cost | Use Case |
|----------|-----------|------------|------|----------|
| **Versioned URLs** | Perfect | Medium | Free | Static assets |
| **Short TTL** | Minutes | Low | Higher origin load | Dynamic content |
| **Purge API** | Immediate | Medium | API limits | Critical updates |
| **Cache Tags** | Immediate | High | Enterprise feature | Granular invalidation |
| **stale-while-revalidate** | Seconds | Low | Background fetches | Best UX |

### CDN Provider Comparison

| Feature | Cloudflare | AWS CloudFront | Fastly | Akamai |
|---------|------------|----------------|--------|--------|
| **PoPs** | 300+ | 400+ | 90+ | 4,000+ |
| **Edge Compute** | Workers (V8) | Lambda@Edge / Functions | Compute@Edge (Wasm) | EdgeWorkers |
| **Purge Speed** | <1 second | 5-10 minutes | <150ms | 5-10 seconds |
| **Free Tier** | Generous | Limited | None | None |
| **Cache Tags** | Enterprise | Yes | Yes (Surrogate-Key) | Yes |
| **Price Model** | Flat bandwidth | Per-request + bandwidth | Per-request | Custom |
| **Best For** | Full-stack edge | AWS ecosystem | Real-time purge | Enterprise scale |

---

## 📝 Summary

CDNs reduce latency by serving content from locations near users. Edge computing extends this by running application logic at those same edge locations.

**Key concepts:**

1. **CDN architecture**: GeoDNS routes users to nearest PoP; shield layer protects origin

2. **Cache-Control headers**: Control caching at browser (`max-age`) and CDN (`s-maxage`) independently

3. **Invalidation strategies**: Version URLs for static assets, use cache tags for dynamic content, leverage stale-while-revalidate for best UX

4. **Edge computing use cases**: Authentication, A/B testing, rate limiting, geo-routing anything not requiring database access

5. **Cache hit rate target**: 90%+ for static, 70%+ for dynamic content

**When to use CDN:**
- Global user base with latency-sensitive content
- High traffic that would overwhelm origin
- Static assets (always)
- DDoS protection needed

**When to use edge compute:**
- Authentication/authorization without origin round-trip
- A/B testing and feature flags
- Request routing and transformation
- Rate limiting before traffic reaches origin

---

## ❓ Questions to Think About

### 1. You deploy a new feature and need to invalidate CDN cache immediately. Your CDN purge API has a rate limit of 1,000 requests per minute, but you have 50,000 unique URLs to purge. How do you handle this?

**Answer:** Several strategies can help:
- **Cache tags**: If you tagged responses with `feature-x`, purge the single tag instead of 50,000 URLs
- **Prefix purge**: If URLs share a prefix (`/api/v2/*`), purge by prefix
- **Version in URL**: Deploy new URLs (`/api/v2.1/`) and update references in HTML/JS (which itself gets purged)
- **Short TTL fallback**: If content had `stale-while-revalidate`, it will refresh within minutes anyway
- **Prioritized purge**: Purge high-traffic URLs first, let long-tail expire naturally

### 2. Your CDN cache hit rate is only 40% despite proper Cache-Control headers. How would you debug and improve this?

**Answer:** Common causes and fixes:
- **Vary header too broad**: `Vary: *` or `Vary: Cookie` destroys cache hits. Use specific headers or remove unnecessary Vary
- **Query string variations**: `/product?id=1&tracking=abc` vs `/product?id=1` are different cache keys. Normalize or ignore tracking params
- **Personalized responses**: If responses include user-specific data, they can't be cached. Use ESI or client-side hydration
- **Short TTL**: If TTL < time between requests, you'll miss. Increase TTL or use stale-while-revalidate
- **Cache key collisions**: Check if CDN is caching by full URL including host. Multiple domains = multiple cache entries

### 3. An edge function validates JWT tokens, but you need to revoke a compromised token immediately. JWTs are self-contained and don't require database lookups. How do you handle token revocation at the edge?

**Answer:** Options for edge token revocation:
- **Short expiry**: Use 5-15 minute token lifetime. Revocation is eventual but guaranteed
- **Edge KV blacklist**: Store revoked token IDs in Edge KV; check on each request. Adds 5-10ms latency
- **Token versioning**: Include a version claim in tokens; increment version on revocation. Edge checks against stored version
- **Signed revocation list**: Origin publishes signed list of revoked tokens; edge caches and checks
- **Hybrid**: Short-lived access tokens (5min) + longer refresh tokens validated at origin

### 4. Your e-commerce site serves personalized product recommendations on every page. How do you cache pages when every user sees different content?

**Answer:** Strategies for personalized content:
- **Edge Side Includes (ESI)**: Cache the page shell, fetch personalized blocks separately: `<esi:include src="/api/recommendations?user=123"/>`
- **Client-side hydration**: Cache static HTML, fetch personalization via JavaScript after load
- **Segmented caching**: Group users into segments (new/returning, region, device); cache per segment
- **Delayed personalization**: Show generic content, personalize after interaction (scroll, click)
- **Personalization at edge**: Use edge compute to inject personalized content before sending response

### 5. You're implementing a global rate limiter at the edge. The limit is 100 requests per minute per API key. With 300 edge PoPs, how do you ensure accurate counting?

**Answer:** Distributed rate limiting options:
- **Local + sync**: Each PoP tracks locally, syncs to central store periodically. Allows 100 × 300 = 30,000 in worst case
- **Central counter**: All PoPs check central Redis/KV. Adds latency (50-100ms) per request
- **Sliding window with sync**: Local counting with async background sync every second. 10-20% overage possible
- **Token bucket at edge**: Edge KV stores tokens; replenish centrally. Eventual consistency acceptable
- **Sticky routing**: Route API key to same PoP always (via GeoDNS or header). Simple but loses geo benefit

For most use cases, accepting 10-20% overage with eventual consistency is the right trade-off for edge rate limiting.

### 6. Your CDN is returning stale content even after you purged it. What could cause this and how would you debug?

**Answer:** Stale content after purge causes:
- **Propagation delay**: Purge may not have reached all PoPs yet. Wait 30-60 seconds and retry
- **Browser cache**: User's browser has cached copy. Check with `Cache-Control: no-cache` request header
- **Multiple cache layers**: Origin may have its own cache (Varnish, nginx). Purge all layers
- **Cache key mismatch**: Purged URL doesn't match cached URL (http vs https, www vs non-www, query params)
- **Shield caching**: Content cached at shield layer; edge sees stale. Check shield cache separately
- **DNS caching**: User hitting different CDN/origin due to DNS cache
- **Debug**: Use `curl -I` to check response headers (`Age`, `X-Cache`, `CF-Cache-Status`), compare from multiple locations

### 7. You need to A/B test a new checkout flow. How do you ensure a user always sees the same variant, even across devices and clearing cookies?

**Answer:** Cross-device A/B consistency:
- **Authenticated users**: Store variant assignment in user profile; check on each request
- **Device fingerprinting**: Use browser fingerprint + IP as consistent hash input. Privacy concerns
- **URL-based**: Include variant in URL (`/checkout-v2/`); user bookmarks preserve it
- **Email/SMS links**: Embed variant in campaign links; carry through session
- **Probabilistic reset**: Accept some inconsistency; 95% consistency may be sufficient for statistical validity
- **First-party ID**: Set long-lived first-party cookie on first assignment; degrade gracefully without it

### 8. Your origin server is overwhelmed during a flash sale. How would you use CDN and edge computing to protect it while still serving fresh inventory data?

**Answer:** Flash sale protection strategy:
- **Static content caching**: Cache product pages for 60 seconds; `stale-while-revalidate` for graceful updates
- **Request coalescing**: CDN collapses identical origin requests into one; reduces thundering herd
- **Queue at edge**: Edge function returns "in queue" page, redirects when capacity available
- **Inventory approximation**: Cache inventory counts; show "In Stock" vs "Low Stock" vs "Out of Stock" (3 states cache well)
- **Write-through edge**: Purchases write to edge KV, batch-sync to origin. Accept eventual consistency
- **Rate limiting**: Aggressive rate limits at edge; legitimate users retry, bots blocked
- **Graceful degradation**: Serve cached "heavy traffic" page when origin error rate exceeds threshold

### 9. You're deploying a multi-region application. How do you decide what to handle at the edge vs. at regional origins?

**Answer:** Edge vs. regional origin decision framework:

| Handle at Edge | Handle at Regional Origin |
|----------------|---------------------------|
| Authentication/token validation | Database operations |
| Rate limiting | Transaction processing |
| Request routing | Complex business logic |
| Static content serving | User data mutations |
| Bot detection | Consistency-critical reads |
| Feature flags | Long-running computations |
| A/B test assignment | Session management |
| Geo-blocking | Payment processing |

Key question: Does it need database access or strong consistency? If yes, origin. If no, edge.

### 10. A competitor's site loads in 200ms while yours takes 800ms. Both use CDNs. What architectural differences might explain the gap?

**Answer:** Performance gap analysis:
- **Cache hit rate**: They may have 95% hit rate vs. your 60%. Check Vary headers, TTLs, cache keys
- **Edge compute**: They may validate auth and personalize at edge; you round-trip to origin
- **HTML delivery**: They may use streaming/chunked transfer; you wait for full render
- **Critical path**: They may inline critical CSS; you have render-blocking resources
- **Origin performance**: Their origin may respond in 50ms; yours in 400ms
- **Geographic presence**: They may have more PoPs or better shield placement
- **HTTP/3 and QUIC**: They may use modern protocols; you're on HTTP/1.1
- **Resource hints**: They may use `preconnect`, `prefetch`, `preload` effectively
- **Image optimization**: They may use WebP/AVIF, lazy loading, proper sizing; you serve unoptimized

---

**Next Module: [Module 17 - Multi-Region Architecture](/output/blogs/distributed-systems-course/17-multi-region-architecture.md)**

**Previous Module: [Module 15 - Caching Strategies](/output/blogs/distributed-systems-course/15-caching-strategies.md)**
