---
title: "Part 28: Performance Profiling and Optimization"
description: "Master profiling techniques, memory leak detection, CPU profiling, APM tools, and optimization strategies for production Node.js"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "performance", "profiling", "memory", "optimization", "apm"]
difficulty: "Advanced"
readtime: "32"
---

# Part 28: Performance Profiling and Optimization

Performance is crucial for production applications. This module covers profiling techniques, identifying bottlenecks, memory management, and optimization strategies for Node.js applications.

## Table of Contents
1. Performance Fundamentals
2. Profiling with Built-in Tools
3. Memory Profiling and Leak Detection
4. CPU Profiling
5. Application Performance Monitoring
6. Code Optimization Techniques
7. Database Query Optimization
8. Caching Strategies
9. Network Optimization
10. Best Practices

## 1. Performance Fundamentals

### Performance Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                 Performance Optimization Areas                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Application Layer                     │   │
│  │  - Algorithm efficiency                                  │   │
│  │  - Memory management                                     │   │
│  │  - Async patterns                                        │   │
│  └─────────────────────────────────────────────────────────┘   │
│                           │                                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    I/O Layer                             │   │
│  │  - Database queries                                      │   │
│  │  - File operations                                       │   │
│  │  - Network requests                                      │   │
│  └─────────────────────────────────────────────────────────┘   │
│                           │                                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    System Layer                          │   │
│  │  - Event loop utilization                                │   │
│  │  - Thread pool usage                                     │   │
│  │  - Memory allocation                                     │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

Key Metrics:

┌──────────────────────┬─────────────────────────────────────────┐
│ Metric               │ Description                              │
├──────────────────────┼─────────────────────────────────────────┤
│ Response Time        │ Time to complete a request               │
│ Throughput           │ Requests per second                      │
│ CPU Usage            │ Processor utilization                    │
│ Memory Usage         │ Heap and RSS memory                      │
│ Event Loop Lag       │ Delay in event loop execution            │
│ GC Frequency         │ Garbage collection cycles                │
└──────────────────────┴─────────────────────────────────────────┘
```

### Performance Monitoring Setup

```javascript
// src/utils/performanceMonitor.js
const v8 = require('v8');
const os = require('os');

class PerformanceMonitor {
  constructor() {
    this.metrics = {
      requests: 0,
      errors: 0,
      responseTimes: [],
      startTime: Date.now(),
    };
  }

  // Get current metrics snapshot
  getSnapshot() {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    const heapStats = v8.getHeapStatistics();

    return {
      timestamp: Date.now(),
      uptime: process.uptime(),

      // Memory metrics
      memory: {
        rss: memUsage.rss,
        heapTotal: memUsage.heapTotal,
        heapUsed: memUsage.heapUsed,
        external: memUsage.external,
        arrayBuffers: memUsage.arrayBuffers,
      },

      // Heap statistics
      heap: {
        totalHeapSize: heapStats.total_heap_size,
        usedHeapSize: heapStats.used_heap_size,
        heapSizeLimit: heapStats.heap_size_limit,
        mallocedMemory: heapStats.malloced_memory,
        peakMallocedMemory: heapStats.peak_malloced_memory,
      },

      // CPU metrics
      cpu: {
        user: cpuUsage.user,
        system: cpuUsage.system,
      },

      // System metrics
      system: {
        loadAverage: os.loadavg(),
        freeMemory: os.freemem(),
        totalMemory: os.totalmem(),
        cpuCount: os.cpus().length,
      },

      // Application metrics
      application: {
        requests: this.metrics.requests,
        errors: this.metrics.errors,
        avgResponseTime: this.calculateAvgResponseTime(),
      },
    };
  }

  // Record request
  recordRequest(responseTime, isError = false) {
    this.metrics.requests++;
    if (isError) this.metrics.errors++;
    this.metrics.responseTimes.push(responseTime);

    // Keep only last 1000 response times
    if (this.metrics.responseTimes.length > 1000) {
      this.metrics.responseTimes.shift();
    }
  }

  // Calculate average response time
  calculateAvgResponseTime() {
    const times = this.metrics.responseTimes;
    if (times.length === 0) return 0;
    return times.reduce((a, b) => a + b, 0) / times.length;
  }

  // Calculate percentile
  getPercentile(percentile) {
    const sorted = [...this.metrics.responseTimes].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index] || 0;
  }

  // Get response time statistics
  getResponseTimeStats() {
    return {
      avg: this.calculateAvgResponseTime(),
      p50: this.getPercentile(50),
      p95: this.getPercentile(95),
      p99: this.getPercentile(99),
      min: Math.min(...this.metrics.responseTimes) || 0,
      max: Math.max(...this.metrics.responseTimes) || 0,
    };
  }

  // Reset metrics
  reset() {
    this.metrics = {
      requests: 0,
      errors: 0,
      responseTimes: [],
      startTime: Date.now(),
    };
  }
}

module.exports = new PerformanceMonitor();
```

### Performance Middleware

```javascript
// src/middleware/performanceMiddleware.js
const performanceMonitor = require('../utils/performanceMonitor');

function performanceMiddleware(req, res, next) {
  const startTime = process.hrtime.bigint();

  // Capture original end function
  const originalEnd = res.end;

  res.end = function(...args) {
    const endTime = process.hrtime.bigint();
    const responseTime = Number(endTime - startTime) / 1e6; // Convert to ms

    // Record metrics
    performanceMonitor.recordRequest(responseTime, res.statusCode >= 400);

    // Add timing header
    res.setHeader('X-Response-Time', `${responseTime.toFixed(2)}ms`);

    // Call original end
    return originalEnd.apply(this, args);
  };

  next();
}

module.exports = performanceMiddleware;
```

## 2. Profiling with Built-in Tools

### Node.js Inspector

```javascript
// Start with inspector
// node --inspect src/index.js
// node --inspect-brk src/index.js (break on first line)

// src/utils/profiler.js
const inspector = require('inspector');
const fs = require('fs');
const path = require('path');

class Profiler {
  constructor() {
    this.session = new inspector.Session();
    this.session.connect();
  }

  // Start CPU profiling
  startCPUProfiling() {
    return new Promise((resolve, reject) => {
      this.session.post('Profiler.enable', (err) => {
        if (err) return reject(err);

        this.session.post('Profiler.start', (err) => {
          if (err) return reject(err);
          resolve();
        });
      });
    });
  }

  // Stop CPU profiling and save
  async stopCPUProfiling(filename = 'cpu-profile.cpuprofile') {
    return new Promise((resolve, reject) => {
      this.session.post('Profiler.stop', (err, { profile }) => {
        if (err) return reject(err);

        const filePath = path.join(process.cwd(), 'profiles', filename);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, JSON.stringify(profile));

        resolve(filePath);
      });
    });
  }

  // Take heap snapshot
  async takeHeapSnapshot(filename = 'heap-snapshot.heapsnapshot') {
    return new Promise((resolve, reject) => {
      const chunks = [];

      this.session.on('HeapProfiler.addHeapSnapshotChunk', (message) => {
        chunks.push(message.params.chunk);
      });

      this.session.post('HeapProfiler.takeHeapSnapshot', null, (err) => {
        if (err) return reject(err);

        const filePath = path.join(process.cwd(), 'profiles', filename);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, chunks.join(''));

        resolve(filePath);
      });
    });
  }

  // Start heap profiling
  startHeapProfiling(samplingInterval = 512) {
    return new Promise((resolve, reject) => {
      this.session.post('HeapProfiler.enable', (err) => {
        if (err) return reject(err);

        this.session.post(
          'HeapProfiler.startSampling',
          { samplingInterval },
          (err) => {
            if (err) return reject(err);
            resolve();
          }
        );
      });
    });
  }

  // Stop heap profiling
  async stopHeapProfiling(filename = 'heap-profile.heapprofile') {
    return new Promise((resolve, reject) => {
      this.session.post('HeapProfiler.stopSampling', (err, { profile }) => {
        if (err) return reject(err);

        const filePath = path.join(process.cwd(), 'profiles', filename);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, JSON.stringify(profile));

        resolve(filePath);
      });
    });
  }

  // Disconnect session
  disconnect() {
    this.session.disconnect();
  }
}

module.exports = Profiler;
```

### Performance Hooks

```javascript
// src/utils/performanceHooks.js
const { performance, PerformanceObserver } = require('perf_hooks');

class PerformanceTracker {
  constructor() {
    this.measurements = new Map();
    this.setupObserver();
  }

  setupObserver() {
    const obs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        console.log(`${entry.name}: ${entry.duration.toFixed(2)}ms`);

        // Store measurements
        if (!this.measurements.has(entry.name)) {
          this.measurements.set(entry.name, []);
        }
        this.measurements.get(entry.name).push(entry.duration);
      }
    });

    obs.observe({ entryTypes: ['measure', 'function'] });
  }

  // Mark start of operation
  mark(name) {
    performance.mark(`${name}-start`);
  }

  // Mark end and measure
  measure(name) {
    performance.mark(`${name}-end`);
    performance.measure(name, `${name}-start`, `${name}-end`);
  }

  // Time a function
  timeFunction(fn, name) {
    return performance.timerify(fn);
  }

  // Get measurement statistics
  getStats(name) {
    const measurements = this.measurements.get(name) || [];
    if (measurements.length === 0) return null;

    const sorted = [...measurements].sort((a, b) => a - b);

    return {
      count: measurements.length,
      avg: measurements.reduce((a, b) => a + b, 0) / measurements.length,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      p50: sorted[Math.floor(sorted.length * 0.5)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
    };
  }

  // Clear measurements
  clear() {
    this.measurements.clear();
    performance.clearMarks();
    performance.clearMeasures();
  }
}

// Usage example
const tracker = new PerformanceTracker();

async function measureDatabaseQuery() {
  tracker.mark('db-query');

  // Simulate database query
  await new Promise(resolve => setTimeout(resolve, 50));

  tracker.measure('db-query');
}

module.exports = { PerformanceTracker, tracker };
```

## 3. Memory Profiling and Leak Detection

### Memory Monitor

```javascript
// src/utils/memoryMonitor.js
const v8 = require('v8');

class MemoryMonitor {
  constructor(options = {}) {
    this.threshold = options.threshold || 0.9; // 90% heap usage
    this.checkInterval = options.checkInterval || 30000; // 30 seconds
    this.samples = [];
    this.maxSamples = options.maxSamples || 100;
    this.intervalId = null;
  }

  // Start monitoring
  start() {
    this.intervalId = setInterval(() => {
      this.checkMemory();
    }, this.checkInterval);

    // Initial check
    this.checkMemory();
  }

  // Stop monitoring
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // Check memory usage
  checkMemory() {
    const memUsage = process.memoryUsage();
    const heapStats = v8.getHeapStatistics();

    const sample = {
      timestamp: Date.now(),
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      rss: memUsage.rss,
      external: memUsage.external,
      heapSizeLimit: heapStats.heap_size_limit,
    };

    this.samples.push(sample);

    // Keep only recent samples
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }

    // Check threshold
    const usageRatio = memUsage.heapUsed / heapStats.heap_size_limit;
    if (usageRatio > this.threshold) {
      this.onHighMemory(sample, usageRatio);
    }

    // Check for potential leak
    if (this.detectPotentialLeak()) {
      this.onPotentialLeak();
    }

    return sample;
  }

  // Detect potential memory leak
  detectPotentialLeak() {
    if (this.samples.length < 10) return false;

    // Check if memory is consistently growing
    const recentSamples = this.samples.slice(-10);
    let growthCount = 0;

    for (let i = 1; i < recentSamples.length; i++) {
      if (recentSamples[i].heapUsed > recentSamples[i - 1].heapUsed) {
        growthCount++;
      }
    }

    // If memory grew in 80% of samples, potential leak
    return growthCount >= 8;
  }

  // Handle high memory
  onHighMemory(sample, ratio) {
    console.warn(`High memory usage: ${(ratio * 100).toFixed(1)}%`);
    console.warn(`Heap used: ${this.formatBytes(sample.heapUsed)}`);

    // Trigger garbage collection if available
    if (global.gc) {
      console.log('Triggering garbage collection...');
      global.gc();
    }
  }

  // Handle potential leak
  onPotentialLeak() {
    console.warn('Potential memory leak detected!');

    // Log heap statistics
    const heapStats = v8.getHeapStatistics();
    console.warn('Heap statistics:', {
      totalHeapSize: this.formatBytes(heapStats.total_heap_size),
      usedHeapSize: this.formatBytes(heapStats.used_heap_size),
      heapSizeLimit: this.formatBytes(heapStats.heap_size_limit),
    });
  }

  // Get memory trend
  getMemoryTrend() {
    if (this.samples.length < 2) return null;

    const firstSample = this.samples[0];
    const lastSample = this.samples[this.samples.length - 1];
    const timeDiff = lastSample.timestamp - firstSample.timestamp;
    const memoryDiff = lastSample.heapUsed - firstSample.heapUsed;

    return {
      growthRate: memoryDiff / (timeDiff / 1000), // bytes per second
      totalGrowth: memoryDiff,
      timeSpan: timeDiff,
      samples: this.samples.length,
    };
  }

  // Format bytes
  formatBytes(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let unitIndex = 0;
    let size = bytes;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(2)} ${units[unitIndex]}`;
  }
}

module.exports = MemoryMonitor;
```

### Leak Detection Utilities

```javascript
// src/utils/leakDetector.js
const v8 = require('v8');
const fs = require('fs');

class LeakDetector {
  constructor() {
    this.snapshots = [];
  }

  // Take heap snapshot
  takeSnapshot(label = '') {
    const snapshot = {
      label,
      timestamp: Date.now(),
      heapUsed: process.memoryUsage().heapUsed,
      heapStatistics: v8.getHeapStatistics(),
    };

    this.snapshots.push(snapshot);
    return snapshot;
  }

  // Compare snapshots
  compareSnapshots(index1 = 0, index2 = this.snapshots.length - 1) {
    const snapshot1 = this.snapshots[index1];
    const snapshot2 = this.snapshots[index2];

    if (!snapshot1 || !snapshot2) {
      throw new Error('Invalid snapshot indices');
    }

    return {
      timeDiff: snapshot2.timestamp - snapshot1.timestamp,
      heapGrowth: snapshot2.heapUsed - snapshot1.heapUsed,
      heapGrowthPercent:
        ((snapshot2.heapUsed - snapshot1.heapUsed) / snapshot1.heapUsed) * 100,
    };
  }

  // Write heap snapshot to file
  async writeHeapSnapshot(filename) {
    const snapshotFile = v8.writeHeapSnapshot(filename);
    console.log(`Heap snapshot written to: ${snapshotFile}`);
    return snapshotFile;
  }

  // Track object allocations
  trackAllocations(callback, sampleInterval = 512) {
    const session = new (require('inspector').Session)();
    session.connect();

    return new Promise((resolve, reject) => {
      session.post('HeapProfiler.enable', (err) => {
        if (err) return reject(err);

        session.post(
          'HeapProfiler.startTrackingHeapObjects',
          { trackAllocations: true },
          async (err) => {
            if (err) return reject(err);

            // Execute callback
            await callback();

            session.post(
              'HeapProfiler.stopTrackingHeapObjects',
              (err, result) => {
                if (err) return reject(err);

                session.disconnect();
                resolve(result);
              }
            );
          }
        );
      });
    });
  }

  // Find retained objects
  findRetainedObjects() {
    // This would typically be done with Chrome DevTools
    // Here we provide a simplified version
    const heapStats = v8.getHeapStatistics();
    const heapSpaceStats = v8.getHeapSpaceStatistics();

    return {
      heapStats,
      heapSpaces: heapSpaceStats.map((space) => ({
        name: space.space_name,
        size: space.space_size,
        used: space.space_used_size,
        available: space.space_available_size,
        physicalSize: space.physical_space_size,
      })),
    };
  }

  // Common leak patterns check
  checkCommonLeakPatterns() {
    const issues = [];

    // Check for event listener leaks
    const eventEmitter = require('events');
    if (eventEmitter.defaultMaxListeners < 10) {
      issues.push({
        type: 'event-listeners',
        message: 'Default max listeners is low, may cause warnings',
      });
    }

    // Check for timer leaks
    const activeHandles = process._getActiveHandles?.() || [];
    const timerHandles = activeHandles.filter(
      (h) => h.constructor.name === 'Timeout'
    );

    if (timerHandles.length > 100) {
      issues.push({
        type: 'timers',
        message: `High number of active timers: ${timerHandles.length}`,
      });
    }

    return issues;
  }
}

module.exports = LeakDetector;
```

## 4. CPU Profiling

### CPU Profiler

```javascript
// src/utils/cpuProfiler.js
const inspector = require('inspector');
const fs = require('fs');
const path = require('path');

class CPUProfiler {
  constructor() {
    this.session = null;
    this.isRunning = false;
  }

  // Initialize session
  init() {
    this.session = new inspector.Session();
    this.session.connect();
  }

  // Start profiling
  async start() {
    if (!this.session) {
      this.init();
    }

    return new Promise((resolve, reject) => {
      this.session.post('Profiler.enable', (err) => {
        if (err) return reject(err);

        this.session.post('Profiler.start', (err) => {
          if (err) return reject(err);
          this.isRunning = true;
          resolve();
        });
      });
    });
  }

  // Stop profiling and get results
  async stop() {
    if (!this.isRunning) {
      throw new Error('Profiler is not running');
    }

    return new Promise((resolve, reject) => {
      this.session.post('Profiler.stop', (err, { profile }) => {
        if (err) return reject(err);
        this.isRunning = false;
        resolve(profile);
      });
    });
  }

  // Profile for a duration
  async profileFor(durationMs) {
    await this.start();
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    return this.stop();
  }

  // Profile a function
  async profileFunction(fn) {
    await this.start();
    const result = await fn();
    const profile = await this.stop();
    return { result, profile };
  }

  // Save profile to file
  saveProfile(profile, filename = `cpu-profile-${Date.now()}.cpuprofile`) {
    const dir = path.join(process.cwd(), 'profiles');
    fs.mkdirSync(dir, { recursive: true });

    const filePath = path.join(dir, filename);
    fs.writeFileSync(filePath, JSON.stringify(profile));

    return filePath;
  }

  // Analyze profile
  analyzeProfile(profile) {
    const analysis = {
      totalTime: 0,
      functions: [],
      hotspots: [],
    };

    // Calculate total time
    const root = profile.head;
    analysis.totalTime = root.hitCount;

    // Collect all nodes
    const collectNodes = (node, depth = 0) => {
      if (node.hitCount > 0) {
        analysis.functions.push({
          functionName: node.callFrame.functionName || '(anonymous)',
          url: node.callFrame.url,
          lineNumber: node.callFrame.lineNumber,
          hitCount: node.hitCount,
          selfTime: node.hitCount,
          depth,
        });
      }

      for (const child of node.children || []) {
        collectNodes(child, depth + 1);
      }
    };

    collectNodes(root);

    // Sort by hit count to find hotspots
    analysis.hotspots = [...analysis.functions]
      .sort((a, b) => b.hitCount - a.hitCount)
      .slice(0, 10);

    return analysis;
  }

  // Cleanup
  cleanup() {
    if (this.session) {
      this.session.disconnect();
      this.session = null;
    }
    this.isRunning = false;
  }
}

module.exports = CPUProfiler;
```

### Event Loop Monitor

```javascript
// src/utils/eventLoopMonitor.js
const { monitorEventLoopDelay } = require('perf_hooks');

class EventLoopMonitor {
  constructor(options = {}) {
    this.resolution = options.resolution || 20;
    this.histogram = monitorEventLoopDelay({ resolution: this.resolution });
    this.samples = [];
    this.maxSamples = options.maxSamples || 1000;
    this.intervalId = null;
  }

  // Start monitoring
  start() {
    this.histogram.enable();

    this.intervalId = setInterval(() => {
      this.collectSample();
    }, 1000);
  }

  // Stop monitoring
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.histogram.disable();
  }

  // Collect sample
  collectSample() {
    const sample = {
      timestamp: Date.now(),
      min: this.histogram.min / 1e6, // Convert to ms
      max: this.histogram.max / 1e6,
      mean: this.histogram.mean / 1e6,
      stddev: this.histogram.stddev / 1e6,
      p50: this.histogram.percentile(50) / 1e6,
      p95: this.histogram.percentile(95) / 1e6,
      p99: this.histogram.percentile(99) / 1e6,
    };

    this.samples.push(sample);

    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }

    // Check for event loop lag
    if (sample.p99 > 100) {
      console.warn(`Event loop lag detected: p99=${sample.p99.toFixed(2)}ms`);
    }

    return sample;
  }

  // Get current stats
  getStats() {
    return {
      min: this.histogram.min / 1e6,
      max: this.histogram.max / 1e6,
      mean: this.histogram.mean / 1e6,
      stddev: this.histogram.stddev / 1e6,
      percentiles: {
        p50: this.histogram.percentile(50) / 1e6,
        p75: this.histogram.percentile(75) / 1e6,
        p90: this.histogram.percentile(90) / 1e6,
        p95: this.histogram.percentile(95) / 1e6,
        p99: this.histogram.percentile(99) / 1e6,
      },
    };
  }

  // Reset histogram
  reset() {
    this.histogram.reset();
    this.samples = [];
  }

  // Get trend
  getTrend() {
    if (this.samples.length < 2) return null;

    const recent = this.samples.slice(-10);
    const avgP99 = recent.reduce((sum, s) => sum + s.p99, 0) / recent.length;

    return {
      avgP99,
      isHealthy: avgP99 < 100,
      sampleCount: this.samples.length,
    };
  }
}

module.exports = EventLoopMonitor;
```

## 5. Application Performance Monitoring

### APM Service

```javascript
// src/services/apmService.js
const PerformanceMonitor = require('../utils/performanceMonitor');
const MemoryMonitor = require('../utils/memoryMonitor');
const EventLoopMonitor = require('../utils/eventLoopMonitor');

class APMService {
  constructor(options = {}) {
    this.performanceMonitor = new PerformanceMonitor();
    this.memoryMonitor = new MemoryMonitor(options.memory);
    this.eventLoopMonitor = new EventLoopMonitor(options.eventLoop);

    this.transactions = new Map();
    this.spans = new Map();
  }

  // Start all monitors
  start() {
    this.memoryMonitor.start();
    this.eventLoopMonitor.start();
  }

  // Stop all monitors
  stop() {
    this.memoryMonitor.stop();
    this.eventLoopMonitor.stop();
  }

  // Start a transaction
  startTransaction(name, type = 'request') {
    const id = `${name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const transaction = {
      id,
      name,
      type,
      startTime: process.hrtime.bigint(),
      spans: [],
      metadata: {},
    };

    this.transactions.set(id, transaction);
    return id;
  }

  // End a transaction
  endTransaction(id) {
    const transaction = this.transactions.get(id);
    if (!transaction) return null;

    const endTime = process.hrtime.bigint();
    transaction.duration = Number(endTime - transaction.startTime) / 1e6;
    transaction.endTime = endTime;

    // Record in performance monitor
    this.performanceMonitor.recordRequest(transaction.duration);

    // Archive transaction
    const result = { ...transaction };
    this.transactions.delete(id);

    return result;
  }

  // Start a span within a transaction
  startSpan(transactionId, name, type = 'custom') {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) return null;

    const spanId = `${name}-${Date.now()}`;
    const span = {
      id: spanId,
      name,
      type,
      startTime: process.hrtime.bigint(),
      transactionId,
    };

    this.spans.set(spanId, span);
    transaction.spans.push(spanId);

    return spanId;
  }

  // End a span
  endSpan(spanId) {
    const span = this.spans.get(spanId);
    if (!span) return null;

    const endTime = process.hrtime.bigint();
    span.duration = Number(endTime - span.startTime) / 1e6;
    span.endTime = endTime;

    const result = { ...span };
    this.spans.delete(spanId);

    return result;
  }

  // Get comprehensive metrics
  getMetrics() {
    return {
      performance: this.performanceMonitor.getSnapshot(),
      memory: this.memoryMonitor.checkMemory(),
      eventLoop: this.eventLoopMonitor.getStats(),
      responseTime: this.performanceMonitor.getResponseTimeStats(),
    };
  }

  // Create middleware
  middleware() {
    return (req, res, next) => {
      const transactionId = this.startTransaction(
        `${req.method} ${req.path}`,
        'http'
      );

      req.apm = {
        transactionId,
        startSpan: (name, type) => this.startSpan(transactionId, name, type),
        endSpan: (spanId) => this.endSpan(spanId),
      };

      const originalEnd = res.end;
      res.end = (...args) => {
        const transaction = this.endTransaction(transactionId);

        // Add metadata
        if (transaction) {
          transaction.metadata = {
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            userAgent: req.headers['user-agent'],
          };
        }

        return originalEnd.apply(res, args);
      };

      next();
    };
  }
}

module.exports = APMService;
```

## 6. Code Optimization Techniques

### Optimization Patterns

```javascript
// src/utils/optimizations.js

// 1. Object pooling
class ObjectPool {
  constructor(factory, initialSize = 10) {
    this.factory = factory;
    this.pool = [];

    // Pre-allocate objects
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(this.factory());
    }
  }

  acquire() {
    return this.pool.length > 0 ? this.pool.pop() : this.factory();
  }

  release(obj) {
    // Reset object state if needed
    if (typeof obj.reset === 'function') {
      obj.reset();
    }
    this.pool.push(obj);
  }

  get size() {
    return this.pool.length;
  }
}

// 2. Memoization
function memoize(fn, options = {}) {
  const cache = new Map();
  const maxSize = options.maxSize || 1000;
  const ttl = options.ttl || 0;

  return function (...args) {
    const key = options.keyGenerator
      ? options.keyGenerator(...args)
      : JSON.stringify(args);

    const cached = cache.get(key);
    if (cached) {
      if (!ttl || Date.now() - cached.timestamp < ttl) {
        return cached.value;
      }
      cache.delete(key);
    }

    const result = fn.apply(this, args);

    // Evict oldest if at capacity
    if (cache.size >= maxSize) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }

    cache.set(key, { value: result, timestamp: Date.now() });
    return result;
  };
}

// 3. Lazy evaluation
class Lazy {
  constructor(factory) {
    this.factory = factory;
    this.value = undefined;
    this.computed = false;
  }

  get() {
    if (!this.computed) {
      this.value = this.factory();
      this.computed = true;
    }
    return this.value;
  }

  reset() {
    this.value = undefined;
    this.computed = false;
  }
}

// 4. Batch processing
class BatchProcessor {
  constructor(processor, options = {}) {
    this.processor = processor;
    this.batchSize = options.batchSize || 100;
    this.flushInterval = options.flushInterval || 1000;
    this.queue = [];
    this.intervalId = null;
  }

  start() {
    this.intervalId = setInterval(() => {
      this.flush();
    }, this.flushInterval);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.flush(); // Process remaining items
    }
  }

  add(item) {
    this.queue.push(item);

    if (this.queue.length >= this.batchSize) {
      this.flush();
    }
  }

  async flush() {
    if (this.queue.length === 0) return;

    const batch = this.queue.splice(0, this.batchSize);
    await this.processor(batch);
  }
}

// 5. Debounce and throttle
function debounce(fn, delay) {
  let timeoutId;

  return function (...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn.apply(this, args), delay);
  };
}

function throttle(fn, limit) {
  let inThrottle = false;

  return function (...args) {
    if (!inThrottle) {
      fn.apply(this, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

// 6. Efficient string building
class StringBuilder {
  constructor() {
    this.parts = [];
  }

  append(str) {
    this.parts.push(str);
    return this;
  }

  toString() {
    return this.parts.join('');
  }

  clear() {
    this.parts = [];
    return this;
  }
}

module.exports = {
  ObjectPool,
  memoize,
  Lazy,
  BatchProcessor,
  debounce,
  throttle,
  StringBuilder,
};
```

### Async Optimization

```javascript
// src/utils/asyncOptimizations.js

// 1. Parallel execution with limit
async function parallelLimit(tasks, limit) {
  const results = [];
  const executing = new Set();

  for (const task of tasks) {
    const promise = Promise.resolve().then(() => task());
    results.push(promise);
    executing.add(promise);

    const cleanup = () => executing.delete(promise);
    promise.then(cleanup, cleanup);

    if (executing.size >= limit) {
      await Promise.race(executing);
    }
  }

  return Promise.all(results);
}

// 2. Retry with exponential backoff
async function retryWithBackoff(fn, options = {}) {
  const maxRetries = options.maxRetries || 3;
  const baseDelay = options.baseDelay || 1000;
  const maxDelay = options.maxDelay || 30000;

  let lastError;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt < maxRetries - 1) {
        const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

// 3. Circuit breaker
class CircuitBreaker {
  constructor(fn, options = {}) {
    this.fn = fn;
    this.failureThreshold = options.failureThreshold || 5;
    this.resetTimeout = options.resetTimeout || 30000;

    this.state = 'CLOSED';
    this.failures = 0;
    this.lastFailure = null;
  }

  async execute(...args) {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailure >= this.resetTimeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await this.fn(...args);

      if (this.state === 'HALF_OPEN') {
        this.state = 'CLOSED';
        this.failures = 0;
      }

      return result;
    } catch (error) {
      this.failures++;
      this.lastFailure = Date.now();

      if (this.failures >= this.failureThreshold) {
        this.state = 'OPEN';
      }

      throw error;
    }
  }

  getState() {
    return {
      state: this.state,
      failures: this.failures,
      lastFailure: this.lastFailure,
    };
  }
}

// 4. Request deduplication
class RequestDeduplicator {
  constructor() {
    this.pending = new Map();
  }

  async execute(key, fn) {
    if (this.pending.has(key)) {
      return this.pending.get(key);
    }

    const promise = fn().finally(() => {
      this.pending.delete(key);
    });

    this.pending.set(key, promise);
    return promise;
  }
}

// 5. Async queue
class AsyncQueue {
  constructor(concurrency = 1) {
    this.concurrency = concurrency;
    this.running = 0;
    this.queue = [];
  }

  async add(task) {
    return new Promise((resolve, reject) => {
      this.queue.push({ task, resolve, reject });
      this.process();
    });
  }

  async process() {
    if (this.running >= this.concurrency || this.queue.length === 0) {
      return;
    }

    this.running++;
    const { task, resolve, reject } = this.queue.shift();

    try {
      const result = await task();
      resolve(result);
    } catch (error) {
      reject(error);
    } finally {
      this.running--;
      this.process();
    }
  }
}

module.exports = {
  parallelLimit,
  retryWithBackoff,
  CircuitBreaker,
  RequestDeduplicator,
  AsyncQueue,
};
```

## 7. Database Query Optimization

### Query Optimizer

```javascript
// src/utils/queryOptimizer.js
const { prisma } = require('../lib/prisma');

class QueryOptimizer {
  // Analyze query performance
  async analyzeQuery(query) {
    const startTime = process.hrtime.bigint();
    const result = await query;
    const endTime = process.hrtime.bigint();

    return {
      result,
      duration: Number(endTime - startTime) / 1e6,
      timestamp: Date.now(),
    };
  }

  // Explain query (PostgreSQL)
  async explainQuery(sql, params = []) {
    const explainResult = await prisma.$queryRawUnsafe(
      `EXPLAIN ANALYZE ${sql}`,
      ...params
    );
    return explainResult;
  }

  // Batch queries
  async batchQueries(queries) {
    return prisma.$transaction(queries);
  }

  // Paginate with cursor
  async cursorPaginate(model, options = {}) {
    const {
      cursor,
      take = 10,
      orderBy = { id: 'desc' },
      where = {},
    } = options;

    const items = await prisma[model].findMany({
      take: take + 1,
      ...(cursor && {
        cursor: { id: cursor },
        skip: 1,
      }),
      where,
      orderBy,
    });

    const hasMore = items.length > take;
    const data = hasMore ? items.slice(0, -1) : items;
    const nextCursor = hasMore ? data[data.length - 1].id : null;

    return {
      data,
      nextCursor,
      hasMore,
    };
  }

  // Select only needed fields
  createSelectObject(fields) {
    return fields.reduce((acc, field) => {
      acc[field] = true;
      return acc;
    }, {});
  }

  // Optimize includes
  optimizeIncludes(includes, depth = 2) {
    if (depth === 0) return false;

    const optimized = {};
    for (const [key, value] of Object.entries(includes)) {
      if (typeof value === 'boolean') {
        optimized[key] = value;
      } else if (typeof value === 'object') {
        optimized[key] = {
          ...value,
          include: value.include
            ? this.optimizeIncludes(value.include, depth - 1)
            : undefined,
        };
      }
    }
    return optimized;
  }
}

module.exports = new QueryOptimizer();
```

## 8. Caching Strategies

### Multi-Layer Cache

```javascript
// src/services/cacheService.js
const Redis = require('ioredis');

class CacheService {
  constructor(options = {}) {
    this.redis = new Redis(options.redis || process.env.REDIS_URL);
    this.localCache = new Map();
    this.localTTL = options.localTTL || 60000; // 1 minute
    this.defaultTTL = options.defaultTTL || 3600; // 1 hour
  }

  // Get from cache (L1 -> L2)
  async get(key) {
    // Check local cache first
    const localEntry = this.localCache.get(key);
    if (localEntry && Date.now() < localEntry.expires) {
      return localEntry.value;
    }

    // Check Redis
    const redisValue = await this.redis.get(key);
    if (redisValue) {
      const value = JSON.parse(redisValue);

      // Populate local cache
      this.localCache.set(key, {
        value,
        expires: Date.now() + this.localTTL,
      });

      return value;
    }

    return null;
  }

  // Set in cache (L1 + L2)
  async set(key, value, ttl = this.defaultTTL) {
    // Set in Redis
    await this.redis.setex(key, ttl, JSON.stringify(value));

    // Set in local cache
    this.localCache.set(key, {
      value,
      expires: Date.now() + Math.min(this.localTTL, ttl * 1000),
    });
  }

  // Delete from cache
  async delete(key) {
    this.localCache.delete(key);
    await this.redis.del(key);
  }

  // Get or set pattern
  async getOrSet(key, factory, ttl = this.defaultTTL) {
    const cached = await this.get(key);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    await this.set(key, value, ttl);
    return value;
  }

  // Invalidate by pattern
  async invalidatePattern(pattern) {
    // Clear matching local cache entries
    for (const key of this.localCache.keys()) {
      if (key.includes(pattern)) {
        this.localCache.delete(key);
      }
    }

    // Clear Redis entries
    const keys = await this.redis.keys(`*${pattern}*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  // Cache decorator
  cached(keyGenerator, ttl = this.defaultTTL) {
    return (target, propertyKey, descriptor) => {
      const originalMethod = descriptor.value;

      descriptor.value = async function (...args) {
        const key = keyGenerator(...args);
        return this.cacheService.getOrSet(
          key,
          () => originalMethod.apply(this, args),
          ttl
        );
      };

      return descriptor;
    };
  }

  // Stale-while-revalidate
  async getStale(key, factory, ttl = this.defaultTTL, staleTTL = 60) {
    const cached = await this.get(key);

    if (cached !== null) {
      // Check if stale
      const ttlRemaining = await this.redis.ttl(key);

      if (ttlRemaining < staleTTL) {
        // Refresh in background
        factory().then((value) => this.set(key, value, ttl));
      }

      return cached;
    }

    const value = await factory();
    await this.set(key, value, ttl);
    return value;
  }

  // Clear local cache
  clearLocal() {
    this.localCache.clear();
  }

  // Get cache stats
  getStats() {
    return {
      localCacheSize: this.localCache.size,
      localCacheKeys: [...this.localCache.keys()],
    };
  }
}

module.exports = CacheService;
```

## 9. Network Optimization

### HTTP Client Optimization

```javascript
// src/utils/httpClient.js
const https = require('https');
const http = require('http');
const axios = require('axios');

// Create optimized HTTP client
function createOptimizedClient(options = {}) {
  // Connection pooling
  const httpAgent = new http.Agent({
    keepAlive: true,
    keepAliveMsecs: 1000,
    maxSockets: options.maxSockets || 100,
    maxFreeSockets: options.maxFreeSockets || 10,
    timeout: options.timeout || 30000,
  });

  const httpsAgent = new https.Agent({
    keepAlive: true,
    keepAliveMsecs: 1000,
    maxSockets: options.maxSockets || 100,
    maxFreeSockets: options.maxFreeSockets || 10,
    timeout: options.timeout || 30000,
  });

  const client = axios.create({
    httpAgent,
    httpsAgent,
    timeout: options.timeout || 30000,
    // Enable compression
    decompress: true,
    headers: {
      'Accept-Encoding': 'gzip, deflate, br',
    },
  });

  // Request interceptor for timing
  client.interceptors.request.use((config) => {
    config.metadata = { startTime: Date.now() };
    return config;
  });

  // Response interceptor for timing
  client.interceptors.response.use(
    (response) => {
      const duration = Date.now() - response.config.metadata.startTime;
      response.duration = duration;
      return response;
    },
    (error) => {
      if (error.config?.metadata) {
        const duration = Date.now() - error.config.metadata.startTime;
        error.duration = duration;
      }
      return Promise.reject(error);
    }
  );

  return client;
}

module.exports = { createOptimizedClient };
```

## 10. Best Practices

### Performance Endpoint

```javascript
// src/routes/performance.js
const express = require('express');
const router = express.Router();
const performanceMonitor = require('../utils/performanceMonitor');
const APMService = require('../services/apmService');

const apm = new APMService();
apm.start();

// Get performance metrics
router.get('/metrics', (req, res) => {
  res.json(apm.getMetrics());
});

// Get response time stats
router.get('/response-times', (req, res) => {
  res.json(performanceMonitor.getResponseTimeStats());
});

// Health check with performance data
router.get('/health', (req, res) => {
  const metrics = apm.getMetrics();
  const isHealthy =
    metrics.eventLoop.percentiles.p99 < 100 &&
    metrics.memory.heapUsed / metrics.memory.heapTotal < 0.9;

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'healthy' : 'degraded',
    metrics: {
      eventLoopP99: metrics.eventLoop.percentiles.p99,
      memoryUsage:
        ((metrics.memory.heapUsed / metrics.memory.heapTotal) * 100).toFixed(1) + '%',
      uptime: process.uptime(),
    },
  });
});

module.exports = router;
```

## Questions to Consider

1. How would you identify and fix a memory leak in production?
2. What strategies would you use for profiling in a containerized environment?
3. How would you optimize a Node.js application for high concurrency?
4. What approaches would you use for real-time performance monitoring?
5. How would you handle performance testing before deployment?
6. What strategies would you use for optimizing startup time?
7. How would you balance caching with data freshness requirements?
8. What approaches would you use for optimizing WebSocket performance?
