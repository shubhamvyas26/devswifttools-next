---
title: "Scaling: Horizontal vs Vertical Scaling"
description: "Comparing scale-up vs scale-out approaches, cost implications, and architectural trade-offs."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate"
tags: ["scaling", "horizontal-scaling", "vertical-scaling", "architecture"]
date: "2024-02-13"
author: "DevSwiftTools"
readtime: "45"
---

# Module 13: Horizontal vs Vertical Scaling

---

## 🔥 The Problem

Your application is growing. Last month, 1,000 concurrent users felt comfortable. This month, 5,000 users are causing page loads to take 3 seconds. Your database CPU is pegged at 95%. Your API servers are running out of memory. Customer complaints are piling up. Revenue is on the line.

You need more capacity. But how do you get it?

**Option A**: Buy a bigger server. Upgrade from 8 cores to 32 cores. Add more RAM. Replace HDD with NVMe. This is **vertical scaling** (scaling up).

**Option B**: Buy more servers. Run four instances instead of one. Put a load balancer in front. This is **horizontal scaling** (scaling out).

Both approaches solve the immediate problem, but they lead to fundamentally different architectural paths with different cost curves, failure modes, and engineering requirements.

**The stakes are high:**

- **Under-scale** and customers leave (every 1-second delay in page load costs Amazon ~$1.6B/year in lost sales)
- **Over-scale** and you waste money (idle capacity is pure cost)
- **Wrong architecture** and you'll need a painful migration later

**Real capacity crises we've seen:**

- A startup scaled vertically to the largest available instance ($20K/month). It worked for 6 months. Then growth exceeded what one machine could handle. They needed a 3-month rewrite to go horizontal—during which competitors gained ground.

- An e-commerce site scaled horizontally to 50 app servers but kept a single database. The database became the bottleneck at 40% of their Black Friday target. They added read replicas with 2 weeks to spare.

- A gaming company auto-scaled aggressively but forgot about database connection limits. They went from 10 to 100 instances in minutes, overwhelming the connection pool and causing a cascade failure.

**The core tension:**

Vertical scaling is simpler but has a ceiling. Horizontal scaling is unlimited but complex. Every system eventually hits vertical limits—the question is whether you'll be ready when it happens.

---

## 💡 Inspiration

The history of scaling is the history of computing itself.

**Mainframe era (1960s-1980s)**: Scaling meant buying a bigger mainframe from IBM. The IBM 360 could be upgraded from small to large configurations. This was pure vertical scaling—one machine, bigger hardware.

**Client-server (1980s-1990s)**: Workloads split between clients and servers. Scaling the server was still vertical, but distributing clients was a form of horizontal distribution.

**The Internet explosion (1990s)**: Suddenly, applications needed to serve millions of users. Yahoo couldn't buy a mainframe big enough. They pioneered scaling with clusters of cheap commodity servers. Google followed, building their infrastructure on thousands of low-cost machines rather than expensive servers.

**Shared-nothing architecture (2000s)**: The realization that horizontal scaling works best when nodes don't share state. Each server should be independent—no shared disk, no shared memory, minimal coordination.

**Cloud computing (2006+)**: AWS EC2 made scaling a API call away. You could add servers in minutes, not months. Auto-scaling appeared—systems that added capacity automatically based on load.

**Containerization (2013+)**: Docker and Kubernetes made horizontal scaling more granular. Instead of scaling whole servers, scale individual containers. Pack more workloads per machine. Scale specific services independently.

**Serverless (2014+)**: AWS Lambda scaled automatically per request. No servers to manage. Pay only for what you use. Horizontal scaling became invisible—just write the function, the platform handles capacity.

**Key insight from this evolution:** Vertical scaling works until it doesn't. Every major internet company eventually adopted horizontal scaling because there's no mainframe big enough to serve billions of users.

---

## 🛠️ The Solution (Overview)

**Vertical Scaling (Scale Up):**

- Add more resources to a single machine
- Upgrade CPU, RAM, disk, network
- No code changes required
- Hard ceiling: biggest available server
- Single point of failure

**Horizontal Scaling (Scale Out):**

- Add more machines to the pool
- Distribute load across multiple nodes
- Requires stateless design or distributed state
- No theoretical ceiling
- Built-in redundancy

**The hybrid approach (most common):**

1. Design services to be stateless (horizontally scalable)
2. Start with a single, reasonably-sized server
3. Scale vertically while it's cost-effective
4. Scale horizontally when vertical limits approach
5. Database: vertical first, then read replicas, then sharding

**Component-specific strategies:**

| Component | Primary Strategy | Why |
|-----------|-----------------|-----|
| Web servers | Horizontal | Stateless, easy to scale |
| App servers | Horizontal | Stateless if designed right |
| Cache | Horizontal | Shard by key |
| Database (OLTP) | Vertical, then horizontal | State is hard to distribute |
| Database (OLAP) | Horizontal | Designed for distributed queries |
| Storage | Horizontal (cloud) | S3/GCS handle this for you |

---

## 🔍 Detailed Explanation

### Vertical Scaling Deep Dive

Vertical scaling means making one machine more powerful. It's conceptually simple: if your server can't handle the load, upgrade it.

```
┌─────────────────────────────────────────────────────────────────┐
│                 VERTICAL SCALING                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  What you can upgrade:                                          │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ CPU:     4 cores → 32 → 96 → 128 cores              │     │
│  │ RAM:     16GB → 128GB → 512GB → 24TB                │     │
│  │ Disk:    HDD → SSD → NVMe → NVMe RAID               │     │
│  │ Network: 1Gbps → 10Gbps → 25Gbps → 100Gbps          │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  AWS EC2 progression (2024 prices, US-East):                   │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Instance       vCPU    RAM      $/hr      $/month    │     │
│  │ ────────────────────────────────────────────────────  │     │
│  │ t3.medium        2      4GB    $0.042       $30      │     │
│  │ m6i.xlarge       4     16GB    $0.192      $138      │     │
│  │ m6i.4xlarge     16     64GB    $0.768      $553      │     │
│  │ m6i.16xlarge    64    256GB    $3.072    $2,212      │     │
│  │ r6i.24xlarge    96    768GB    $6.048    $4,355      │     │
│  │ x2iedn.32xl    128      4TB   $13.338    $9,603      │     │
│  │ u-24tb1.metal  448     24TB  $218.40   $157,248      │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Cost curve (log scale):                                        │
│                                                                 │
│  $200K ┤                                         ●              │
│        │                                                        │
│  $10K  ┤                              ●                         │
│        │                     ●                                  │
│  $2K   ┤              ●                                         │
│        │       ●                                                │
│  $100  ┤   ●                                                    │
│        │ ●                                                      │
│  $30   ├──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──────► Capacity        │
│           2  4  16 64 96 128 448 vCPU                          │
│                                                                 │
│  Notice: Cost grows faster than linear with capacity            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**When vertical scaling shines:**

1. **Databases with large working sets**: A PostgreSQL database with 200GB of hot data benefits enormously from 256GB RAM (everything fits in cache). Adding more servers wouldn't help—you'd still need to query the data.

2. **Single-threaded workloads**: A Redis instance serving 100K ops/sec can't use more than one core for reads. A faster core helps more than more cores.

3. **Complex analytical queries**: A single 5-minute analytical query benefits from more RAM and faster CPU. Distributing it would add coordination overhead.

4. **Early-stage systems**: When you have 10 customers, the operational overhead of horizontal scaling isn't justified. A bigger server is faster to deploy.

5. **Stateful applications**: An application that keeps session state in memory can't easily scale horizontally without significant refactoring.

**Vertical scaling limits:**

- **Physical limits**: There's a biggest server you can buy. As of 2024, ~448 vCPUs and ~24TB RAM in a single instance.
- **Cost limits**: The last doubling of capacity often costs more than all previous doublings combined.
- **Downtime**: Upgrading usually requires restart. Migrate to a new instance, experience minutes of downtime.
- **Single point of failure**: One server, one failure domain. Hardware failure = total outage.
- **Diminishing returns**: Many workloads don't scale linearly with resources. 2x CPU doesn't mean 2x throughput.

### Horizontal Scaling Deep Dive

Horizontal scaling means adding more machines that work together. It requires more architecture but offers unlimited scale.

```
┌─────────────────────────────────────────────────────────────────┐
│                HORIZONTAL SCALING                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Architecture:                                                  │
│                                                                 │
│         ┌─────────────┐                                        │
│         │   Clients   │                                        │
│         └──────┬──────┘                                        │
│                │                                                │
│         ┌──────▼──────┐                                        │
│         │    Load     │                                        │
│         │  Balancer   │                                        │
│         └──────┬──────┘                                        │
│       ┌────────┼────────┬────────┐                             │
│       │        │        │        │                             │
│  ┌────▼───┐┌───▼───┐┌───▼───┐┌───▼───┐                        │
│  │Server 1││Server 2││Server 3││Server N│                      │
│  │        ││        ││        ││  ...   │                      │
│  └────┬───┘└───┬───┘└───┬───┘└───┬───┘                        │
│       │        │        │        │                             │
│       └────────┼────────┴────────┘                             │
│         ┌──────▼──────┐                                        │
│         │   Shared    │                                        │
│         │   Storage   │                                        │
│         └─────────────┘                                        │
│                                                                 │
│  Key properties:                                                │
│  • Linear scaling: 10 servers = ~10x capacity                  │
│  • Fault tolerance: One server fails, others continue          │
│  • No ceiling: Add servers as needed                           │
│  • Complexity: Distributed state, coordination, networking     │
│                                                                 │
│  Cost curve (linear):                                           │
│                                                                 │
│  $5K ┤                                         ●               │
│      │                                    ●                     │
│  $3K ┤                              ●                          │
│      │                        ●                                 │
│  $2K ┤                  ●                                      │
│      │            ●                                             │
│  $1K ┤      ●                                                  │
│      │  ●                                                       │
│  $0  ├──┬──┬──┬──┬──┬──┬──┬──────► Instances                  │
│         2  4  8  16 24 32 40                                   │
│                                                                 │
│  Notice: Cost grows linearly with capacity                      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Prerequisites for horizontal scaling:**

1. **Stateless services**: Any server should handle any request. No local state that makes one server different from another.

2. **Externalized state**: Sessions in Redis, files in S3, data in a database. Nothing critical stored only in memory.

3. **Load balancing**: Something to distribute requests across servers (HAProxy, NGINX, AWS ALB).

4. **Service discovery**: Way for services to find each other as instances come and go.

5. **Health checks**: Detect failed instances and remove them from rotation.

**Stateless Service Design:**

```go
package main

import (
    "context"
    "encoding/json"
    "fmt"
    "net/http"
    "os"
    "time"

    "github.com/redis/go-redis/v9"
)

// StatelessService can run on any number of servers
// All state is externalized
type StatelessService struct {
    // No local state - everything in external stores
    redis    *redis.Client  // Session storage
    db       *sql.DB        // Persistent data
    serverID string         // Only for logging/debugging
}

func NewStatelessService(redisAddr, dbDSN string) (*StatelessService, error) {
    hostname, _ := os.Hostname()

    rdb := redis.NewClient(&redis.Options{Addr: redisAddr})

    db, err := sql.Open("postgres", dbDSN)
    if err != nil {
        return nil, err
    }

    return &StatelessService{
        redis:    rdb,
        db:       db,
        serverID: hostname,
    }, nil
}

// Session stored in Redis, not local memory
type Session struct {
    UserID    string                 `json:"user_id"`
    CreatedAt time.Time              `json:"created_at"`
    Data      map[string]interface{} `json:"data"`
}

// GetSession - any server instance can retrieve any session
func (s *StatelessService) GetSession(ctx context.Context, sessionID string) (*Session, error) {
    data, err := s.redis.Get(ctx, "session:"+sessionID).Bytes()
    if err == redis.Nil {
        return nil, fmt.Errorf("session not found")
    }
    if err != nil {
        return nil, fmt.Errorf("redis error: %w", err)
    }

    var session Session
    if err := json.Unmarshal(data, &session); err != nil {
        return nil, err
    }
    return &session, nil
}

// CreateSession - creates session in shared Redis
func (s *StatelessService) CreateSession(ctx context.Context, userID string) (string, error) {
    sessionID := generateUUID()
    session := Session{
        UserID:    userID,
        CreatedAt: time.Now(),
        Data:      make(map[string]interface{}),
    }

    data, _ := json.Marshal(session)
    err := s.redis.Set(ctx, "session:"+sessionID, data, 24*time.Hour).Err()
    return sessionID, err
}

// Handler demonstrates stateless request processing
func (s *StatelessService) ServeHTTP(w http.ResponseWriter, r *http.Request) {
    ctx := r.Context()

    // Add server ID header - useful for debugging which server handled request
    w.Header().Set("X-Server-ID", s.serverID)

    sessionID := r.Header.Get("X-Session-ID")
    if sessionID == "" {
        http.Error(w, "missing session", http.StatusUnauthorized)
        return
    }

    session, err := s.GetSession(ctx, sessionID)
    if err != nil {
        http.Error(w, "invalid session", http.StatusUnauthorized)
        return
    }

    // Process request - any server can handle any request
    // because all required state comes from Redis and DB
    result := s.processBusinessLogic(ctx, session, r)

    json.NewEncoder(w).Encode(result)
}

// No state shared between requests except through external stores
func (s *StatelessService) processBusinessLogic(ctx context.Context, session *Session, r *http.Request) map[string]interface{} {
    return map[string]interface{}{
        "user_id":   session.UserID,
        "server":    s.serverID,
        "timestamp": time.Now(),
        "message":   "Request processed by any available server",
    }
}
```

**What breaks horizontal scaling:**

```go
// WRONG: Local state breaks horizontal scaling
type BrokenService struct {
    sessions map[string]*Session  // Local map = sticky sessions required
    cache    map[string]interface{}  // Local cache = inconsistent data
    counter  int64                   // Local counter = wrong totals
}

// WRONG: File written locally
func (s *BrokenService) SaveUpload(data []byte) string {
    path := "/tmp/uploads/" + uuid.New().String()
    os.WriteFile(path, data, 0644)  // Only exists on this server!
    return path
}

// RIGHT: File stored in shared storage
func (s *StatelessService) SaveUpload(ctx context.Context, data []byte) (string, error) {
    key := "uploads/" + uuid.New().String()
    _, err := s.s3Client.PutObject(ctx, &s3.PutObjectInput{
        Bucket: aws.String("my-bucket"),
        Key:    aws.String(key),
        Body:   bytes.NewReader(data),
    })
    return key, err  // Any server can retrieve this
}
```

### Database Scaling: The Hard Problem

Databases are the hardest component to scale because they hold state that must be consistent. The typical evolution:

```
┌─────────────────────────────────────────────────────────────────┐
│               DATABASE SCALING EVOLUTION                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Stage 1: SINGLE DATABASE (handles ~5K-20K queries/sec)        │
│  ┌─────────────────────────────────────────┐                   │
│  │                                         │                   │
│  │  App Servers ──────► [Primary DB]       │                   │
│  │                                         │                   │
│  │  Limits:                                │                   │
│  │  • CPU bound at ~20K simple queries/sec │                   │
│  │  • Write bottleneck                     │                   │
│  │  • Single point of failure              │                   │
│  └─────────────────────────────────────────┘                   │
│                                                                 │
│  Stage 2: VERTICAL SCALING (handles ~50K queries/sec)          │
│  ┌─────────────────────────────────────────┐                   │
│  │                                         │                   │
│  │  App Servers ──────► [BIGGER Primary]   │                   │
│  │                        64 vCPU          │                   │
│  │                        256GB RAM        │                   │
│  │                        NVMe storage     │                   │
│  │                                         │                   │
│  │  Limits:                                │                   │
│  │  • Max instance size                    │                   │
│  │  • Still single point of failure        │                   │
│  └─────────────────────────────────────────┘                   │
│                                                                 │
│  Stage 3: READ REPLICAS (handles ~200K reads/sec)              │
│  ┌─────────────────────────────────────────┐                   │
│  │                                         │                   │
│  │         Writes                Reads     │                   │
│  │           │                     │       │                   │
│  │           ▼                     ▼       │                   │
│  │    ┌──────────┐    ┌─────────────────┐ │                   │
│  │    │ Primary  │───►│ Replica Replica │ │                   │
│  │    │ (Write)  │    │ (Read)  (Read)  │ │                   │
│  │    └──────────┘    └─────────────────┘ │                   │
│  │                                         │                   │
│  │  Limits:                                │                   │
│  │  • Writes still limited to primary      │                   │
│  │  • Replication lag for reads            │                   │
│  └─────────────────────────────────────────┘                   │
│                                                                 │
│  Stage 4: SHARDING (handles ~millions of queries/sec)          │
│  ┌─────────────────────────────────────────┐                   │
│  │                                         │                   │
│  │         ┌──────────────┐                │                   │
│  │         │ Shard Router │                │                   │
│  │         └──────┬───────┘                │                   │
│  │       ┌────────┼────────┐               │                   │
│  │       ▼        ▼        ▼               │                   │
│  │  ┌────────┐┌────────┐┌────────┐        │                   │
│  │  │Shard 1 ││Shard 2 ││Shard 3 │        │                   │
│  │  │users   ││users   ││users   │        │                   │
│  │  │A-H     ││I-P     ││Q-Z     │        │                   │
│  │  └────────┘└────────┘└────────┘        │                   │
│  │                                         │                   │
│  │  Limits:                                │                   │
│  │  • Cross-shard queries expensive        │                   │
│  │  • Rebalancing is complex               │                   │
│  │  • Transactions across shards hard      │                   │
│  └─────────────────────────────────────────┘                   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Read Replica Router:**

```go
package db

import (
    "context"
    "database/sql"
    "sync/atomic"
    "time"
)

// ReplicaRouter routes queries to appropriate database
type ReplicaRouter struct {
    primary  *sql.DB
    replicas []*sql.DB
    counter  uint64  // For round-robin selection
}

func NewReplicaRouter(primaryDSN string, replicaDSNs []string) (*ReplicaRouter, error) {
    primary, err := sql.Open("postgres", primaryDSN)
    if err != nil {
        return nil, err
    }

    // Configure connection pool for primary (writes are precious)
    primary.SetMaxOpenConns(50)
    primary.SetMaxIdleConns(25)
    primary.SetConnMaxLifetime(5 * time.Minute)

    var replicas []*sql.DB
    for _, dsn := range replicaDSNs {
        replica, err := sql.Open("postgres", dsn)
        if err != nil {
            return nil, err
        }
        // Replicas can have larger pools (reads are cheap)
        replica.SetMaxOpenConns(100)
        replica.SetMaxIdleConns(50)
        replica.SetConnMaxLifetime(5 * time.Minute)
        replicas = append(replicas, replica)
    }

    return &ReplicaRouter{
        primary:  primary,
        replicas: replicas,
    }, nil
}

// Write always goes to primary
func (r *ReplicaRouter) Write() *sql.DB {
    return r.primary
}

// Read selects a replica using round-robin
func (r *ReplicaRouter) Read() *sql.DB {
    if len(r.replicas) == 0 {
        return r.primary  // Fallback if no replicas
    }

    idx := atomic.AddUint64(&r.counter, 1)
    return r.replicas[idx%uint64(len(r.replicas))]
}

// ReadConsistent reads from primary when you need consistency
// Use after a write when you need to read-your-writes
func (r *ReplicaRouter) ReadConsistent() *sql.DB {
    return r.primary
}

// Example usage patterns
func (r *ReplicaRouter) GetUser(ctx context.Context, userID string) (*User, error) {
    // Normal read - can go to replica
    row := r.Read().QueryRowContext(ctx,
        "SELECT id, name, email FROM users WHERE id = $1", userID)
    // ...
}

func (r *ReplicaRouter) CreateUser(ctx context.Context, user *User) error {
    // Write goes to primary
    _, err := r.Write().ExecContext(ctx,
        "INSERT INTO users (id, name, email) VALUES ($1, $2, $3)",
        user.ID, user.Name, user.Email)
    return err
}

func (r *ReplicaRouter) UpdateAndRead(ctx context.Context, userID, newName string) (*User, error) {
    // Write
    _, err := r.Write().ExecContext(ctx,
        "UPDATE users SET name = $1 WHERE id = $2", newName, userID)
    if err != nil {
        return nil, err
    }

    // Read-after-write: use primary to see our own write
    // Replica might have replication lag
    row := r.ReadConsistent().QueryRowContext(ctx,
        "SELECT id, name, email FROM users WHERE id = $1", userID)
    // ...
}
```

### Auto-Scaling

Auto-scaling automatically adjusts capacity based on demand. It's essential for horizontal scaling to be cost-effective.

```
┌─────────────────────────────────────────────────────────────────┐
│                    AUTO-SCALING                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Scaling Triggers:                                              │
│                                                                 │
│  METRIC-BASED (reactive):                                       │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ • CPU utilization > 70% for 2 minutes → add instance │     │
│  │ • CPU utilization < 30% for 10 minutes → remove      │     │
│  │ • Memory > 80% → add instance                         │     │
│  │ • Request latency p99 > 500ms → add instance         │     │
│  │ • Queue depth > 1000 → add workers                    │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  SCHEDULE-BASED (proactive):                                    │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ • Scale to 20 instances at 8 AM                       │     │
│  │ • Scale to 5 instances at 10 PM                       │     │
│  │ • Double capacity on Black Friday                     │     │
│  │ • Scale up 30 min before marketing email sends       │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  PREDICTIVE (ML-based):                                         │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ • Learn historical traffic patterns                   │     │
│  │ • Predict traffic for next hour                       │     │
│  │ • Scale preemptively before spike                     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Scale-Up Timeline:                                             │
│                                                                 │
│  Load                                                           │
│    ↑   ●●●●●●                                                  │
│    │  ●      ●●●                                               │
│    │ ●          ●●●                                            │
│    │●               ●●●                                        │
│    │                    ●●●                                    │
│    └────────────────────────────────────────► Time             │
│        ↑        ↑              ↑                               │
│        │        │              │                               │
│    Threshold  Scale         New instance                       │
│    exceeded   triggered     ready                              │
│                                                                 │
│        ├── Detection ──┼── Provisioning ──┤                    │
│            ~2 min            ~2-5 min                          │
│                                                                 │
│  Total reaction time: 4-7 minutes                              │
│  ⚠ Traffic spike hits BEFORE new capacity is ready!           │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Auto-Scaler Implementation:**

```go
package autoscale

import (
    "context"
    "log"
    "sync"
    "time"
)

// AutoScaler manages dynamic instance scaling
type AutoScaler struct {
    mu sync.Mutex

    config    ScaleConfig
    metrics   MetricsProvider
    scaler    InstanceScaler

    current       int
    lastScaleUp   time.Time
    lastScaleDown time.Time
}

type ScaleConfig struct {
    MinInstances int
    MaxInstances int

    // Scale-up settings
    ScaleUpThreshold   float64       // CPU % to trigger scale up
    ScaleUpCooldown    time.Duration // Min time between scale-ups
    ScaleUpStep        int           // Instances to add

    // Scale-down settings (more conservative)
    ScaleDownThreshold float64       // CPU % to trigger scale down
    ScaleDownCooldown  time.Duration // Min time between scale-downs
    ScaleDownStep      int           // Instances to remove

    // Evaluation
    EvaluationPeriod time.Duration // How often to check
    SampleWindow     time.Duration // Average metrics over this window
}

// DefaultConfig returns production-ready defaults
func DefaultConfig() ScaleConfig {
    return ScaleConfig{
        MinInstances:       2,   // Always have redundancy
        MaxInstances:       100, // Cost protection

        ScaleUpThreshold:   70.0, // Scale up at 70% CPU
        ScaleUpCooldown:    3 * time.Minute,
        ScaleUpStep:        2,    // Add 2 at a time

        ScaleDownThreshold: 30.0, // Scale down at 30% CPU
        ScaleDownCooldown:  10 * time.Minute, // Very conservative
        ScaleDownStep:      1,    // Remove 1 at a time

        EvaluationPeriod:   30 * time.Second,
        SampleWindow:       5 * time.Minute,
    }
}

type MetricsProvider interface {
    GetAverageCPU(ctx context.Context, window time.Duration) (float64, error)
    GetAverageMemory(ctx context.Context, window time.Duration) (float64, error)
    GetP99Latency(ctx context.Context, window time.Duration) (time.Duration, error)
    GetRequestRate(ctx context.Context, window time.Duration) (float64, error)
}

type InstanceScaler interface {
    GetCurrentCount(ctx context.Context) (int, error)
    ScaleTo(ctx context.Context, count int) error
}

func NewAutoScaler(config ScaleConfig, metrics MetricsProvider, scaler InstanceScaler) *AutoScaler {
    return &AutoScaler{
        config:  config,
        metrics: metrics,
        scaler:  scaler,
    }
}

// Run starts the auto-scaling control loop
func (a *AutoScaler) Run(ctx context.Context) {
    ticker := time.NewTicker(a.config.EvaluationPeriod)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            log.Println("AutoScaler shutting down")
            return
        case <-ticker.C:
            if err := a.evaluate(ctx); err != nil {
                log.Printf("AutoScaler evaluation error: %v", err)
            }
        }
    }
}

func (a *AutoScaler) evaluate(ctx context.Context) error {
    a.mu.Lock()
    defer a.mu.Unlock()

    // Get current instance count
    current, err := a.scaler.GetCurrentCount(ctx)
    if err != nil {
        return err
    }
    a.current = current

    // Get current CPU utilization (averaged over window)
    cpu, err := a.metrics.GetAverageCPU(ctx, a.config.SampleWindow)
    if err != nil {
        return err
    }

    now := time.Now()

    // Check if we should scale up
    if cpu > a.config.ScaleUpThreshold {
        if now.Sub(a.lastScaleUp) < a.config.ScaleUpCooldown {
            log.Printf("Scale-up needed (CPU=%.1f%%) but in cooldown", cpu)
            return nil
        }

        target := min(current+a.config.ScaleUpStep, a.config.MaxInstances)
        if target > current {
            log.Printf("Scaling UP: CPU=%.1f%%, %d → %d instances", cpu, current, target)
            if err := a.scaler.ScaleTo(ctx, target); err != nil {
                return err
            }
            a.lastScaleUp = now
            a.current = target
        }
        return nil
    }

    // Check if we should scale down
    if cpu < a.config.ScaleDownThreshold {
        if now.Sub(a.lastScaleDown) < a.config.ScaleDownCooldown {
            return nil // Don't even log - scale down checks are frequent
        }

        target := max(current-a.config.ScaleDownStep, a.config.MinInstances)
        if target < current {
            log.Printf("Scaling DOWN: CPU=%.1f%%, %d → %d instances", cpu, current, target)
            if err := a.scaler.ScaleTo(ctx, target); err != nil {
                return err
            }
            a.lastScaleDown = now
            a.current = target
        }
    }

    return nil
}

func min(a, b int) int {
    if a < b {
        return a
    }
    return b
}

func max(a, b int) int {
    if a > b {
        return a
    }
    return b
}
```

**Multi-Metric Scaling (Advanced):**

```go
// AdvancedAutoScaler uses multiple metrics with weighted voting
type AdvancedAutoScaler struct {
    *AutoScaler
    rules []ScaleRule
}

type ScaleRule struct {
    Name      string
    Metric    string       // "cpu", "memory", "latency", "queue_depth"
    Direction string       // "up" or "down"
    Threshold float64
    Weight    float64      // Importance: 0.0 to 1.0
}

// Example rules for a web application
func WebAppScaleRules() []ScaleRule {
    return []ScaleRule{
        // Scale UP rules
        {Name: "high-cpu", Metric: "cpu", Direction: "up", Threshold: 70.0, Weight: 0.4},
        {Name: "high-memory", Metric: "memory", Direction: "up", Threshold: 80.0, Weight: 0.3},
        {Name: "high-latency", Metric: "latency_p99_ms", Direction: "up", Threshold: 500, Weight: 0.3},

        // Scale DOWN rules
        {Name: "low-cpu", Metric: "cpu", Direction: "down", Threshold: 30.0, Weight: 0.5},
        {Name: "low-memory", Metric: "memory", Direction: "down", Threshold: 40.0, Weight: 0.3},
        {Name: "low-latency", Metric: "latency_p99_ms", Direction: "down", Threshold: 100, Weight: 0.2},
    }
}

func (a *AdvancedAutoScaler) evaluateRules(ctx context.Context) (string, float64) {
    var upScore, downScore float64

    for _, rule := range a.rules {
        value, err := a.getMetric(ctx, rule.Metric)
        if err != nil {
            continue
        }

        triggered := false
        if rule.Direction == "up" {
            triggered = value > rule.Threshold
        } else {
            triggered = value < rule.Threshold
        }

        if triggered {
            if rule.Direction == "up" {
                upScore += rule.Weight
            } else {
                downScore += rule.Weight
            }
        }
    }

    if upScore > 0.5 && upScore > downScore {
        return "up", upScore
    }
    if downScore > 0.5 && downScore > upScore {
        return "down", downScore
    }
    return "none", 0
}
```

### Cost Comparison

Understanding the economics helps make the right scaling decision.

```
┌─────────────────────────────────────────────────────────────────┐
│                    COST COMPARISON                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Scenario: Handle 10,000 requests/second                        │
│                                                                 │
│  VERTICAL APPROACH:                                             │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ 1x m6i.16xlarge (64 vCPU, 256GB RAM)                  │     │
│  │ Cost: $3.07/hr = $2,212/month                         │     │
│  │                                                       │     │
│  │ Pros:                                                 │     │
│  │ • Simple operation                                    │     │
│  │ • No distributed complexity                           │     │
│  │                                                       │     │
│  │ Cons:                                                 │     │
│  │ • Single point of failure                             │     │
│  │ • Stuck if need more capacity                         │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  HORIZONTAL APPROACH:                                           │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ 16x m6i.xlarge (4 vCPU, 16GB RAM each)                │     │
│  │ Instance cost: 16 × $0.19/hr = $3.04/hr               │     │
│  │ Load balancer: ~$0.03/hr + data charges               │     │
│  │ Total: ~$2,200-2,400/month                            │     │
│  │                                                       │     │
│  │ Pros:                                                 │     │
│  │ • Fault tolerant (lose 1 of 16 = 6% capacity loss)   │     │
│  │ • Can scale to 32, 64, 128... instances              │     │
│  │ • Can auto-scale to save money during low traffic    │     │
│  │                                                       │     │
│  │ Cons:                                                 │     │
│  │ • Requires stateless architecture                     │     │
│  │ • ~10% operational overhead                           │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  HYBRID WITH AUTO-SCALING:                                      │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Min: 4x m6i.xlarge = $0.77/hr                         │     │
│  │ Max: 20x m6i.xlarge = $3.80/hr                        │     │
│  │                                                       │     │
│  │ Assuming 50% avg utilization:                         │     │
│  │ ~10 instances average = $1.90/hr = $1,368/month      │     │
│  │                                                       │     │
│  │ Savings: 40% vs static horizontal                     │     │
│  │ Plus: handles spikes automatically                    │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Cost/Capacity Curves:                                          │
│                                                                 │
│  Cost │         ╱── Vertical (exponential)                     │
│       │       ╱                                                 │
│       │     ╱   ╱── Horizontal (linear)                        │
│       │   ╱   ╱                                                 │
│       │ ╱   ╱   ╱── Horizontal + Auto-scale                    │
│       │╱  ╱   ╱                                                 │
│       ├──────────────────────────────► Capacity                │
│                                                                 │
│  Crossover point depends on:                                    │
│  • Workload type (CPU vs I/O bound)                            │
│  • Traffic variability (steady vs spiky)                       │
│  • Required redundancy                                          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│           COMPLETE SCALING ARCHITECTURE                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│                        ┌─────────────┐                         │
│                        │    CDN      │  ← Horizontal (edge)    │
│                        │  (Static)   │                         │
│                        └──────┬──────┘                         │
│                               │                                 │
│                        ┌──────▼──────┐                         │
│                        │  Global LB  │  ← Horizontal           │
│                        │   (DNS)     │                         │
│                        └──────┬──────┘                         │
│              ┌────────────────┼────────────────┐               │
│              │                │                │               │
│        ┌─────▼─────┐    ┌─────▼─────┐    ┌─────▼─────┐        │
│        │ Region US │    │ Region EU │    │ Region AP │        │
│        └─────┬─────┘    └─────┬─────┘    └─────┬─────┘        │
│              │                │                │               │
│        ┌─────▼─────┐    ┌─────▼─────┐    ┌─────▼─────┐        │
│        │  App LB   │    │  App LB   │    │  App LB   │        │
│        └─────┬─────┘    └─────┬─────┘    └─────┬─────┘        │
│              │                │                │               │
│     ┌────────┼────────┐                                        │
│     │        │        │                                        │
│  ┌──▼──┐ ┌──▼──┐ ┌──▼──┐                                      │
│  │ App │ │ App │ │ App │  ← Horizontal (auto-scaled)          │
│  └──┬──┘ └──┬──┘ └──┬──┘                                      │
│     │       │       │                                          │
│     └───────┼───────┘                                          │
│             │                                                   │
│  ┌──────────┼──────────┐                                       │
│  │          │          │                                       │
│  │  ┌───────▼───────┐  │                                       │
│  │  │    Cache      │  │  ← Horizontal (Redis Cluster)        │
│  │  │  (Redis)      │  │                                       │
│  │  └───────┬───────┘  │                                       │
│  │          │          │                                       │
│  │  ┌───────▼───────┐  │                                       │
│  │  │   Database    │  │  ← Vertical + Read Replicas          │
│  │  │  Primary +    │  │    (then Sharding)                    │
│  │  │  Replicas     │  │                                       │
│  │  └───────────────┘  │                                       │
│  │                      │                                       │
│  │  ┌───────────────┐  │                                       │
│  │  │    Queue      │  │  ← Horizontal (Kafka partitions)     │
│  │  │  (Kafka)      │  │                                       │
│  │  └───────────────┘  │                                       │
│  │                      │                                       │
│  │  ┌───────────────┐  │                                       │
│  │  │   Storage     │  │  ← Horizontal (S3/GCS)               │
│  │  │  (S3)         │  │                                       │
│  │  └───────────────┘  │                                       │
│  │                      │                                       │
│  └──────────────────────┘                                       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Aspect | Vertical | Horizontal |
|--------|----------|------------|
| **Ceiling** | Limited by hardware | Unlimited |
| **Complexity** | Simple | Complex |
| **Fault tolerance** | None | Built-in |
| **Cost curve** | Exponential | Linear |
| **Downtime to scale** | Usually yes | No |
| **Code changes** | None | Stateless required |
| **Latency** | Consistent | May vary |
| **State management** | Simple | Distributed |

**When to prefer vertical:**

- Database before exhausting options
- Single-threaded workloads
- Small/early-stage applications
- When distributed complexity isn't justified

**When to prefer horizontal:**

- Stateless application tier
- Need fault tolerance
- Variable/unpredictable load
- Approaching vertical limits

---

## 📝 Summary

Scaling is about matching capacity to demand efficiently. The key insights:

1. **Design for horizontal, deploy vertical first**: Write stateless code, but start simple.

2. **Scale the bottleneck**: Profile before scaling. Don't scale what isn't constrained.

3. **Different components scale differently**: Web servers horizontal, databases vertical-then-horizontal.

4. **Auto-scaling is essential for horizontal**: Without it, you either over-provision or under-provision.

5. **There's no free lunch**: Horizontal scaling adds complexity. That complexity has costs.

6. **Know your limits before hitting them**: Load test regularly. Plan for 2-3x current peak.

The goal isn't to scale—it's to serve users reliably and cost-effectively. Scaling is the means, not the end.

---

## ❓ Questions to Think About

1. **Your startup has 100 users today but expects 100,000 within a year. Would you design for horizontal scaling from day one, or start vertical and migrate later? What factors influence this decision?**

   *This explores the tension between premature optimization and technical debt. Starting horizontal adds complexity when you're trying to find product-market fit. Starting vertical risks a painful migration later. Consider: team size, funding runway, how certain the growth projection is, and whether the product even survives to need scaling.*

2. **You have a monolithic application with session state stored in memory. What's the migration path to horizontal scaling? What order would you tackle the changes?**

   *This is practical migration planning. Typical order: (1) Externalize sessions to Redis, (2) Move file uploads to S3, (3) Ensure no in-memory caches that can't be shared, (4) Add load balancer, (5) Deploy multiple instances. The tricky part is often database connections—connection pooling becomes important.*

3. **Your auto-scaler adds instances during a traffic spike, but performance doesn't improve. What might be wrong?**

   *Several possibilities: (1) Database is the bottleneck, not app servers, (2) Warm-up time—new instances aren't ready yet, (3) Connection pool exhaustion—DB can't accept more connections, (4) Contention—distributed locks or hot partitions, (5) Shared resource saturation—network, disk I/O. This tests understanding that adding instances doesn't always help.*

4. **Database queries are your bottleneck. You're already on the largest available instance. What's your scaling strategy, and in what order?**

   *Typical progression: (1) Add caching layer (Redis/Memcached) to reduce load, (2) Add read replicas for read scaling, (3) Optimize queries and indexes, (4) Consider query-level sharding (different queries to different replicas), (5) Full sharding for write scaling. Sharding is usually last because it's hardest—try everything else first.*

5. **You're designing auto-scaling rules for an e-commerce site. Black Friday is coming. What's your strategy?**

   *Pure reactive auto-scaling won't work—new instances take minutes to provision, and Black Friday traffic spikes in seconds. Strategy: (1) Pre-scale based on last year's data, (2) Over-provision by 50-100% beyond predicted peak, (3) Set aggressive scale-up (add many instances quickly) and conservative scale-down (remove slowly), (4) Test the full capacity beforehand, (5) Have manual override ready.*

6. **A horizontally scaled service has inconsistent response times—some requests are fast, some are slow. All instances are identically configured. What might cause this?**

   *Several possibilities: (1) Uneven load distribution—one instance handling more traffic, (2) Noisy neighbors—some instances on overloaded hosts, (3) Cache warming—new instances have cold caches, (4) Connection to backends—some instances have slower network paths, (5) GC pauses—some instances hitting garbage collection, (6) Data locality—requests hitting remote shards. This tests distributed systems debugging.*

7. **You've scaled from 2 to 20 instances, but costs increased 15x, not 10x. Where is the extra cost coming from?**

   *Scaling has non-linear costs: (1) Inter-service network traffic increases O(n²), (2) More load balancer bandwidth, (3) Higher observability costs (logs, metrics from 20 instances), (4) More database connections (connection poolers), (5) Increased coordination overhead, (6) Supporting infrastructure (service mesh, tracing). Understanding these hidden costs is important for capacity planning.*

8. **Your team debates whether to use larger instances (fewer, more powerful) or smaller instances (more, less powerful) for the same total vCPU count. 4x16-vCPU vs 16x4-vCPU. What are the tradeoffs?**

   *Fewer large instances: simpler networking, better cache efficiency per instance, less scheduling overhead. More small instances: better fault tolerance (lose 6% vs 25% on instance failure), more granular scaling, often better price-performance at small sizes. The answer depends on workload—memory-intensive favors larger, stateless compute favors smaller.*

9. **Explain why a Redis cache should scale horizontally (clustering) for large datasets, but a PostgreSQL database often stays vertical longer.**

   *Redis: Key-value operations are partitionable—each key is independent. Cluster shards by key, no cross-partition coordination. PostgreSQL: Relational queries often need JOINs across tables. Sharding breaks JOINs. Foreign keys span shards. Transactions need coordination. The relational model makes horizontal scaling fundamentally harder. This is why many systems use vertical PostgreSQL with horizontal Redis.*

10. **An auto-scaler is adding instances but then immediately removing them in a cycle (thrashing). What's happening and how do you fix it?**

    *Thrashing occurs when scale-up immediately reduces load below scale-down threshold, then scale-down increases load above scale-up threshold. Fixes: (1) Add cooldown periods between scaling actions, (2) Create a gap between up/down thresholds (scale up at 70%, down at 30%, not 50%/50%), (3) Require sustained metric values (average over 5 minutes, not instant), (4) Scale in larger steps (add 3 instances, not 1). This tests understanding auto-scaling feedback loops.*

---

**Next Module: [Module 14 - Load Balancing](/output/blogs/distributed-systems-course/14-load-balancing.md)**

**Previous Module: [Module 12 - Conflict Resolution](/output/blogs/distributed-systems-course/12-conflict-resolution.md)**
