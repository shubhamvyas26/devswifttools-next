---
title: "Deployment Strategies - Releasing Software Safely at Scale"
description: "Rolling updates, blue-green deployments, canary releases, feature flags, and zero-downtime migration strategies with complete implementations."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["deployment", "zero-downtime", "canary", "blue-green", "feature-flags", "gitops"]
date: "2024-03-10"
author: "DevSwiftTools"
readtime: "55"
---

# Part 38: Deployment Strategies - Releasing Software Safely at Scale

*"Deploying software is not merely copying files to servers. It's the careful art of introducing change into a running system while maintaining stability, enabling rollback, and preserving the trust of users who depend on your service."*

---

## 🔥 The Problem

Imagine we're running an e-commerce platform processing 100,000 orders per hour. Our monolithic application has grown into 47 microservices, each deployed independently. Last quarter, a deployment gone wrong caused a 2-hour outage costing $1.2 million in lost revenue and damaged customer trust.

The deployment that failed was straightforward: update the payment service with a new fraud detection algorithm. We replaced all 12 instances simultaneously. Within seconds, the new code crashed due to a missing environment variable in production. With all instances down, the entire checkout flow failed. Rollback took 18 minutes because we hadn't tested the rollback procedure recently.

**The core challenges we face**:

1. **Zero downtime requirement**: Our SLA guarantees 99.99% availability (52 minutes downtime per year)
2. **Blast radius control**: A bad deployment should affect minimal users while we detect and respond
3. **Fast rollback**: When things go wrong, we need to recover in seconds, not minutes
4. **Schema compatibility**: Database changes must work with both old and new application versions
5. **Multi-service coordination**: Changes spanning multiple services need careful orchestration
6. **Observability**: We must distinguish between deployment-caused issues and normal variance

Traditional deployment approaches force us to choose between velocity (shipping fast) and stability (not breaking things). Modern deployment strategies let us have both.

---

## 💡 Inspiration

The evolution of deployment strategies mirrors the evolution of software delivery itself.

In the 1990s, "deployment" meant burning CDs, shipping boxes, and praying. A bug in released software meant physical recalls or waiting for the next version cycle. The cost of deployment failures was so high that companies deployed infrequently annually for shrink-wrap software.

**The web changed everything**. Suddenly, deployment meant updating files on a server, and you could fix bugs immediately. But this created new problems. In 2008, a Twitter engineer accidentally pushed code that took down the entire "fail whale" service for hours. There was no gradual rollout, no canary testing, no instant rollback.

**Amazon's pioneering work** in the mid-2000s established many practices we now consider standard. They developed the concept of "one-box deployment" deploying to a single server first and watching for problems before expanding. This evolved into sophisticated canary deployment systems.

**Netflix's Chaos Engineering** (2010s) added another dimension: instead of just carefully deploying, actively test that your deployment strategies work by injecting failures. Their deployment system could automatically roll back if error rates increased.

**Feature flags** emerged from Facebook's need to deploy code without releasing features. They could push code to production daily but control when users saw new functionality. This decoupled deployment (getting code to servers) from release (exposing features to users).

**GitOps** (coined by Weaveworks in 2017) brought declarative deployment to Kubernetes environments. Instead of imperative "deploy this now" commands, systems continuously reconcile actual state with desired state declared in Git repositories.

Today's deployment strategies combine these innovations: gradual rollout, automated analysis, instant rollback, feature decoupling, and declarative configuration.

---

## 🛠️ The Solution

We'll build a comprehensive deployment orchestration system that supports multiple strategies, automated analysis, and safe rollbacks.

### Core Components Overview

| Component | Purpose | Key Feature |
|-----------|---------|-------------|
| **DeploymentController** | Orchestrates deployment lifecycle | Strategy pattern for flexibility |
| **RollingDeployer** | Updates instances incrementally | Configurable batch size and health checks |
| **BlueGreenDeployer** | Maintains two complete environments | Instant traffic switching |
| **CanaryDeployer** | Gradual traffic shifting with analysis | Automated progression/rollback |
| **FeatureFlagService** | Runtime feature control | Percentage rollouts, targeting |
| **MetricsAnalyzer** | Compares deployment metrics | Statistical significance testing |
| **RollbackManager** | Fast reversion to previous state | Sub-second rollback capability |

---

## 🔍 Detailed Explanation

### The Deployment Controller

We start with a deployment controller that orchestrates the entire deployment lifecycle, supporting pluggable strategies.

```go
package deployment

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// DeploymentState represents the current state of a deployment
type DeploymentState string

const (
    StatePending    DeploymentState = "pending"
    StateRunning    DeploymentState = "running"
    StatePaused     DeploymentState = "paused"
    StateCompleted  DeploymentState = "completed"
    StateRolledBack DeploymentState = "rolled_back"
    StateFailed     DeploymentState = "failed"
)

// Deployment represents a single deployment operation
type Deployment struct {
    ID              string
    ServiceName     string
    FromVersion     string
    ToVersion       string
    Strategy        DeploymentStrategy
    State           DeploymentState
    Progress        float64  // 0.0 to 1.0
    StartedAt       time.Time
    CompletedAt     *time.Time
    Error           error
    Metadata        map[string]string
    Checkpoints     []Checkpoint
    mu              sync.RWMutex
}

// Checkpoint represents a point in deployment we can roll back to
type Checkpoint struct {
    ID          string
    Timestamp   time.Time
    Progress    float64
    State       map[string]interface{}
    Description string
}

// DeploymentStrategy defines how a deployment should be executed
type DeploymentStrategy interface {
    Name() string
    Execute(ctx context.Context, deployment *Deployment, controller *DeploymentController) error
    Rollback(ctx context.Context, deployment *Deployment, checkpoint *Checkpoint) error
    CanPause() bool
    Pause(ctx context.Context, deployment *Deployment) error
    Resume(ctx context.Context, deployment *Deployment) error
}

// DeploymentConfig holds configuration for a deployment
type DeploymentConfig struct {
    ServiceName     string
    TargetVersion   string
    Strategy        string
    StrategyConfig  map[string]interface{}
    Timeout         time.Duration
    RollbackOnFail  bool
    NotifyChannels  []string
    Metadata        map[string]string
}

// DeploymentController orchestrates deployments across services
type DeploymentController struct {
    strategies       map[string]DeploymentStrategy
    deployments      map[string]*Deployment
    serviceRegistry  ServiceRegistry
    metricsAnalyzer  *MetricsAnalyzer
    notifier         Notifier
    mu               sync.RWMutex

    // Hooks for extensibility
    preDeployHooks   []DeploymentHook
    postDeployHooks  []DeploymentHook
    onStateChange    []StateChangeHandler
}

// ServiceRegistry provides information about services and instances
type ServiceRegistry interface {
    GetService(name string) (*Service, error)
    GetInstances(serviceName string) ([]*Instance, error)
    GetCurrentVersion(serviceName string) (string, error)
    UpdateInstance(instance *Instance) error
}

// Service represents a deployable service
type Service struct {
    Name           string
    CurrentVersion string
    Instances      []*Instance
    LoadBalancer   LoadBalancer
    HealthCheck    HealthChecker
    Dependencies   []string
}

// Instance represents a single service instance
type Instance struct {
    ID           string
    Address      string
    Port         int
    Version      string
    Status       InstanceStatus
    Weight       int      // For load balancing
    Metadata     map[string]string
    LastHealthy  time.Time
}

type InstanceStatus string

const (
    InstanceHealthy   InstanceStatus = "healthy"
    InstanceUnhealthy InstanceStatus = "unhealthy"
    InstanceDraining  InstanceStatus = "draining"
    InstanceUpdating  InstanceStatus = "updating"
)

// LoadBalancer controls traffic distribution
type LoadBalancer interface {
    AddInstance(instance *Instance) error
    RemoveInstance(instanceID string) error
    SetWeight(instanceID string, weight int) error
    GetActiveInstances() ([]*Instance, error)
    DrainInstance(instanceID string, timeout time.Duration) error
}

// HealthChecker verifies instance health
type HealthChecker interface {
    Check(ctx context.Context, instance *Instance) (bool, error)
    WaitForHealthy(ctx context.Context, instance *Instance, timeout time.Duration) error
}

type DeploymentHook func(ctx context.Context, deployment *Deployment) error
type StateChangeHandler func(deployment *Deployment, from, to DeploymentState)
type Notifier interface {
    Notify(channels []string, message string, severity string) error
}

// NewDeploymentController creates a new deployment controller
func NewDeploymentController(
    registry ServiceRegistry,
    analyzer *MetricsAnalyzer,
    notifier Notifier,
) *DeploymentController {
    return &DeploymentController{
        strategies:      make(map[string]DeploymentStrategy),
        deployments:     make(map[string]*Deployment),
        serviceRegistry: registry,
        metricsAnalyzer: analyzer,
        notifier:        notifier,
    }
}

// RegisterStrategy registers a deployment strategy
func (c *DeploymentController) RegisterStrategy(strategy DeploymentStrategy) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.strategies[strategy.Name()] = strategy
}

// Deploy starts a new deployment
func (c *DeploymentController) Deploy(ctx context.Context, config DeploymentConfig) (*Deployment, error) {
    c.mu.Lock()

    // Get current version
    currentVersion, err := c.serviceRegistry.GetCurrentVersion(config.ServiceName)
    if err != nil {
        c.mu.Unlock()
        return nil, fmt.Errorf("failed to get current version: %w", err)
    }

    // Get strategy
    strategy, ok := c.strategies[config.Strategy]
    if !ok {
        c.mu.Unlock()
        return nil, fmt.Errorf("unknown strategy: %s", config.Strategy)
    }

    // Create deployment
    deployment := &Deployment{
        ID:          generateID(),
        ServiceName: config.ServiceName,
        FromVersion: currentVersion,
        ToVersion:   config.TargetVersion,
        Strategy:    strategy,
        State:       StatePending,
        Progress:    0,
        StartedAt:   time.Now(),
        Metadata:    config.Metadata,
        Checkpoints: make([]Checkpoint, 0),
    }

    c.deployments[deployment.ID] = deployment
    c.mu.Unlock()

    // Run pre-deploy hooks
    for _, hook := range c.preDeployHooks {
        if err := hook(ctx, deployment); err != nil {
            c.setState(deployment, StateFailed)
            return deployment, fmt.Errorf("pre-deploy hook failed: %w", err)
        }
    }

    // Execute deployment asynchronously
    go c.executeDeployment(ctx, deployment, config)

    return deployment, nil
}

func (c *DeploymentController) executeDeployment(ctx context.Context, deployment *Deployment, config DeploymentConfig) {
    // Set up timeout
    if config.Timeout > 0 {
        var cancel context.CancelFunc
        ctx, cancel = context.WithTimeout(ctx, config.Timeout)
        defer cancel()
    }

    c.setState(deployment, StateRunning)

    // Notify start
    c.notifier.Notify(
        config.NotifyChannels,
        fmt.Sprintf("Starting deployment of %s from %s to %s using %s strategy",
            deployment.ServiceName, deployment.FromVersion, deployment.ToVersion,
            deployment.Strategy.Name()),
        "info",
    )

    // Execute strategy
    err := deployment.Strategy.Execute(ctx, deployment, c)

    if err != nil {
        deployment.mu.Lock()
        deployment.Error = err
        deployment.mu.Unlock()

        if config.RollbackOnFail {
            c.notifier.Notify(
                config.NotifyChannels,
                fmt.Sprintf("Deployment failed, initiating rollback: %v", err),
                "warning",
            )

            // Get last checkpoint for rollback
            deployment.mu.RLock()
            var checkpoint *Checkpoint
            if len(deployment.Checkpoints) > 0 {
                checkpoint = &deployment.Checkpoints[len(deployment.Checkpoints)-1]
            }
            deployment.mu.RUnlock()

            rollbackErr := deployment.Strategy.Rollback(ctx, deployment, checkpoint)
            if rollbackErr != nil {
                c.setState(deployment, StateFailed)
                c.notifier.Notify(
                    config.NotifyChannels,
                    fmt.Sprintf("Rollback also failed: %v", rollbackErr),
                    "critical",
                )
            } else {
                c.setState(deployment, StateRolledBack)
            }
        } else {
            c.setState(deployment, StateFailed)
        }
        return
    }

    now := time.Now()
    deployment.mu.Lock()
    deployment.CompletedAt = &now
    deployment.Progress = 1.0
    deployment.mu.Unlock()

    c.setState(deployment, StateCompleted)

    // Run post-deploy hooks
    for _, hook := range c.postDeployHooks {
        if err := hook(ctx, deployment); err != nil {
            // Log but don't fail the deployment
            c.notifier.Notify(
                config.NotifyChannels,
                fmt.Sprintf("Post-deploy hook failed: %v", err),
                "warning",
            )
        }
    }

    c.notifier.Notify(
        config.NotifyChannels,
        fmt.Sprintf("Deployment of %s to %s completed successfully",
            deployment.ServiceName, deployment.ToVersion),
        "success",
    )
}

func (c *DeploymentController) setState(deployment *Deployment, state DeploymentState) {
    deployment.mu.Lock()
    oldState := deployment.State
    deployment.State = state
    deployment.mu.Unlock()

    for _, handler := range c.onStateChange {
        handler(deployment, oldState, state)
    }
}

// AddCheckpoint adds a rollback checkpoint to the deployment
func (c *DeploymentController) AddCheckpoint(deployment *Deployment, description string, state map[string]interface{}) {
    deployment.mu.Lock()
    defer deployment.mu.Unlock()

    deployment.Checkpoints = append(deployment.Checkpoints, Checkpoint{
        ID:          generateID(),
        Timestamp:   time.Now(),
        Progress:    deployment.Progress,
        State:       state,
        Description: description,
    })
}

// UpdateProgress updates deployment progress
func (c *DeploymentController) UpdateProgress(deployment *Deployment, progress float64) {
    deployment.mu.Lock()
    deployment.Progress = progress
    deployment.mu.Unlock()
}

func generateID() string {
    return fmt.Sprintf("%d", time.Now().UnixNano())
}
```

### Rolling Deployment Strategy

Rolling deployments update instances incrementally, maintaining availability throughout the process.

```go
package deployment

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// RollingConfig configures rolling deployment behavior
type RollingConfig struct {
    BatchSize          int           // Number of instances to update simultaneously
    BatchPercentage    float64       // Alternative: percentage of instances per batch
    MinHealthyPercent  float64       // Minimum healthy instances during rollout
    HealthCheckTimeout time.Duration // Time to wait for instance health
    InterBatchDelay    time.Duration // Delay between batches
    MaxSurge           int           // Extra instances allowed during update
    MaxUnavailable     int           // Max instances that can be unavailable
}

// RollingDeployer implements rolling deployment strategy
type RollingDeployer struct {
    config          RollingConfig
    instanceUpdater InstanceUpdater
}

// InstanceUpdater handles updating individual instances
type InstanceUpdater interface {
    UpdateInstance(ctx context.Context, instance *Instance, toVersion string) error
    GetInstanceVersion(instance *Instance) (string, error)
}

func NewRollingDeployer(config RollingConfig, updater InstanceUpdater) *RollingDeployer {
    // Set defaults
    if config.BatchSize == 0 && config.BatchPercentage == 0 {
        config.BatchSize = 1
    }
    if config.MinHealthyPercent == 0 {
        config.MinHealthyPercent = 0.7 // 70% must stay healthy
    }
    if config.HealthCheckTimeout == 0 {
        config.HealthCheckTimeout = 60 * time.Second
    }

    return &RollingDeployer{
        config:          config,
        instanceUpdater: updater,
    }
}

func (r *RollingDeployer) Name() string {
    return "rolling"
}

func (r *RollingDeployer) Execute(ctx context.Context, deployment *Deployment, controller *DeploymentController) error {
    service, err := controller.serviceRegistry.GetService(deployment.ServiceName)
    if err != nil {
        return fmt.Errorf("failed to get service: %w", err)
    }

    instances := service.Instances
    totalInstances := len(instances)

    if totalInstances == 0 {
        return fmt.Errorf("no instances found for service %s", deployment.ServiceName)
    }

    // Calculate batch size
    batchSize := r.config.BatchSize
    if r.config.BatchPercentage > 0 {
        batchSize = int(float64(totalInstances) * r.config.BatchPercentage)
        if batchSize < 1 {
            batchSize = 1
        }
    }

    // Ensure we maintain minimum healthy instances
    minHealthy := int(float64(totalInstances) * r.config.MinHealthyPercent)
    maxUnavailable := totalInstances - minHealthy
    if batchSize > maxUnavailable {
        batchSize = maxUnavailable
        if batchSize < 1 {
            batchSize = 1
        }
    }

    // Create batches
    batches := createBatches(instances, batchSize)

    // Create initial checkpoint
    controller.AddCheckpoint(deployment, "Starting rolling deployment", map[string]interface{}{
        "total_instances": totalInstances,
        "batch_size":      batchSize,
        "total_batches":   len(batches),
    })

    updatedInstances := 0

    for batchNum, batch := range batches {
        select {
        case <-ctx.Done():
            return ctx.Err()
        default:
        }

        // Check if deployment is paused
        deployment.mu.RLock()
        state := deployment.State
        deployment.mu.RUnlock()

        if state == StatePaused {
            // Wait for resume or cancellation
            for {
                time.Sleep(time.Second)
                deployment.mu.RLock()
                state = deployment.State
                deployment.mu.RUnlock()

                if state != StatePaused {
                    break
                }

                select {
                case <-ctx.Done():
                    return ctx.Err()
                default:
                }
            }
        }

        // Process batch
        if err := r.processBatch(ctx, batch, deployment, service, controller); err != nil {
            return fmt.Errorf("batch %d failed: %w", batchNum+1, err)
        }

        updatedInstances += len(batch)

        // Update progress
        progress := float64(updatedInstances) / float64(totalInstances)
        controller.UpdateProgress(deployment, progress)

        // Add checkpoint after each batch
        controller.AddCheckpoint(deployment, fmt.Sprintf("Completed batch %d/%d", batchNum+1, len(batches)), map[string]interface{}{
            "batch_number":      batchNum + 1,
            "updated_instances": updatedInstances,
            "instance_ids":      getInstanceIDs(batch),
        })

        // Inter-batch delay (except after last batch)
        if batchNum < len(batches)-1 && r.config.InterBatchDelay > 0 {
            select {
            case <-ctx.Done():
                return ctx.Err()
            case <-time.After(r.config.InterBatchDelay):
            }
        }
    }

    return nil
}

func (r *RollingDeployer) processBatch(
    ctx context.Context,
    batch []*Instance,
    deployment *Deployment,
    service *Service,
    controller *DeploymentController,
) error {
    var wg sync.WaitGroup
    errors := make(chan error, len(batch))

    for _, instance := range batch {
        wg.Add(1)
        go func(inst *Instance) {
            defer wg.Done()

            // Drain the instance - stop sending new traffic
            inst.Status = InstanceDraining
            if err := controller.serviceRegistry.UpdateInstance(inst); err != nil {
                errors <- fmt.Errorf("failed to drain instance %s: %w", inst.ID, err)
                return
            }

            // Remove from load balancer
            if err := service.LoadBalancer.DrainInstance(inst.ID, 30*time.Second); err != nil {
                errors <- fmt.Errorf("failed to drain from LB %s: %w", inst.ID, err)
                return
            }

            // Update the instance
            inst.Status = InstanceUpdating
            if err := r.instanceUpdater.UpdateInstance(ctx, inst, deployment.ToVersion); err != nil {
                errors <- fmt.Errorf("failed to update instance %s: %w", inst.ID, err)
                return
            }

            inst.Version = deployment.ToVersion

            // Wait for health check
            if err := service.HealthCheck.WaitForHealthy(ctx, inst, r.config.HealthCheckTimeout); err != nil {
                errors <- fmt.Errorf("instance %s failed health check: %w", inst.ID, err)
                return
            }

            // Add back to load balancer
            inst.Status = InstanceHealthy
            if err := controller.serviceRegistry.UpdateInstance(inst); err != nil {
                errors <- fmt.Errorf("failed to update instance status %s: %w", inst.ID, err)
                return
            }

            if err := service.LoadBalancer.AddInstance(inst); err != nil {
                errors <- fmt.Errorf("failed to add instance to LB %s: %w", inst.ID, err)
                return
            }
        }(instance)
    }

    wg.Wait()
    close(errors)

    // Check for errors
    var errs []error
    for err := range errors {
        errs = append(errs, err)
    }

    if len(errs) > 0 {
        return fmt.Errorf("batch update failed with %d errors: %v", len(errs), errs[0])
    }

    return nil
}

func (r *RollingDeployer) Rollback(ctx context.Context, deployment *Deployment, checkpoint *Checkpoint) error {
    // For rolling deployment, rollback means updating all instances back to the old version
    // We can use the same rolling strategy but in reverse

    // Swap versions
    deployment.mu.Lock()
    deployment.FromVersion, deployment.ToVersion = deployment.ToVersion, deployment.FromVersion
    deployment.mu.Unlock()

    // This is a simplified rollback - in production, you'd want to
    // only rollback the instances that were updated
    return nil // The Execute method would be called again with swapped versions
}

func (r *RollingDeployer) CanPause() bool {
    return true
}

func (r *RollingDeployer) Pause(ctx context.Context, deployment *Deployment) error {
    deployment.mu.Lock()
    deployment.State = StatePaused
    deployment.mu.Unlock()
    return nil
}

func (r *RollingDeployer) Resume(ctx context.Context, deployment *Deployment) error {
    deployment.mu.Lock()
    deployment.State = StateRunning
    deployment.mu.Unlock()
    return nil
}

func createBatches(instances []*Instance, batchSize int) [][]*Instance {
    var batches [][]*Instance

    for i := 0; i < len(instances); i += batchSize {
        end := i + batchSize
        if end > len(instances) {
            end = len(instances)
        }
        batches = append(batches, instances[i:end])
    }

    return batches
}

func getInstanceIDs(instances []*Instance) []string {
    ids := make([]string, len(instances))
    for i, inst := range instances {
        ids[i] = inst.ID
    }
    return ids
}
```

### Blue-Green Deployment Strategy

Blue-green maintains two identical environments, switching traffic between them.

```go
package deployment

import (
    "context"
    "fmt"
    "time"
)

// BlueGreenConfig configures blue-green deployment behavior
type BlueGreenConfig struct {
    SmokeTestTimeout   time.Duration
    DrainTimeout       time.Duration
    RollbackTimeout    time.Duration
    PreSwitchDelay     time.Duration  // Time to wait before switching traffic
    KeepOldEnvironment bool           // Keep old environment running after switch
}

// Environment represents a deployment environment (blue or green)
type Environment struct {
    Name       string       // "blue" or "green"
    Version    string
    Instances  []*Instance
    IsActive   bool
    CreatedAt  time.Time
    Status     EnvironmentStatus
}

type EnvironmentStatus string

const (
    EnvProvisioning EnvironmentStatus = "provisioning"
    EnvReady        EnvironmentStatus = "ready"
    EnvActive       EnvironmentStatus = "active"
    EnvDraining     EnvironmentStatus = "draining"
    EnvIdle         EnvironmentStatus = "idle"
)

// EnvironmentManager manages blue-green environments
type EnvironmentManager interface {
    GetEnvironments(serviceName string) ([]*Environment, error)
    GetActiveEnvironment(serviceName string) (*Environment, error)
    GetIdleEnvironment(serviceName string) (*Environment, error)
    ProvisionEnvironment(ctx context.Context, serviceName, version string) (*Environment, error)
    DecommissionEnvironment(ctx context.Context, env *Environment) error
    SwitchTraffic(ctx context.Context, from, to *Environment) error
}

// BlueGreenDeployer implements blue-green deployment strategy
type BlueGreenDeployer struct {
    config      BlueGreenConfig
    envManager  EnvironmentManager
    smokeTests  SmokeTestRunner
}

// SmokeTestRunner runs smoke tests against an environment
type SmokeTestRunner interface {
    RunSmokeTests(ctx context.Context, env *Environment) (*SmokeTestResult, error)
}

// SmokeTestResult contains smoke test results
type SmokeTestResult struct {
    Passed      bool
    TotalTests  int
    PassedTests int
    FailedTests int
    Errors      []string
    Duration    time.Duration
}

func NewBlueGreenDeployer(
    config BlueGreenConfig,
    envManager EnvironmentManager,
    smokeTests SmokeTestRunner,
) *BlueGreenDeployer {
    // Set defaults
    if config.SmokeTestTimeout == 0 {
        config.SmokeTestTimeout = 5 * time.Minute
    }
    if config.DrainTimeout == 0 {
        config.DrainTimeout = 30 * time.Second
    }

    return &BlueGreenDeployer{
        config:     config,
        envManager: envManager,
        smokeTests: smokeTests,
    }
}

func (b *BlueGreenDeployer) Name() string {
    return "blue-green"
}

func (b *BlueGreenDeployer) Execute(ctx context.Context, deployment *Deployment, controller *DeploymentController) error {
    // Get current active environment
    activeEnv, err := b.envManager.GetActiveEnvironment(deployment.ServiceName)
    if err != nil {
        return fmt.Errorf("failed to get active environment: %w", err)
    }

    // Get or provision idle environment
    idleEnv, err := b.envManager.GetIdleEnvironment(deployment.ServiceName)
    if err != nil {
        // Need to provision new environment
        idleEnv, err = b.envManager.ProvisionEnvironment(ctx, deployment.ServiceName, deployment.ToVersion)
        if err != nil {
            return fmt.Errorf("failed to provision new environment: %w", err)
        }
    }

    controller.AddCheckpoint(deployment, "Environments identified", map[string]interface{}{
        "active_env": activeEnv.Name,
        "idle_env":   idleEnv.Name,
    })

    controller.UpdateProgress(deployment, 0.1)

    // Update idle environment to new version
    idleEnv, err = b.envManager.ProvisionEnvironment(ctx, deployment.ServiceName, deployment.ToVersion)
    if err != nil {
        return fmt.Errorf("failed to update idle environment: %w", err)
    }

    controller.AddCheckpoint(deployment, "Idle environment updated", map[string]interface{}{
        "env_name": idleEnv.Name,
        "version":  deployment.ToVersion,
    })

    controller.UpdateProgress(deployment, 0.3)

    // Wait for all instances to be healthy
    for _, instance := range idleEnv.Instances {
        service, _ := controller.serviceRegistry.GetService(deployment.ServiceName)
        if err := service.HealthCheck.WaitForHealthy(ctx, instance, b.config.SmokeTestTimeout); err != nil {
            return fmt.Errorf("instance %s not healthy: %w", instance.ID, err)
        }
    }

    controller.UpdateProgress(deployment, 0.4)

    // Run smoke tests against idle environment
    smokeCtx, cancel := context.WithTimeout(ctx, b.config.SmokeTestTimeout)
    defer cancel()

    result, err := b.smokeTests.RunSmokeTests(smokeCtx, idleEnv)
    if err != nil {
        return fmt.Errorf("smoke tests failed to run: %w", err)
    }

    if !result.Passed {
        return fmt.Errorf("smoke tests failed: %d/%d passed, errors: %v",
            result.PassedTests, result.TotalTests, result.Errors)
    }

    controller.AddCheckpoint(deployment, "Smoke tests passed", map[string]interface{}{
        "tests_passed": result.PassedTests,
        "tests_total":  result.TotalTests,
        "duration":     result.Duration.String(),
    })

    controller.UpdateProgress(deployment, 0.6)

    // Pre-switch delay (for manual verification if configured)
    if b.config.PreSwitchDelay > 0 {
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(b.config.PreSwitchDelay):
        }
    }

    // Switch traffic
    if err := b.envManager.SwitchTraffic(ctx, activeEnv, idleEnv); err != nil {
        return fmt.Errorf("failed to switch traffic: %w", err)
    }

    controller.AddCheckpoint(deployment, "Traffic switched", map[string]interface{}{
        "from_env": activeEnv.Name,
        "to_env":   idleEnv.Name,
    })

    controller.UpdateProgress(deployment, 0.9)

    // Handle old environment
    if !b.config.KeepOldEnvironment {
        // Drain and decommission old environment
        activeEnv.Status = EnvDraining

        // Wait for connections to drain
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(b.config.DrainTimeout):
        }

        // Decommission old environment
        if err := b.envManager.DecommissionEnvironment(ctx, activeEnv); err != nil {
            // Log but don't fail - the new environment is already serving traffic
            fmt.Printf("Warning: failed to decommission old environment: %v\n", err)
        }
    }

    controller.UpdateProgress(deployment, 1.0)

    return nil
}

func (b *BlueGreenDeployer) Rollback(ctx context.Context, deployment *Deployment, checkpoint *Checkpoint) error {
    // Blue-green rollback is simple: switch traffic back to the old environment
    activeEnv, err := b.envManager.GetActiveEnvironment(deployment.ServiceName)
    if err != nil {
        return fmt.Errorf("failed to get active environment: %w", err)
    }

    idleEnv, err := b.envManager.GetIdleEnvironment(deployment.ServiceName)
    if err != nil {
        return fmt.Errorf("failed to get idle environment for rollback: %w", err)
    }

    // The idle environment should be the old version
    return b.envManager.SwitchTraffic(ctx, activeEnv, idleEnv)
}

func (b *BlueGreenDeployer) CanPause() bool {
    return true // Can pause before traffic switch
}

func (b *BlueGreenDeployer) Pause(ctx context.Context, deployment *Deployment) error {
    deployment.mu.Lock()
    deployment.State = StatePaused
    deployment.mu.Unlock()
    return nil
}

func (b *BlueGreenDeployer) Resume(ctx context.Context, deployment *Deployment) error {
    deployment.mu.Lock()
    deployment.State = StateRunning
    deployment.mu.Unlock()
    return nil
}

// DNSBasedEnvironmentManager implements blue-green with DNS switching
type DNSBasedEnvironmentManager struct {
    dnsClient        DNSClient
    infrastructureClient InfrastructureClient
    environments     map[string][]*Environment
    mu               sync.RWMutex
}

type DNSClient interface {
    UpdateRecord(domain, recordType, value string, ttl int) error
    GetRecord(domain, recordType string) (string, error)
}

type InfrastructureClient interface {
    ProvisionInstances(count int, version string, config map[string]interface{}) ([]*Instance, error)
    TerminateInstances(instanceIDs []string) error
}

func (m *DNSBasedEnvironmentManager) SwitchTraffic(ctx context.Context, from, to *Environment) error {
    // Update DNS to point to new environment
    // The "value" would be the load balancer address for the new environment
    toAddress := to.Instances[0].Address // Simplified - would use LB address

    if err := m.dnsClient.UpdateRecord(
        "api.example.com",
        "A",
        toAddress,
        60, // Low TTL for fast propagation
    ); err != nil {
        return fmt.Errorf("DNS update failed: %w", err)
    }

    // Update environment states
    m.mu.Lock()
    from.IsActive = false
    from.Status = EnvIdle
    to.IsActive = true
    to.Status = EnvActive
    m.mu.Unlock()

    return nil
}
```

### Canary Deployment Strategy

Canary deployments gradually shift traffic while monitoring for problems.

```go
package deployment

import (
    "context"
    "fmt"
    "math"
    "sync"
    "time"
)

// CanaryConfig configures canary deployment behavior
type CanaryConfig struct {
    Stages             []CanaryStage
    AnalysisInterval   time.Duration    // How often to analyze metrics
    MetricThresholds   MetricThresholds
    AutoPromote        bool             // Automatically promote if analysis passes
    AutoRollback       bool             // Automatically rollback on failure
    BaselineComparison bool             // Compare against baseline instead of absolute thresholds
}

// CanaryStage defines a stage in the canary rollout
type CanaryStage struct {
    TrafficPercent   int           // Percentage of traffic to canary
    Duration         time.Duration // How long to observe at this stage
    MinSuccessRate   float64       // Minimum success rate to proceed (0-1)
    MaxLatencyP99    time.Duration // Maximum acceptable P99 latency
}

// MetricThresholds defines acceptable metric ranges
type MetricThresholds struct {
    MaxErrorRate       float64       // Maximum error rate (0-1)
    MaxLatencyIncrease float64       // Maximum latency increase vs baseline (percentage)
    MinThroughput      float64       // Minimum requests per second
    CustomThresholds   map[string]float64
}

// CanaryDeployer implements canary deployment strategy
type CanaryDeployer struct {
    config           CanaryConfig
    trafficSplitter  TrafficSplitter
    metricsCollector MetricsCollector
    analyzer         *MetricsAnalyzer
}

// TrafficSplitter controls traffic distribution between versions
type TrafficSplitter interface {
    SetCanaryWeight(serviceName string, weight int) error // 0-100
    GetCanaryWeight(serviceName string) (int, error)
    RouteToCanary(serviceName string, instanceIDs []string) error
    RouteToBaseline(serviceName string, instanceIDs []string) error
}

// MetricsCollector gathers metrics for analysis
type MetricsCollector interface {
    GetMetrics(ctx context.Context, serviceName, version string, duration time.Duration) (*DeploymentMetrics, error)
}

// DeploymentMetrics contains metrics for deployment analysis
type DeploymentMetrics struct {
    Version       string
    RequestCount  int64
    ErrorCount    int64
    ErrorRate     float64
    LatencyP50    time.Duration
    LatencyP95    time.Duration
    LatencyP99    time.Duration
    LatencyMean   time.Duration
    Throughput    float64
    CPUUsage      float64
    MemoryUsage   float64
    CustomMetrics map[string]float64
    Timestamp     time.Time
}

// AnalysisResult contains the result of canary analysis
type AnalysisResult struct {
    Passed           bool
    Score            float64 // 0-100
    CanaryMetrics    *DeploymentMetrics
    BaselineMetrics  *DeploymentMetrics
    Comparisons      []MetricComparison
    Recommendation   AnalysisRecommendation
    Details          string
}

type MetricComparison struct {
    Name            string
    CanaryValue     float64
    BaselineValue   float64
    Difference      float64
    DiffPercent     float64
    Threshold       float64
    Passed          bool
}

type AnalysisRecommendation string

const (
    RecommendPromote   AnalysisRecommendation = "promote"
    RecommendContinue  AnalysisRecommendation = "continue"
    RecommendRollback  AnalysisRecommendation = "rollback"
)

func NewCanaryDeployer(
    config CanaryConfig,
    splitter TrafficSplitter,
    collector MetricsCollector,
    analyzer *MetricsAnalyzer,
) *CanaryDeployer {
    // Set default stages if none provided
    if len(config.Stages) == 0 {
        config.Stages = []CanaryStage{
            {TrafficPercent: 1, Duration: 5 * time.Minute, MinSuccessRate: 0.99},
            {TrafficPercent: 5, Duration: 10 * time.Minute, MinSuccessRate: 0.99},
            {TrafficPercent: 25, Duration: 15 * time.Minute, MinSuccessRate: 0.99},
            {TrafficPercent: 50, Duration: 15 * time.Minute, MinSuccessRate: 0.99},
            {TrafficPercent: 100, Duration: 0, MinSuccessRate: 0.99},
        }
    }

    if config.AnalysisInterval == 0 {
        config.AnalysisInterval = 30 * time.Second
    }

    return &CanaryDeployer{
        config:           config,
        trafficSplitter:  splitter,
        metricsCollector: collector,
        analyzer:         analyzer,
    }
}

func (c *CanaryDeployer) Name() string {
    return "canary"
}

func (c *CanaryDeployer) Execute(ctx context.Context, deployment *Deployment, controller *DeploymentController) error {
    // Deploy canary instances (subset of total)
    service, err := controller.serviceRegistry.GetService(deployment.ServiceName)
    if err != nil {
        return fmt.Errorf("failed to get service: %w", err)
    }

    // Get canary instances (typically 1-2 instances for initial canary)
    canaryInstances, err := c.deployCanaryInstances(ctx, deployment, controller)
    if err != nil {
        return fmt.Errorf("failed to deploy canary instances: %w", err)
    }

    controller.AddCheckpoint(deployment, "Canary instances deployed", map[string]interface{}{
        "canary_instances": len(canaryInstances),
        "version":          deployment.ToVersion,
    })

    // Route canary traffic to canary instances
    canaryIDs := make([]string, len(canaryInstances))
    for i, inst := range canaryInstances {
        canaryIDs[i] = inst.ID
    }

    if err := c.trafficSplitter.RouteToCanary(deployment.ServiceName, canaryIDs); err != nil {
        return fmt.Errorf("failed to route canary traffic: %w", err)
    }

    // Process each stage
    for stageNum, stage := range c.config.Stages {
        select {
        case <-ctx.Done():
            return ctx.Err()
        default:
        }

        // Check if paused
        deployment.mu.RLock()
        state := deployment.State
        deployment.mu.RUnlock()

        if state == StatePaused {
            if err := c.waitForResume(ctx, deployment); err != nil {
                return err
            }
        }

        // Set traffic weight for this stage
        if err := c.trafficSplitter.SetCanaryWeight(deployment.ServiceName, stage.TrafficPercent); err != nil {
            return fmt.Errorf("failed to set canary weight: %w", err)
        }

        controller.AddCheckpoint(deployment, fmt.Sprintf("Stage %d: %d%% traffic", stageNum+1, stage.TrafficPercent), map[string]interface{}{
            "stage":           stageNum + 1,
            "traffic_percent": stage.TrafficPercent,
        })

        // Observe and analyze at this stage
        if err := c.observeStage(ctx, deployment, service, stage, controller); err != nil {
            if c.config.AutoRollback {
                rollbackErr := c.Rollback(ctx, deployment, nil)
                if rollbackErr != nil {
                    return fmt.Errorf("stage failed and rollback failed: %v, rollback: %w", err, rollbackErr)
                }
                return fmt.Errorf("stage failed, rolled back: %w", err)
            }
            return err
        }

        // Update progress
        progress := float64(stageNum+1) / float64(len(c.config.Stages))
        controller.UpdateProgress(deployment, progress)
    }

    // Full promotion - update all instances
    if err := c.promoteCanary(ctx, deployment, controller); err != nil {
        return fmt.Errorf("failed to promote canary: %w", err)
    }

    return nil
}

func (c *CanaryDeployer) observeStage(
    ctx context.Context,
    deployment *Deployment,
    service *Service,
    stage CanaryStage,
    controller *DeploymentController,
) error {
    deadline := time.Now().Add(stage.Duration)
    ticker := time.NewTicker(c.config.AnalysisInterval)
    defer ticker.Stop()

    for time.Now().Before(deadline) {
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-ticker.C:
            // Collect metrics
            canaryMetrics, err := c.metricsCollector.GetMetrics(
                ctx, deployment.ServiceName, deployment.ToVersion, c.config.AnalysisInterval,
            )
            if err != nil {
                return fmt.Errorf("failed to collect canary metrics: %w", err)
            }

            baselineMetrics, err := c.metricsCollector.GetMetrics(
                ctx, deployment.ServiceName, deployment.FromVersion, c.config.AnalysisInterval,
            )
            if err != nil {
                return fmt.Errorf("failed to collect baseline metrics: %w", err)
            }

            // Analyze
            result := c.analyzer.Analyze(canaryMetrics, baselineMetrics, c.config.MetricThresholds)

            if result.Recommendation == RecommendRollback {
                return fmt.Errorf("analysis recommends rollback: %s", result.Details)
            }
        }
    }

    return nil
}

func (c *CanaryDeployer) deployCanaryInstances(
    ctx context.Context,
    deployment *Deployment,
    controller *DeploymentController,
) ([]*Instance, error) {
    // Get existing instances
    instances, err := controller.serviceRegistry.GetInstances(deployment.ServiceName)
    if err != nil {
        return nil, err
    }

    // For canary, we typically update 1-2 instances initially
    canaryCount := 1
    if len(instances) >= 10 {
        canaryCount = 2
    }

    // Update first N instances to canary version
    canaryInstances := instances[:canaryCount]

    service, _ := controller.serviceRegistry.GetService(deployment.ServiceName)

    for _, inst := range canaryInstances {
        // Remove from rotation
        if err := service.LoadBalancer.RemoveInstance(inst.ID); err != nil {
            return nil, err
        }

        // Update version (this would actually update the container/binary)
        inst.Version = deployment.ToVersion
        inst.Status = InstanceUpdating

        // Wait for healthy
        if err := service.HealthCheck.WaitForHealthy(ctx, inst, 60*time.Second); err != nil {
            return nil, err
        }

        inst.Status = InstanceHealthy

        // Add back to rotation
        if err := service.LoadBalancer.AddInstance(inst); err != nil {
            return nil, err
        }
    }

    return canaryInstances, nil
}

func (c *CanaryDeployer) promoteCanary(
    ctx context.Context,
    deployment *Deployment,
    controller *DeploymentController,
) error {
    // Update remaining instances using rolling strategy
    rollingConfig := RollingConfig{
        BatchSize:          2,
        MinHealthyPercent:  0.7,
        HealthCheckTimeout: 60 * time.Second,
    }

    // This is simplified - in production, you'd track which instances
    // are already at the canary version and only update the rest

    instances, _ := controller.serviceRegistry.GetInstances(deployment.ServiceName)
    for _, inst := range instances {
        if inst.Version != deployment.ToVersion {
            inst.Version = deployment.ToVersion
            _ = controller.serviceRegistry.UpdateInstance(inst)
        }
    }

    _ = rollingConfig // Would use in actual promotion

    // Remove canary routing - all traffic now goes to new version
    return c.trafficSplitter.SetCanaryWeight(deployment.ServiceName, 100)
}

func (c *CanaryDeployer) waitForResume(ctx context.Context, deployment *Deployment) error {
    for {
        time.Sleep(time.Second)
        deployment.mu.RLock()
        state := deployment.State
        deployment.mu.RUnlock()

        if state != StatePaused {
            return nil
        }

        select {
        case <-ctx.Done():
            return ctx.Err()
        default:
        }
    }
}

func (c *CanaryDeployer) Rollback(ctx context.Context, deployment *Deployment, checkpoint *Checkpoint) error {
    // Remove canary traffic
    if err := c.trafficSplitter.SetCanaryWeight(deployment.ServiceName, 0); err != nil {
        return err
    }

    // Get canary instances and revert them
    instances, _ := c.metricsCollector.(*deploymentMetricsCollector).registry.GetInstances(deployment.ServiceName)
    for _, inst := range instances {
        if inst.Version == deployment.ToVersion {
            inst.Version = deployment.FromVersion
        }
    }

    return nil
}

func (c *CanaryDeployer) CanPause() bool {
    return true
}

func (c *CanaryDeployer) Pause(ctx context.Context, deployment *Deployment) error {
    deployment.mu.Lock()
    deployment.State = StatePaused
    deployment.mu.Unlock()
    return nil
}

func (c *CanaryDeployer) Resume(ctx context.Context, deployment *Deployment) error {
    deployment.mu.Lock()
    deployment.State = StateRunning
    deployment.mu.Unlock()
    return nil
}
```

### Metrics Analyzer

The metrics analyzer compares canary and baseline metrics to make promotion/rollback decisions.

```go
package deployment

import (
    "fmt"
    "math"
    "sort"
)

// MetricsAnalyzer performs statistical analysis of deployment metrics
type MetricsAnalyzer struct {
    significanceLevel float64 // Default 0.05 for 95% confidence
}

func NewMetricsAnalyzer() *MetricsAnalyzer {
    return &MetricsAnalyzer{
        significanceLevel: 0.05,
    }
}

func (m *MetricsAnalyzer) Analyze(
    canary *DeploymentMetrics,
    baseline *DeploymentMetrics,
    thresholds MetricThresholds,
) *AnalysisResult {
    result := &AnalysisResult{
        CanaryMetrics:   canary,
        BaselineMetrics: baseline,
        Comparisons:     make([]MetricComparison, 0),
    }

    // Check if we have enough data
    if canary.RequestCount < 100 {
        result.Passed = false
        result.Recommendation = RecommendContinue
        result.Details = fmt.Sprintf("Insufficient data: only %d requests", canary.RequestCount)
        return result
    }

    // Compare error rates
    errorComparison := MetricComparison{
        Name:          "error_rate",
        CanaryValue:   canary.ErrorRate,
        BaselineValue: baseline.ErrorRate,
        Threshold:     thresholds.MaxErrorRate,
    }
    errorComparison.Difference = canary.ErrorRate - baseline.ErrorRate
    if baseline.ErrorRate > 0 {
        errorComparison.DiffPercent = (errorComparison.Difference / baseline.ErrorRate) * 100
    }
    errorComparison.Passed = canary.ErrorRate <= thresholds.MaxErrorRate
    result.Comparisons = append(result.Comparisons, errorComparison)

    // Compare latency P99
    latencyIncrease := float64(canary.LatencyP99-baseline.LatencyP99) / float64(baseline.LatencyP99)
    latencyComparison := MetricComparison{
        Name:          "latency_p99",
        CanaryValue:   float64(canary.LatencyP99.Milliseconds()),
        BaselineValue: float64(baseline.LatencyP99.Milliseconds()),
        Difference:    float64(canary.LatencyP99.Milliseconds() - baseline.LatencyP99.Milliseconds()),
        DiffPercent:   latencyIncrease * 100,
        Threshold:     thresholds.MaxLatencyIncrease,
        Passed:        latencyIncrease <= thresholds.MaxLatencyIncrease,
    }
    result.Comparisons = append(result.Comparisons, latencyComparison)

    // Compare throughput
    throughputComparison := MetricComparison{
        Name:          "throughput",
        CanaryValue:   canary.Throughput,
        BaselineValue: baseline.Throughput,
        Threshold:     thresholds.MinThroughput,
        Passed:        canary.Throughput >= thresholds.MinThroughput,
    }
    result.Comparisons = append(result.Comparisons, throughputComparison)

    // Calculate overall score (0-100)
    passedCount := 0
    for _, comp := range result.Comparisons {
        if comp.Passed {
            passedCount++
        }
    }
    result.Score = float64(passedCount) / float64(len(result.Comparisons)) * 100

    // Determine recommendation
    if result.Score == 100 {
        result.Passed = true
        result.Recommendation = RecommendPromote
        result.Details = "All metrics within acceptable thresholds"
    } else if result.Score >= 66 {
        result.Passed = true
        result.Recommendation = RecommendContinue
        result.Details = fmt.Sprintf("%.0f%% of metrics passed, continuing observation", result.Score)
    } else {
        result.Passed = false
        result.Recommendation = RecommendRollback
        result.Details = fmt.Sprintf("Only %.0f%% of metrics passed, recommending rollback", result.Score)
    }

    return result
}

// StatisticalAnalyzer performs more sophisticated statistical comparisons
type StatisticalAnalyzer struct {
    confidenceLevel float64
}

func NewStatisticalAnalyzer(confidenceLevel float64) *StatisticalAnalyzer {
    return &StatisticalAnalyzer{confidenceLevel: confidenceLevel}
}

// WelchTTest performs Welch's t-test for comparing two sample means
// Returns t-statistic and p-value
func (s *StatisticalAnalyzer) WelchTTest(sample1, sample2 []float64) (float64, float64, error) {
    if len(sample1) < 2 || len(sample2) < 2 {
        return 0, 1, fmt.Errorf("insufficient samples for t-test")
    }

    n1, n2 := float64(len(sample1)), float64(len(sample2))
    mean1, mean2 := mean(sample1), mean(sample2)
    var1, var2 := variance(sample1), variance(sample2)

    // Standard error of difference
    se := math.Sqrt(var1/n1 + var2/n2)
    if se == 0 {
        return 0, 1, nil // No difference
    }

    // t-statistic
    t := (mean1 - mean2) / se

    // Welch-Satterthwaite degrees of freedom
    num := math.Pow(var1/n1+var2/n2, 2)
    denom := math.Pow(var1/n1, 2)/(n1-1) + math.Pow(var2/n2, 2)/(n2-1)
    df := num / denom

    // Calculate p-value (simplified - use actual t-distribution in production)
    pValue := s.approximatePValue(math.Abs(t), df)

    return t, pValue, nil
}

// MannWhitneyU performs Mann-Whitney U test for non-parametric comparison
// Better for latency distributions which are often non-normal
func (s *StatisticalAnalyzer) MannWhitneyU(sample1, sample2 []float64) (float64, float64, error) {
    if len(sample1) < 1 || len(sample2) < 1 {
        return 0, 1, fmt.Errorf("empty samples")
    }

    n1, n2 := len(sample1), len(sample2)

    // Combine and rank
    type rankedValue struct {
        value  float64
        sample int // 1 or 2
    }

    combined := make([]rankedValue, 0, n1+n2)
    for _, v := range sample1 {
        combined = append(combined, rankedValue{v, 1})
    }
    for _, v := range sample2 {
        combined = append(combined, rankedValue{v, 2})
    }

    sort.Slice(combined, func(i, j int) bool {
        return combined[i].value < combined[j].value
    })

    // Assign ranks (handling ties with average ranks)
    ranks := make([]float64, len(combined))
    i := 0
    for i < len(combined) {
        j := i
        // Find all tied values
        for j < len(combined) && combined[j].value == combined[i].value {
            j++
        }
        // Assign average rank to all tied values
        avgRank := float64(i+1+j) / 2.0
        for k := i; k < j; k++ {
            ranks[k] = avgRank
        }
        i = j
    }

    // Sum ranks for sample 1
    var r1 float64
    for i, rv := range combined {
        if rv.sample == 1 {
            r1 += ranks[i]
        }
    }

    // Calculate U statistic
    u1 := r1 - float64(n1*(n1+1))/2
    u2 := float64(n1*n2) - u1
    u := math.Min(u1, u2)

    // Calculate z-score for large samples
    mu := float64(n1*n2) / 2
    sigma := math.Sqrt(float64(n1*n2*(n1+n2+1)) / 12)
    z := (u - mu) / sigma

    // Approximate p-value
    pValue := 2 * (1 - s.normalCDF(math.Abs(z)))

    return u, pValue, nil
}

// IsSignificantlyDifferent checks if canary is significantly worse than baseline
func (s *StatisticalAnalyzer) IsSignificantlyDifferent(
    canaryLatencies, baselineLatencies []float64,
    direction string, // "higher" or "lower" or "both"
) (bool, float64, error) {
    _, pValue, err := s.MannWhitneyU(canaryLatencies, baselineLatencies)
    if err != nil {
        return false, 0, err
    }

    // One-tailed test if direction is specified
    if direction == "higher" || direction == "lower" {
        pValue = pValue / 2

        canaryMean := mean(canaryLatencies)
        baselineMean := mean(baselineLatencies)

        // Check direction
        if direction == "higher" && canaryMean <= baselineMean {
            return false, pValue, nil
        }
        if direction == "lower" && canaryMean >= baselineMean {
            return false, pValue, nil
        }
    }

    return pValue < (1 - s.confidenceLevel), pValue, nil
}

func (s *StatisticalAnalyzer) approximatePValue(t, df float64) float64 {
    // Simplified approximation - use proper t-distribution CDF in production
    // This is a rough approximation for demonstration
    x := df / (df + t*t)
    return s.betaInc(df/2, 0.5, x)
}

func (s *StatisticalAnalyzer) normalCDF(z float64) float64 {
    // Approximation of standard normal CDF
    return 0.5 * (1 + math.Erf(z/math.Sqrt(2)))
}

func (s *StatisticalAnalyzer) betaInc(a, b, x float64) float64 {
    // Simplified incomplete beta function
    // Use proper implementation in production
    if x == 0 {
        return 0
    }
    if x == 1 {
        return 1
    }
    return x // Placeholder
}

func mean(values []float64) float64 {
    if len(values) == 0 {
        return 0
    }
    sum := 0.0
    for _, v := range values {
        sum += v
    }
    return sum / float64(len(values))
}

func variance(values []float64) float64 {
    if len(values) < 2 {
        return 0
    }
    m := mean(values)
    sumSq := 0.0
    for _, v := range values {
        sumSq += (v - m) * (v - m)
    }
    return sumSq / float64(len(values)-1)
}

func percentile(values []float64, p float64) float64 {
    if len(values) == 0 {
        return 0
    }

    sorted := make([]float64, len(values))
    copy(sorted, values)
    sort.Float64s(sorted)

    idx := p * float64(len(sorted)-1)
    lower := int(idx)
    upper := lower + 1

    if upper >= len(sorted) {
        return sorted[len(sorted)-1]
    }

    weight := idx - float64(lower)
    return sorted[lower]*(1-weight) + sorted[upper]*weight
}
```

### Feature Flag Service

Feature flags decouple deployment from release, enabling gradual rollouts and instant kill switches.

```go
package deployment

import (
    "context"
    "crypto/sha256"
    "encoding/binary"
    "fmt"
    "sync"
    "time"
)

// FeatureFlag represents a feature flag configuration
type FeatureFlag struct {
    Name           string
    Description    string
    Enabled        bool              // Global on/off
    RolloutPercent int               // 0-100 percentage rollout
    Rules          []TargetingRule   // Targeting rules
    Variants       []Variant         // For A/B testing
    DefaultVariant string
    CreatedAt      time.Time
    UpdatedAt      time.Time
    ExpiresAt      *time.Time        // For flag lifecycle management
    Tags           []string
    Owner          string
}

// TargetingRule defines conditions for enabling a flag
type TargetingRule struct {
    ID          string
    Priority    int               // Lower = higher priority
    Conditions  []Condition
    Variant     string            // Which variant to serve
    Percentage  int               // Percentage of matching users
}

// Condition defines a single condition in a targeting rule
type Condition struct {
    Attribute  string        // e.g., "user_id", "region", "plan"
    Operator   ConditionOp
    Values     []string
}

type ConditionOp string

const (
    OpEquals     ConditionOp = "equals"
    OpNotEquals  ConditionOp = "not_equals"
    OpContains   ConditionOp = "contains"
    OpStartsWith ConditionOp = "starts_with"
    OpEndsWith   ConditionOp = "ends_with"
    OpIn         ConditionOp = "in"
    OpNotIn      ConditionOp = "not_in"
    OpGreaterThan ConditionOp = "gt"
    OpLessThan   ConditionOp = "lt"
)

// Variant represents a feature variant for A/B testing
type Variant struct {
    Name       string
    Payload    map[string]interface{}
    Weight     int  // Relative weight for distribution
}

// EvaluationContext provides context for flag evaluation
type EvaluationContext struct {
    UserID     string
    SessionID  string
    Attributes map[string]interface{}
}

// EvaluationResult contains the result of flag evaluation
type EvaluationResult struct {
    FlagName    string
    Enabled     bool
    Variant     string
    Payload     map[string]interface{}
    Reason      string
    RuleMatched *string
}

// FeatureFlagService manages feature flags
type FeatureFlagService struct {
    flags      map[string]*FeatureFlag
    mu         sync.RWMutex
    storage    FlagStorage
    cache      FlagCache
    events     chan FlagEvent
    evaluators map[ConditionOp]ConditionEvaluator
}

// FlagStorage persists feature flags
type FlagStorage interface {
    SaveFlag(flag *FeatureFlag) error
    GetFlag(name string) (*FeatureFlag, error)
    ListFlags() ([]*FeatureFlag, error)
    DeleteFlag(name string) error
    Subscribe(ctx context.Context) <-chan FlagEvent
}

// FlagCache caches flag evaluations
type FlagCache interface {
    Get(key string) (*EvaluationResult, bool)
    Set(key string, result *EvaluationResult, ttl time.Duration)
    Invalidate(flagName string)
}

// FlagEvent represents a change to a feature flag
type FlagEvent struct {
    Type      FlagEventType
    FlagName  string
    Timestamp time.Time
    ChangedBy string
    OldValue  *FeatureFlag
    NewValue  *FeatureFlag
}

type FlagEventType string

const (
    FlagCreated  FlagEventType = "created"
    FlagUpdated  FlagEventType = "updated"
    FlagDeleted  FlagEventType = "deleted"
    FlagToggled  FlagEventType = "toggled"
)

type ConditionEvaluator func(value interface{}, target []string) bool

func NewFeatureFlagService(storage FlagStorage, cache FlagCache) *FeatureFlagService {
    svc := &FeatureFlagService{
        flags:   make(map[string]*FeatureFlag),
        storage: storage,
        cache:   cache,
        events:  make(chan FlagEvent, 100),
    }

    // Register condition evaluators
    svc.evaluators = map[ConditionOp]ConditionEvaluator{
        OpEquals: func(value interface{}, target []string) bool {
            return len(target) > 0 && fmt.Sprint(value) == target[0]
        },
        OpNotEquals: func(value interface{}, target []string) bool {
            return len(target) == 0 || fmt.Sprint(value) != target[0]
        },
        OpIn: func(value interface{}, target []string) bool {
            v := fmt.Sprint(value)
            for _, t := range target {
                if v == t {
                    return true
                }
            }
            return false
        },
        OpNotIn: func(value interface{}, target []string) bool {
            v := fmt.Sprint(value)
            for _, t := range target {
                if v == t {
                    return false
                }
            }
            return true
        },
    }

    // Load flags from storage
    svc.loadFlags()

    return svc
}

func (s *FeatureFlagService) loadFlags() {
    flags, err := s.storage.ListFlags()
    if err != nil {
        return
    }

    s.mu.Lock()
    defer s.mu.Unlock()

    for _, flag := range flags {
        s.flags[flag.Name] = flag
    }
}

// CreateFlag creates a new feature flag
func (s *FeatureFlagService) CreateFlag(flag *FeatureFlag) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    if _, exists := s.flags[flag.Name]; exists {
        return fmt.Errorf("flag %s already exists", flag.Name)
    }

    flag.CreatedAt = time.Now()
    flag.UpdatedAt = time.Now()

    if err := s.storage.SaveFlag(flag); err != nil {
        return err
    }

    s.flags[flag.Name] = flag

    s.events <- FlagEvent{
        Type:      FlagCreated,
        FlagName:  flag.Name,
        Timestamp: time.Now(),
        NewValue:  flag,
    }

    return nil
}

// Evaluate evaluates a feature flag for a given context
func (s *FeatureFlagService) Evaluate(ctx context.Context, flagName string, evalCtx *EvaluationContext) *EvaluationResult {
    // Check cache first
    cacheKey := s.getCacheKey(flagName, evalCtx)
    if cached, ok := s.cache.Get(cacheKey); ok {
        return cached
    }

    s.mu.RLock()
    flag, exists := s.flags[flagName]
    s.mu.RUnlock()

    if !exists {
        result := &EvaluationResult{
            FlagName: flagName,
            Enabled:  false,
            Reason:   "flag_not_found",
        }
        return result
    }

    result := s.evaluateFlag(flag, evalCtx)

    // Cache result
    s.cache.Set(cacheKey, result, 30*time.Second)

    return result
}

func (s *FeatureFlagService) evaluateFlag(flag *FeatureFlag, ctx *EvaluationContext) *EvaluationResult {
    result := &EvaluationResult{
        FlagName: flag.Name,
        Variant:  flag.DefaultVariant,
    }

    // Check if globally disabled
    if !flag.Enabled {
        result.Enabled = false
        result.Reason = "globally_disabled"
        return result
    }

    // Check targeting rules
    for _, rule := range flag.Rules {
        if s.evaluateRule(rule, ctx) {
            // Rule matched - check percentage
            if rule.Percentage < 100 {
                if !s.isInPercentage(ctx.UserID, flag.Name, rule.ID, rule.Percentage) {
                    continue
                }
            }

            result.Enabled = true
            result.Variant = rule.Variant
            result.Reason = "rule_match"
            ruleName := rule.ID
            result.RuleMatched = &ruleName

            // Get variant payload
            for _, v := range flag.Variants {
                if v.Name == rule.Variant {
                    result.Payload = v.Payload
                    break
                }
            }

            return result
        }
    }

    // No rules matched - fall back to percentage rollout
    if flag.RolloutPercent > 0 {
        if s.isInPercentage(ctx.UserID, flag.Name, "rollout", flag.RolloutPercent) {
            result.Enabled = true
            result.Reason = "percentage_rollout"

            // Select variant by weight
            result.Variant = s.selectVariant(ctx.UserID, flag)
            for _, v := range flag.Variants {
                if v.Name == result.Variant {
                    result.Payload = v.Payload
                    break
                }
            }

            return result
        }
    }

    result.Enabled = false
    result.Reason = "not_in_rollout"
    return result
}

func (s *FeatureFlagService) evaluateRule(rule TargetingRule, ctx *EvaluationContext) bool {
    // All conditions must match (AND)
    for _, condition := range rule.Conditions {
        value, ok := ctx.Attributes[condition.Attribute]
        if !ok {
            // Special attributes
            switch condition.Attribute {
            case "user_id":
                value = ctx.UserID
            case "session_id":
                value = ctx.SessionID
            default:
                return false // Attribute not found
            }
        }

        evaluator, ok := s.evaluators[condition.Operator]
        if !ok {
            return false
        }

        if !evaluator(value, condition.Values) {
            return false
        }
    }

    return true
}

// isInPercentage deterministically checks if user is in percentage bucket
func (s *FeatureFlagService) isInPercentage(userID, flagName, salt string, percentage int) bool {
    // Create consistent hash from user ID + flag name + salt
    hash := sha256.Sum256([]byte(userID + flagName + salt))
    bucket := binary.BigEndian.Uint32(hash[:4]) % 100

    return int(bucket) < percentage
}

// selectVariant selects a variant based on weights
func (s *FeatureFlagService) selectVariant(userID string, flag *FeatureFlag) string {
    if len(flag.Variants) == 0 {
        return flag.DefaultVariant
    }

    totalWeight := 0
    for _, v := range flag.Variants {
        totalWeight += v.Weight
    }

    if totalWeight == 0 {
        return flag.DefaultVariant
    }

    // Get consistent bucket for user
    hash := sha256.Sum256([]byte(userID + flag.Name + "variant"))
    bucket := int(binary.BigEndian.Uint32(hash[:4])) % totalWeight

    cumulative := 0
    for _, v := range flag.Variants {
        cumulative += v.Weight
        if bucket < cumulative {
            return v.Name
        }
    }

    return flag.DefaultVariant
}

func (s *FeatureFlagService) getCacheKey(flagName string, ctx *EvaluationContext) string {
    return fmt.Sprintf("%s:%s", flagName, ctx.UserID)
}

// SetRolloutPercent updates the rollout percentage for a flag
func (s *FeatureFlagService) SetRolloutPercent(flagName string, percent int) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    flag, exists := s.flags[flagName]
    if !exists {
        return fmt.Errorf("flag %s not found", flagName)
    }

    oldFlag := *flag
    flag.RolloutPercent = percent
    flag.UpdatedAt = time.Now()

    if err := s.storage.SaveFlag(flag); err != nil {
        return err
    }

    s.cache.Invalidate(flagName)

    s.events <- FlagEvent{
        Type:      FlagUpdated,
        FlagName:  flagName,
        Timestamp: time.Now(),
        OldValue:  &oldFlag,
        NewValue:  flag,
    }

    return nil
}

// Kill switch - immediately disable a flag
func (s *FeatureFlagService) KillSwitch(flagName string) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    flag, exists := s.flags[flagName]
    if !exists {
        return fmt.Errorf("flag %s not found", flagName)
    }

    oldFlag := *flag
    flag.Enabled = false
    flag.UpdatedAt = time.Now()

    if err := s.storage.SaveFlag(flag); err != nil {
        return err
    }

    s.cache.Invalidate(flagName)

    s.events <- FlagEvent{
        Type:      FlagToggled,
        FlagName:  flagName,
        Timestamp: time.Now(),
        OldValue:  &oldFlag,
        NewValue:  flag,
    }

    return nil
}

// GradualRollout performs a gradual rollout over time
func (s *FeatureFlagService) GradualRollout(ctx context.Context, flagName string, config GradualRolloutConfig) error {
    currentPercent := 0

    for _, stage := range config.Stages {
        select {
        case <-ctx.Done():
            return ctx.Err()
        default:
        }

        // Increase to target percentage
        for currentPercent < stage.TargetPercent {
            currentPercent += config.IncrementPercent
            if currentPercent > stage.TargetPercent {
                currentPercent = stage.TargetPercent
            }

            if err := s.SetRolloutPercent(flagName, currentPercent); err != nil {
                return err
            }

            // Wait between increments
            select {
            case <-ctx.Done():
                return ctx.Err()
            case <-time.After(config.IncrementInterval):
            }
        }

        // Hold at this stage
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(stage.HoldDuration):
        }
    }

    return nil
}

type GradualRolloutConfig struct {
    Stages            []RolloutStage
    IncrementPercent  int
    IncrementInterval time.Duration
}

type RolloutStage struct {
    TargetPercent int
    HoldDuration  time.Duration
}
```

### Database Migration Manager

Zero-downtime database migrations using the expand-contract pattern.

```go
package deployment

import (
    "context"
    "database/sql"
    "fmt"
    "sync"
    "time"
)

// Migration represents a database migration
type Migration struct {
    ID          string
    Description string
    Phase       MigrationPhase
    Expand      func(ctx context.Context, db *sql.DB) error // Add new structures
    Migrate     func(ctx context.Context, db *sql.DB) error // Copy data
    Contract    func(ctx context.Context, db *sql.DB) error // Remove old structures
    Rollback    func(ctx context.Context, db *sql.DB) error
    Timeout     time.Duration
    CreatedAt   time.Time
    AppliedAt   *time.Time
}

type MigrationPhase string

const (
    PhaseExpand   MigrationPhase = "expand"
    PhaseMigrate  MigrationPhase = "migrate"
    PhaseContract MigrationPhase = "contract"
    PhaseComplete MigrationPhase = "complete"
)

// MigrationManager handles zero-downtime database migrations
type MigrationManager struct {
    db              *sql.DB
    migrations      []*Migration
    appliedVersions map[string]MigrationState
    mu              sync.RWMutex
    batchSize       int
    throttleDelay   time.Duration
}

// MigrationState tracks the state of a migration
type MigrationState struct {
    MigrationID string
    Phase       MigrationPhase
    StartedAt   time.Time
    CompletedAt *time.Time
    Progress    float64
    Error       string
}

func NewMigrationManager(db *sql.DB) *MigrationManager {
    return &MigrationManager{
        db:              db,
        migrations:      make([]*Migration, 0),
        appliedVersions: make(map[string]MigrationState),
        batchSize:       1000,       // Process 1000 rows at a time
        throttleDelay:   100 * time.Millisecond, // Delay between batches
    }
}

// Register adds a migration to the manager
func (m *MigrationManager) Register(migration *Migration) {
    m.mu.Lock()
    defer m.mu.Unlock()
    m.migrations = append(m.migrations, migration)
}

// RunExpandContractMigration runs a zero-downtime migration
func (m *MigrationManager) RunExpandContractMigration(ctx context.Context, migrationID string) error {
    m.mu.RLock()
    var migration *Migration
    for _, mig := range m.migrations {
        if mig.ID == migrationID {
            migration = mig
            break
        }
    }
    m.mu.RUnlock()

    if migration == nil {
        return fmt.Errorf("migration %s not found", migrationID)
    }

    // Phase 1: Expand - Add new columns/tables
    if err := m.runPhase(ctx, migration, PhaseExpand, migration.Expand); err != nil {
        return fmt.Errorf("expand phase failed: %w", err)
    }

    // At this point, application code should be deployed that:
    // - Writes to both old and new columns
    // - Reads from old columns (for backward compatibility)

    // Phase 2: Migrate - Copy existing data
    if migration.Migrate != nil {
        if err := m.runPhase(ctx, migration, PhaseMigrate, migration.Migrate); err != nil {
            return fmt.Errorf("migrate phase failed: %w", err)
        }
    }

    // At this point, application code should be deployed that:
    // - Writes to both old and new columns
    // - Reads from new columns

    // Phase 3: Contract - Remove old columns/tables
    // This should only be run after all application code is updated
    if err := m.runPhase(ctx, migration, PhaseContract, migration.Contract); err != nil {
        return fmt.Errorf("contract phase failed: %w", err)
    }

    // Mark complete
    m.updateState(migrationID, MigrationState{
        MigrationID: migrationID,
        Phase:       PhaseComplete,
        Progress:    1.0,
    })

    return nil
}

func (m *MigrationManager) runPhase(
    ctx context.Context,
    migration *Migration,
    phase MigrationPhase,
    fn func(ctx context.Context, db *sql.DB) error,
) error {
    if fn == nil {
        return nil
    }

    m.updateState(migration.ID, MigrationState{
        MigrationID: migration.ID,
        Phase:       phase,
        StartedAt:   time.Now(),
    })

    // Set timeout
    if migration.Timeout > 0 {
        var cancel context.CancelFunc
        ctx, cancel = context.WithTimeout(ctx, migration.Timeout)
        defer cancel()
    }

    if err := fn(ctx, m.db); err != nil {
        m.updateState(migration.ID, MigrationState{
            MigrationID: migration.ID,
            Phase:       phase,
            Error:       err.Error(),
        })
        return err
    }

    now := time.Now()
    m.updateState(migration.ID, MigrationState{
        MigrationID: migration.ID,
        Phase:       phase,
        CompletedAt: &now,
        Progress:    1.0,
    })

    return nil
}

func (m *MigrationManager) updateState(migrationID string, state MigrationState) {
    m.mu.Lock()
    defer m.mu.Unlock()
    m.appliedVersions[migrationID] = state
}

// Example: Adding a non-nullable column
func ExampleAddColumnMigration() *Migration {
    return &Migration{
        ID:          "add_user_email_verified",
        Description: "Add email_verified column to users table",

        // Phase 1: Add nullable column
        Expand: func(ctx context.Context, db *sql.DB) error {
            _, err := db.ExecContext(ctx, `
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT NULL
            `)
            return err
        },

        // Phase 2: Backfill existing rows
        Migrate: func(ctx context.Context, db *sql.DB) error {
            // Process in batches to avoid long locks
            batchSize := 1000

            for {
                result, err := db.ExecContext(ctx, `
                    UPDATE users
                    SET email_verified = false
                    WHERE email_verified IS NULL
                    LIMIT ?
                `, batchSize)
                if err != nil {
                    return err
                }

                affected, _ := result.RowsAffected()
                if affected < int64(batchSize) {
                    break
                }

                // Throttle to reduce database load
                select {
                case <-ctx.Done():
                    return ctx.Err()
                case <-time.After(100 * time.Millisecond):
                }
            }
            return nil
        },

        // Phase 3: Add NOT NULL constraint
        Contract: func(ctx context.Context, db *sql.DB) error {
            _, err := db.ExecContext(ctx, `
                ALTER TABLE users
                MODIFY COLUMN email_verified BOOLEAN NOT NULL DEFAULT false
            `)
            return err
        },

        Rollback: func(ctx context.Context, db *sql.DB) error {
            _, err := db.ExecContext(ctx, `
                ALTER TABLE users DROP COLUMN email_verified
            `)
            return err
        },
    }
}

// Example: Renaming a column (requires dual-write period)
func ExampleRenameColumnMigration() *Migration {
    return &Migration{
        ID:          "rename_user_name_to_full_name",
        Description: "Rename 'name' column to 'full_name' in users table",

        // Phase 1: Add new column
        Expand: func(ctx context.Context, db *sql.DB) error {
            _, err := db.ExecContext(ctx, `
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS full_name VARCHAR(255)
            `)
            return err
        },

        // Phase 2: Copy data from old to new column
        Migrate: func(ctx context.Context, db *sql.DB) error {
            // First, copy existing data
            _, err := db.ExecContext(ctx, `
                UPDATE users SET full_name = name WHERE full_name IS NULL
            `)
            if err != nil {
                return err
            }

            // Create trigger to keep columns in sync during transition
            _, err = db.ExecContext(ctx, `
                CREATE TRIGGER sync_name_columns
                BEFORE UPDATE ON users
                FOR EACH ROW
                BEGIN
                    IF NEW.name != OLD.name THEN
                        SET NEW.full_name = NEW.name;
                    ELSEIF NEW.full_name != OLD.full_name THEN
                        SET NEW.name = NEW.full_name;
                    END IF;
                END
            `)
            return err
        },

        // Phase 3: Remove old column (after all code uses new column)
        Contract: func(ctx context.Context, db *sql.DB) error {
            // Remove trigger first
            _, _ = db.ExecContext(ctx, `DROP TRIGGER IF EXISTS sync_name_columns`)

            // Remove old column
            _, err := db.ExecContext(ctx, `
                ALTER TABLE users DROP COLUMN name
            `)
            return err
        },

        Rollback: func(ctx context.Context, db *sql.DB) error {
            _, _ = db.ExecContext(ctx, `DROP TRIGGER IF EXISTS sync_name_columns`)
            _, err := db.ExecContext(ctx, `
                ALTER TABLE users DROP COLUMN full_name
            `)
            return err
        },
    }
}

// OnlineSchemaMigrator handles large table migrations without locking
type OnlineSchemaMigrator struct {
    db           *sql.DB
    batchSize    int
    sleepBetween time.Duration
}

// MigrateInBatches performs a migration in small batches
func (m *OnlineSchemaMigrator) MigrateInBatches(
    ctx context.Context,
    table string,
    pkColumn string,
    updateFn func(tx *sql.Tx, minPK, maxPK int64) (int64, error),
    progressFn func(processed, total int64),
) error {
    // Get total count and PK range
    var minPK, maxPK, total int64
    err := m.db.QueryRowContext(ctx, fmt.Sprintf(
        "SELECT MIN(%s), MAX(%s), COUNT(*) FROM %s",
        pkColumn, pkColumn, table,
    )).Scan(&minPK, &maxPK, &total)
    if err != nil {
        return err
    }

    var processed int64
    currentPK := minPK

    for currentPK <= maxPK {
        select {
        case <-ctx.Done():
            return ctx.Err()
        default:
        }

        // Start transaction for batch
        tx, err := m.db.BeginTx(ctx, nil)
        if err != nil {
            return err
        }

        batchMax := currentPK + int64(m.batchSize)
        affected, err := updateFn(tx, currentPK, batchMax)
        if err != nil {
            tx.Rollback()
            return err
        }

        if err := tx.Commit(); err != nil {
            return err
        }

        processed += affected
        currentPK = batchMax + 1

        if progressFn != nil {
            progressFn(processed, total)
        }

        // Sleep to reduce database pressure
        time.Sleep(m.sleepBetween)
    }

    return nil
}
```

---

## 🏗️ Architecture

### Deployment System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DEPLOYMENT ORCHESTRATION                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐       │
│  │   Deployment    │────▶│    Strategy     │────▶│    Analyzer     │       │
│  │   Controller    │     │   (Pluggable)   │     │   (Metrics)     │       │
│  └────────┬────────┘     └─────────────────┘     └─────────────────┘       │
│           │                       │                       │                 │
│           │              ┌────────┴────────┐              │                 │
│           │              ▼                 ▼              │                 │
│           │     ┌─────────────┐   ┌─────────────┐        │                 │
│           │     │   Rolling   │   │ Blue-Green  │        │                 │
│           │     │  Deployer   │   │  Deployer   │        │                 │
│           │     └─────────────┘   └─────────────┘        │                 │
│           │              │                 │              │                 │
│           │              └────────┬────────┘              │                 │
│           │                       ▼                       │                 │
│           │              ┌─────────────┐                 │                 │
│           │              │   Canary    │◀────────────────┘                 │
│           │              │  Deployer   │                                    │
│           │              └─────────────┘                                    │
│           │                                                                 │
└───────────┼─────────────────────────────────────────────────────────────────┘
            │
            ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            TRAFFIC MANAGEMENT                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌─────────────────────────────────────────────────────────────────┐     │
│    │                       Load Balancer                             │     │
│    │  ┌─────────────────────────────────────────────────────────┐   │     │
│    │  │  Traffic Rules: canary=5%, baseline=95%                 │   │     │
│    │  └─────────────────────────────────────────────────────────┘   │     │
│    └────────────────────────────┬───────────────────────────────────┘     │
│                                 │                                          │
│              ┌──────────────────┼──────────────────┐                       │
│              ▼                  ▼                  ▼                       │
│    ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐            │
│    │  Instance v1.0  │ │  Instance v1.0  │ │  Instance v1.1  │            │
│    │   (baseline)    │ │   (baseline)    │ │    (canary)     │            │
│    └─────────────────┘ └─────────────────┘ └─────────────────┘            │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                           METRICS & ANALYSIS                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐     │
│    │   Prometheus    │────▶│    Analyzer     │────▶│   Decisions     │     │
│    │    Metrics      │     │                 │     │                 │     │
│    │                 │     │  - Compare      │     │  - Promote      │     │
│    │  error_rate     │     │  - Statistics   │     │  - Continue     │     │
│    │  latency_p99    │     │  - Anomalies    │     │  - Rollback     │     │
│    │  throughput     │     │                 │     │                 │     │
│    └─────────────────┘     └─────────────────┘     └─────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Blue-Green Environment Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         BLUE-GREEN DEPLOYMENT                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌─────────────────────────────────────────────────────────────────┐     │
│    │                    DNS / Load Balancer                          │     │
│    │            api.example.com → [BLUE or GREEN]                    │     │
│    └────────────────────────────┬───────────────────────────────────┘     │
│                                 │                                          │
│                    ┌────────────┴────────────┐                             │
│                    │                         │                             │
│                    ▼                         ▼                             │
│    ┌───────────────────────────┐ ┌───────────────────────────┐            │
│    │    BLUE ENVIRONMENT       │ │   GREEN ENVIRONMENT       │            │
│    │    ━━━━━━━━━━━━━━━━━━    │ │   ━━━━━━━━━━━━━━━━━━━    │            │
│    │    Status: ACTIVE ●       │ │   Status: IDLE ○          │            │
│    │    Version: v1.0          │ │   Version: v1.1           │            │
│    │                           │ │                           │            │
│    │  ┌─────────┐ ┌─────────┐ │ │  ┌─────────┐ ┌─────────┐ │            │
│    │  │ App v1.0│ │ App v1.0│ │ │  │ App v1.1│ │ App v1.1│ │            │
│    │  └─────────┘ └─────────┘ │ │  └─────────┘ └─────────┘ │            │
│    │  ┌─────────┐ ┌─────────┐ │ │  ┌─────────┐ ┌─────────┐ │            │
│    │  │ App v1.0│ │ App v1.0│ │ │  │ App v1.1│ │ App v1.1│ │            │
│    │  └─────────┘ └─────────┘ │ │  └─────────┘ └─────────┘ │            │
│    └───────────────────────────┘ └───────────────────────────┘            │
│                                                                             │
│    ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━     │
│                                                                             │
│    SWITCH PROCESS:                                                          │
│    1. Deploy v1.1 to Green environment                                      │
│    2. Run smoke tests on Green                                              │
│    3. Switch DNS/LB to Green                                                │
│    4. Monitor for issues                                                    │
│    5. If problems: instant switch back to Blue                              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Feature Flag Evaluation Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        FEATURE FLAG EVALUATION                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    Request: isEnabled("new_checkout", user_id="12345", plan="premium")      │
│                                                                             │
│    ┌─────────────────┐                                                      │
│    │   Check Cache   │──── HIT ────▶ Return cached result                   │
│    └────────┬────────┘                                                      │
│             │ MISS                                                          │
│             ▼                                                               │
│    ┌─────────────────┐                                                      │
│    │  Load Flag      │                                                      │
│    │  Configuration  │                                                      │
│    └────────┬────────┘                                                      │
│             │                                                               │
│             ▼                                                               │
│    ┌─────────────────────────────────────────────────────────────────┐     │
│    │ Flag: "new_checkout"                                            │     │
│    │ ├── enabled: true                                               │     │
│    │ ├── rollout_percent: 25%                                        │     │
│    │ └── rules:                                                      │     │
│    │     ├── [1] plan=premium → enabled, variant="enhanced"          │     │
│    │     └── [2] region=US → enabled, variant="standard"             │     │
│    └────────────────────────────┬───────────────────────────────────┘     │
│                                 │                                          │
│             ┌───────────────────┴───────────────────┐                      │
│             ▼                                       ▼                      │
│    ┌─────────────────┐                    ┌─────────────────┐              │
│    │ Evaluate Rules  │                    │ Check Rollout   │              │
│    │                 │                    │ Percentage      │              │
│    │ Rule 1: plan=   │                    │                 │              │
│    │   premium ✓     │                    │ hash(user_id +  │              │
│    └────────┬────────┘                    │ flag_name) % 100│              │
│             │                             │ = 23 < 25 ✓     │              │
│             │ MATCH                       └─────────────────┘              │
│             ▼                                                              │
│    ┌─────────────────┐                                                     │
│    │ Result:         │                                                     │
│    │ enabled: true   │                                                     │
│    │ variant:        │                                                     │
│    │   "enhanced"    │                                                     │
│    │ reason:         │                                                     │
│    │   "rule_match"  │                                                     │
│    └─────────────────┘                                                     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Deployment Strategy Comparison

| Strategy | Zero Downtime | Rollback Speed | Resource Cost | Complexity | Best For |
|----------|---------------|----------------|---------------|------------|----------|
| **Rolling** | ✅ Yes | Medium (minutes) | Low | Low | Standard deployments |
| **Blue-Green** | ✅ Yes | Instant | High (2x) | Medium | Critical services |
| **Canary** | ✅ Yes | Fast (seconds) | Medium | High | Large-scale services |
| **Feature Flags** | ✅ Yes | Instant | Low | Medium | A/B testing, gradual rollout |

### When to Use Each Strategy

| Scenario | Recommended Strategy | Reasoning |
|----------|---------------------|-----------|
| Startup with limited resources | Rolling | Minimal resource overhead |
| Critical financial service | Blue-Green | Instant rollback capability |
| High-traffic consumer app | Canary | Gradual exposure, statistical analysis |
| Experimental features | Feature Flags | Decouple deployment from release |
| Database schema changes | Expand-Contract | Zero-downtime migrations |
| Multi-service coordination | Blue-Green + Feature Flags | Atomic environment switches |

### Risk vs. Speed Tradeoffs

```
                    HIGH SPEED
                         │
                         │
    Feature Flags  ●─────┼─────● Rolling (large batches)
    (instant kill switch)│
                         │
                    ●────┼────● Rolling (single instance)
                    Canary│
                         │
    Blue-Green ●─────────┼
    (after switch)       │
                         │
                    LOW SPEED

LOW RISK ◀───────────────┼───────────────▶ HIGH RISK
```

---

## 📝 Summary

Deployment strategies are the techniques for safely introducing change into running systems:

1. **Rolling Deployments**: Update instances incrementally, maintaining availability throughout. Simple and resource-efficient, but both versions run simultaneously.

2. **Blue-Green Deployments**: Maintain two complete environments, switching traffic between them. Provides instant rollback but requires double infrastructure.

3. **Canary Deployments**: Gradually shift traffic to new versions while monitoring for problems. Catches issues before they affect all users.

4. **Feature Flags**: Decouple deployment from release. Deploy code anytime, control feature exposure separately. Enables A/B testing and instant kill switches.

5. **Database Migrations**: Use expand-contract pattern for zero-downtime schema changes. Add new structures, migrate data, then remove old structures.

6. **Metrics Analysis**: Statistical comparison of canary and baseline metrics enables automated promotion/rollback decisions.

The key principles across all strategies are:
- **Gradual rollout**: Limit blast radius by exposing change incrementally
- **Observability**: Monitor metrics to detect problems quickly
- **Reversibility**: Always have a fast path back to the previous state
- **Automation**: Handle routine deployments without human intervention

---

## ❓ Questions to Think About

### 1. How do you handle "poison pill" deployments where a single bad request crashes every instance it touches?

A poison pill deployment occurs when the new code has a bug triggered by specific input that causes crashes. Traditional deployment strategies don't help because as traffic shifts, the problematic requests follow.

**Detection approaches**:
- **Request fingerprinting**: Hash request characteristics and correlate with crashes. If the same fingerprint appears before multiple crashes, block those requests.
- **Circuit breakers per request type**: Track error rates by request type (endpoint, payload pattern). Trip breakers for specific request patterns, not just overall service health.
- **Crash loop detection**: If an instance crashes within seconds of starting, halt deployment immediately.

**Prevention approaches**:
- **Canary traffic selection**: Route canary traffic from low-risk sources first (internal traffic, non-critical customers).
- **Shadow testing**: Replay production traffic against the canary without serving responses. Detect crashes without affecting users.
- **Graceful degradation**: Design services to reject problematic requests rather than crash. Parse/validate input before processing.

**Recovery**:
- **Request queuing with replay**: When rolling back, queue recent requests. After rollback completes, replay them against the stable version.
- **Request isolation**: Process requests from different sources in separate worker pools to contain failures.

### 2. What happens when a canary deployment shows improved metrics but actually has a subtle bug that will cause problems later?

This is the "hidden regression" problem the canary looks healthy but carries a time bomb.

**Examples of delayed-effect bugs**:
- Memory leaks that only manifest after hours of operation
- Database connections not being returned to pools
- Cache corruption that accumulates
- Log files growing unbounded
- Resource handles (files, sockets) not being closed

**Extended observation strategies**:
- **Multi-stage canary with varied durations**: Instead of "1% for 10 minutes, then 5% for 10 minutes", use "1% for 24 hours" to catch slow-developing issues.
- **Resource monitoring over time**: Track memory, connection counts, file descriptors, disk usage over hours, not just error rates.
- **Soak testing in staging**: Before any production deployment, run the version for days in a staging environment under realistic load.

**Comparative analysis**:
- **Long-running baseline comparison**: Keep a baseline version running and compare resource trends over hours. If canary's memory grows faster, investigate.
- **Anomaly detection on trends**: Use machine learning to detect unusual patterns, not just threshold violations.

**Mitigation**:
- **Staged rollback triggers**: Even after full deployment, maintain automatic rollback capability for 24-48 hours.
- **Feature flag circuit breakers**: If the deployment includes new features, use feature flags so you can disable specific features without full rollback.

### 3. How do you coordinate deployments across services when a change requires updates to both an API and its client?

This is the service dependency coordination problem. If Service A (client) depends on Service B (API), and both need changes, the order matters.

**Backward-compatible API changes**:
- **Version the API**: Introduce `/v2/endpoint` while keeping `/v1/endpoint` working. Deploy B with both versions, then deploy A to use v2, then remove v1.
- **Additive changes only**: Add new fields/endpoints but don't remove or change existing ones until all clients migrate.
- **Feature detection**: Client detects API capabilities at runtime and adapts its requests accordingly.

**Breaking API changes**:
- **Strangler pattern**: Introduce new API alongside old one. Gradually migrate clients. Remove old API when no clients remain.
- **Versioned deployment coordination**: Deploy services in dependency order with feature flags. Enable features in reverse order (clients first, then API).

**Cross-service feature flags**:
- **Global feature flag service**: Both services check the same flag. When flag is enabled, both use the new protocol.
- **Gradual coordination**: Flag starts at 0%. Both services deployed. Flag increased gradually, enabling new behavior in both services together.

**Orchestrated rollout**:
- **Deployment pipelines with dependencies**: CI/CD system understands service dependencies. Automatically sequences deployments.
- **Canary traffic matching**: Route canary traffic from client-A-canary to API-B-canary specifically, ensuring compatible versions talk to each other.

### 4. What's the best way to handle configuration changes that might break the application?

Configuration changes (environment variables, feature flags, connection strings) can be as dangerous as code changes but are often deployed differently.

**Configuration deployment strategies**:
- **Treat config as code**: Store configuration in version control. Review changes. Deploy through the same pipeline as code.
- **Gradual config rollout**: Apply new configuration to one instance first, monitor, then expand essentially rolling deployment for config.
- **Config validation**: Before applying configuration, validate it programmatically. Check that URLs are reachable, credentials work, values are in expected ranges.

**Runtime configuration systems**:
- **Config watchers with circuit breakers**: Application watches for config changes but validates new config before applying. If validation fails, keep old config and alert.
- **Two-phase config updates**: First phase deploys new config inactive. Second phase activates it after verification.
- **Config rollback capability**: Track config history. One-click rollback to previous configuration.

**Testing configuration**:
- **Config diff analysis**: Show exactly what changes between old and new config. Require human approval for sensitive changes (credentials, connection strings).
- **Dry-run mode**: Apply new config to one instance but have it only log what would change without actually changing behavior.

### 5. How do you maintain deployment velocity while also ensuring compliance and audit requirements?

Compliance (SOC2, HIPAA, PCI-DSS) often requires approval processes that slow deployment. The challenge is meeting compliance without sacrificing agility.

**Automated compliance checks**:
- **Policy as code**: Express compliance requirements as automated checks. Static analysis, security scanning, license verification run in CI pipeline.
- **Automated evidence collection**: Generate audit logs automatically. Every deployment creates immutable records of who, what, when, and why.
- **Continuous compliance monitoring**: Don't just check at deployment time. Continuously verify that running systems meet compliance requirements.

**Change management approaches**:
- **Pre-approved change types**: Define categories of changes that are pre-approved (security patches, minor bug fixes). These proceed automatically. Novel changes require review.
- **Segregation of duties via automation**: Developer writes code, CI validates and builds, CD deploys. No single person has access to all stages.
- **Breakglass procedures**: For emergencies, allow expedited deployment with post-hoc review. Track these carefully for audit.

**Audit trail requirements**:
- **Immutable deployment logs**: Write deployment events to append-only storage. Include git commit SHAs, deployment configurations, approver identities.
- **Signed artifacts**: Cryptographically sign build artifacts. Verify signatures at deployment time to ensure artifact wasn't tampered with.

### 6. How do you deploy changes to stateful services (databases, message queues, caches) safely?

Stateful services can't just be replaced they hold data that must survive deployments.

**Database deployments**:
- **Schema changes via expand-contract**: Never do breaking schema changes atomically. Add new columns/tables, migrate data, remove old structures in separate deployments.
- **Online DDL tools**: Use tools like gh-ost, pt-online-schema-change, or native online DDL to modify schemas without locking tables.
- **Database versioning**: Track schema version separately from application version. Application must handle both current and previous schema versions during transitions.

**Message queue deployments**:
- **Consumer compatibility**: New consumers must understand old message formats. Old consumers must ignore unknown fields in new formats.
- **Dead letter handling**: Messages that fail processing go to dead letter queues rather than blocking or being lost.
- **Graceful shutdown**: Consumers finish processing current messages before terminating. New version starts after old version drains.

**Cache deployments**:
- **Cache key versioning**: Include schema version in cache keys. New version uses different keys, avoiding deserialization errors.
- **Gradual cache invalidation**: Rather than flushing all caches (causing thundering herd), invalidate gradually or let TTLs expire.
- **Cache warming**: Before shifting traffic to new instances, pre-populate caches from previous version or from primary storage.

### 7. What monitoring and alerting should be in place specifically for deployments?

Deployment monitoring goes beyond normal application monitoring it needs to detect deployment-specific issues.

**Deployment-specific metrics**:
- **Version cardinality**: Track how many versions are active. Spike might indicate stuck deployment.
- **Deployment duration**: How long does each deployment take? Increasing duration might indicate infrastructure problems.
- **Rollback rate**: What percentage of deployments are rolled back? High rate indicates quality problems upstream.

**Anomaly detection during deployments**:
- **Deployment-aware baselines**: Error rate of 0.1% might be normal, but 0.2% during deployment is suspicious. Compare against pre-deployment baseline.
- **Latent issue detection**: After deployment, enhanced monitoring for 24-48 hours to catch slow-developing problems.
- **Cross-service correlation**: If Service A deployment correlates with Service B errors, detect the relationship even if A looks healthy.

**Alerting strategies**:
- **Deployment-conditional alerts**: More sensitive thresholds during deployments. Normal threshold 5%, deployment threshold 2%.
- **Automatic halt on anomaly**: If anomaly detected, automatically pause deployment rather than just alerting.
- **Human escalation paths**: Clear escalation from automated systems to on-call engineers when human judgment needed.

### 8. How do you handle deployments in multi-region or multi-cloud environments?

Geographic distribution adds complexity: regions have different traffic patterns, latencies, and failure modes.

**Regional deployment strategies**:
- **Region-by-region rollout**: Deploy to one region, observe for hours, then proceed to next. Contain blast radius geographically.
- **Follow-the-sun deployment**: Deploy during each region's low-traffic period. Start with Australia, then Europe, then Americas.
- **Single-region canary**: Run full canary process in one region before expanding globally.

**Cross-region coordination**:
- **Global feature flags**: Single source of truth for feature state, replicated to all regions. Change once, apply everywhere.
- **Traffic draining**: Before deploying to a region, shift traffic to other regions. Deploy with zero traffic, then restore traffic gradually.
- **Regional independence**: Each region should be deployable independently. Avoid cross-region dependencies that create deployment bottlenecks.

**Multi-cloud considerations**:
- **Cloud-specific deployment tooling**: Use native deployment mechanisms (ECS, GKE, Azure Container Instances) rather than cross-cloud abstractions.
- **Consistent observability**: Unified monitoring across clouds so deployment analysis is consistent.
- **Deployment synchronization**: When deploying to multiple clouds, coordinate timing to avoid cross-cloud version skew.

### 9. What's the relationship between testing in CI/CD and deployment strategies?

Testing and deployment strategies are complementary more testing enables more aggressive deployment, less testing requires more cautious deployment.

**Testing as deployment confidence**:
- **Test coverage → batch size**: High test coverage allows larger deployment batches. Low coverage requires single-instance deployments.
- **Integration tests → deployment speed**: Good integration tests catch issues before production. Fewer production issues means faster deployments.
- **End-to-end tests → canary duration**: Comprehensive E2E tests mean shorter canary observation periods needed.

**Testing strategies for deployments**:
- **Deploy-time smoke tests**: Minimal tests run against each instance after deployment. Catch configuration issues, missing dependencies.
- **Synthetic canaries**: Automated traffic that exercises critical paths. Run throughout deployment and after.
- **Chaos testing in staging**: Inject failures in staging to verify that deployment strategies actually work.

**Shift-left vs. shift-right**:
- **Shift-left**: More testing before deployment (unit tests, integration tests, staging). Catch issues earlier.
- **Shift-right**: More testing in production (canary, feature flags, observability). Catch issues faster when they occur.
- **Both**: The best systems do both comprehensive pre-production testing AND sophisticated production validation.

### 10. How do you build a deployment system that can evolve as your organization grows?

A startup's deployment needs differ from an enterprise's. The deployment system must scale with the organization.

**Evolutionary architecture**:
- **Start simple**: Begin with basic rolling deployments and manual verification. Add sophistication as needed.
- **Modular strategy system**: Design deployment controller with pluggable strategies (as shown in our code). Add new strategies without rewriting the system.
- **Feature flag foundation**: Implement feature flags early. They enable all advanced deployment patterns later.

**Scaling considerations**:
- **Self-service deployments**: As teams grow, enable developers to deploy their services without central team involvement.
- **Deployment guardrails**: As self-service increases, automated guardrails prevent dangerous deployments (missing tests, known-bad patterns).
- **Deployment observability**: Centralized dashboard showing all deployments across all services. Correlation of deployments with incidents.

**Organizational patterns**:
- **Platform team**: Dedicated team maintains deployment infrastructure. Service teams use it via self-service.
- **Deployment champions**: In each team, one person understands deployment deeply and helps others.
- **Runbooks and documentation**: As system grows, knowledge can't stay in people's heads. Document everything.

**Future-proofing**:
- **API-first deployment system**: Expose deployment capabilities via APIs. Enables automation, tooling, and future integrations.
- **Event-driven architecture**: Deployment system emits events. Other systems (monitoring, notification, audit) consume them.
- **Technology agnosticism**: Deployment system shouldn't be tied to specific infrastructure. Support containers, VMs, serverless, etc.
