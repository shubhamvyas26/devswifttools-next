---
title: "Part 29: Clustering and Load Balancing"
description: "Utilize all CPU cores with clustering, PM2 process management, load balancing strategies, and horizontal scaling patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "clustering", "load-balancing", "pm2", "scaling", "performance"]
difficulty: "Advanced"
readtime: "28"
---

# Part 29: Clustering and Load Balancing

Node.js runs on a single thread by default, but clustering allows you to utilize all CPU cores for better performance. This module covers the cluster module, load balancing strategies, and horizontal scaling patterns.

## Table of Contents
1. Clustering Fundamentals
2. Node.js Cluster Module
3. Process Management with PM2
4. Load Balancing Strategies
5. Sticky Sessions
6. Inter-Process Communication
7. Graceful Shutdown
8. Health Checks and Auto-Restart
9. Horizontal Scaling
10. Best Practices

## 1. Clustering Fundamentals

### Clustering Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Clustering Architecture                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│                    ┌─────────────────┐                         │
│                    │  Load Balancer  │                         │
│                    │   (Nginx/HAProxy)│                         │
│                    └────────┬────────┘                         │
│                             │                                   │
│            ┌────────────────┼────────────────┐                 │
│            │                │                │                 │
│            v                v                v                 │
│     ┌──────────┐     ┌──────────┐     ┌──────────┐            │
│     │  Master  │     │  Master  │     │  Master  │            │
│     │ Process  │     │ Process  │     │ Process  │            │
│     └────┬─────┘     └────┬─────┘     └────┬─────┘            │
│          │                │                │                   │
│     ┌────┴────┐      ┌────┴────┐      ┌────┴────┐             │
│     │Workers  │      │Workers  │      │Workers  │             │
│     │ 1,2,3,4 │      │ 1,2,3,4 │      │ 1,2,3,4 │             │
│     └─────────┘      └─────────┘      └─────────┘             │
│                                                                 │
│      Server 1          Server 2          Server 3              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

Worker Distribution:

┌─────────────────────────────────────────────────────────────────┐
│                      Master Process                             │
├─────────────────────────────────────────────────────────────────┤
│  - Manages worker processes                                     │
│  - Distributes connections                                      │
│  - Handles worker crashes                                       │
│  - Coordinates graceful shutdown                                │
└─────────────────────────────────────────────────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         v                    v                    v
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│   Worker 1      │  │   Worker 2      │  │   Worker N      │
│   (CPU Core 1)  │  │   (CPU Core 2)  │  │   (CPU Core N)  │
│                 │  │                 │  │                 │
│ - Handle HTTP   │  │ - Handle HTTP   │  │ - Handle HTTP   │
│ - Process Jobs  │  │ - Process Jobs  │  │ - Process Jobs  │
│ - Independent   │  │ - Independent   │  │ - Independent   │
│   Memory Space  │  │   Memory Space  │  │   Memory Space  │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

### Basic Cluster Setup

```javascript
// src/cluster.js
const cluster = require('cluster');
const os = require('os');

const numCPUs = os.cpus().length;

if (cluster.isPrimary) {
  console.log(`Primary ${process.pid} is running`);
  console.log(`Forking ${numCPUs} workers...`);

  // Fork workers
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  // Handle worker exit
  cluster.on('exit', (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} died (${signal || code})`);
    console.log('Forking a new worker...');
    cluster.fork();
  });

  // Handle worker online
  cluster.on('online', (worker) => {
    console.log(`Worker ${worker.process.pid} is online`);
  });
} else {
  // Workers share the TCP connection
  require('./app').listen(3000, () => {
    console.log(`Worker ${process.pid} started`);
  });
}
```

## 2. Node.js Cluster Module

### Advanced Cluster Implementation

```javascript
// src/clusterManager.js
const cluster = require('cluster');
const os = require('os');
const EventEmitter = require('events');

class ClusterManager extends EventEmitter {
  constructor(options = {}) {
    super();
    this.options = {
      workers: options.workers || os.cpus().length,
      restartDelay: options.restartDelay || 1000,
      maxRestarts: options.maxRestarts || 10,
      restartWindow: options.restartWindow || 60000,
      ...options,
    };

    this.workers = new Map();
    this.restartCounts = new Map();
    this.isShuttingDown = false;
  }

  // Start cluster
  start(workerScript) {
    if (!cluster.isPrimary) {
      throw new Error('ClusterManager must be started in primary process');
    }

    console.log(`Primary ${process.pid} starting cluster...`);

    // Setup cluster settings
    cluster.setupPrimary({
      exec: workerScript,
      silent: false,
    });

    // Fork initial workers
    for (let i = 0; i < this.options.workers; i++) {
      this.forkWorker();
    }

    // Setup event handlers
    this.setupEventHandlers();

    // Setup signal handlers
    this.setupSignalHandlers();

    return this;
  }

  // Fork a new worker
  forkWorker(env = {}) {
    if (this.isShuttingDown) return null;

    const worker = cluster.fork(env);
    const workerId = worker.id;

    this.workers.set(workerId, {
      worker,
      startedAt: Date.now(),
      requestCount: 0,
    });

    console.log(`Worker ${worker.process.pid} (ID: ${workerId}) forked`);
    this.emit('fork', worker);

    return worker;
  }

  // Setup event handlers
  setupEventHandlers() {
    cluster.on('online', (worker) => {
      console.log(`Worker ${worker.process.pid} is online`);
      this.emit('online', worker);
    });

    cluster.on('listening', (worker, address) => {
      console.log(`Worker ${worker.process.pid} listening on ${address.port}`);
      this.emit('listening', worker, address);
    });

    cluster.on('disconnect', (worker) => {
      console.log(`Worker ${worker.process.pid} disconnected`);
      this.emit('disconnect', worker);
    });

    cluster.on('exit', (worker, code, signal) => {
      this.handleWorkerExit(worker, code, signal);
    });

    cluster.on('message', (worker, message) => {
      this.handleWorkerMessage(worker, message);
    });
  }

  // Handle worker exit
  handleWorkerExit(worker, code, signal) {
    const workerId = worker.id;
    this.workers.delete(workerId);

    console.log(`Worker ${worker.process.pid} exited (code: ${code}, signal: ${signal})`);
    this.emit('exit', worker, code, signal);

    if (this.isShuttingDown) return;

    // Check restart limit
    if (this.shouldRestart(workerId)) {
      setTimeout(() => {
        this.forkWorker();
      }, this.options.restartDelay);
    } else {
      console.error(`Worker ${workerId} exceeded restart limit`);
      this.emit('restartLimitExceeded', workerId);
    }
  }

  // Check if worker should be restarted
  shouldRestart(workerId) {
    const now = Date.now();
    const counts = this.restartCounts.get(workerId) || [];

    // Remove old restart records
    const recentRestarts = counts.filter(
      (time) => now - time < this.options.restartWindow
    );

    if (recentRestarts.length >= this.options.maxRestarts) {
      return false;
    }

    recentRestarts.push(now);
    this.restartCounts.set(workerId, recentRestarts);

    return true;
  }

  // Handle messages from workers
  handleWorkerMessage(worker, message) {
    if (message.type === 'ready') {
      this.emit('workerReady', worker);
    } else if (message.type === 'metrics') {
      this.emit('metrics', worker, message.data);
    } else {
      this.emit('message', worker, message);
    }
  }

  // Setup signal handlers
  setupSignalHandlers() {
    process.on('SIGTERM', () => this.shutdown('SIGTERM'));
    process.on('SIGINT', () => this.shutdown('SIGINT'));

    process.on('SIGUSR2', () => this.reload());
  }

  // Graceful shutdown
  async shutdown(signal) {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    console.log(`Received ${signal}, starting graceful shutdown...`);
    this.emit('shutdown', signal);

    const shutdownPromises = [];

    for (const [id, { worker }] of this.workers) {
      shutdownPromises.push(this.shutdownWorker(worker));
    }

    // Wait for all workers to shutdown
    await Promise.all(shutdownPromises);

    console.log('All workers shut down');
    process.exit(0);
  }

  // Shutdown single worker
  shutdownWorker(worker, timeout = 30000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        console.log(`Worker ${worker.process.pid} did not exit gracefully, killing...`);
        worker.kill('SIGKILL');
        resolve();
      }, timeout);

      worker.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });

      // Send shutdown signal
      worker.send({ type: 'shutdown' });
      worker.disconnect();
    });
  }

  // Rolling restart (zero-downtime reload)
  async reload() {
    console.log('Starting rolling restart...');
    this.emit('reload');

    const workerIds = [...this.workers.keys()];

    for (const workerId of workerIds) {
      const { worker } = this.workers.get(workerId);

      // Fork new worker first
      const newWorker = this.forkWorker();

      // Wait for new worker to be ready
      await new Promise((resolve) => {
        newWorker.once('listening', resolve);
        setTimeout(resolve, 10000); // Timeout after 10s
      });

      // Shutdown old worker
      await this.shutdownWorker(worker);

      console.log(`Replaced worker ${worker.process.pid} with ${newWorker.process.pid}`);
    }

    console.log('Rolling restart complete');
    this.emit('reloadComplete');
  }

  // Get cluster status
  getStatus() {
    const workers = [];

    for (const [id, data] of this.workers) {
      workers.push({
        id,
        pid: data.worker.process.pid,
        startedAt: data.startedAt,
        uptime: Date.now() - data.startedAt,
        isConnected: data.worker.isConnected(),
        isDead: data.worker.isDead(),
      });
    }

    return {
      primary: {
        pid: process.pid,
        uptime: process.uptime(),
      },
      workers,
      totalWorkers: this.workers.size,
      isShuttingDown: this.isShuttingDown,
    };
  }

  // Send message to all workers
  broadcast(message) {
    for (const [id, { worker }] of this.workers) {
      if (worker.isConnected()) {
        worker.send(message);
      }
    }
  }

  // Send message to specific worker
  sendToWorker(workerId, message) {
    const workerData = this.workers.get(workerId);
    if (workerData && workerData.worker.isConnected()) {
      workerData.worker.send(message);
      return true;
    }
    return false;
  }
}

module.exports = ClusterManager;
```

### Worker Implementation

```javascript
// src/worker.js
const http = require('http');
const app = require('./app');

class Worker {
  constructor() {
    this.server = null;
    this.isShuttingDown = false;
    this.connections = new Set();
  }

  start(port = 3000) {
    this.server = http.createServer(app);

    // Track connections
    this.server.on('connection', (socket) => {
      this.connections.add(socket);
      socket.on('close', () => this.connections.delete(socket));
    });

    this.server.listen(port, () => {
      console.log(`Worker ${process.pid} listening on port ${port}`);

      // Notify master that worker is ready
      if (process.send) {
        process.send({ type: 'ready' });
      }
    });

    // Handle messages from master
    process.on('message', (message) => {
      this.handleMessage(message);
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('Uncaught exception:', error);
      this.shutdown(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled rejection:', reason);
    });

    return this;
  }

  handleMessage(message) {
    if (message.type === 'shutdown') {
      this.shutdown();
    } else if (message.type === 'ping') {
      process.send({ type: 'pong', pid: process.pid });
    }
  }

  async shutdown(exitCode = 0) {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    console.log(`Worker ${process.pid} shutting down...`);

    // Stop accepting new connections
    this.server.close(() => {
      console.log(`Worker ${process.pid} closed`);
      process.exit(exitCode);
    });

    // Close existing connections gracefully
    for (const socket of this.connections) {
      socket.end();
    }

    // Force exit after timeout
    setTimeout(() => {
      console.log(`Worker ${process.pid} forcing exit`);
      process.exit(exitCode);
    }, 30000);
  }

  // Send metrics to master
  sendMetrics(metrics) {
    if (process.send) {
      process.send({ type: 'metrics', data: metrics });
    }
  }
}

// Start worker
const worker = new Worker();
worker.start(process.env.PORT || 3000);

module.exports = Worker;
```

## 3. Process Management with PM2

### PM2 Configuration

```javascript
// ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'api-server',
      script: './src/index.js',
      instances: 'max', // Use all CPU cores
      exec_mode: 'cluster',
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      // Logging
      log_file: './logs/combined.log',
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      // Restart configuration
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: '10s',
      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000,
      // Health monitoring
      health_check_interval: 30000,
      health_check_grace_period: 5000,
    },
    {
      name: 'worker',
      script: './src/worker.js',
      instances: 2,
      exec_mode: 'cluster',
      watch: false,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],

  deploy: {
    production: {
      user: 'deploy',
      host: ['server1.example.com', 'server2.example.com'],
      ref: 'origin/main',
      repo: 'git@github.com:user/repo.git',
      path: '/var/www/app',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env production',
      'pre-setup': '',
    },
  },
};
```

### PM2 with Graceful Shutdown

```javascript
// src/index.js with PM2 support
const app = require('./app');
const http = require('http');

const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// Track connections for graceful shutdown
const connections = new Set();

server.on('connection', (socket) => {
  connections.add(socket);
  socket.on('close', () => connections.delete(socket));
});

server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);

  // Tell PM2 that the app is ready
  if (process.send) {
    process.send('ready');
  }
});

// Graceful shutdown handler
process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

async function gracefulShutdown(signal) {
  console.log(`Received ${signal}, starting graceful shutdown...`);

  // Stop accepting new connections
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });

  // Close existing connections
  for (const socket of connections) {
    socket.end();
  }

  // Set timeout for forced shutdown
  setTimeout(() => {
    console.error('Forcing shutdown...');
    process.exit(1);
  }, 30000);
}
```

## 4. Load Balancing Strategies

### Round Robin Load Balancer

```javascript
// src/loadBalancer/roundRobin.js
const http = require('http');
const httpProxy = require('http-proxy');

class RoundRobinLoadBalancer {
  constructor(targets) {
    this.targets = targets;
    this.currentIndex = 0;
    this.proxy = httpProxy.createProxyServer({});
    this.healthStatus = new Map();

    // Initialize health status
    targets.forEach((target) => {
      this.healthStatus.set(target, true);
    });

    // Handle proxy errors
    this.proxy.on('error', (err, req, res) => {
      console.error('Proxy error:', err);
      res.writeHead(502);
      res.end('Bad Gateway');
    });
  }

  getNextTarget() {
    const healthyTargets = this.targets.filter((t) =>
      this.healthStatus.get(t)
    );

    if (healthyTargets.length === 0) {
      throw new Error('No healthy targets available');
    }

    const target = healthyTargets[this.currentIndex % healthyTargets.length];
    this.currentIndex = (this.currentIndex + 1) % healthyTargets.length;

    return target;
  }

  createServer() {
    return http.createServer((req, res) => {
      try {
        const target = this.getNextTarget();
        console.log(`Proxying to ${target}`);
        this.proxy.web(req, res, { target });
      } catch (error) {
        res.writeHead(503);
        res.end('Service Unavailable');
      }
    });
  }

  setTargetHealth(target, isHealthy) {
    this.healthStatus.set(target, isHealthy);
  }

  startHealthChecks(interval = 10000) {
    setInterval(async () => {
      for (const target of this.targets) {
        try {
          const response = await fetch(`${target}/health`);
          this.setTargetHealth(target, response.ok);
        } catch {
          this.setTargetHealth(target, false);
        }
      }
    }, interval);
  }
}

module.exports = RoundRobinLoadBalancer;
```

### Weighted Load Balancer

```javascript
// src/loadBalancer/weighted.js
class WeightedLoadBalancer {
  constructor(targets) {
    // targets: [{ url: 'http://...', weight: 3 }, ...]
    this.targets = targets;
    this.weights = [];
    this.totalWeight = 0;

    this.calculateWeights();
  }

  calculateWeights() {
    this.weights = [];
    this.totalWeight = 0;

    for (const target of this.targets) {
      this.totalWeight += target.weight;
      this.weights.push({
        ...target,
        cumulativeWeight: this.totalWeight,
      });
    }
  }

  getNextTarget() {
    const random = Math.random() * this.totalWeight;

    for (const weighted of this.weights) {
      if (random < weighted.cumulativeWeight) {
        return weighted.url;
      }
    }

    return this.weights[this.weights.length - 1].url;
  }

  adjustWeight(url, newWeight) {
    const target = this.targets.find((t) => t.url === url);
    if (target) {
      target.weight = newWeight;
      this.calculateWeights();
    }
  }
}

module.exports = WeightedLoadBalancer;
```

### Least Connections Load Balancer

```javascript
// src/loadBalancer/leastConnections.js
class LeastConnectionsLoadBalancer {
  constructor(targets) {
    this.targets = targets.map((url) => ({
      url,
      connections: 0,
      healthy: true,
    }));
  }

  getNextTarget() {
    const healthyTargets = this.targets.filter((t) => t.healthy);

    if (healthyTargets.length === 0) {
      throw new Error('No healthy targets');
    }

    // Sort by connections and get the one with least
    healthyTargets.sort((a, b) => a.connections - b.connections);
    return healthyTargets[0];
  }

  incrementConnections(url) {
    const target = this.targets.find((t) => t.url === url);
    if (target) {
      target.connections++;
    }
  }

  decrementConnections(url) {
    const target = this.targets.find((t) => t.url === url);
    if (target && target.connections > 0) {
      target.connections--;
    }
  }

  setHealth(url, healthy) {
    const target = this.targets.find((t) => t.url === url);
    if (target) {
      target.healthy = healthy;
    }
  }

  getStats() {
    return this.targets.map((t) => ({
      url: t.url,
      connections: t.connections,
      healthy: t.healthy,
    }));
  }
}

module.exports = LeastConnectionsLoadBalancer;
```

## 5. Sticky Sessions

### Sticky Session Implementation

```javascript
// src/loadBalancer/stickySessions.js
const crypto = require('crypto');

class StickySessionLoadBalancer {
  constructor(targets, options = {}) {
    this.targets = targets;
    this.sessionMap = new Map();
    this.cookieName = options.cookieName || 'SERVERID';
    this.ttl = options.ttl || 3600000; // 1 hour
  }

  // Generate session ID
  generateSessionId() {
    return crypto.randomBytes(16).toString('hex');
  }

  // Get or create session
  getOrCreateSession(req) {
    const cookies = this.parseCookies(req);
    let sessionId = cookies[this.cookieName];

    if (!sessionId || !this.sessionMap.has(sessionId)) {
      sessionId = this.generateSessionId();
      const target = this.selectTarget();
      this.sessionMap.set(sessionId, {
        target,
        createdAt: Date.now(),
      });
    }

    return sessionId;
  }

  // Get target for session
  getTarget(sessionId) {
    const session = this.sessionMap.get(sessionId);

    if (!session) {
      return this.selectTarget();
    }

    // Check TTL
    if (Date.now() - session.createdAt > this.ttl) {
      this.sessionMap.delete(sessionId);
      return this.selectTarget();
    }

    return session.target;
  }

  // Select target (round-robin for new sessions)
  selectTarget() {
    const index = this.sessionMap.size % this.targets.length;
    return this.targets[index];
  }

  // Parse cookies from request
  parseCookies(req) {
    const cookies = {};
    const cookieHeader = req.headers.cookie;

    if (cookieHeader) {
      cookieHeader.split(';').forEach((cookie) => {
        const [name, value] = cookie.trim().split('=');
        cookies[name] = value;
      });
    }

    return cookies;
  }

  // Set session cookie in response
  setSessionCookie(res, sessionId) {
    res.setHeader(
      'Set-Cookie',
      `${this.cookieName}=${sessionId}; Path=/; HttpOnly`
    );
  }

  // Clean up expired sessions
  cleanup() {
    const now = Date.now();
    for (const [sessionId, session] of this.sessionMap) {
      if (now - session.createdAt > this.ttl) {
        this.sessionMap.delete(sessionId);
      }
    }
  }

  // Start cleanup interval
  startCleanup(interval = 60000) {
    setInterval(() => this.cleanup(), interval);
  }
}

module.exports = StickySessionLoadBalancer;
```

### IP Hash Load Balancer

```javascript
// src/loadBalancer/ipHash.js
const crypto = require('crypto');

class IPHashLoadBalancer {
  constructor(targets) {
    this.targets = targets;
  }

  // Get client IP
  getClientIP(req) {
    return (
      req.headers['x-forwarded-for']?.split(',')[0] ||
      req.headers['x-real-ip'] ||
      req.socket.remoteAddress
    );
  }

  // Hash IP to target index
  hashIP(ip) {
    const hash = crypto.createHash('md5').update(ip).digest('hex');
    const hashValue = parseInt(hash.substring(0, 8), 16);
    return hashValue % this.targets.length;
  }

  // Get target for request
  getTarget(req) {
    const ip = this.getClientIP(req);
    const index = this.hashIP(ip);
    return this.targets[index];
  }

  // Consistent hashing for better distribution
  consistentHash(ip, virtualNodes = 150) {
    const ring = new Map();

    // Create virtual nodes for each target
    for (const target of this.targets) {
      for (let i = 0; i < virtualNodes; i++) {
        const key = `${target}-${i}`;
        const hash = crypto.createHash('md5').update(key).digest('hex');
        ring.set(hash, target);
      }
    }

    // Hash the IP
    const ipHash = crypto.createHash('md5').update(ip).digest('hex');

    // Find the closest node
    const sortedKeys = [...ring.keys()].sort();
    for (const key of sortedKeys) {
      if (key >= ipHash) {
        return ring.get(key);
      }
    }

    return ring.get(sortedKeys[0]);
  }
}

module.exports = IPHashLoadBalancer;
```

## 6. Inter-Process Communication

### IPC Manager

```javascript
// src/ipc/ipcManager.js
const cluster = require('cluster');
const EventEmitter = require('events');

class IPCManager extends EventEmitter {
  constructor() {
    super();
    this.handlers = new Map();
    this.pendingRequests = new Map();
    this.requestId = 0;

    this.setupMessageHandler();
  }

  setupMessageHandler() {
    if (cluster.isPrimary) {
      // Handle messages from workers
      cluster.on('message', (worker, message) => {
        this.handleMessage(worker, message);
      });
    } else {
      // Handle messages from primary
      process.on('message', (message) => {
        this.handleMessage(null, message);
      });
    }
  }

  handleMessage(worker, message) {
    if (message.type === 'response') {
      // Handle response to a request
      const pending = this.pendingRequests.get(message.requestId);
      if (pending) {
        this.pendingRequests.delete(message.requestId);
        if (message.error) {
          pending.reject(new Error(message.error));
        } else {
          pending.resolve(message.data);
        }
      }
    } else if (message.type === 'request') {
      // Handle incoming request
      this.handleRequest(worker, message);
    } else {
      // Handle regular message
      this.emit('message', { worker, message });
      this.emit(message.type, { worker, data: message.data });
    }
  }

  async handleRequest(worker, message) {
    const handler = this.handlers.get(message.action);

    try {
      const result = handler ? await handler(message.data, worker) : null;
      this.sendResponse(worker, message.requestId, result);
    } catch (error) {
      this.sendResponse(worker, message.requestId, null, error.message);
    }
  }

  sendResponse(worker, requestId, data, error = null) {
    const response = {
      type: 'response',
      requestId,
      data,
      error,
    };

    if (worker) {
      worker.send(response);
    } else {
      process.send(response);
    }
  }

  // Send message to specific worker
  sendToWorker(workerId, type, data) {
    if (!cluster.isPrimary) {
      throw new Error('sendToWorker can only be called from primary');
    }

    const worker = cluster.workers[workerId];
    if (worker) {
      worker.send({ type, data });
    }
  }

  // Broadcast to all workers
  broadcast(type, data) {
    if (!cluster.isPrimary) {
      throw new Error('broadcast can only be called from primary');
    }

    for (const id in cluster.workers) {
      cluster.workers[id].send({ type, data });
    }
  }

  // Send to primary
  sendToPrimary(type, data) {
    if (cluster.isPrimary) {
      throw new Error('sendToPrimary can only be called from worker');
    }

    process.send({ type, data });
  }

  // Request-response pattern
  async request(target, action, data, timeout = 5000) {
    const requestId = ++this.requestId;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new Error('Request timeout'));
      }, timeout);

      this.pendingRequests.set(requestId, {
        resolve: (result) => {
          clearTimeout(timer);
          resolve(result);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });

      const message = {
        type: 'request',
        requestId,
        action,
        data,
      };

      if (cluster.isPrimary) {
        const worker = cluster.workers[target];
        if (worker) {
          worker.send(message);
        } else {
          clearTimeout(timer);
          reject(new Error('Worker not found'));
        }
      } else {
        process.send(message);
      }
    });
  }

  // Register request handler
  handle(action, handler) {
    this.handlers.set(action, handler);
  }
}

module.exports = new IPCManager();
```

### Shared State Manager

```javascript
// src/ipc/sharedState.js
const cluster = require('cluster');
const ipc = require('./ipcManager');

class SharedStateManager {
  constructor() {
    this.state = new Map();

    if (cluster.isPrimary) {
      this.setupPrimaryHandlers();
    }
  }

  setupPrimaryHandlers() {
    ipc.handle('state:get', async (key) => {
      return this.state.get(key);
    });

    ipc.handle('state:set', async ({ key, value }) => {
      this.state.set(key, value);
      // Broadcast update to all workers
      ipc.broadcast('state:update', { key, value });
      return true;
    });

    ipc.handle('state:delete', async (key) => {
      this.state.delete(key);
      ipc.broadcast('state:delete', key);
      return true;
    });

    ipc.handle('state:getAll', async () => {
      return Object.fromEntries(this.state);
    });
  }

  // Get value (worker side)
  async get(key) {
    if (cluster.isPrimary) {
      return this.state.get(key);
    }
    return ipc.request(null, 'state:get', key);
  }

  // Set value (worker side)
  async set(key, value) {
    if (cluster.isPrimary) {
      this.state.set(key, value);
      ipc.broadcast('state:update', { key, value });
      return true;
    }
    return ipc.request(null, 'state:set', { key, value });
  }

  // Delete value
  async delete(key) {
    if (cluster.isPrimary) {
      this.state.delete(key);
      ipc.broadcast('state:delete', key);
      return true;
    }
    return ipc.request(null, 'state:delete', key);
  }

  // Get all state
  async getAll() {
    if (cluster.isPrimary) {
      return Object.fromEntries(this.state);
    }
    return ipc.request(null, 'state:getAll', null);
  }
}

module.exports = new SharedStateManager();
```

## 7. Graceful Shutdown

### Shutdown Manager

```javascript
// src/cluster/shutdownManager.js
const cluster = require('cluster');

class ShutdownManager {
  constructor(options = {}) {
    this.timeout = options.timeout || 30000;
    this.isShuttingDown = false;
    this.shutdownCallbacks = [];
  }

  // Register shutdown callback
  onShutdown(callback) {
    this.shutdownCallbacks.push(callback);
  }

  // Initialize shutdown handling
  init(server) {
    this.server = server;
    this.connections = new Set();

    // Track connections
    server.on('connection', (socket) => {
      this.connections.add(socket);
      socket.on('close', () => this.connections.delete(socket));
    });

    // Handle signals
    process.on('SIGTERM', () => this.shutdown('SIGTERM'));
    process.on('SIGINT', () => this.shutdown('SIGINT'));

    // Handle messages from primary
    process.on('message', (msg) => {
      if (msg.type === 'shutdown') {
        this.shutdown('IPC');
      }
    });
  }

  async shutdown(signal) {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    console.log(`Worker ${process.pid} starting shutdown (${signal})`);

    // Execute shutdown callbacks
    for (const callback of this.shutdownCallbacks) {
      try {
        await callback();
      } catch (error) {
        console.error('Shutdown callback error:', error);
      }
    }

    // Stop accepting new connections
    this.server.close(() => {
      console.log(`Worker ${process.pid} server closed`);
    });

    // Close existing connections gracefully
    for (const socket of this.connections) {
      socket.end();
    }

    // Wait for connections to close or timeout
    const shutdownComplete = new Promise((resolve) => {
      const checkConnections = () => {
        if (this.connections.size === 0) {
          resolve();
        } else {
          setTimeout(checkConnections, 100);
        }
      };
      checkConnections();
    });

    const timeoutPromise = new Promise((resolve) => {
      setTimeout(() => {
        console.log(`Worker ${process.pid} shutdown timeout, forcing...`);
        // Force close remaining connections
        for (const socket of this.connections) {
          socket.destroy();
        }
        resolve();
      }, this.timeout);
    });

    await Promise.race([shutdownComplete, timeoutPromise]);

    console.log(`Worker ${process.pid} shutdown complete`);
    process.exit(0);
  }
}

module.exports = ShutdownManager;
```

## 8. Health Checks and Auto-Restart

### Health Monitor

```javascript
// src/cluster/healthMonitor.js
const cluster = require('cluster');

class HealthMonitor {
  constructor(options = {}) {
    this.checkInterval = options.checkInterval || 30000;
    this.timeout = options.timeout || 5000;
    this.unhealthyThreshold = options.unhealthyThreshold || 3;
    this.healthCounts = new Map();
  }

  start() {
    if (!cluster.isPrimary) {
      throw new Error('HealthMonitor must run in primary process');
    }

    setInterval(() => this.checkAllWorkers(), this.checkInterval);
  }

  async checkAllWorkers() {
    for (const id in cluster.workers) {
      await this.checkWorker(cluster.workers[id]);
    }
  }

  async checkWorker(worker) {
    try {
      const isHealthy = await this.pingWorker(worker);

      if (isHealthy) {
        this.healthCounts.set(worker.id, 0);
      } else {
        this.incrementUnhealthy(worker);
      }
    } catch (error) {
      console.error(`Health check failed for worker ${worker.id}:`, error);
      this.incrementUnhealthy(worker);
    }
  }

  pingWorker(worker) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        resolve(false);
      }, this.timeout);

      const handler = (message) => {
        if (message.type === 'pong') {
          clearTimeout(timer);
          worker.removeListener('message', handler);
          resolve(true);
        }
      };

      worker.on('message', handler);
      worker.send({ type: 'ping' });
    });
  }

  incrementUnhealthy(worker) {
    const count = (this.healthCounts.get(worker.id) || 0) + 1;
    this.healthCounts.set(worker.id, count);

    if (count >= this.unhealthyThreshold) {
      console.log(`Worker ${worker.id} unhealthy, restarting...`);
      this.restartWorker(worker);
    }
  }

  restartWorker(worker) {
    this.healthCounts.delete(worker.id);
    worker.kill();
  }
}

module.exports = HealthMonitor;
```

## 9. Horizontal Scaling

### Nginx Configuration for Horizontal Scaling

```nginx
# /etc/nginx/nginx.conf
upstream nodejs_cluster {
    least_conn;

    server 10.0.0.1:3000 weight=5;
    server 10.0.0.2:3000 weight=5;
    server 10.0.0.3:3000 weight=5;

    # Health checks
    keepalive 32;
}

server {
    listen 80;
    server_name example.com;

    location / {
        proxy_pass http://nodejs_cluster;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    location /health {
        proxy_pass http://nodejs_cluster/health;
        proxy_connect_timeout 5s;
        proxy_read_timeout 5s;
    }
}
```

## 10. Best Practices

### Complete Cluster Setup

```javascript
// src/index.js
const cluster = require('cluster');
const ClusterManager = require('./cluster/clusterManager');
const HealthMonitor = require('./cluster/healthMonitor');

if (cluster.isPrimary) {
  const manager = new ClusterManager({
    workers: parseInt(process.env.WORKERS) || require('os').cpus().length,
    maxRestarts: 10,
    restartDelay: 1000,
  });

  const healthMonitor = new HealthMonitor({
    checkInterval: 30000,
    unhealthyThreshold: 3,
  });

  manager.start('./src/worker.js');
  healthMonitor.start();

  // Handle cluster events
  manager.on('exit', (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} exited`);
  });

  manager.on('reloadComplete', () => {
    console.log('All workers reloaded');
  });

  // Status endpoint for monitoring
  const statusServer = require('http').createServer((req, res) => {
    if (req.url === '/cluster/status') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(manager.getStatus()));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  statusServer.listen(3001);
} else {
  require('./worker');
}
```

## Questions to Consider

1. How would you implement zero-downtime deployments with clustering?
2. What strategies would you use for sharing state across workers?
3. How would you handle WebSocket connections with clustering?
4. What approaches would you use for distributed rate limiting?
5. How would you implement worker-specific configurations?
6. What strategies would you use for debugging clustered applications?
7. How would you handle database connection pooling with clusters?
8. What approaches would you use for load testing clustered applications?
