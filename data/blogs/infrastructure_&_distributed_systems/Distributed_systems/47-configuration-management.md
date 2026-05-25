---
title: "Distributed Configuration Management - Dynamic Config, Feature Flags, and Secrets"
description: "Managing configuration at scale with etcd, Consul KV, feature flags, A/B testing infrastructure, and secure secrets management."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["configuration", "feature-flags", "secrets", "etcd", "consul"]
date: "2024-03-18"
author: "DevSwiftTools"
readtime: "60"
---

# Part 47: Distributed Configuration Management - Dynamic Config, Feature Flags, and Secrets

## 🔥 The Problem

Your application has a timeout setting: `payment_timeout_ms: 5000`. Works fine.

Then payment providers start having issues. You need to increase the timeout. Here's your deployment process:

```
1. Update config file in Git             (2 minutes)
2. Create pull request                   (5 minutes)
3. Wait for review and approval          (30 minutes - 4 hours)
4. Merge and trigger CI/CD               (10 minutes)
5. Rolling deployment to all instances   (15 minutes)
6. Verify change propagated              (5 minutes)

Total time for a timeout change: 1-5 hours
```

Meanwhile, payments are failing. Customers are angry. Revenue is lost.

**The configuration sprawl:**

```
Configuration sources:
├── config.yaml                          (static, requires redeploy)
├── environment variables                (static, requires restart)
├── command-line flags                   (static, requires restart)
├── database tables                      (dynamic, but where?)
├── .env files                           (local only)
├── Kubernetes ConfigMaps                (requires pod restart)
├── Kubernetes Secrets                   (requires pod restart)
├── HashiCorp Vault                      (dynamic, but complex)
├── AWS Parameter Store                  (dynamic)
├── feature flag service                 (dynamic, but separate system)
└── hardcoded constants                  (static, scattered everywhere)

Question: Where is the payment timeout configured?
Answer: "Let me check 10 places..."
```

**The configuration chaos:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CONFIGURATION CHAOS                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  Production incident: Payment timeouts                                       │
│                                                                              │
│  Engineer 1: "I'll update the config file"                                  │
│  Engineer 2: "Wait, it's in environment variables"                          │
│  Engineer 3: "No, we moved it to Consul last month"                         │
│  Engineer 1: "Which Consul path?"                                           │
│  Engineer 3: "Let me check... config/payment/timeout or payment/config/..."  │
│  Engineer 2: "Found it! But dev, staging, and prod have different paths"    │
│  SRE: "The config exists but services aren't reading it dynamically"        │
│  Engineer 1: "So we need to restart all pods anyway?"                       │
│  SRE: "Yes, and there are 50 of them..."                                    │
│                                                                              │
│  Time elapsed: 45 minutes                                                    │
│  Revenue lost: $12,000                                                       │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

**What we need:**

| Requirement | Why |
|-------------|-----|
| **Dynamic updates** | Change config without restart |
| **Centralized** | One source of truth |
| **Versioned** | Know what changed and when |
| **Typed** | Prevent invalid values |
| **Environment-aware** | Different values per environment |
| **Secure** | Encrypt secrets |
| **Observable** | Know when config is applied |

---

## 💡 Inspiration

**The 12-Factor App: Config in Environment (2011):**

Heroku's 12-Factor methodology stated: "Store config in the environment." This was revolutionary—separating code from configuration. But environment variables have limitations:

- Require process restart to update
- No built-in structure or typing
- Hard to manage at scale
- Secrets are plaintext in memory

**ZooKeeper as Configuration Store (2010):**

Apache ZooKeeper, designed for distributed coordination, became popular for configuration. Its watch mechanism enabled real-time config updates. But ZooKeeper was complex to operate and had scaling challenges.

**etcd and Kubernetes (2013):**

CoreOS built etcd as a simpler alternative to ZooKeeper. Kubernetes chose etcd as its backing store. etcd's HTTP API and strong consistency made it accessible for configuration management.

**Consul KV (2014):**

HashiCorp Consul included a key-value store alongside service discovery. The same system that tracked service locations could store their configuration, simplifying the stack.

**Feature Flags Revolution (2010s):**

Companies like Facebook and LinkedIn pioneered feature flags—configuration that controls feature visibility. LaunchDarkly, Split, and others productized this, enabling:

- Dark launches (code in production, feature off)
- Gradual rollouts (1% → 10% → 100%)
- A/B testing (different experiences for different users)
- Kill switches (instantly disable broken features)

**GitOps Configuration (2017):**

Weaveworks introduced GitOps—treating Git as the source of truth for configuration. Tools like ArgoCD and Flux watch Git repositories and sync changes to clusters. Configuration changes follow the same pull request workflow as code.

---

## 🛠️ The Solution

We need a comprehensive configuration management system that handles:
1. Application configuration (timeouts, URLs, limits)
2. Feature flags (enable/disable features dynamically)
3. Secrets (API keys, database passwords)
4. Environment-specific overrides

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| Config Store | Centralized storage | etcd, Consul KV |
| Config Client | Application integration | SDK with caching and watching |
| Feature Flag System | Dynamic feature control | Targeting rules, gradual rollout |
| Secrets Manager | Secure credential storage | Vault, AWS Secrets Manager |
| Config Versioning | Audit and rollback | Git integration |

---

## 🔍 Detailed Explanation

### 1. Distributed Configuration Store

A centralized store for all configuration with real-time update capability.

```go
package config

import (
    "context"
    "encoding/json"
    "fmt"
    "path"
    "sync"
    "time"
)

// ConfigStore provides distributed configuration storage
type ConfigStore struct {
    backend    Backend
    cache      map[string]*ConfigValue
    watchers   map[string][]chan ConfigChange
    mu         sync.RWMutex
}

// Backend interface for different storage backends
type Backend interface {
    Get(ctx context.Context, key string) ([]byte, int64, error) // value, version
    Set(ctx context.Context, key string, value []byte, version int64) error
    Delete(ctx context.Context, key string) error
    List(ctx context.Context, prefix string) ([]string, error)
    Watch(ctx context.Context, prefix string) (<-chan WatchEvent, error)
}

// ConfigValue holds a configuration value with metadata
type ConfigValue struct {
    Key       string      `json:"key"`
    Value     interface{} `json:"value"`
    Version   int64       `json:"version"`
    UpdatedAt time.Time   `json:"updated_at"`
    UpdatedBy string      `json:"updated_by"`
}

// ConfigChange represents a configuration change event
type ConfigChange struct {
    Type      ChangeType
    Key       string
    OldValue  *ConfigValue
    NewValue  *ConfigValue
    Timestamp time.Time
}

type ChangeType string

const (
    ChangeCreated  ChangeType = "created"
    ChangeUpdated  ChangeType = "updated"
    ChangeDeleted  ChangeType = "deleted"
)

type WatchEvent struct {
    Type  ChangeType
    Key   string
    Value []byte
}

// NewConfigStore creates a new config store
func NewConfigStore(backend Backend) *ConfigStore {
    cs := &ConfigStore{
        backend:  backend,
        cache:    make(map[string]*ConfigValue),
        watchers: make(map[string][]chan ConfigChange),
    }

    return cs
}

// Start begins watching for configuration changes
func (cs *ConfigStore) Start(ctx context.Context) error {
    events, err := cs.backend.Watch(ctx, "/config/")
    if err != nil {
        return err
    }

    go cs.processEvents(ctx, events)
    return nil
}

func (cs *ConfigStore) processEvents(ctx context.Context, events <-chan WatchEvent) {
    for {
        select {
        case <-ctx.Done():
            return
        case event := <-events:
            cs.handleEvent(event)
        }
    }
}

func (cs *ConfigStore) handleEvent(event WatchEvent) {
    cs.mu.Lock()
    defer cs.mu.Unlock()

    oldValue := cs.cache[event.Key]

    var newValue *ConfigValue
    if event.Type != ChangeDeleted {
        var v interface{}
        json.Unmarshal(event.Value, &v)
        newValue = &ConfigValue{
            Key:       event.Key,
            Value:     v,
            UpdatedAt: time.Now(),
        }
        cs.cache[event.Key] = newValue
    } else {
        delete(cs.cache, event.Key)
    }

    // Notify watchers
    change := ConfigChange{
        Type:      event.Type,
        Key:       event.Key,
        OldValue:  oldValue,
        NewValue:  newValue,
        Timestamp: time.Now(),
    }

    for _, ch := range cs.watchers[event.Key] {
        select {
        case ch <- change:
        default:
            // Channel full, skip
        }
    }

    // Wildcard watchers
    for _, ch := range cs.watchers["*"] {
        select {
        case ch <- change:
        default:
        }
    }
}

// Get retrieves a configuration value
func (cs *ConfigStore) Get(ctx context.Context, key string) (*ConfigValue, error) {
    cs.mu.RLock()
    if cached, exists := cs.cache[key]; exists {
        cs.mu.RUnlock()
        return cached, nil
    }
    cs.mu.RUnlock()

    // Fetch from backend
    data, version, err := cs.backend.Get(ctx, key)
    if err != nil {
        return nil, err
    }

    var value interface{}
    if err := json.Unmarshal(data, &value); err != nil {
        return nil, fmt.Errorf("failed to unmarshal config: %w", err)
    }

    configValue := &ConfigValue{
        Key:     key,
        Value:   value,
        Version: version,
    }

    cs.mu.Lock()
    cs.cache[key] = configValue
    cs.mu.Unlock()

    return configValue, nil
}

// GetString retrieves a string configuration value
func (cs *ConfigStore) GetString(ctx context.Context, key string, defaultValue string) string {
    value, err := cs.Get(ctx, key)
    if err != nil || value == nil {
        return defaultValue
    }

    if s, ok := value.Value.(string); ok {
        return s
    }
    return defaultValue
}

// GetInt retrieves an integer configuration value
func (cs *ConfigStore) GetInt(ctx context.Context, key string, defaultValue int) int {
    value, err := cs.Get(ctx, key)
    if err != nil || value == nil {
        return defaultValue
    }

    switch v := value.Value.(type) {
    case float64:
        return int(v)
    case int:
        return v
    default:
        return defaultValue
    }
}

// GetBool retrieves a boolean configuration value
func (cs *ConfigStore) GetBool(ctx context.Context, key string, defaultValue bool) bool {
    value, err := cs.Get(ctx, key)
    if err != nil || value == nil {
        return defaultValue
    }

    if b, ok := value.Value.(bool); ok {
        return b
    }
    return defaultValue
}

// GetDuration retrieves a duration configuration value
func (cs *ConfigStore) GetDuration(ctx context.Context, key string, defaultValue time.Duration) time.Duration {
    value, err := cs.Get(ctx, key)
    if err != nil || value == nil {
        return defaultValue
    }

    switch v := value.Value.(type) {
    case string:
        d, err := time.ParseDuration(v)
        if err != nil {
            return defaultValue
        }
        return d
    case float64:
        return time.Duration(int64(v)) * time.Millisecond
    default:
        return defaultValue
    }
}

// Set sets a configuration value
func (cs *ConfigStore) Set(ctx context.Context, key string, value interface{}, updatedBy string) error {
    data, err := json.Marshal(value)
    if err != nil {
        return fmt.Errorf("failed to marshal value: %w", err)
    }

    // Get current version for optimistic locking
    _, version, _ := cs.backend.Get(ctx, key)

    if err := cs.backend.Set(ctx, key, data, version); err != nil {
        return err
    }

    // Update cache
    cs.mu.Lock()
    cs.cache[key] = &ConfigValue{
        Key:       key,
        Value:     value,
        Version:   version + 1,
        UpdatedAt: time.Now(),
        UpdatedBy: updatedBy,
    }
    cs.mu.Unlock()

    return nil
}

// Watch returns a channel that receives configuration changes
func (cs *ConfigStore) Watch(key string) <-chan ConfigChange {
    cs.mu.Lock()
    defer cs.mu.Unlock()

    ch := make(chan ConfigChange, 100)
    cs.watchers[key] = append(cs.watchers[key], ch)

    return ch
}

// ConfigClient provides typed access to configuration
type ConfigClient struct {
    store       *ConfigStore
    namespace   string
    environment string

    // Local overrides for testing
    overrides   map[string]interface{}
    mu          sync.RWMutex
}

// NewConfigClient creates a configuration client
func NewConfigClient(store *ConfigStore, namespace, environment string) *ConfigClient {
    return &ConfigClient{
        store:       store,
        namespace:   namespace,
        environment: environment,
        overrides:   make(map[string]interface{}),
    }
}

// resolveKey builds the full configuration key with environment fallback
func (cc *ConfigClient) resolveKey(key string) string {
    // Try environment-specific first, then default
    // e.g., /config/payment/production/timeout -> /config/payment/timeout
    return path.Join("/config", cc.namespace, cc.environment, key)
}

func (cc *ConfigClient) resolveKeyWithFallback(ctx context.Context, key string) string {
    envKey := path.Join("/config", cc.namespace, cc.environment, key)
    defaultKey := path.Join("/config", cc.namespace, "default", key)

    // Check environment-specific first
    if _, err := cc.store.Get(ctx, envKey); err == nil {
        return envKey
    }

    // Fall back to default
    return defaultKey
}

// Override sets a local override for testing
func (cc *ConfigClient) Override(key string, value interface{}) {
    cc.mu.Lock()
    defer cc.mu.Unlock()
    cc.overrides[key] = value
}

// ClearOverrides removes all overrides
func (cc *ConfigClient) ClearOverrides() {
    cc.mu.Lock()
    defer cc.mu.Unlock()
    cc.overrides = make(map[string]interface{})
}

// GetString gets a string configuration value
func (cc *ConfigClient) GetString(ctx context.Context, key, defaultValue string) string {
    cc.mu.RLock()
    if override, exists := cc.overrides[key]; exists {
        cc.mu.RUnlock()
        if s, ok := override.(string); ok {
            return s
        }
        return defaultValue
    }
    cc.mu.RUnlock()

    fullKey := cc.resolveKeyWithFallback(ctx, key)
    return cc.store.GetString(ctx, fullKey, defaultValue)
}

// GetInt gets an integer configuration value
func (cc *ConfigClient) GetInt(ctx context.Context, key string, defaultValue int) int {
    cc.mu.RLock()
    if override, exists := cc.overrides[key]; exists {
        cc.mu.RUnlock()
        if i, ok := override.(int); ok {
            return i
        }
        return defaultValue
    }
    cc.mu.RUnlock()

    fullKey := cc.resolveKeyWithFallback(ctx, key)
    return cc.store.GetInt(ctx, fullKey, defaultValue)
}

// GetDuration gets a duration configuration value
func (cc *ConfigClient) GetDuration(ctx context.Context, key string, defaultValue time.Duration) time.Duration {
    fullKey := cc.resolveKeyWithFallback(ctx, key)
    return cc.store.GetDuration(ctx, fullKey, defaultValue)
}

// Watch watches for changes to a specific key
func (cc *ConfigClient) Watch(key string) <-chan ConfigChange {
    fullKey := cc.resolveKey(key)
    return cc.store.Watch(fullKey)
}
```

### 2. Feature Flag System

Feature flags enable dynamic control over feature availability with targeting rules.

```go
package config

import (
    "context"
    "crypto/sha256"
    "encoding/binary"
    "encoding/json"
    "sync"
    "time"
)

// FeatureFlag represents a feature flag definition
type FeatureFlag struct {
    Key          string         `json:"key"`
    Name         string         `json:"name"`
    Description  string         `json:"description"`
    Enabled      bool           `json:"enabled"`
    DefaultValue interface{}    `json:"default_value"`

    // Targeting rules (evaluated in order)
    Rules        []TargetingRule `json:"rules"`

    // Percentage rollout for default
    Rollout      *RolloutConfig `json:"rollout,omitempty"`

    // Metadata
    CreatedAt    time.Time      `json:"created_at"`
    UpdatedAt    time.Time      `json:"updated_at"`
    UpdatedBy    string         `json:"updated_by"`
    Tags         []string       `json:"tags"`
}

// TargetingRule defines when a variant is served
type TargetingRule struct {
    Name       string         `json:"name"`
    Conditions []Condition    `json:"conditions"` // AND logic
    Serve      interface{}    `json:"serve"`      // Value to serve if matched
}

// Condition defines a targeting condition
type Condition struct {
    Attribute string      `json:"attribute"` // e.g., "user_id", "country", "plan"
    Operator  Operator    `json:"operator"`
    Values    []string    `json:"values"`
}

type Operator string

const (
    OpEquals       Operator = "equals"
    OpNotEquals    Operator = "not_equals"
    OpContains     Operator = "contains"
    OpStartsWith   Operator = "starts_with"
    OpEndsWith     Operator = "ends_with"
    OpIn           Operator = "in"
    OpNotIn        Operator = "not_in"
    OpGreaterThan  Operator = "greater_than"
    OpLessThan     Operator = "less_than"
    OpRegex        Operator = "regex"
)

// RolloutConfig defines percentage-based rollout
type RolloutConfig struct {
    // Percentage (0-100) of users who get the feature
    Percentage  int    `json:"percentage"`

    // Attribute used for consistent bucketing
    BucketBy    string `json:"bucket_by"` // e.g., "user_id"

    // Value to serve when in rollout group
    TreatmentValue interface{} `json:"treatment_value"`
}

// EvaluationContext provides context for flag evaluation
type EvaluationContext struct {
    UserID      string                 `json:"user_id"`
    SessionID   string                 `json:"session_id"`
    Attributes  map[string]interface{} `json:"attributes"`
}

// FeatureFlagService manages feature flags
type FeatureFlagService struct {
    store      *ConfigStore
    flags      map[string]*FeatureFlag
    evaluator  *FlagEvaluator
    mu         sync.RWMutex
}

// NewFeatureFlagService creates a feature flag service
func NewFeatureFlagService(store *ConfigStore) *FeatureFlagService {
    ffs := &FeatureFlagService{
        store:     store,
        flags:     make(map[string]*FeatureFlag),
        evaluator: NewFlagEvaluator(),
    }

    return ffs
}

// Start loads flags and watches for changes
func (ffs *FeatureFlagService) Start(ctx context.Context) error {
    // Load all flags
    keys, err := ffs.store.backend.List(ctx, "/flags/")
    if err != nil {
        return err
    }

    for _, key := range keys {
        value, err := ffs.store.Get(ctx, key)
        if err != nil {
            continue
        }

        var flag FeatureFlag
        data, _ := json.Marshal(value.Value)
        if err := json.Unmarshal(data, &flag); err != nil {
            continue
        }

        ffs.mu.Lock()
        ffs.flags[flag.Key] = &flag
        ffs.mu.Unlock()
    }

    // Watch for changes
    changes := ffs.store.Watch("*")
    go ffs.watchChanges(ctx, changes)

    return nil
}

func (ffs *FeatureFlagService) watchChanges(ctx context.Context, changes <-chan ConfigChange) {
    for {
        select {
        case <-ctx.Done():
            return
        case change := <-changes:
            if len(change.Key) < 7 || change.Key[:7] != "/flags/" {
                continue
            }

            ffs.mu.Lock()
            if change.Type == ChangeDeleted {
                flagKey := change.Key[7:]
                delete(ffs.flags, flagKey)
            } else if change.NewValue != nil {
                var flag FeatureFlag
                data, _ := json.Marshal(change.NewValue.Value)
                if err := json.Unmarshal(data, &flag); err == nil {
                    ffs.flags[flag.Key] = &flag
                }
            }
            ffs.mu.Unlock()
        }
    }
}

// IsEnabled checks if a feature is enabled for the given context
func (ffs *FeatureFlagService) IsEnabled(ctx context.Context, flagKey string, evalContext *EvaluationContext) bool {
    result := ffs.Evaluate(ctx, flagKey, evalContext)

    if b, ok := result.(bool); ok {
        return b
    }
    return false
}

// Evaluate evaluates a feature flag and returns its value
func (ffs *FeatureFlagService) Evaluate(ctx context.Context, flagKey string, evalContext *EvaluationContext) interface{} {
    ffs.mu.RLock()
    flag, exists := ffs.flags[flagKey]
    ffs.mu.RUnlock()

    if !exists || !flag.Enabled {
        return flag.DefaultValue
    }

    return ffs.evaluator.Evaluate(flag, evalContext)
}

// GetVariation gets a string variation of a flag
func (ffs *FeatureFlagService) GetVariation(ctx context.Context, flagKey string, evalContext *EvaluationContext, defaultValue string) string {
    result := ffs.Evaluate(ctx, flagKey, evalContext)

    if s, ok := result.(string); ok {
        return s
    }
    return defaultValue
}

// FlagEvaluator evaluates feature flags
type FlagEvaluator struct{}

func NewFlagEvaluator() *FlagEvaluator {
    return &FlagEvaluator{}
}

func (fe *FlagEvaluator) Evaluate(flag *FeatureFlag, ctx *EvaluationContext) interface{} {
    // Evaluate targeting rules in order
    for _, rule := range flag.Rules {
        if fe.evaluateRule(rule, ctx) {
            return rule.Serve
        }
    }

    // Check rollout
    if flag.Rollout != nil {
        if fe.isInRollout(flag.Rollout, ctx) {
            return flag.Rollout.TreatmentValue
        }
    }

    return flag.DefaultValue
}

func (fe *FlagEvaluator) evaluateRule(rule TargetingRule, ctx *EvaluationContext) bool {
    // All conditions must match (AND logic)
    for _, condition := range rule.Conditions {
        if !fe.evaluateCondition(condition, ctx) {
            return false
        }
    }
    return true
}

func (fe *FlagEvaluator) evaluateCondition(condition Condition, ctx *EvaluationContext) bool {
    // Get attribute value from context
    var value string

    switch condition.Attribute {
    case "user_id":
        value = ctx.UserID
    case "session_id":
        value = ctx.SessionID
    default:
        if v, exists := ctx.Attributes[condition.Attribute]; exists {
            value = fmt.Sprintf("%v", v)
        }
    }

    // Evaluate operator
    switch condition.Operator {
    case OpEquals:
        return len(condition.Values) > 0 && value == condition.Values[0]

    case OpNotEquals:
        return len(condition.Values) > 0 && value != condition.Values[0]

    case OpIn:
        for _, v := range condition.Values {
            if value == v {
                return true
            }
        }
        return false

    case OpNotIn:
        for _, v := range condition.Values {
            if value == v {
                return false
            }
        }
        return true

    case OpContains:
        for _, v := range condition.Values {
            if contains(value, v) {
                return true
            }
        }
        return false

    case OpStartsWith:
        for _, v := range condition.Values {
            if startsWith(value, v) {
                return true
            }
        }
        return false

    default:
        return false
    }
}

func (fe *FlagEvaluator) isInRollout(rollout *RolloutConfig, ctx *EvaluationContext) bool {
    // Get bucket key
    var bucketKey string
    switch rollout.BucketBy {
    case "user_id":
        bucketKey = ctx.UserID
    case "session_id":
        bucketKey = ctx.SessionID
    default:
        if v, exists := ctx.Attributes[rollout.BucketBy]; exists {
            bucketKey = fmt.Sprintf("%v", v)
        }
    }

    if bucketKey == "" {
        return false
    }

    // Hash to get consistent bucket
    bucket := fe.getBucket(bucketKey)

    return bucket < rollout.Percentage
}

// getBucket returns a consistent bucket (0-99) for a key
func (fe *FlagEvaluator) getBucket(key string) int {
    hash := sha256.Sum256([]byte(key))
    // Use first 8 bytes as uint64
    num := binary.BigEndian.Uint64(hash[:8])
    return int(num % 100)
}

func contains(s, substr string) bool {
    return len(s) >= len(substr) && (s == substr || len(substr) == 0 ||
        (len(s) > 0 && len(substr) > 0 && findSubstring(s, substr) >= 0))
}

func startsWith(s, prefix string) bool {
    return len(s) >= len(prefix) && s[:len(prefix)] == prefix
}

func findSubstring(s, substr string) int {
    for i := 0; i <= len(s)-len(substr); i++ {
        if s[i:i+len(substr)] == substr {
            return i
        }
    }
    return -1
}

// CreateFlag creates or updates a feature flag
func (ffs *FeatureFlagService) CreateFlag(ctx context.Context, flag *FeatureFlag) error {
    flag.UpdatedAt = time.Now()

    if err := ffs.store.Set(ctx, "/flags/"+flag.Key, flag, "admin"); err != nil {
        return err
    }

    ffs.mu.Lock()
    ffs.flags[flag.Key] = flag
    ffs.mu.Unlock()

    return nil
}

// UpdateRollout updates the rollout percentage for a flag
func (ffs *FeatureFlagService) UpdateRollout(ctx context.Context, flagKey string, percentage int) error {
    ffs.mu.Lock()
    flag, exists := ffs.flags[flagKey]
    if !exists {
        ffs.mu.Unlock()
        return fmt.Errorf("flag %s not found", flagKey)
    }

    if flag.Rollout == nil {
        flag.Rollout = &RolloutConfig{BucketBy: "user_id"}
    }
    flag.Rollout.Percentage = percentage
    flag.UpdatedAt = time.Now()
    ffs.mu.Unlock()

    return ffs.store.Set(ctx, "/flags/"+flagKey, flag, "admin")
}
```

### 3. Secrets Manager

Secure storage and retrieval of sensitive configuration.

```go
package config

import (
    "context"
    "crypto/aes"
    "crypto/cipher"
    "crypto/rand"
    "encoding/base64"
    "encoding/json"
    "fmt"
    "io"
    "sync"
    "time"
)

// SecretManager handles secure storage of secrets
type SecretManager struct {
    backend    SecretBackend
    encryptor  *Encryptor
    cache      map[string]*CachedSecret
    cacheTTL   time.Duration
    mu         sync.RWMutex
}

// SecretBackend interface for secret storage
type SecretBackend interface {
    Get(ctx context.Context, path string) (*Secret, error)
    Set(ctx context.Context, path string, secret *Secret) error
    Delete(ctx context.Context, path string) error
    List(ctx context.Context, prefix string) ([]string, error)
}

// Secret represents a stored secret
type Secret struct {
    Path        string            `json:"path"`
    Data        map[string]string `json:"data"` // Encrypted at rest
    Version     int64             `json:"version"`
    CreatedAt   time.Time         `json:"created_at"`
    UpdatedAt   time.Time         `json:"updated_at"`
    ExpiresAt   *time.Time        `json:"expires_at,omitempty"`
    Metadata    map[string]string `json:"metadata,omitempty"`
}

type CachedSecret struct {
    secret    *Secret
    expiresAt time.Time
}

// Encryptor handles encryption/decryption
type Encryptor struct {
    key []byte
}

// NewSecretManager creates a secret manager
func NewSecretManager(backend SecretBackend, encryptionKey []byte) (*SecretManager, error) {
    if len(encryptionKey) != 32 {
        return nil, fmt.Errorf("encryption key must be 32 bytes (AES-256)")
    }

    return &SecretManager{
        backend:   backend,
        encryptor: &Encryptor{key: encryptionKey},
        cache:     make(map[string]*CachedSecret),
        cacheTTL:  5 * time.Minute,
    }, nil
}

// GetSecret retrieves a secret
func (sm *SecretManager) GetSecret(ctx context.Context, path string) (*Secret, error) {
    // Check cache first
    sm.mu.RLock()
    cached, exists := sm.cache[path]
    if exists && time.Now().Before(cached.expiresAt) {
        sm.mu.RUnlock()
        return cached.secret, nil
    }
    sm.mu.RUnlock()

    // Fetch from backend
    secret, err := sm.backend.Get(ctx, path)
    if err != nil {
        return nil, err
    }

    // Decrypt data
    decrypted := make(map[string]string)
    for k, v := range secret.Data {
        plaintext, err := sm.encryptor.Decrypt(v)
        if err != nil {
            return nil, fmt.Errorf("failed to decrypt secret: %w", err)
        }
        decrypted[k] = plaintext
    }
    secret.Data = decrypted

    // Cache the decrypted secret
    sm.mu.Lock()
    sm.cache[path] = &CachedSecret{
        secret:    secret,
        expiresAt: time.Now().Add(sm.cacheTTL),
    }
    sm.mu.Unlock()

    return secret, nil
}

// SetSecret stores a secret
func (sm *SecretManager) SetSecret(ctx context.Context, path string, data map[string]string, metadata map[string]string) error {
    // Encrypt data
    encrypted := make(map[string]string)
    for k, v := range data {
        ciphertext, err := sm.encryptor.Encrypt(v)
        if err != nil {
            return fmt.Errorf("failed to encrypt secret: %w", err)
        }
        encrypted[k] = ciphertext
    }

    // Get current version for optimistic locking
    existing, _ := sm.backend.Get(ctx, path)
    version := int64(1)
    if existing != nil {
        version = existing.Version + 1
    }

    secret := &Secret{
        Path:      path,
        Data:      encrypted,
        Version:   version,
        CreatedAt: time.Now(),
        UpdatedAt: time.Now(),
        Metadata:  metadata,
    }

    if err := sm.backend.Set(ctx, path, secret); err != nil {
        return err
    }

    // Invalidate cache
    sm.mu.Lock()
    delete(sm.cache, path)
    sm.mu.Unlock()

    return nil
}

// Encrypt encrypts plaintext using AES-GCM
func (e *Encryptor) Encrypt(plaintext string) (string, error) {
    block, err := aes.NewCipher(e.key)
    if err != nil {
        return "", err
    }

    gcm, err := cipher.NewGCM(block)
    if err != nil {
        return "", err
    }

    nonce := make([]byte, gcm.NonceSize())
    if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
        return "", err
    }

    ciphertext := gcm.Seal(nonce, nonce, []byte(plaintext), nil)
    return base64.StdEncoding.EncodeToString(ciphertext), nil
}

// Decrypt decrypts ciphertext using AES-GCM
func (e *Encryptor) Decrypt(ciphertextB64 string) (string, error) {
    ciphertext, err := base64.StdEncoding.DecodeString(ciphertextB64)
    if err != nil {
        return "", err
    }

    block, err := aes.NewCipher(e.key)
    if err != nil {
        return "", err
    }

    gcm, err := cipher.NewGCM(block)
    if err != nil {
        return "", err
    }

    nonceSize := gcm.NonceSize()
    if len(ciphertext) < nonceSize {
        return "", fmt.Errorf("ciphertext too short")
    }

    nonce, ciphertext := ciphertext[:nonceSize], ciphertext[nonceSize:]
    plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
    if err != nil {
        return "", err
    }

    return string(plaintext), nil
}

// SecretRotation handles automatic secret rotation
type SecretRotation struct {
    manager      *SecretManager
    rotators     map[string]SecretRotator
    schedules    map[string]RotationSchedule
    mu           sync.RWMutex
}

// SecretRotator generates new secret values
type SecretRotator interface {
    Rotate(ctx context.Context, currentSecret *Secret) (map[string]string, error)
}

// RotationSchedule defines when secrets should be rotated
type RotationSchedule struct {
    Path           string
    Interval       time.Duration
    LastRotation   time.Time
    NextRotation   time.Time
}

// NewSecretRotation creates a secret rotation manager
func NewSecretRotation(manager *SecretManager) *SecretRotation {
    return &SecretRotation{
        manager:   manager,
        rotators:  make(map[string]SecretRotator),
        schedules: make(map[string]RotationSchedule),
    }
}

// RegisterRotator registers a rotator for a secret path
func (sr *SecretRotation) RegisterRotator(path string, rotator SecretRotator, interval time.Duration) {
    sr.mu.Lock()
    defer sr.mu.Unlock()

    sr.rotators[path] = rotator
    sr.schedules[path] = RotationSchedule{
        Path:         path,
        Interval:     interval,
        NextRotation: time.Now().Add(interval),
    }
}

// Run starts the rotation loop
func (sr *SecretRotation) Run(ctx context.Context) {
    ticker := time.NewTicker(time.Minute)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            sr.checkAndRotate(ctx)
        }
    }
}

func (sr *SecretRotation) checkAndRotate(ctx context.Context) {
    sr.mu.Lock()
    defer sr.mu.Unlock()

    now := time.Now()

    for path, schedule := range sr.schedules {
        if now.After(schedule.NextRotation) {
            rotator := sr.rotators[path]
            if rotator == nil {
                continue
            }

            // Get current secret
            currentSecret, err := sr.manager.GetSecret(ctx, path)
            if err != nil {
                continue
            }

            // Generate new secret
            newData, err := rotator.Rotate(ctx, currentSecret)
            if err != nil {
                continue
            }

            // Store new secret
            if err := sr.manager.SetSecret(ctx, path, newData, currentSecret.Metadata); err != nil {
                continue
            }

            // Update schedule
            schedule.LastRotation = now
            schedule.NextRotation = now.Add(schedule.Interval)
            sr.schedules[path] = schedule
        }
    }
}

// DatabaseCredentialRotator rotates database credentials
type DatabaseCredentialRotator struct {
    dbAdmin func(ctx context.Context, username, password string) error
}

func (dcr *DatabaseCredentialRotator) Rotate(ctx context.Context, currentSecret *Secret) (map[string]string, error) {
    // Generate new password
    newPassword := generateSecurePassword(32)

    // Update database
    username := currentSecret.Data["username"]
    if err := dcr.dbAdmin(ctx, username, newPassword); err != nil {
        return nil, fmt.Errorf("failed to update database password: %w", err)
    }

    return map[string]string{
        "username": username,
        "password": newPassword,
    }, nil
}

func generateSecurePassword(length int) string {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*"
    password := make([]byte, length)
    for i := range password {
        b := make([]byte, 1)
        rand.Read(b)
        password[i] = charset[int(b[0])%len(charset)]
    }
    return string(password)
}
```

### 4. Configuration Change Audit

Track all configuration changes for compliance and debugging.

```go
package config

import (
    "context"
    "encoding/json"
    "time"
)

// ConfigAuditLog records all configuration changes
type ConfigAuditLog struct {
    storage AuditStorage
}

// AuditStorage interface for audit log storage
type AuditStorage interface {
    Append(ctx context.Context, entry *AuditEntry) error
    Query(ctx context.Context, query AuditQuery) ([]*AuditEntry, error)
}

// AuditEntry represents a configuration change
type AuditEntry struct {
    ID          string          `json:"id"`
    Timestamp   time.Time       `json:"timestamp"`
    Action      AuditAction     `json:"action"`
    Key         string          `json:"key"`
    OldValue    json.RawMessage `json:"old_value,omitempty"`
    NewValue    json.RawMessage `json:"new_value,omitempty"`
    Actor       string          `json:"actor"`
    Source      string          `json:"source"` // API, CLI, GitSync
    Environment string          `json:"environment"`
    Reason      string          `json:"reason,omitempty"`
    Approved    bool            `json:"approved"`
    ApprovedBy  string          `json:"approved_by,omitempty"`
}

type AuditAction string

const (
    AuditCreate  AuditAction = "create"
    AuditUpdate  AuditAction = "update"
    AuditDelete  AuditAction = "delete"
    AuditRollback AuditAction = "rollback"
)

// AuditQuery defines audit log query parameters
type AuditQuery struct {
    Key         string
    Actor       string
    Environment string
    Action      AuditAction
    StartTime   time.Time
    EndTime     time.Time
    Limit       int
}

// NewConfigAuditLog creates an audit log
func NewConfigAuditLog(storage AuditStorage) *ConfigAuditLog {
    return &ConfigAuditLog{storage: storage}
}

// Record records a configuration change
func (cal *ConfigAuditLog) Record(ctx context.Context, entry *AuditEntry) error {
    entry.Timestamp = time.Now()
    return cal.storage.Append(ctx, entry)
}

// GetHistory returns the change history for a key
func (cal *ConfigAuditLog) GetHistory(ctx context.Context, key string, limit int) ([]*AuditEntry, error) {
    return cal.storage.Query(ctx, AuditQuery{
        Key:   key,
        Limit: limit,
    })
}

// ConfigRollback provides configuration rollback capability
type ConfigRollback struct {
    store    *ConfigStore
    auditLog *ConfigAuditLog
}

// NewConfigRollback creates a rollback manager
func NewConfigRollback(store *ConfigStore, auditLog *ConfigAuditLog) *ConfigRollback {
    return &ConfigRollback{
        store:    store,
        auditLog: auditLog,
    }
}

// Rollback reverts a configuration key to a previous version
func (cr *ConfigRollback) Rollback(ctx context.Context, key string, toVersion int64, actor string) error {
    // Find the audit entry for the target version
    history, err := cr.auditLog.GetHistory(ctx, key, 100)
    if err != nil {
        return err
    }

    var targetValue json.RawMessage
    for _, entry := range history {
        // Reconstruct state at target version
        // This is simplified - real implementation would track versions
        if entry.OldValue != nil {
            targetValue = entry.OldValue
            break
        }
    }

    if targetValue == nil {
        return fmt.Errorf("version %d not found for key %s", toVersion, key)
    }

    // Get current value for audit
    currentValue, _ := cr.store.Get(ctx, key)
    currentJSON, _ := json.Marshal(currentValue)

    // Apply rollback
    var value interface{}
    json.Unmarshal(targetValue, &value)

    if err := cr.store.Set(ctx, key, value, actor); err != nil {
        return err
    }

    // Record rollback in audit log
    return cr.auditLog.Record(ctx, &AuditEntry{
        Action:   AuditRollback,
        Key:      key,
        OldValue: currentJSON,
        NewValue: targetValue,
        Actor:    actor,
        Reason:   fmt.Sprintf("Rollback to version %d", toVersion),
    })
}
```

---

## 🏗️ Architecture

### Configuration Management Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                        DISTRIBUTED CONFIGURATION ARCHITECTURE                                │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              CONFIGURATION SOURCES                                    │   │
│  │                                                                                       │   │
│  │   ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐               │   │
│  │   │     Git     │  │  Admin UI   │  │     CLI     │  │   CI/CD     │               │   │
│  │   │             │  │             │  │             │  │             │               │   │
│  │   │ config/     │  │ ┌─────────┐ │  │ $ config   │  │ deploy:     │               │   │
│  │   │ ├── prod/  │  │ │ Feature │ │  │   set key  │  │   set_config│               │   │
│  │   │ │   ├── db │  │ │  Flags  │ │  │   value    │  │   step      │               │   │
│  │   │ │   └── api│  │ └─────────┘ │  │            │  │             │               │   │
│  │   │ └── dev/   │  │             │  │            │  │             │               │   │
│  │   └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘               │   │
│  │          │                │                │                │                       │   │
│  │          └────────────────┼────────────────┼────────────────┘                       │   │
│  │                           │                │                                         │   │
│  └───────────────────────────┼────────────────┼─────────────────────────────────────────┘   │
│                              ▼                ▼                                             │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              CONFIGURATION API                                        │   │
│  │                                                                                       │   │
│  │   ┌──────────────────────────────────────────────────────────────────────────────┐  │   │
│  │   │  REST API                                                                     │  │   │
│  │   │                                                                               │  │   │
│  │   │  POST /config/{namespace}/{env}/{key}  - Set config                          │  │   │
│  │   │  GET  /config/{namespace}/{env}/{key}  - Get config                          │  │   │
│  │   │  POST /flags/{key}                     - Create/update feature flag          │  │   │
│  │   │  POST /flags/{key}/rollout             - Update rollout percentage           │  │   │
│  │   │  POST /secrets/{path}                  - Store secret                        │  │   │
│  │   │  GET  /audit/{key}                     - Get change history                  │  │   │
│  │   │  POST /rollback/{key}                  - Rollback to version                 │  │   │
│  │   │                                                                               │  │   │
│  │   │  Authentication: mTLS + JWT            Audit: All changes logged             │  │   │
│  │   └──────────────────────────────────────────────────────────────────────────────┘  │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                              │                                              │
│                                              ▼                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              CONFIGURATION STORES                                    │   │
│  │                                                                                       │   │
│  │   ┌────────────────────────┐  ┌────────────────────────┐  ┌────────────────────────┐│   │
│  │   │    etcd / Consul       │  │    HashiCorp Vault     │  │    Audit Log (SQL)     ││   │
│  │   │                        │  │                        │  │                        ││   │
│  │   │  /config/              │  │  /secrets/             │  │  config_audit          ││   │
│  │   │  ├── payment/          │  │  ├── database/         │  │  ├── id               ││   │
│  │   │  │   ├── prod/         │  │  │   ├── credentials   │  │  ├── timestamp        ││   │
│  │   │  │   │   └── timeout   │  │  │   └── ca_cert       │  │  ├── key              ││   │
│  │   │  │   └── dev/          │  │  ├── api_keys/         │  │  ├── old_value        ││   │
│  │   │  └── inventory/        │  │  │   └── stripe        │  │  ├── new_value        ││   │
│  │   │                        │  │  └── certificates/     │  │  └── actor            ││   │
│  │   │  /flags/               │  │                        │  │                        ││   │
│  │   │  ├── new_checkout      │  │  • Encryption at rest  │  │  • Immutable log      ││   │
│  │   │  ├── dark_mode         │  │  • Dynamic secrets     │  │  • Tamper-proof       ││   │
│  │   │  └── beta_features     │  │  • Auto rotation       │  │  • Query support      ││   │
│  │   │                        │  │                        │  │                        ││   │
│  │   └────────────────────────┘  └────────────────────────┘  └────────────────────────┘│   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                              │                                              │
│              Watch API                       │                       Push notifications     │
│                                              ▼                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              APPLICATIONS                                            │   │
│  │                                                                                       │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │  Config Client SDK                                                           │   │   │
│  │   │                                                                              │   │   │
│  │   │  // Get config with fallback                                                │   │   │
│  │   │  timeout := config.GetDuration("payment_timeout", 5*time.Second)            │   │   │
│  │   │                                                                              │   │   │
│  │   │  // Check feature flag                                                       │   │   │
│  │   │  if featureFlags.IsEnabled("new_checkout", userContext) {                   │   │   │
│  │   │      showNewCheckout()                                                       │   │   │
│  │   │  }                                                                           │   │   │
│  │   │                                                                              │   │   │
│  │   │  // Get secret                                                               │   │   │
│  │   │  dbPassword := secrets.Get("database/credentials", "password")              │   │   │
│  │   │                                                                              │   │   │
│  │   │  // Watch for changes                                                        │   │   │
│  │   │  config.Watch("payment_timeout", func(newValue) { updateTimeout(newValue) })│   │   │
│  │   │                                                                              │   │   │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │   │
│  │                                                                                       │   │
│  │   ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐                  │   │
│  │   │  Payment Service │  │ Inventory Service│  │  Order Service   │                  │   │
│  │   │                  │  │                  │  │                  │                  │   │
│  │   │  Config cache:   │  │  Config cache:   │  │  Config cache:   │                  │   │
│  │   │  • timeout: 5s   │  │  • batch_size: 100│ │  • retry_count: 3│                  │   │
│  │   │  • retry: 3      │  │  • cache_ttl: 60s│  │  • timeout: 10s  │                  │   │
│  │   │                  │  │                  │  │                  │                  │   │
│  │   │  Watching:       │  │  Watching:       │  │  Watching:       │                  │   │
│  │   │  /config/payment/│  │  /config/inv/    │  │  /config/order/  │                  │   │
│  │   └──────────────────┘  └──────────────────┘  └──────────────────┘                  │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                             │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Configuration Storage Options

| Storage | Dynamic Updates | Secrets | Complexity | Best For |
|---------|-----------------|---------|------------|----------|
| **Environment Variables** | No (restart needed) | Poor | Low | Simple apps |
| **ConfigMaps (K8s)** | Partial (mount refresh) | No | Low | Kubernetes apps |
| **etcd** | Yes (watch) | Encrypt at rest | Medium | Distributed config |
| **Consul KV** | Yes (watch) | Enterprise only | Medium | Service mesh |
| **Vault** | Yes | Excellent | High | Secrets-heavy |
| **AWS Parameter Store** | Yes | Yes (SecureString) | Low | AWS-native |
| **LaunchDarkly** | Yes | No | Low | Feature flags |

### Feature Flag Evaluation

| Location | Latency | Consistency | Offline Support |
|----------|---------|-------------|-----------------|
| **Server-side (SDK)** | Low | Eventually consistent | Yes (cache) |
| **Edge (CDN)** | Very low | Eventually consistent | Limited |
| **Client-side (JS)** | Varies | Fresh on request | With sync |

---

## 📝 Summary

Distributed configuration management transforms brittle, static configurations into dynamic, observable, and secure systems. The key principles:

**Configuration hierarchy:**

1. **Defaults in code**: Sensible defaults that work without external config
2. **Environment config**: Environment-specific overrides (URLs, timeouts)
3. **Dynamic config**: Runtime-adjustable parameters (feature flags, limits)
4. **Secrets**: Sensitive values with encryption and rotation

**Best practices:**

| Practice | Why |
|----------|-----|
| **Centralize configuration** | Single source of truth |
| **Version everything** | Rollback capability |
| **Audit all changes** | Compliance and debugging |
| **Type your config** | Prevent invalid values |
| **Cache locally** | Resilience to store failures |
| **Watch for changes** | Dynamic updates without restart |
| **Separate secrets** | Different security requirements |

**The configuration maturity model:**

| Level | Description |
|-------|-------------|
| **1. Chaos** | Config in code, env vars, random files |
| **2. Centralized** | Single config store (etcd, Consul) |
| **3. Dynamic** | Watch-based updates, no restart |
| **4. Feature Flags** | Gradual rollout, A/B testing |
| **5. GitOps** | Git as source of truth, automated sync |

Start at Level 2 (centralize) and add complexity as needed. Feature flags (Level 4) provide enormous value for reducing deployment risk but require discipline to clean up old flags.

---

## ❓ Questions to Think About

### 1. How do we handle configuration drift between environments?

When dev, staging, and production have different configurations, how do we ensure changes are consistently applied?

**Solutions:**

1. **Base + Override pattern**: Define defaults, override per environment
2. **GitOps with environment branches**: `main` → prod, `staging` → staging
3. **Automated validation**: CI checks that required configs exist in all envs
4. **Drift detection**: Compare environments, alert on unexpected differences

### 2. What happens when the configuration store is unavailable?

If etcd or Consul is down, applications can't fetch config. How do we maintain availability?

**Strategies:**

1. **Local cache**: Applications cache config locally with TTL
2. **Fallback to defaults**: Use hardcoded defaults if cache misses
3. **File-based backup**: Periodically dump config to local files
4. **Multi-region replication**: Consul/etcd clusters span regions

### 3. How do we safely test configuration changes before production?

A bad config change can be as damaging as a bad code deploy. How do we test?

**Approaches:**

1. **Preview environments**: Apply config to preview, test, then promote
2. **Canary config**: Apply to subset of production instances first
3. **Config validation**: Schema validation before accepting changes
4. **Dry run mode**: Show what would change without applying

### 4. How do we handle secrets rotation without downtime?

When rotating database credentials, old creds must remain valid until all applications have the new creds.

**Solution: Dual credential pattern:**

1. Generate new credentials
2. Configure database to accept both old and new
3. Update secret store with new credentials
4. Wait for all applications to refresh
5. Remove old credentials from database

### 5. Should feature flags live in the same system as application config?

Feature flags have different access patterns (high read, low write) and audiences (product managers vs engineers).

**Considerations:**

| Same System | Separate Systems |
|-------------|------------------|
| Simpler infrastructure | Better UX for each audience |
| Single SDK | Specialized tooling |
| Unified audit log | Clear separation of concerns |
| Potential coupling | Additional complexity |

**Recommendation**: Start together, separate if flag volume or team needs diverge.

---

*This completes the observability and operations section. Together with logging, metrics, service discovery, and configuration management, these topics form the foundation for operating distributed systems reliably.*
