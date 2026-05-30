---
title: "Part 35: Containerization with Docker for Node.js"
description: "Building, optimizing, and orchestrating containerized Node.js applications with Docker and Kubernetes"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "docker", "containerization", "kubernetes", "devops"]
difficulty: "Advanced"
readtime: "30"
---

# Part 35: Containerization with Docker for Node.js

Building, optimizing, and orchestrating containerized Node.js applications.

## Table of Contents
1. Docker Fundamentals
2. Writing Efficient Dockerfiles
3. Multi-Stage Builds
4. Docker Compose for Development
5. Container Security
6. Health Checks and Graceful Shutdown
7. Logging and Debugging Containers
8. Docker Networking
9. Kubernetes Deployment
10. Production Best Practices

## 1. Docker Fundamentals

Understanding Docker concepts for Node.js applications.

### Docker Architecture

```
Docker Architecture Overview:
+--------------------------------------------------+
|                   Host Machine                    |
|  +--------------------------------------------+  |
|  |              Docker Engine                 |  |
|  |  +--------------------------------------+  |  |
|  |  |           Docker Daemon              |  |  |
|  |  +--------------------------------------+  |  |
|  |                                            |  |
|  |  +----------+  +----------+  +----------+  |  |
|  |  |Container |  |Container |  |Container |  |  |
|  |  |  Node.js |  | MongoDB  |  |  Redis   |  |  |
|  |  |   App    |  |          |  |          |  |  |
|  |  +----------+  +----------+  +----------+  |  |
|  |                                            |  |
|  |  +--------------------------------------+  |  |
|  |  |         Docker Network               |  |  |
|  |  +--------------------------------------+  |  |
|  |                                            |  |
|  |  +--------------------------------------+  |  |
|  |  |         Docker Volumes               |  |  |
|  |  +--------------------------------------+  |  |
|  +--------------------------------------------+  |
+--------------------------------------------------+
```

### Basic Dockerfile

```dockerfile
# Basic Node.js Dockerfile
FROM node:20-alpine

# Create app directory
WORKDIR /app

# Install app dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy app source
COPY . .

# Expose port
EXPOSE 3000

# Start command
CMD ["node", "src/index.js"]
```

### Understanding Layers

```dockerfile
# Each instruction creates a layer
# Layers are cached for faster builds

# Layer 1: Base image (cached if unchanged)
FROM node:20-alpine

# Layer 2: System dependencies (cached if unchanged)
RUN apk add --no-cache python3 make g++

# Layer 3: Working directory (cached)
WORKDIR /app

# Layer 4: Package files (cached if package*.json unchanged)
COPY package*.json ./

# Layer 5: Dependencies (cached if package*.json unchanged)
RUN npm ci

# Layer 6: Source code (changes frequently)
COPY . .

# Layer 7: Build (only if source changed)
RUN npm run build

# Metadata layers (no size impact)
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

## 2. Writing Efficient Dockerfiles

### Production-Ready Dockerfile

```dockerfile
# Dockerfile
# Stage 1: Dependencies
FROM node:20-alpine AS deps

WORKDIR /app

# Install build dependencies for native modules
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package*.json ./

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Stage 2: Builder
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source files
COPY . .

# Build application
RUN npm run build

# Prune dev dependencies
RUN npm prune --production

# Stage 3: Production
FROM node:20-alpine AS production

# Set environment
ENV NODE_ENV=production

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

WORKDIR /app

# Copy built application
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/package.json ./

# Use non-root user
USER nodejs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Start application
CMD ["node", "dist/index.js"]
```

### Optimized Layer Caching

```dockerfile
# Dockerfile.optimized
FROM node:20-alpine AS base

# Install security updates
RUN apk update && apk upgrade && rm -rf /var/cache/apk/*

WORKDIR /app

# Dependencies stage
FROM base AS dependencies

# Copy only package files first
COPY package.json package-lock.json ./

# Install dependencies
RUN npm ci --only=production && \
    cp -R node_modules production_node_modules && \
    npm ci

# Build stage
FROM base AS build

COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Type check and build
RUN npm run type-check && npm run build

# Test stage
FROM build AS test

RUN npm test

# Production stage
FROM base AS production

ENV NODE_ENV=production

# Create app user
RUN addgroup -g 1001 nodejs && \
    adduser -u 1001 -G nodejs -s /bin/sh -D nodejs

# Copy production dependencies
COPY --from=dependencies /app/production_node_modules ./node_modules

# Copy built application
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./

# Change ownership
RUN chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

## 3. Multi-Stage Builds

### TypeScript Application

```dockerfile
# Dockerfile for TypeScript application
FROM node:20-alpine AS base
WORKDIR /app

# Development dependencies stage
FROM base AS dev-deps
COPY package*.json tsconfig.json ./
RUN npm ci

# Production dependencies stage
FROM base AS prod-deps
COPY package*.json ./
RUN npm ci --only=production

# TypeScript build stage
FROM dev-deps AS ts-builder
COPY src ./src
COPY tsconfig.json ./
RUN npm run build

# TypeScript type checking
FROM dev-deps AS type-check
COPY src ./src
COPY tsconfig.json ./
RUN npm run type-check

# Test stage
FROM dev-deps AS test
COPY --from=ts-builder /app/dist ./dist
COPY src ./src
COPY jest.config.js ./
RUN npm test

# Production image
FROM base AS production

ENV NODE_ENV=production

RUN addgroup -g 1001 nodejs && \
    adduser -u 1001 -G nodejs -s /bin/sh -D nodejs

COPY --from=prod-deps --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=ts-builder --chown=nodejs:nodejs /app/dist ./dist
COPY --chown=nodejs:nodejs package.json ./

USER nodejs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

CMD ["node", "dist/index.js"]
```

### NestJS Application

```dockerfile
# Dockerfile for NestJS
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

FROM base AS deps
COPY package*.json ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma client if using Prisma
RUN npx prisma generate || true

# Build NestJS application
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Copy Prisma schema if exists
COPY --from=builder /app/prisma ./prisma || true

USER nestjs

EXPOSE 3000

CMD ["node", "dist/main"]
```

## 4. Docker Compose for Development

### Development Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile.dev
      target: development
    ports:
      - "3000:3000"
      - "9229:9229"  # Debug port
    volumes:
      - .:/app
      - /app/node_modules
    environment:
      - NODE_ENV=development
      - DATABASE_URL=postgres://postgres:password@db:5432/app
      - REDIS_URL=redis://redis:6379
      - JWT_SECRET=development-secret
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    command: npm run dev

  db:
    image: postgres:15-alpine
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
      POSTGRES_DB: app
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./scripts/init-db.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  adminer:
    image: adminer
    ports:
      - "8080:8080"
    depends_on:
      - db

  mailhog:
    image: mailhog/mailhog
    ports:
      - "1025:1025"
      - "8025:8025"

volumes:
  postgres_data:
  redis_data:
```

### Development Dockerfile

```dockerfile
# Dockerfile.dev
FROM node:20-alpine AS development

WORKDIR /app

# Install development tools
RUN apk add --no-cache git

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Expose ports
EXPOSE 3000 9229

# Start with hot reload
CMD ["npm", "run", "dev"]
```

### Production Docker Compose

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  app:
    image: ${DOCKER_REGISTRY}/nodejs-app:${VERSION:-latest}
    deploy:
      replicas: 3
      update_config:
        parallelism: 1
        delay: 10s
        failure_action: rollback
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
        reservations:
          cpus: '0.25'
          memory: 256M
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
    env_file:
      - .env.production
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
    networks:
      - app-network

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
    depends_on:
      - app
    networks:
      - app-network

networks:
  app-network:
    driver: bridge
```

## 5. Container Security

### Security Best Practices

```dockerfile
# Dockerfile.secure
FROM node:20-alpine AS base

# Update and install security patches
RUN apk update && \
    apk upgrade && \
    apk add --no-cache dumb-init && \
    rm -rf /var/cache/apk/*

FROM base AS dependencies

WORKDIR /app

COPY package*.json ./

# Install dependencies with audit
RUN npm ci --only=production && \
    npm audit --audit-level=high

FROM base AS production

# Set non-root user
RUN addgroup -g 1001 -S appgroup && \
    adduser -u 1001 -S appuser -G appgroup

WORKDIR /app

# Copy with proper ownership
COPY --from=dependencies --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --chown=appuser:appgroup . .

# Remove unnecessary files
RUN rm -rf .git .gitignore Dockerfile* docker-compose* \
    tests __tests__ *.test.js *.spec.js \
    .env* .npmrc

# Set proper permissions
RUN chmod -R 550 /app && \
    chmod -R 770 /app/logs 2>/dev/null || true

# Use non-root user
USER appuser

# Use dumb-init for proper signal handling
ENTRYPOINT ["/usr/bin/dumb-init", "--"]

# Read-only root filesystem hint
# Use --read-only flag when running container

ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

### Security Scanning

```javascript
// scripts/security-scan.js
const { execSync } = require('child_process');

class SecurityScanner {
  constructor(imageName) {
    this.imageName = imageName;
  }

  async runAllScans() {
    const results = {
      trivy: null,
      snyk: null,
      hadolint: null,
      npmAudit: null
    };

    try {
      results.trivy = await this.runTrivy();
      results.snyk = await this.runSnyk();
      results.hadolint = await this.runHadolint();
      results.npmAudit = await this.runNpmAudit();

      this.generateReport(results);
      return this.evaluateResults(results);
    } catch (error) {
      console.error('Security scan failed:', error);
      throw error;
    }
  }

  async runTrivy() {
    console.log('Running Trivy vulnerability scan...');
    try {
      const output = execSync(
        `trivy image --format json --severity HIGH,CRITICAL ${this.imageName}`,
        { encoding: 'utf8' }
      );
      return JSON.parse(output);
    } catch (error) {
      return { error: error.message };
    }
  }

  async runSnyk() {
    console.log('Running Snyk container scan...');
    try {
      const output = execSync(
        `snyk container test ${this.imageName} --json`,
        { encoding: 'utf8' }
      );
      return JSON.parse(output);
    } catch (error) {
      // Snyk exits with non-zero on vulnerabilities
      if (error.stdout) {
        return JSON.parse(error.stdout);
      }
      return { error: error.message };
    }
  }

  async runHadolint() {
    console.log('Running Hadolint Dockerfile linting...');
    try {
      const output = execSync(
        'hadolint --format json Dockerfile',
        { encoding: 'utf8' }
      );
      return JSON.parse(output || '[]');
    } catch (error) {
      if (error.stdout) {
        return JSON.parse(error.stdout);
      }
      return { error: error.message };
    }
  }

  async runNpmAudit() {
    console.log('Running npm audit...');
    try {
      const output = execSync(
        'npm audit --json',
        { encoding: 'utf8' }
      );
      return JSON.parse(output);
    } catch (error) {
      if (error.stdout) {
        return JSON.parse(error.stdout);
      }
      return { error: error.message };
    }
  }

  generateReport(results) {
    console.log('\n=== Security Scan Report ===\n');

    // Trivy results
    if (results.trivy?.Results) {
      const vulns = results.trivy.Results.flatMap(r => r.Vulnerabilities || []);
      console.log(`Trivy: ${vulns.length} vulnerabilities found`);
      vulns.filter(v => v.Severity === 'CRITICAL').forEach(v => {
        console.log(`  CRITICAL: ${v.VulnerabilityID} - ${v.PkgName}`);
      });
    }

    // Snyk results
    if (results.snyk?.vulnerabilities) {
      console.log(`Snyk: ${results.snyk.vulnerabilities.length} vulnerabilities`);
    }

    // Hadolint results
    if (Array.isArray(results.hadolint)) {
      console.log(`Hadolint: ${results.hadolint.length} issues`);
      results.hadolint.forEach(issue => {
        console.log(`  ${issue.level}: ${issue.code} - ${issue.message}`);
      });
    }

    // npm audit results
    if (results.npmAudit?.metadata) {
      console.log(`npm audit: ${results.npmAudit.metadata.vulnerabilities?.total || 0} vulnerabilities`);
    }
  }

  evaluateResults(results) {
    let hasBlockingIssues = false;

    // Check for critical vulnerabilities
    if (results.trivy?.Results) {
      const criticals = results.trivy.Results
        .flatMap(r => r.Vulnerabilities || [])
        .filter(v => v.Severity === 'CRITICAL');
      if (criticals.length > 0) {
        hasBlockingIssues = true;
      }
    }

    // Check npm audit for high severity
    if (results.npmAudit?.metadata?.vulnerabilities?.high > 0) {
      hasBlockingIssues = true;
    }

    return { passed: !hasBlockingIssues, results };
  }
}

module.exports = { SecurityScanner };
```

## 6. Health Checks and Graceful Shutdown

### Health Check Implementation

```javascript
// src/health/healthCheck.js
const http = require('http');

class ContainerHealthCheck {
  constructor(app, options = {}) {
    this.app = app;
    this.port = options.port || process.env.PORT || 3000;
    this.readyChecks = [];
    this.liveChecks = [];
    this.isReady = false;
    this.isShuttingDown = false;
  }

  addReadyCheck(name, check) {
    this.readyChecks.push({ name, check });
  }

  addLiveCheck(name, check) {
    this.liveChecks.push({ name, check });
  }

  setupEndpoints() {
    // Liveness probe - is the process alive?
    this.app.get('/health/live', async (req, res) => {
      if (this.isShuttingDown) {
        return res.status(503).json({ status: 'shutting_down' });
      }

      const results = await this.runChecks(this.liveChecks);
      const allPassed = results.every(r => r.passed);

      res.status(allPassed ? 200 : 503).json({
        status: allPassed ? 'healthy' : 'unhealthy',
        checks: results
      });
    });

    // Readiness probe - is the app ready to receive traffic?
    this.app.get('/health/ready', async (req, res) => {
      if (this.isShuttingDown || !this.isReady) {
        return res.status(503).json({
          status: 'not_ready',
          shutting_down: this.isShuttingDown
        });
      }

      const results = await this.runChecks(this.readyChecks);
      const allPassed = results.every(r => r.passed);

      res.status(allPassed ? 200 : 503).json({
        status: allPassed ? 'ready' : 'not_ready',
        checks: results
      });
    });

    // Startup probe
    this.app.get('/health/startup', (req, res) => {
      res.status(this.isReady ? 200 : 503).json({
        status: this.isReady ? 'started' : 'starting'
      });
    });

    // Combined health endpoint
    this.app.get('/health', async (req, res) => {
      const [liveResults, readyResults] = await Promise.all([
        this.runChecks(this.liveChecks),
        this.runChecks(this.readyChecks)
      ]);

      const isHealthy = liveResults.every(r => r.passed) &&
                        readyResults.every(r => r.passed) &&
                        !this.isShuttingDown;

      res.status(isHealthy ? 200 : 503).json({
        status: isHealthy ? 'healthy' : 'unhealthy',
        ready: this.isReady,
        shutting_down: this.isShuttingDown,
        timestamp: new Date().toISOString(),
        checks: {
          live: liveResults,
          ready: readyResults
        }
      });
    });
  }

  async runChecks(checks) {
    const results = await Promise.all(
      checks.map(async ({ name, check }) => {
        const startTime = Date.now();
        try {
          await check();
          return {
            name,
            passed: true,
            duration: Date.now() - startTime
          };
        } catch (error) {
          return {
            name,
            passed: false,
            error: error.message,
            duration: Date.now() - startTime
          };
        }
      })
    );
    return results;
  }

  setReady() {
    this.isReady = true;
  }

  setShuttingDown() {
    this.isShuttingDown = true;
    this.isReady = false;
  }
}

module.exports = { ContainerHealthCheck };
```

### Graceful Shutdown

```javascript
// src/shutdown/gracefulShutdown.js
class GracefulShutdown {
  constructor(server, options = {}) {
    this.server = server;
    this.forceTimeout = options.forceTimeout || 30000;
    this.handlers = [];
    this.isShuttingDown = false;
    this.connections = new Set();
  }

  register(name, handler, priority = 0) {
    this.handlers.push({ name, handler, priority });
    this.handlers.sort((a, b) => b.priority - a.priority);
  }

  trackConnections() {
    this.server.on('connection', (connection) => {
      this.connections.add(connection);

      connection.on('close', () => {
        this.connections.delete(connection);
      });
    });
  }

  async shutdown(signal) {
    if (this.isShuttingDown) {
      console.log('Shutdown already in progress');
      return;
    }

    this.isShuttingDown = true;
    console.log(`Received ${signal}, starting graceful shutdown...`);

    // Set force timeout
    const forceTimer = setTimeout(() => {
      console.error('Shutdown timeout, forcing exit');
      process.exit(1);
    }, this.forceTimeout);

    try {
      // Stop accepting new connections
      console.log('Stopping new connections...');
      await this.closeServer();

      // Close existing connections
      console.log(`Closing ${this.connections.size} active connections...`);
      await this.closeConnections();

      // Run shutdown handlers
      for (const { name, handler } of this.handlers) {
        console.log(`Running shutdown handler: ${name}`);
        try {
          await handler();
          console.log(`${name}: completed`);
        } catch (error) {
          console.error(`${name}: failed - ${error.message}`);
        }
      }

      clearTimeout(forceTimer);
      console.log('Graceful shutdown completed');
      process.exit(0);
    } catch (error) {
      console.error('Shutdown error:', error);
      clearTimeout(forceTimer);
      process.exit(1);
    }
  }

  closeServer() {
    return new Promise((resolve, reject) => {
      this.server.close((err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  async closeConnections() {
    for (const connection of this.connections) {
      connection.end();
    }

    // Wait for connections to close
    const timeout = 5000;
    const startTime = Date.now();

    while (this.connections.size > 0 && Date.now() - startTime < timeout) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Force destroy remaining connections
    for (const connection of this.connections) {
      connection.destroy();
    }
  }

  setupSignalHandlers() {
    process.on('SIGTERM', () => this.shutdown('SIGTERM'));
    process.on('SIGINT', () => this.shutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('Uncaught exception:', error);
      this.shutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled rejection:', reason);
    });
  }
}

// Usage example
function setupGracefulShutdown(app, dependencies) {
  const server = app.listen(process.env.PORT || 3000);

  const shutdown = new GracefulShutdown(server, {
    forceTimeout: 30000
  });

  shutdown.trackConnections();

  // Register shutdown handlers with priorities
  shutdown.register('database', async () => {
    await dependencies.database.close();
  }, 10);

  shutdown.register('redis', async () => {
    await dependencies.redis.quit();
  }, 9);

  shutdown.register('message-queue', async () => {
    await dependencies.messageQueue.close();
  }, 8);

  shutdown.register('metrics-flush', async () => {
    await dependencies.metrics.flush();
  }, 5);

  shutdown.setupSignalHandlers();

  return { server, shutdown };
}

module.exports = { GracefulShutdown, setupGracefulShutdown };
```

## 7. Logging and Debugging Containers

### Container Logging Configuration

```javascript
// src/logging/containerLogger.js
const winston = require('winston');

function createContainerLogger(options = {}) {
  const isContainer = process.env.CONTAINER === 'true' ||
                      process.env.KUBERNETES_SERVICE_HOST;

  const format = isContainer
    ? winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      )
    : winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          return `${timestamp} [${level}]: ${message} ${Object.keys(meta).length ? JSON.stringify(meta) : ''}`;
        })
      );

  return winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format,
    defaultMeta: {
      service: process.env.SERVICE_NAME || 'nodejs-app',
      version: process.env.SERVICE_VERSION || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      container_id: process.env.HOSTNAME,
      pod_name: process.env.POD_NAME,
      pod_namespace: process.env.POD_NAMESPACE
    },
    transports: [
      new winston.transports.Console({
        stderrLevels: ['error']
      })
    ]
  });
}

// Structured logging for containers
class ContainerLogger {
  constructor(baseLogger) {
    this.logger = baseLogger;
  }

  info(message, meta = {}) {
    this.logger.info(message, this.enrichMeta(meta));
  }

  error(message, error, meta = {}) {
    this.logger.error(message, this.enrichMeta({
      ...meta,
      error: {
        message: error?.message,
        stack: error?.stack,
        code: error?.code
      }
    }));
  }

  warn(message, meta = {}) {
    this.logger.warn(message, this.enrichMeta(meta));
  }

  debug(message, meta = {}) {
    this.logger.debug(message, this.enrichMeta(meta));
  }

  enrichMeta(meta) {
    return {
      ...meta,
      timestamp: new Date().toISOString(),
      memory: process.memoryUsage(),
      uptime: process.uptime()
    };
  }

  // Request logging
  logRequest(req, res, duration) {
    this.info('HTTP Request', {
      type: 'request',
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      correlationId: req.correlationId,
      userAgent: req.headers['user-agent'],
      ip: req.ip
    });
  }

  // Database query logging
  logQuery(query, duration, success = true) {
    this.debug('Database Query', {
      type: 'db_query',
      query: this.sanitizeQuery(query),
      duration,
      success
    });
  }

  sanitizeQuery(query) {
    return query
      .replace(/password\s*=\s*'[^']*'/gi, "password='***'")
      .replace(/token\s*=\s*'[^']*'/gi, "token='***'");
  }
}

module.exports = { createContainerLogger, ContainerLogger };
```

### Debug Container Script

```javascript
// scripts/debug-container.js
const Docker = require('dockerode');

class ContainerDebugger {
  constructor() {
    this.docker = new Docker();
  }

  async inspectContainer(containerId) {
    const container = this.docker.getContainer(containerId);
    const info = await container.inspect();

    return {
      id: info.Id,
      name: info.Name,
      state: info.State,
      config: {
        image: info.Config.Image,
        env: this.filterSensitiveEnv(info.Config.Env),
        cmd: info.Config.Cmd,
        workingDir: info.Config.WorkingDir
      },
      networkSettings: {
        ports: info.NetworkSettings.Ports,
        networks: Object.keys(info.NetworkSettings.Networks)
      },
      mounts: info.Mounts
    };
  }

  async getContainerStats(containerId) {
    const container = this.docker.getContainer(containerId);
    const stats = await container.stats({ stream: false });

    return {
      cpu: this.calculateCPUPercent(stats),
      memory: {
        used: stats.memory_stats.usage,
        limit: stats.memory_stats.limit,
        percent: (stats.memory_stats.usage / stats.memory_stats.limit) * 100
      },
      network: {
        rx_bytes: stats.networks?.eth0?.rx_bytes,
        tx_bytes: stats.networks?.eth0?.tx_bytes
      },
      io: {
        read: stats.blkio_stats?.io_service_bytes_recursive?.[0]?.value,
        write: stats.blkio_stats?.io_service_bytes_recursive?.[1]?.value
      }
    };
  }

  async getLogs(containerId, options = {}) {
    const container = this.docker.getContainer(containerId);

    const logs = await container.logs({
      stdout: true,
      stderr: true,
      tail: options.tail || 100,
      timestamps: true
    });

    return logs.toString('utf8').split('\n');
  }

  async execCommand(containerId, command) {
    const container = this.docker.getContainer(containerId);

    const exec = await container.exec({
      Cmd: ['sh', '-c', command],
      AttachStdout: true,
      AttachStderr: true
    });

    const stream = await exec.start();
    let output = '';

    stream.on('data', (chunk) => {
      output += chunk.toString('utf8');
    });

    await new Promise((resolve) => {
      stream.on('end', resolve);
    });

    return output;
  }

  calculateCPUPercent(stats) {
    const cpuDelta = stats.cpu_stats.cpu_usage.total_usage -
                     stats.precpu_stats.cpu_usage.total_usage;
    const systemDelta = stats.cpu_stats.system_cpu_usage -
                        stats.precpu_stats.system_cpu_usage;

    if (systemDelta > 0 && cpuDelta > 0) {
      return (cpuDelta / systemDelta) * stats.cpu_stats.online_cpus * 100;
    }
    return 0;
  }

  filterSensitiveEnv(envVars) {
    const sensitive = ['PASSWORD', 'SECRET', 'TOKEN', 'KEY', 'CREDENTIAL'];

    return envVars?.map(env => {
      const [key] = env.split('=');
      if (sensitive.some(s => key.toUpperCase().includes(s))) {
        return `${key}=***`;
      }
      return env;
    });
  }
}

module.exports = { ContainerDebugger };
```

## 8. Docker Networking

### Network Configuration

```yaml
# docker-compose.networking.yml
version: '3.8'

services:
  app:
    build: .
    networks:
      - frontend
      - backend
    ports:
      - "3000:3000"

  api:
    build: ./api
    networks:
      - backend
    expose:
      - "3001"

  db:
    image: postgres:15
    networks:
      - backend
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    networks:
      - backend
    volumes:
      - redis_data:/data

  nginx:
    image: nginx:alpine
    networks:
      - frontend
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro

networks:
  frontend:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16

  backend:
    driver: bridge
    internal: true  # No external access
    ipam:
      config:
        - subnet: 172.21.0.0/16

volumes:
  postgres_data:
  redis_data:
```

### Custom Network Driver

```javascript
// scripts/network-setup.js
const Docker = require('dockerode');

async function setupNetworks() {
  const docker = new Docker();

  // Create overlay network for swarm
  const overlayNetwork = await docker.createNetwork({
    Name: 'app-overlay',
    Driver: 'overlay',
    Attachable: true,
    IPAM: {
      Config: [{
        Subnet: '10.10.0.0/16',
        Gateway: '10.10.0.1'
      }]
    },
    Options: {
      'com.docker.network.driver.overlay.vxlanid_list': '4096'
    }
  });

  // Create bridge network with custom options
  const bridgeNetwork = await docker.createNetwork({
    Name: 'app-bridge',
    Driver: 'bridge',
    Options: {
      'com.docker.network.bridge.enable_icc': 'true',
      'com.docker.network.bridge.enable_ip_masquerade': 'true',
      'com.docker.network.bridge.host_binding_ipv4': '0.0.0.0',
      'com.docker.network.driver.mtu': '1500'
    }
  });

  console.log('Networks created successfully');
}

module.exports = { setupNetworks };
```

## 9. Kubernetes Deployment

### Kubernetes Manifests

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: nodejs-app
  labels:
    app: nodejs-app
spec:
  replicas: 3
  selector:
    matchLabels:
      app: nodejs-app
  template:
    metadata:
      labels:
        app: nodejs-app
      annotations:
        prometheus.io/scrape: "true"
        prometheus.io/port: "3000"
        prometheus.io/path: "/metrics"
    spec:
      serviceAccountName: nodejs-app
      securityContext:
        runAsNonRoot: true
        runAsUser: 1001
        fsGroup: 1001
      containers:
        - name: nodejs-app
          image: registry.example.com/nodejs-app:latest
          imagePullPolicy: Always
          ports:
            - containerPort: 3000
              protocol: TCP
          env:
            - name: NODE_ENV
              value: "production"
            - name: POD_NAME
              valueFrom:
                fieldRef:
                  fieldPath: metadata.name
            - name: POD_NAMESPACE
              valueFrom:
                fieldRef:
                  fieldPath: metadata.namespace
          envFrom:
            - configMapRef:
                name: nodejs-app-config
            - secretRef:
                name: nodejs-app-secrets
          resources:
            requests:
              memory: "256Mi"
              cpu: "200m"
            limits:
              memory: "512Mi"
              cpu: "500m"
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3000
            initialDelaySeconds: 15
            periodSeconds: 20
            timeoutSeconds: 5
            failureThreshold: 3
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 10
            timeoutSeconds: 3
            failureThreshold: 3
          startupProbe:
            httpGet:
              path: /health/startup
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 5
            failureThreshold: 30
          volumeMounts:
            - name: tmp
              mountPath: /tmp
            - name: logs
              mountPath: /app/logs
      volumes:
        - name: tmp
          emptyDir: {}
        - name: logs
          emptyDir: {}
      affinity:
        podAntiAffinity:
          preferredDuringSchedulingIgnoredDuringExecution:
            - weight: 100
              podAffinityTerm:
                labelSelector:
                  matchExpressions:
                    - key: app
                      operator: In
                      values:
                        - nodejs-app
                topologyKey: kubernetes.io/hostname
---
apiVersion: v1
kind: Service
metadata:
  name: nodejs-app
spec:
  type: ClusterIP
  ports:
    - port: 80
      targetPort: 3000
      protocol: TCP
  selector:
    app: nodejs-app
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: nodejs-app-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: nodejs-app
  minReplicas: 3
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: nodejs-app-ingress
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
spec:
  tls:
    - hosts:
        - app.example.com
      secretName: nodejs-app-tls
  rules:
    - host: app.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: nodejs-app
                port:
                  number: 80
```

### ConfigMap and Secrets

```yaml
# k8s/config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: nodejs-app-config
data:
  LOG_LEVEL: "info"
  PORT: "3000"
  METRICS_ENABLED: "true"
---
apiVersion: v1
kind: Secret
metadata:
  name: nodejs-app-secrets
type: Opaque
stringData:
  DATABASE_URL: postgres://user:pass@postgres:5432/app
  JWT_SECRET: your-super-secret-jwt-key
  REDIS_URL: redis://redis:6379
```

## 10. Production Best Practices

### Production Checklist

```javascript
// scripts/production-checklist.js
class ProductionChecklist {
  constructor(options = {}) {
    this.checks = [];
    this.results = [];
  }

  addCheck(name, check, category) {
    this.checks.push({ name, check, category });
  }

  async run() {
    console.log('Running production checklist...\n');

    for (const { name, check, category } of this.checks) {
      try {
        await check();
        this.results.push({ name, category, passed: true });
        console.log(`  [PASS] ${category}: ${name}`);
      } catch (error) {
        this.results.push({ name, category, passed: false, error: error.message });
        console.log(`  [FAIL] ${category}: ${name} - ${error.message}`);
      }
    }

    this.printSummary();
    return this.results.every(r => r.passed);
  }

  printSummary() {
    const passed = this.results.filter(r => r.passed).length;
    const total = this.results.length;

    console.log(`\n--- Summary ---`);
    console.log(`Passed: ${passed}/${total}`);

    if (passed < total) {
      console.log('\nFailed checks:');
      this.results
        .filter(r => !r.passed)
        .forEach(r => console.log(`  - ${r.name}: ${r.error}`));
    }
  }
}

// Setup production checks
const checklist = new ProductionChecklist();

// Security checks
checklist.addCheck(
  'Non-root user',
  async () => {
    if (process.getuid() === 0) {
      throw new Error('Running as root');
    }
  },
  'Security'
);

checklist.addCheck(
  'Environment variables',
  async () => {
    const required = ['NODE_ENV', 'JWT_SECRET', 'DATABASE_URL'];
    const missing = required.filter(v => !process.env[v]);
    if (missing.length > 0) {
      throw new Error(`Missing: ${missing.join(', ')}`);
    }
  },
  'Configuration'
);

checklist.addCheck(
  'Production NODE_ENV',
  async () => {
    if (process.env.NODE_ENV !== 'production') {
      throw new Error(`NODE_ENV is ${process.env.NODE_ENV}`);
    }
  },
  'Configuration'
);

checklist.addCheck(
  'Health endpoint',
  async () => {
    const http = require('http');
    const port = process.env.PORT || 3000;

    return new Promise((resolve, reject) => {
      http.get(`http://localhost:${port}/health`, (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else {
          reject(new Error(`Health check returned ${res.statusCode}`));
        }
      }).on('error', reject);
    });
  },
  'Health'
);

checklist.addCheck(
  'Memory limits',
  async () => {
    const used = process.memoryUsage().heapUsed / 1024 / 1024;
    const limit = 512; // MB
    if (used > limit * 0.9) {
      throw new Error(`Memory usage ${used.toFixed(0)}MB near limit`);
    }
  },
  'Resources'
);

module.exports = { ProductionChecklist, checklist };
```

### Docker Best Practices Summary

```dockerfile
# Dockerfile.best-practices

# 1. Use specific version tags
FROM node:20.10-alpine3.18 AS base

# 2. Add metadata
LABEL maintainer="team@example.com" \
      version="1.0.0" \
      description="Node.js application"

# 3. Update base image
RUN apk update && apk upgrade && rm -rf /var/cache/apk/*

# 4. Install dumb-init for signal handling
RUN apk add --no-cache dumb-init

# 5. Set working directory
WORKDIR /app

# 6. Create non-root user early
RUN addgroup -g 1001 -S appgroup && \
    adduser -u 1001 -S appuser -G appgroup

# 7. Install dependencies first (layer caching)
FROM base AS dependencies
COPY package*.json ./
RUN npm ci --only=production && \
    npm cache clean --force

# 8. Build stage
FROM base AS builder
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --production

# 9. Production stage
FROM base AS production

# 10. Set environment
ENV NODE_ENV=production \
    NPM_CONFIG_LOGLEVEL=warn

# 11. Copy only necessary files
COPY --from=builder --chown=appuser:appgroup /app/dist ./dist
COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --chown=appuser:appgroup package.json ./

# 12. Use non-root user
USER appuser

# 13. Expose port
EXPOSE 3000

# 14. Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

# 15. Use dumb-init as entrypoint
ENTRYPOINT ["/usr/bin/dumb-init", "--"]

# 16. Define command
CMD ["node", "dist/index.js"]
```

## Summary

Containerization with Docker for Node.js involves:

1. Understanding Docker architecture and layers
2. Writing efficient multi-stage Dockerfiles
3. Optimizing builds with proper layer caching
4. Using Docker Compose for development
5. Implementing container security best practices
6. Setting up health checks and graceful shutdown
7. Configuring proper logging for containers
8. Understanding Docker networking
9. Deploying to Kubernetes
10. Following production best practices

## Questions to Consider

1. How do you handle secrets in containerized environments?
2. What strategies do you use for debugging containers in production?
3. How do you manage container resource limits effectively?
4. What is your approach to container image versioning?
5. How do you handle persistent data in containerized applications?

## Course Completion

Congratulations on completing the Node.js course. You have covered:

1. Node.js fundamentals and async programming
2. Express.js and RESTful API development
3. Database integration with MongoDB and PostgreSQL
4. Authentication and security
5. Testing strategies
6. Performance optimization
7. Microservices architecture
8. Message queues and event-driven systems
9. Logging and monitoring
10. Error handling and debugging
11. CI/CD and deployment
12. Containerization with Docker

Continue practicing these concepts and building real-world applications to solidify your understanding.
