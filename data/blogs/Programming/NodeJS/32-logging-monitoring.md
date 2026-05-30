---
title: "Part 32: Logging and Monitoring in Node.js"
description: "Building observable applications with structured logging, metrics collection, distributed tracing, and alerting"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "logging", "monitoring", "observability", "prometheus", "elk-stack"]
difficulty: "Advanced"
readtime: "28"
---

# Part 32: Logging and Monitoring in Node.js

Building observable applications with structured logging, metrics collection, and alerting.

## Table of Contents
1. Introduction to Observability
2. Structured Logging with Winston
3. Log Aggregation with ELK Stack
4. Application Metrics with Prometheus
5. Distributed Tracing
6. Health Checks and Readiness Probes
7. Error Tracking with Sentry
8. Custom Dashboards with Grafana
9. Alerting Strategies
10. Production Logging Best Practices

## 1. Introduction to Observability

Observability enables understanding system behavior through external outputs.

### Three Pillars of Observability

```
+------------------+     +------------------+     +------------------+
|      LOGS        |     |     METRICS      |     |     TRACES       |
+------------------+     +------------------+     +------------------+
|                  |     |                  |     |                  |
| What happened?   |     | How is it        |     | Where did the    |
|                  |     | performing?      |     | request go?      |
|                  |     |                  |     |                  |
| - Error messages |     | - Request count  |     | - Service calls  |
| - Debug info     |     | - Response time  |     | - Dependencies   |
| - Audit trails   |     | - CPU/Memory     |     | - Bottlenecks    |
|                  |     | - Queue depth    |     | - Latency        |
+------------------+     +------------------+     +------------------+
         |                       |                       |
         +-----------------------------------------------+
                                 |
                    +------------------------+
                    |   UNIFIED DASHBOARD    |
                    +------------------------+
```

### Basic Observability Setup

```javascript
// src/observability/index.js
const winston = require('winston');
const promClient = require('prom-client');
const { trace } = require('@opentelemetry/api');

class ObservabilityManager {
  constructor(options = {}) {
    this.serviceName = options.serviceName || 'app';
    this.environment = options.environment || process.env.NODE_ENV || 'development';

    this.logger = null;
    this.metrics = null;
    this.tracer = null;
  }

  initialize() {
    this.setupLogging();
    this.setupMetrics();
    this.setupTracing();

    return this;
  }

  setupLogging() {
    this.logger = winston.createLogger({
      level: this.environment === 'production' ? 'info' : 'debug',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      defaultMeta: {
        service: this.serviceName,
        environment: this.environment
      },
      transports: [
        new winston.transports.Console({
          format: this.environment === 'development'
            ? winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
              )
            : winston.format.json()
        })
      ]
    });
  }

  setupMetrics() {
    // Enable default metrics
    promClient.collectDefaultMetrics({
      prefix: `${this.serviceName}_`,
      labels: { environment: this.environment }
    });

    this.metrics = {
      registry: promClient.register,
      client: promClient
    };
  }

  setupTracing() {
    this.tracer = trace.getTracer(this.serviceName);
  }

  getLogger() {
    return this.logger;
  }

  getMetrics() {
    return this.metrics;
  }

  getTracer() {
    return this.tracer;
  }
}

module.exports = { ObservabilityManager };
```

## 2. Structured Logging with Winston

### Advanced Logger Configuration

```javascript
// src/logging/logger.js
const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const { ElasticsearchTransport } = require('winston-elasticsearch');

class Logger {
  constructor(options = {}) {
    this.serviceName = options.serviceName || 'app';
    this.logLevel = options.logLevel || process.env.LOG_LEVEL || 'info';

    this.logger = this.createLogger(options);
  }

  createLogger(options) {
    const transports = this.createTransports(options);

    return winston.createLogger({
      level: this.logLevel,
      format: this.createFormat(),
      defaultMeta: {
        service: this.serviceName,
        version: process.env.SERVICE_VERSION || '1.0.0',
        hostname: require('os').hostname(),
        pid: process.pid
      },
      transports,
      exceptionHandlers: [
        new winston.transports.File({ filename: 'logs/exceptions.log' })
      ],
      rejectionHandlers: [
        new winston.transports.File({ filename: 'logs/rejections.log' })
      ]
    });
  }

  createFormat() {
    return winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
      winston.format.errors({ stack: true }),
      winston.format((info) => {
        // Add correlation ID if available
        const asyncLocalStorage = require('../context/asyncLocalStorage');
        const context = asyncLocalStorage.getStore();
        if (context?.correlationId) {
          info.correlationId = context.correlationId;
        }
        if (context?.userId) {
          info.userId = context.userId;
        }
        return info;
      })(),
      winston.format.json()
    );
  }

  createTransports(options) {
    const transports = [];

    // Console transport
    transports.push(new winston.transports.Console({
      format: process.env.NODE_ENV === 'development'
        ? winston.format.combine(
            winston.format.colorize(),
            winston.format.printf(this.devFormat)
          )
        : winston.format.json()
    }));

    // File transport with rotation
    if (options.fileLogging !== false) {
      transports.push(new DailyRotateFile({
        filename: 'logs/%DATE%-app.log',
        datePattern: 'YYYY-MM-DD',
        maxSize: '100m',
        maxFiles: '14d',
        compress: true
      }));

      // Separate error log
      transports.push(new DailyRotateFile({
        filename: 'logs/%DATE%-error.log',
        datePattern: 'YYYY-MM-DD',
        level: 'error',
        maxSize: '100m',
        maxFiles: '30d',
        compress: true
      }));
    }

    // Elasticsearch transport
    if (options.elasticsearch) {
      transports.push(new ElasticsearchTransport({
        level: 'info',
        clientOpts: {
          node: options.elasticsearch.node || 'http://localhost:9200',
          auth: options.elasticsearch.auth
        },
        indexPrefix: options.elasticsearch.indexPrefix || 'logs',
        indexSuffixPattern: 'YYYY.MM.DD',
        transformer: (logData) => this.elasticsearchTransformer(logData)
      }));
    }

    return transports;
  }

  devFormat(info) {
    const { timestamp, level, message, ...meta } = info;
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
    return `${timestamp} [${level}]: ${message} ${metaStr}`;
  }

  elasticsearchTransformer(logData) {
    return {
      '@timestamp': logData.timestamp || new Date().toISOString(),
      severity: logData.level,
      message: logData.message,
      service: logData.meta?.service,
      correlationId: logData.meta?.correlationId,
      fields: logData.meta
    };
  }

  // Logging methods with context
  info(message, meta = {}) {
    this.logger.info(message, meta);
  }

  warn(message, meta = {}) {
    this.logger.warn(message, meta);
  }

  error(message, error, meta = {}) {
    const errorMeta = error instanceof Error
      ? { error: { message: error.message, stack: error.stack, name: error.name } }
      : { error };

    this.logger.error(message, { ...errorMeta, ...meta });
  }

  debug(message, meta = {}) {
    this.logger.debug(message, meta);
  }

  // HTTP request logging
  httpRequest(req, res, duration) {
    const logData = {
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      duration,
      userAgent: req.headers['user-agent'],
      ip: req.ip || req.connection?.remoteAddress,
      contentLength: res.get?.('content-length'),
      correlationId: req.correlationId
    };

    if (res.statusCode >= 400) {
      this.warn('HTTP Request', logData);
    } else {
      this.info('HTTP Request', logData);
    }
  }

  // Database query logging
  dbQuery(query, duration, success = true) {
    const logData = {
      type: 'database',
      query: this.sanitizeQuery(query),
      duration,
      success
    };

    if (duration > 1000) {
      this.warn('Slow database query', logData);
    } else {
      this.debug('Database query', logData);
    }
  }

  sanitizeQuery(query) {
    // Remove sensitive data from queries
    return query
      .replace(/password\s*=\s*'[^']*'/gi, "password='***'")
      .replace(/token\s*=\s*'[^']*'/gi, "token='***'");
  }

  // Create child logger with additional context
  child(meta) {
    return {
      info: (message, additionalMeta = {}) =>
        this.info(message, { ...meta, ...additionalMeta }),
      warn: (message, additionalMeta = {}) =>
        this.warn(message, { ...meta, ...additionalMeta }),
      error: (message, error, additionalMeta = {}) =>
        this.error(message, error, { ...meta, ...additionalMeta }),
      debug: (message, additionalMeta = {}) =>
        this.debug(message, { ...meta, ...additionalMeta })
    };
  }
}

module.exports = { Logger };
```

### Request Logging Middleware

```javascript
// src/middleware/requestLogger.js
const morgan = require('morgan');
const { v4: uuidv4 } = require('uuid');

function createRequestLogger(logger) {
  // Custom morgan token for response time
  morgan.token('response-time-ms', (req, res) => {
    if (!req._startTime) return '';
    const diff = process.hrtime(req._startTime);
    return (diff[0] * 1e3 + diff[1] * 1e-6).toFixed(3);
  });

  // Custom token for correlation ID
  morgan.token('correlation-id', (req) => req.correlationId);

  return [
    // Add correlation ID
    (req, res, next) => {
      req._startTime = process.hrtime();
      req.correlationId = req.headers['x-correlation-id'] || uuidv4();
      res.setHeader('x-correlation-id', req.correlationId);
      next();
    },

    // Morgan logging
    morgan((tokens, req, res) => {
      const logData = {
        method: tokens.method(req, res),
        url: tokens.url(req, res),
        status: parseInt(tokens.status(req, res)),
        responseTime: parseFloat(tokens['response-time-ms'](req, res)),
        contentLength: tokens.res(req, res, 'content-length'),
        correlationId: tokens['correlation-id'](req, res),
        userAgent: tokens['user-agent'](req, res),
        ip: tokens['remote-addr'](req, res)
      };

      // Log to Winston
      const level = logData.status >= 500 ? 'error' :
                    logData.status >= 400 ? 'warn' : 'info';

      logger[level]('HTTP Request', logData);

      return null; // Don't output to stdout
    })
  ];
}

// Detailed request/response logging
function verboseRequestLogger(logger) {
  return (req, res, next) => {
    const startTime = process.hrtime();
    const correlationId = req.headers['x-correlation-id'] || uuidv4();

    req.correlationId = correlationId;
    res.setHeader('x-correlation-id', correlationId);

    // Log request
    logger.debug('Incoming request', {
      correlationId,
      method: req.method,
      url: req.originalUrl,
      headers: sanitizeHeaders(req.headers),
      query: req.query,
      body: sanitizeBody(req.body)
    });

    // Capture response
    const originalSend = res.send;
    res.send = function(body) {
      res._body = body;
      return originalSend.call(this, body);
    };

    res.on('finish', () => {
      const duration = getDurationMs(startTime);

      logger.info('Request completed', {
        correlationId,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        duration,
        responseSize: res._body?.length || 0
      });
    });

    next();
  };
}

function sanitizeHeaders(headers) {
  const sanitized = { ...headers };
  const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key'];

  sensitiveHeaders.forEach(header => {
    if (sanitized[header]) {
      sanitized[header] = '***';
    }
  });

  return sanitized;
}

function sanitizeBody(body) {
  if (!body) return body;

  const sanitized = { ...body };
  const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'creditCard'];

  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '***';
    }
  });

  return sanitized;
}

function getDurationMs(startTime) {
  const diff = process.hrtime(startTime);
  return (diff[0] * 1e3 + diff[1] * 1e-6).toFixed(3);
}

module.exports = { createRequestLogger, verboseRequestLogger };
```

## 3. Log Aggregation with ELK Stack

### Logstash Configuration

```javascript
// config/logstash.conf
/*
input {
  tcp {
    port => 5000
    codec => json_lines
  }
  beats {
    port => 5044
  }
}

filter {
  if [type] == "nodejs" {
    json {
      source => "message"
    }

    date {
      match => ["timestamp", "ISO8601"]
      target => "@timestamp"
    }

    if [error][stack] {
      mutate {
        add_field => { "has_error" => "true" }
      }
    }

    geoip {
      source => "ip"
      target => "geoip"
    }
  }
}

output {
  elasticsearch {
    hosts => ["elasticsearch:9200"]
    index => "logs-%{service}-%{+YYYY.MM.dd}"
  }
}
*/

// Winston transport for Logstash
const winston = require('winston');
const net = require('net');

class LogstashTransport extends winston.Transport {
  constructor(options = {}) {
    super(options);

    this.host = options.host || 'localhost';
    this.port = options.port || 5000;
    this.timeout = options.timeout || 5000;
    this.maxRetries = options.maxRetries || 3;
    this.retryInterval = options.retryInterval || 1000;

    this.socket = null;
    this.connected = false;
    this.buffer = [];
    this.maxBufferSize = options.maxBufferSize || 1000;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.socket = new net.Socket();

      this.socket.setTimeout(this.timeout);

      this.socket.connect(this.port, this.host, () => {
        this.connected = true;
        this.flushBuffer();
        resolve();
      });

      this.socket.on('error', (err) => {
        this.connected = false;
        console.error('Logstash connection error:', err.message);
        this.reconnect();
      });

      this.socket.on('close', () => {
        this.connected = false;
        this.reconnect();
      });

      this.socket.on('timeout', () => {
        this.socket.destroy();
        reject(new Error('Connection timeout'));
      });
    });
  }

  async reconnect() {
    let retries = 0;

    while (retries < this.maxRetries && !this.connected) {
      await new Promise(resolve => setTimeout(resolve, this.retryInterval));
      retries++;

      try {
        await this.connect();
      } catch (error) {
        console.error(`Logstash reconnect attempt ${retries} failed`);
      }
    }
  }

  log(info, callback) {
    setImmediate(() => this.emit('logged', info));

    const logEntry = JSON.stringify({
      ...info,
      type: 'nodejs',
      '@timestamp': new Date().toISOString()
    }) + '\n';

    if (this.connected && this.socket) {
      this.socket.write(logEntry);
    } else {
      this.addToBuffer(logEntry);
    }

    callback();
  }

  addToBuffer(entry) {
    if (this.buffer.length >= this.maxBufferSize) {
      this.buffer.shift(); // Remove oldest entry
    }
    this.buffer.push(entry);
  }

  flushBuffer() {
    while (this.buffer.length > 0 && this.connected) {
      const entry = this.buffer.shift();
      this.socket.write(entry);
    }
  }

  close() {
    if (this.socket) {
      this.socket.end();
      this.socket = null;
    }
    this.connected = false;
  }
}

module.exports = { LogstashTransport };
```

### Filebeat Configuration

```yaml
# filebeat.yml
filebeat.inputs:
  - type: log
    enabled: true
    paths:
      - /var/log/nodejs/*.log
    json.keys_under_root: true
    json.add_error_key: true
    fields:
      type: nodejs
    fields_under_root: true

  - type: container
    enabled: true
    paths:
      - /var/lib/docker/containers/*/*.log
    processors:
      - add_docker_metadata: ~

processors:
  - add_host_metadata: ~
  - add_cloud_metadata: ~

output.elasticsearch:
  hosts: ["${ELASTICSEARCH_HOST:localhost:9200}"]
  index: "logs-%{[fields.service]}-%{+yyyy.MM.dd}"

setup.kibana:
  host: "${KIBANA_HOST:localhost:5601}"

setup.template.name: "logs"
setup.template.pattern: "logs-*"
```

## 4. Application Metrics with Prometheus

### Metrics Collection

```javascript
// src/metrics/prometheus.js
const promClient = require('prom-client');

class MetricsCollector {
  constructor(options = {}) {
    this.prefix = options.prefix || 'app';
    this.registry = new promClient.Registry();

    // Add default labels
    this.registry.setDefaultLabels({
      service: options.serviceName || 'unknown',
      environment: process.env.NODE_ENV || 'development'
    });

    // Collect default metrics
    promClient.collectDefaultMetrics({
      register: this.registry,
      prefix: `${this.prefix}_`
    });

    this.initializeMetrics();
  }

  initializeMetrics() {
    // HTTP metrics
    this.httpRequestDuration = new promClient.Histogram({
      name: `${this.prefix}_http_request_duration_seconds`,
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.001, 0.005, 0.015, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 1, 2, 5]
    });
    this.registry.registerMetric(this.httpRequestDuration);

    this.httpRequestTotal = new promClient.Counter({
      name: `${this.prefix}_http_requests_total`,
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status_code']
    });
    this.registry.registerMetric(this.httpRequestTotal);

    this.httpRequestsInProgress = new promClient.Gauge({
      name: `${this.prefix}_http_requests_in_progress`,
      help: 'Number of HTTP requests in progress',
      labelNames: ['method']
    });
    this.registry.registerMetric(this.httpRequestsInProgress);

    // Database metrics
    this.dbQueryDuration = new promClient.Histogram({
      name: `${this.prefix}_db_query_duration_seconds`,
      help: 'Duration of database queries in seconds',
      labelNames: ['operation', 'table', 'success'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5]
    });
    this.registry.registerMetric(this.dbQueryDuration);

    this.dbConnectionPool = new promClient.Gauge({
      name: `${this.prefix}_db_connection_pool`,
      help: 'Database connection pool status',
      labelNames: ['state']
    });
    this.registry.registerMetric(this.dbConnectionPool);

    // Cache metrics
    this.cacheHits = new promClient.Counter({
      name: `${this.prefix}_cache_hits_total`,
      help: 'Total cache hits',
      labelNames: ['cache']
    });
    this.registry.registerMetric(this.cacheHits);

    this.cacheMisses = new promClient.Counter({
      name: `${this.prefix}_cache_misses_total`,
      help: 'Total cache misses',
      labelNames: ['cache']
    });
    this.registry.registerMetric(this.cacheMisses);

    // Business metrics
    this.businessEvents = new promClient.Counter({
      name: `${this.prefix}_business_events_total`,
      help: 'Total business events',
      labelNames: ['event_type', 'status']
    });
    this.registry.registerMetric(this.businessEvents);

    // Error metrics
    this.errorsTotal = new promClient.Counter({
      name: `${this.prefix}_errors_total`,
      help: 'Total errors',
      labelNames: ['type', 'code']
    });
    this.registry.registerMetric(this.errorsTotal);

    // External service metrics
    this.externalCallDuration = new promClient.Histogram({
      name: `${this.prefix}_external_call_duration_seconds`,
      help: 'Duration of external service calls',
      labelNames: ['service', 'operation', 'status'],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
    });
    this.registry.registerMetric(this.externalCallDuration);
  }

  // HTTP metrics methods
  observeHttpRequest(method, route, statusCode, duration) {
    const labels = { method, route, status_code: statusCode };
    this.httpRequestDuration.observe(labels, duration);
    this.httpRequestTotal.inc(labels);
  }

  incHttpInProgress(method) {
    this.httpRequestsInProgress.inc({ method });
  }

  decHttpInProgress(method) {
    this.httpRequestsInProgress.dec({ method });
  }

  // Database metrics methods
  observeDbQuery(operation, table, success, duration) {
    this.dbQueryDuration.observe(
      { operation, table, success: String(success) },
      duration
    );
  }

  setDbPoolSize(active, idle, waiting) {
    this.dbConnectionPool.set({ state: 'active' }, active);
    this.dbConnectionPool.set({ state: 'idle' }, idle);
    this.dbConnectionPool.set({ state: 'waiting' }, waiting);
  }

  // Cache metrics methods
  recordCacheHit(cache) {
    this.cacheHits.inc({ cache });
  }

  recordCacheMiss(cache) {
    this.cacheMisses.inc({ cache });
  }

  // Business metrics methods
  recordBusinessEvent(eventType, status = 'success') {
    this.businessEvents.inc({ event_type: eventType, status });
  }

  // Error metrics methods
  recordError(type, code = 'unknown') {
    this.errorsTotal.inc({ type, code });
  }

  // External call metrics methods
  observeExternalCall(service, operation, status, duration) {
    this.externalCallDuration.observe(
      { service, operation, status },
      duration
    );
  }

  // Get metrics for Prometheus scraping
  async getMetrics() {
    return this.registry.metrics();
  }

  // Get content type
  getContentType() {
    return this.registry.contentType;
  }

  // Custom metric creation
  createCounter(name, help, labelNames = []) {
    const counter = new promClient.Counter({
      name: `${this.prefix}_${name}`,
      help,
      labelNames
    });
    this.registry.registerMetric(counter);
    return counter;
  }

  createGauge(name, help, labelNames = []) {
    const gauge = new promClient.Gauge({
      name: `${this.prefix}_${name}`,
      help,
      labelNames
    });
    this.registry.registerMetric(gauge);
    return gauge;
  }

  createHistogram(name, help, labelNames = [], buckets = undefined) {
    const histogram = new promClient.Histogram({
      name: `${this.prefix}_${name}`,
      help,
      labelNames,
      buckets
    });
    this.registry.registerMetric(histogram);
    return histogram;
  }
}

module.exports = { MetricsCollector };
```

### Express Metrics Middleware

```javascript
// src/middleware/metrics.js
function metricsMiddleware(metricsCollector) {
  return (req, res, next) => {
    const startTime = process.hrtime();
    const method = req.method;

    // Increment in-progress requests
    metricsCollector.incHttpInProgress(method);

    // Get route pattern
    const route = req.route?.path || req.path || 'unknown';

    res.on('finish', () => {
      const duration = getDurationInSeconds(startTime);
      const statusCode = res.statusCode;

      // Record metrics
      metricsCollector.observeHttpRequest(method, route, statusCode, duration);
      metricsCollector.decHttpInProgress(method);
    });

    next();
  };
}

function getDurationInSeconds(startTime) {
  const diff = process.hrtime(startTime);
  return diff[0] + diff[1] / 1e9;
}

// Metrics endpoint
function metricsEndpoint(metricsCollector) {
  return async (req, res) => {
    try {
      res.set('Content-Type', metricsCollector.getContentType());
      res.end(await metricsCollector.getMetrics());
    } catch (error) {
      res.status(500).end(error.message);
    }
  };
}

module.exports = { metricsMiddleware, metricsEndpoint };
```

## 5. Distributed Tracing

### OpenTelemetry Setup

```javascript
// src/tracing/setup.js
const { NodeSDK } = require('@opentelemetry/sdk-node');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
const { Resource } = require('@opentelemetry/resources');
const { SemanticResourceAttributes } = require('@opentelemetry/semantic-conventions');
const { BatchSpanProcessor } = require('@opentelemetry/sdk-trace-base');

function initTracing(options = {}) {
  const serviceName = options.serviceName || process.env.SERVICE_NAME || 'nodejs-app';
  const serviceVersion = options.serviceVersion || process.env.SERVICE_VERSION || '1.0.0';

  const exporter = new OTLPTraceExporter({
    url: options.collectorUrl || process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318/v1/traces'
  });

  const sdk = new NodeSDK({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
      [SemanticResourceAttributes.SERVICE_VERSION]: serviceVersion,
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development'
    }),
    spanProcessor: new BatchSpanProcessor(exporter, {
      maxQueueSize: 2048,
      maxExportBatchSize: 512,
      scheduledDelayMillis: 5000,
      exportTimeoutMillis: 30000
    }),
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-http': {
          requestHook: (span, request) => {
            span.setAttribute('http.request_id', request.headers?.['x-request-id']);
          },
          responseHook: (span, response) => {
            span.setAttribute('http.response_content_length', response.headers?.['content-length']);
          }
        },
        '@opentelemetry/instrumentation-express': {
          enabled: true
        },
        '@opentelemetry/instrumentation-mongodb': {
          enabled: true,
          enhancedDatabaseReporting: true
        },
        '@opentelemetry/instrumentation-redis': {
          enabled: true
        },
        '@opentelemetry/instrumentation-pg': {
          enabled: true
        }
      })
    ]
  });

  // Start SDK
  sdk.start();

  // Graceful shutdown
  process.on('SIGTERM', () => {
    sdk.shutdown()
      .then(() => console.log('Tracing shutdown complete'))
      .catch(err => console.error('Error shutting down tracing', err))
      .finally(() => process.exit(0));
  });

  return sdk;
}

module.exports = { initTracing };
```

### Custom Span Creation

```javascript
// src/tracing/tracer.js
const { trace, SpanStatusCode, context } = require('@opentelemetry/api');

class Tracer {
  constructor(serviceName) {
    this.tracer = trace.getTracer(serviceName);
  }

  // Create a span for a function
  async withSpan(name, fn, options = {}) {
    const span = this.tracer.startSpan(name, options);

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        const result = await fn(span);
        span.setStatus({ code: SpanStatusCode.OK });
        return result;
      } catch (error) {
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: error.message
        });
        span.recordException(error);
        throw error;
      } finally {
        span.end();
      }
    });
  }

  // Create a span for database operations
  async traceDbOperation(operation, table, fn) {
    return this.withSpan(`db.${operation}`, async (span) => {
      span.setAttribute('db.operation', operation);
      span.setAttribute('db.table', table);

      const startTime = Date.now();
      const result = await fn();
      const duration = Date.now() - startTime;

      span.setAttribute('db.duration_ms', duration);

      return result;
    }, {
      attributes: {
        'span.kind': 'client',
        'db.system': 'mongodb'
      }
    });
  }

  // Create a span for external HTTP calls
  async traceExternalCall(service, operation, fn) {
    return this.withSpan(`external.${service}.${operation}`, async (span) => {
      span.setAttribute('external.service', service);
      span.setAttribute('external.operation', operation);

      const startTime = Date.now();
      const result = await fn();
      const duration = Date.now() - startTime;

      span.setAttribute('external.duration_ms', duration);

      return result;
    }, {
      attributes: {
        'span.kind': 'client'
      }
    });
  }

  // Add event to current span
  addEvent(name, attributes = {}) {
    const span = trace.getSpan(context.active());
    if (span) {
      span.addEvent(name, attributes);
    }
  }

  // Set attribute on current span
  setAttribute(key, value) {
    const span = trace.getSpan(context.active());
    if (span) {
      span.setAttribute(key, value);
    }
  }

  // Get current trace ID
  getTraceId() {
    const span = trace.getSpan(context.active());
    return span?.spanContext().traceId;
  }

  // Get current span ID
  getSpanId() {
    const span = trace.getSpan(context.active());
    return span?.spanContext().spanId;
  }
}

module.exports = { Tracer };
```

## 6. Health Checks and Readiness Probes

### Health Check Implementation

```javascript
// src/health/healthCheck.js
class HealthChecker {
  constructor() {
    this.checks = new Map();
    this.status = 'starting';
  }

  register(name, check, options = {}) {
    this.checks.set(name, {
      check,
      critical: options.critical !== false,
      timeout: options.timeout || 5000,
      lastResult: null,
      lastCheck: null
    });
  }

  async runCheck(name) {
    const checkInfo = this.checks.get(name);
    if (!checkInfo) {
      throw new Error(`Check ${name} not found`);
    }

    const startTime = Date.now();

    try {
      const result = await Promise.race([
        checkInfo.check(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), checkInfo.timeout)
        )
      ]);

      checkInfo.lastResult = {
        status: 'healthy',
        duration: Date.now() - startTime,
        details: result
      };
    } catch (error) {
      checkInfo.lastResult = {
        status: 'unhealthy',
        duration: Date.now() - startTime,
        error: error.message
      };
    }

    checkInfo.lastCheck = new Date();
    return checkInfo.lastResult;
  }

  async runAllChecks() {
    const results = {};

    for (const [name] of this.checks) {
      results[name] = await this.runCheck(name);
    }

    // Determine overall status
    const criticalUnhealthy = Array.from(this.checks.entries())
      .filter(([name, info]) => info.critical && results[name].status === 'unhealthy');

    const status = criticalUnhealthy.length > 0 ? 'unhealthy' :
      Object.values(results).some(r => r.status === 'unhealthy') ? 'degraded' : 'healthy';

    return {
      status,
      timestamp: new Date().toISOString(),
      checks: results
    };
  }

  // Liveness check - is the application running?
  async liveness() {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString()
    };
  }

  // Readiness check - is the application ready to receive traffic?
  async readiness() {
    const results = await this.runAllChecks();
    return {
      ready: results.status !== 'unhealthy',
      ...results
    };
  }

  setStatus(status) {
    this.status = status;
  }

  getStatus() {
    return this.status;
  }
}

// Common health checks
const healthChecks = {
  database: (mongoose) => async () => {
    const state = mongoose.connection.readyState;
    if (state !== 1) {
      throw new Error(`Database not connected (state: ${state})`);
    }

    // Try a simple query
    await mongoose.connection.db.admin().ping();

    return { connected: true };
  },

  redis: (redisClient) => async () => {
    const result = await redisClient.ping();
    if (result !== 'PONG') {
      throw new Error('Redis ping failed');
    }
    return { connected: true };
  },

  externalService: (url) => async () => {
    const response = await fetch(url, { timeout: 3000 });
    if (!response.ok) {
      throw new Error(`External service returned ${response.status}`);
    }
    return { status: response.status };
  },

  diskSpace: (threshold = 90) => async () => {
    const { execSync } = require('child_process');
    const output = execSync("df -h / | tail -1 | awk '{print $5}'").toString();
    const usagePercent = parseInt(output.replace('%', ''));

    if (usagePercent > threshold) {
      throw new Error(`Disk usage ${usagePercent}% exceeds threshold ${threshold}%`);
    }

    return { usage: usagePercent };
  },

  memory: (threshold = 90) => () => {
    const used = process.memoryUsage();
    const heapUsedPercent = (used.heapUsed / used.heapTotal) * 100;

    if (heapUsedPercent > threshold) {
      throw new Error(`Memory usage ${heapUsedPercent.toFixed(1)}% exceeds threshold`);
    }

    return {
      heapUsed: Math.round(used.heapUsed / 1024 / 1024),
      heapTotal: Math.round(used.heapTotal / 1024 / 1024),
      usagePercent: heapUsedPercent.toFixed(1)
    };
  }
};

module.exports = { HealthChecker, healthChecks };
```

### Express Health Endpoints

```javascript
// src/routes/health.js
const express = require('express');

function createHealthRouter(healthChecker) {
  const router = express.Router();

  // Liveness probe
  router.get('/live', async (req, res) => {
    const result = await healthChecker.liveness();
    res.json(result);
  });

  // Readiness probe
  router.get('/ready', async (req, res) => {
    const result = await healthChecker.readiness();
    const statusCode = result.ready ? 200 : 503;
    res.status(statusCode).json(result);
  });

  // Detailed health status
  router.get('/', async (req, res) => {
    const result = await healthChecker.runAllChecks();
    const statusCode = result.status === 'healthy' ? 200 :
                       result.status === 'degraded' ? 200 : 503;
    res.status(statusCode).json(result);
  });

  // Individual check
  router.get('/:checkName', async (req, res) => {
    try {
      const result = await healthChecker.runCheck(req.params.checkName);
      const statusCode = result.status === 'healthy' ? 200 : 503;
      res.status(statusCode).json(result);
    } catch (error) {
      res.status(404).json({ error: error.message });
    }
  });

  return router;
}

module.exports = { createHealthRouter };
```

## 7. Error Tracking with Sentry

### Sentry Integration

```javascript
// src/errors/sentry.js
const Sentry = require('@sentry/node');
const { ProfilingIntegration } = require('@sentry/profiling-node');

function initSentry(options = {}) {
  Sentry.init({
    dsn: options.dsn || process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    release: options.release || process.env.SERVICE_VERSION,

    // Performance monitoring
    tracesSampleRate: options.tracesSampleRate || 0.1,

    // Profiling
    profilesSampleRate: options.profilesSampleRate || 0.1,

    integrations: [
      new ProfilingIntegration(),
      new Sentry.Integrations.Http({ tracing: true }),
      new Sentry.Integrations.Express({ app: options.app }),
      new Sentry.Integrations.Mongo({ useMongoose: true })
    ],

    // Filter sensitive data
    beforeSend(event, hint) {
      // Scrub sensitive data
      if (event.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
      }

      if (event.request?.data) {
        event.request.data = scrubSensitiveData(event.request.data);
      }

      // Don't send expected errors
      const error = hint.originalException;
      if (error?.isExpected) {
        return null;
      }

      return event;
    },

    // Fingerprinting for better grouping
    beforeSendTransaction(event) {
      // Normalize transaction names
      if (event.transaction) {
        event.transaction = normalizeTransactionName(event.transaction);
      }
      return event;
    }
  });

  return Sentry;
}

function scrubSensitiveData(data) {
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return data;
    }
  }

  const sensitiveKeys = ['password', 'token', 'secret', 'apiKey', 'creditCard', 'ssn'];
  const scrubbed = { ...data };

  for (const key of Object.keys(scrubbed)) {
    if (sensitiveKeys.some(sk => key.toLowerCase().includes(sk))) {
      scrubbed[key] = '[REDACTED]';
    }
  }

  return scrubbed;
}

function normalizeTransactionName(name) {
  // Replace UUIDs with placeholder
  return name.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id');
}

// Express middleware
function sentryMiddleware(app) {
  // Request handler - must be first
  app.use(Sentry.Handlers.requestHandler({
    user: ['id', 'email', 'username']
  }));

  // Tracing handler - creates transaction
  app.use(Sentry.Handlers.tracingHandler());

  return {
    // Error handler - must be after routes, before other error handlers
    errorHandler: Sentry.Handlers.errorHandler({
      shouldHandleError(error) {
        // Report 500 errors
        return error.status >= 500 || !error.status;
      }
    })
  };
}

// Manual error reporting
class ErrorReporter {
  static captureException(error, context = {}) {
    Sentry.withScope((scope) => {
      // Add context
      if (context.user) {
        scope.setUser(context.user);
      }

      if (context.tags) {
        for (const [key, value] of Object.entries(context.tags)) {
          scope.setTag(key, value);
        }
      }

      if (context.extra) {
        for (const [key, value] of Object.entries(context.extra)) {
          scope.setExtra(key, value);
        }
      }

      scope.setLevel(context.level || 'error');

      Sentry.captureException(error);
    });
  }

  static captureMessage(message, context = {}) {
    Sentry.withScope((scope) => {
      if (context.tags) {
        for (const [key, value] of Object.entries(context.tags)) {
          scope.setTag(key, value);
        }
      }

      scope.setLevel(context.level || 'info');

      Sentry.captureMessage(message);
    });
  }

  static addBreadcrumb(breadcrumb) {
    Sentry.addBreadcrumb({
      category: breadcrumb.category || 'default',
      message: breadcrumb.message,
      level: breadcrumb.level || 'info',
      data: breadcrumb.data
    });
  }
}

module.exports = { initSentry, sentryMiddleware, ErrorReporter };
```

## 8. Custom Dashboards with Grafana

### Grafana Dashboard JSON

```javascript
// dashboards/nodejs-app.json
const nodejsDashboard = {
  title: 'Node.js Application Dashboard',
  tags: ['nodejs', 'application'],
  timezone: 'browser',
  refresh: '10s',
  panels: [
    // Request Rate Panel
    {
      id: 1,
      title: 'Request Rate',
      type: 'graph',
      gridPos: { x: 0, y: 0, w: 12, h: 8 },
      targets: [
        {
          expr: 'sum(rate(app_http_requests_total[5m])) by (method)',
          legendFormat: '{{method}}'
        }
      ]
    },
    // Response Time Panel
    {
      id: 2,
      title: 'Response Time (p95)',
      type: 'graph',
      gridPos: { x: 12, y: 0, w: 12, h: 8 },
      targets: [
        {
          expr: 'histogram_quantile(0.95, sum(rate(app_http_request_duration_seconds_bucket[5m])) by (le, route))',
          legendFormat: '{{route}}'
        }
      ]
    },
    // Error Rate Panel
    {
      id: 3,
      title: 'Error Rate',
      type: 'graph',
      gridPos: { x: 0, y: 8, w: 12, h: 8 },
      targets: [
        {
          expr: 'sum(rate(app_http_requests_total{status_code=~"5.."}[5m])) / sum(rate(app_http_requests_total[5m])) * 100',
          legendFormat: 'Error Rate %'
        }
      ]
    },
    // Memory Usage Panel
    {
      id: 4,
      title: 'Memory Usage',
      type: 'graph',
      gridPos: { x: 12, y: 8, w: 12, h: 8 },
      targets: [
        {
          expr: 'process_resident_memory_bytes / 1024 / 1024',
          legendFormat: 'RSS (MB)'
        },
        {
          expr: 'nodejs_heap_size_used_bytes / 1024 / 1024',
          legendFormat: 'Heap Used (MB)'
        }
      ]
    },
    // Active Connections Panel
    {
      id: 5,
      title: 'Active Connections',
      type: 'stat',
      gridPos: { x: 0, y: 16, w: 6, h: 4 },
      targets: [
        {
          expr: 'sum(app_http_requests_in_progress)'
        }
      ]
    },
    // Event Loop Lag Panel
    {
      id: 6,
      title: 'Event Loop Lag',
      type: 'gauge',
      gridPos: { x: 6, y: 16, w: 6, h: 4 },
      targets: [
        {
          expr: 'nodejs_eventloop_lag_seconds * 1000',
          legendFormat: 'Lag (ms)'
        }
      ]
    }
  ]
};

// Dashboard provisioning
function generateDashboard(serviceName) {
  return {
    ...nodejsDashboard,
    title: `${serviceName} Dashboard`,
    uid: `${serviceName.toLowerCase()}-dashboard`,
    panels: nodejsDashboard.panels.map(panel => ({
      ...panel,
      targets: panel.targets.map(target => ({
        ...target,
        expr: target.expr.replace(/app_/g, `${serviceName.toLowerCase()}_`)
      }))
    }))
  };
}

module.exports = { nodejsDashboard, generateDashboard };
```

## 9. Alerting Strategies

### Alert Rules Configuration

```javascript
// alerts/rules.js
const alertRules = {
  groups: [
    {
      name: 'nodejs-application',
      rules: [
        // High Error Rate
        {
          alert: 'HighErrorRate',
          expr: 'sum(rate(app_http_requests_total{status_code=~"5.."}[5m])) / sum(rate(app_http_requests_total[5m])) > 0.05',
          for: '5m',
          labels: {
            severity: 'critical'
          },
          annotations: {
            summary: 'High error rate detected',
            description: 'Error rate is {{ $value | printf "%.2f" }}% (threshold: 5%)'
          }
        },

        // High Response Time
        {
          alert: 'HighResponseTime',
          expr: 'histogram_quantile(0.95, sum(rate(app_http_request_duration_seconds_bucket[5m])) by (le)) > 2',
          for: '5m',
          labels: {
            severity: 'warning'
          },
          annotations: {
            summary: 'High response time detected',
            description: 'P95 response time is {{ $value | printf "%.2f" }}s (threshold: 2s)'
          }
        },

        // High Memory Usage
        {
          alert: 'HighMemoryUsage',
          expr: 'process_resident_memory_bytes / 1024 / 1024 > 1024',
          for: '10m',
          labels: {
            severity: 'warning'
          },
          annotations: {
            summary: 'High memory usage',
            description: 'Memory usage is {{ $value | printf "%.0f" }}MB (threshold: 1GB)'
          }
        },

        // Event Loop Blocked
        {
          alert: 'EventLoopBlocked',
          expr: 'nodejs_eventloop_lag_seconds > 0.1',
          for: '1m',
          labels: {
            severity: 'critical'
          },
          annotations: {
            summary: 'Event loop is blocked',
            description: 'Event loop lag is {{ $value | printf "%.3f" }}s (threshold: 100ms)'
          }
        },

        // Service Down
        {
          alert: 'ServiceDown',
          expr: 'up{job="nodejs-app"} == 0',
          for: '1m',
          labels: {
            severity: 'critical'
          },
          annotations: {
            summary: 'Service is down',
            description: 'Service {{ $labels.instance }} is not responding'
          }
        },

        // Database Connection Issues
        {
          alert: 'DatabaseConnectionIssues',
          expr: 'app_db_connection_pool{state="waiting"} > 5',
          for: '5m',
          labels: {
            severity: 'warning'
          },
          annotations: {
            summary: 'Database connection pool exhaustion',
            description: '{{ $value }} connections waiting for database'
          }
        }
      ]
    }
  ]
};

// Alert manager configuration
class AlertManager {
  constructor(options = {}) {
    this.webhookUrl = options.webhookUrl;
    this.slackWebhook = options.slackWebhook;
    this.emailConfig = options.emailConfig;
    this.thresholds = options.thresholds || {};
  }

  async checkAndAlert(metrics) {
    const alerts = [];

    // Check error rate
    if (metrics.errorRate > (this.thresholds.errorRate || 0.05)) {
      alerts.push({
        name: 'HighErrorRate',
        severity: 'critical',
        value: metrics.errorRate,
        threshold: this.thresholds.errorRate || 0.05
      });
    }

    // Check response time
    if (metrics.p95ResponseTime > (this.thresholds.responseTime || 2)) {
      alerts.push({
        name: 'HighResponseTime',
        severity: 'warning',
        value: metrics.p95ResponseTime,
        threshold: this.thresholds.responseTime || 2
      });
    }

    // Check memory
    if (metrics.memoryUsageMB > (this.thresholds.memoryMB || 1024)) {
      alerts.push({
        name: 'HighMemoryUsage',
        severity: 'warning',
        value: metrics.memoryUsageMB,
        threshold: this.thresholds.memoryMB || 1024
      });
    }

    // Send alerts
    for (const alert of alerts) {
      await this.sendAlert(alert);
    }

    return alerts;
  }

  async sendAlert(alert) {
    const message = this.formatAlertMessage(alert);

    // Send to Slack
    if (this.slackWebhook) {
      await this.sendSlackAlert(message, alert.severity);
    }

    // Send webhook
    if (this.webhookUrl) {
      await this.sendWebhookAlert(alert);
    }

    // Send email for critical alerts
    if (alert.severity === 'critical' && this.emailConfig) {
      await this.sendEmailAlert(alert);
    }
  }

  formatAlertMessage(alert) {
    return `[${alert.severity.toUpperCase()}] ${alert.name}: Value ${alert.value} exceeds threshold ${alert.threshold}`;
  }

  async sendSlackAlert(message, severity) {
    const color = severity === 'critical' ? 'danger' : 'warning';

    await fetch(this.slackWebhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attachments: [{
          color,
          text: message,
          ts: Math.floor(Date.now() / 1000)
        }]
      })
    });
  }

  async sendWebhookAlert(alert) {
    await fetch(this.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...alert,
        timestamp: new Date().toISOString()
      })
    });
  }

  async sendEmailAlert(alert) {
    // Implement email sending
    console.log('Would send email alert:', alert);
  }
}

module.exports = { alertRules, AlertManager };
```

## 10. Production Logging Best Practices

### Production Logger Configuration

```javascript
// src/logging/productionLogger.js
const winston = require('winston');
const { AsyncLocalStorage } = require('async_hooks');

const asyncLocalStorage = new AsyncLocalStorage();

class ProductionLogger {
  constructor(options = {}) {
    this.serviceName = options.serviceName;
    this.environment = process.env.NODE_ENV;

    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        this.addContext(),
        winston.format.json()
      ),
      defaultMeta: {
        service: this.serviceName,
        version: process.env.SERVICE_VERSION,
        environment: this.environment
      },
      transports: this.createTransports(options)
    });

    // Set up sampling for high-volume logs
    this.samplingRates = options.samplingRates || {
      debug: 0.01,  // 1% of debug logs
      info: 0.1,    // 10% of info logs
      warn: 1,      // 100% of warnings
      error: 1      // 100% of errors
    };
  }

  addContext() {
    return winston.format((info) => {
      const store = asyncLocalStorage.getStore();
      if (store) {
        info.correlationId = store.correlationId;
        info.userId = store.userId;
        info.requestId = store.requestId;
      }
      return info;
    })();
  }

  createTransports(options) {
    const transports = [];

    // Always add console in JSON format for production
    transports.push(new winston.transports.Console({
      format: winston.format.json()
    }));

    // Add file transport if configured
    if (options.logFile) {
      const DailyRotateFile = require('winston-daily-rotate-file');
      transports.push(new DailyRotateFile({
        filename: options.logFile,
        datePattern: 'YYYY-MM-DD',
        maxSize: '100m',
        maxFiles: '14d',
        compress: true
      }));
    }

    return transports;
  }

  shouldLog(level) {
    const rate = this.samplingRates[level] || 1;
    return Math.random() < rate;
  }

  log(level, message, meta = {}) {
    if (!this.shouldLog(level)) {
      return;
    }

    // Sanitize meta
    const sanitizedMeta = this.sanitize(meta);

    this.logger.log(level, message, sanitizedMeta);
  }

  sanitize(data) {
    if (!data || typeof data !== 'object') {
      return data;
    }

    const sensitiveFields = [
      'password', 'token', 'secret', 'apiKey', 'authorization',
      'creditCard', 'ssn', 'accessToken', 'refreshToken'
    ];

    const sanitized = { ...data };

    for (const key of Object.keys(sanitized)) {
      const lowerKey = key.toLowerCase();

      if (sensitiveFields.some(field => lowerKey.includes(field.toLowerCase()))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
        sanitized[key] = this.sanitize(sanitized[key]);
      }
    }

    return sanitized;
  }

  info(message, meta = {}) {
    this.log('info', message, meta);
  }

  warn(message, meta = {}) {
    this.log('warn', message, meta);
  }

  error(message, error, meta = {}) {
    const errorMeta = error instanceof Error ? {
      error: {
        message: error.message,
        name: error.name,
        stack: error.stack,
        code: error.code
      }
    } : {};

    this.log('error', message, { ...errorMeta, ...meta });
  }

  debug(message, meta = {}) {
    this.log('debug', message, meta);
  }

  // Structured logging for specific events
  httpRequest(data) {
    this.info('HTTP Request', {
      event: 'http_request',
      ...data
    });
  }

  dbQuery(data) {
    this.debug('Database Query', {
      event: 'db_query',
      ...data
    });
  }

  externalCall(data) {
    this.info('External Call', {
      event: 'external_call',
      ...data
    });
  }

  businessEvent(eventName, data) {
    this.info(`Business Event: ${eventName}`, {
      event: 'business',
      eventName,
      ...data
    });
  }

  securityEvent(eventName, data) {
    this.warn(`Security Event: ${eventName}`, {
      event: 'security',
      eventName,
      ...data
    });
  }

  // Context middleware
  contextMiddleware() {
    return (req, res, next) => {
      const context = {
        correlationId: req.headers['x-correlation-id'] || require('uuid').v4(),
        requestId: require('uuid').v4(),
        userId: req.user?.id
      };

      req.correlationId = context.correlationId;
      res.setHeader('x-correlation-id', context.correlationId);

      asyncLocalStorage.run(context, () => {
        next();
      });
    };
  }
}

module.exports = { ProductionLogger, asyncLocalStorage };
```

### Complete Setup Example

```javascript
// src/app.js
const express = require('express');
const { ProductionLogger } = require('./logging/productionLogger');
const { MetricsCollector } = require('./metrics/prometheus');
const { HealthChecker, healthChecks } = require('./health/healthCheck');
const { initTracing } = require('./tracing/setup');
const { initSentry, sentryMiddleware, ErrorReporter } = require('./errors/sentry');
const mongoose = require('mongoose');

// Initialize observability
const serviceName = process.env.SERVICE_NAME || 'my-service';

// Tracing (must be first)
initTracing({ serviceName });

// Logging
const logger = new ProductionLogger({ serviceName });

// Metrics
const metrics = new MetricsCollector({ serviceName, prefix: serviceName.replace(/-/g, '_') });

// Health checks
const healthChecker = new HealthChecker();
healthChecker.register('database', healthChecks.database(mongoose));
healthChecker.register('memory', healthChecks.memory(90));

// Create app
const app = express();

// Sentry (must be early)
const sentry = initSentry({ app, dsn: process.env.SENTRY_DSN });
const sentryHandlers = sentryMiddleware(app);

// Middleware
app.use(logger.contextMiddleware());
app.use(require('./middleware/metrics').metricsMiddleware(metrics));
app.use(require('./middleware/requestLogger').verboseRequestLogger(logger));

// Health endpoints
app.use('/health', require('./routes/health').createHealthRouter(healthChecker));

// Metrics endpoint
app.get('/metrics', require('./middleware/metrics').metricsEndpoint(metrics));

// Application routes
app.use('/api', require('./routes/api'));

// Sentry error handler
app.use(sentryHandlers.errorHandler);

// Generic error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', err, {
    path: req.path,
    method: req.method
  });

  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message
  });
});

module.exports = app;
```

## Summary

Logging and monitoring in Node.js involves:

1. Structured logging with Winston for consistent log formats
2. Log aggregation with ELK stack for centralized analysis
3. Prometheus metrics for performance monitoring
4. Distributed tracing with OpenTelemetry
5. Health checks for Kubernetes readiness/liveness
6. Error tracking with Sentry for production issues
7. Custom dashboards with Grafana
8. Alerting strategies for proactive monitoring
9. Production best practices for reliable observability

## Questions to Consider

1. How do you balance logging verbosity with performance in high-traffic applications?
2. What strategies do you use for log retention and archival?
3. How do you correlate logs, metrics, and traces for debugging?
4. What alerting thresholds work best for your application patterns?
5. How do you handle sensitive data in logs while maintaining debuggability?
