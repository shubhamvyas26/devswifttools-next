---
title: "Part 23: Session Management and Security"
description: "Secure session handling with cookie security, CSRF protection, session fixation prevention, and distributed session patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "sessions", "cookies", "csrf", "security", "distributed"]
difficulty: "Advanced"
readtime: "28"
---

# Part 23: Session Management and Security

Session management is critical for maintaining user state and protecting against attacks. This module covers secure session handling, cookie security, CSRF protection, and advanced session patterns for distributed systems.

## Table of Contents
1. Session Fundamentals
2. Cookie Security
3. Session Storage Strategies
4. CSRF Protection
5. Session Fixation Prevention
6. Distributed Session Management
7. Session Monitoring and Auditing
8. Secure Logout Implementation
9. Token-Based Session Management
10. Best Practices

## 1. Session Fundamentals

### Session Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Session Flow                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐    Cookie/Token    ┌────────────┐                │
│  │  Client  │ ────────────────── │   Server   │                │
│  │          │  (Session ID)      │            │                │
│  └──────────┘                    └─────┬──────┘                │
│                                        │                        │
│                                        │ Lookup                 │
│                                        v                        │
│                               ┌────────────────┐               │
│                               │ Session Store  │               │
│                               │ (Memory/Redis/ │               │
│                               │    Database)   │               │
│                               └────────────────┘               │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

Session Lifecycle:

┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐
│ Create  │────>│  Store  │────>│  Read   │────>│ Destroy │
│         │     │         │     │         │     │         │
└─────────┘     └─────────┘     └─────────┘     └─────────┘
     │               │               │               │
     v               v               v               v
 Generate ID    Save Data     Retrieve Data   Cleanup
 Set Cookie     (Redis/DB)    Validate        Remove
```

### Basic Session Setup

```javascript
// src/config/session.js
const session = require('express-session');
const crypto = require('crypto');

// Generate secure session secret
function generateSessionSecret() {
  return crypto.randomBytes(64).toString('hex');
}

const sessionConfig = {
  // Session secret - should be loaded from environment
  secret: process.env.SESSION_SECRET || generateSessionSecret(),

  // Session name (cookie name)
  name: 'sid', // Don't use default 'connect.sid'

  // Don't save unmodified sessions
  resave: false,

  // Don't create session until something is stored
  saveUninitialized: false,

  // Cookie configuration
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'strict',
    path: '/',
    domain: process.env.COOKIE_DOMAIN,
  },

  // Session ID generation
  genid: (req) => {
    return crypto.randomUUID();
  },

  // Rolling sessions - reset maxAge on each request
  rolling: true,

  // Unset destroy instead of setting to null
  unset: 'destroy',
};

module.exports = sessionConfig;
```

### Session Middleware with Security

```javascript
// src/middleware/session.js
const session = require('express-session');
const sessionConfig = require('../config/session');

// Enhanced session middleware
function createSessionMiddleware(store) {
  const config = {
    ...sessionConfig,
    store,
  };

  const sessionMiddleware = session(config);

  // Wrap to add security features
  return (req, res, next) => {
    sessionMiddleware(req, res, (err) => {
      if (err) {
        console.error('Session error:', err);
        return res.status(500).json({ error: 'Session error' });
      }

      // Add session security helpers
      req.session.regenerateAsync = () => {
        return new Promise((resolve, reject) => {
          const oldData = { ...req.session };
          delete oldData.cookie;

          req.session.regenerate((err) => {
            if (err) return reject(err);

            // Restore session data
            Object.assign(req.session, oldData);
            resolve();
          });
        });
      };

      req.session.destroyAsync = () => {
        return new Promise((resolve, reject) => {
          req.session.destroy((err) => {
            if (err) return reject(err);
            resolve();
          });
        });
      };

      next();
    });
  };
}

module.exports = { createSessionMiddleware };
```

## 2. Cookie Security

### Secure Cookie Configuration

```javascript
// src/config/cookies.js
const crypto = require('crypto');

const cookieConfig = {
  // Prevent JavaScript access
  httpOnly: true,

  // Only send over HTTPS in production
  secure: process.env.NODE_ENV === 'production',

  // Strict same-site policy
  sameSite: 'strict',

  // Cookie expiration
  maxAge: 24 * 60 * 60 * 1000, // 24 hours

  // Restrict to specific path
  path: '/',

  // Domain scope
  domain: process.env.COOKIE_DOMAIN,

  // Signed cookies
  signed: true,
};

// Cookie signing secret
const cookieSecret = process.env.COOKIE_SECRET || crypto.randomBytes(32).toString('hex');

module.exports = { cookieConfig, cookieSecret };
```

### Secure Cookie Operations

```javascript
// src/services/cookieService.js
const crypto = require('crypto');

class CookieService {
  constructor(secret) {
    this.secret = secret;
    this.algorithm = 'aes-256-gcm';
  }

  // Sign a cookie value
  sign(value) {
    const signature = crypto
      .createHmac('sha256', this.secret)
      .update(value)
      .digest('base64url');

    return `${value}.${signature}`;
  }

  // Verify signed cookie
  verify(signedValue) {
    const parts = signedValue.split('.');
    if (parts.length !== 2) return null;

    const [value, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', this.secret)
      .update(value)
      .digest('base64url');

    // Timing-safe comparison
    if (!crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    )) {
      return null;
    }

    return value;
  }

  // Encrypt cookie value
  encrypt(value) {
    const iv = crypto.randomBytes(16);
    const key = crypto.scryptSync(this.secret, 'salt', 32);
    const cipher = crypto.createCipheriv(this.algorithm, key, iv);

    let encrypted = cipher.update(JSON.stringify(value), 'utf8', 'base64url');
    encrypted += cipher.final('base64url');

    const authTag = cipher.getAuthTag().toString('base64url');

    return `${iv.toString('base64url')}.${authTag}.${encrypted}`;
  }

  // Decrypt cookie value
  decrypt(encryptedValue) {
    try {
      const [ivStr, authTagStr, encrypted] = encryptedValue.split('.');
      const iv = Buffer.from(ivStr, 'base64url');
      const authTag = Buffer.from(authTagStr, 'base64url');
      const key = crypto.scryptSync(this.secret, 'salt', 32);

      const decipher = crypto.createDecipheriv(this.algorithm, key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'base64url', 'utf8');
      decrypted += decipher.final('utf8');

      return JSON.parse(decrypted);
    } catch (error) {
      return null;
    }
  }

  // Set secure cookie
  setCookie(res, name, value, options = {}) {
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: options.maxAge || 24 * 60 * 60 * 1000,
      path: options.path || '/',
      ...options,
    };

    // Encrypt sensitive cookies
    const cookieValue = options.encrypt
      ? this.encrypt(value)
      : this.sign(String(value));

    res.cookie(name, cookieValue, cookieOptions);
  }

  // Get secure cookie
  getCookie(req, name, options = {}) {
    const cookieValue = req.cookies[name];
    if (!cookieValue) return null;

    return options.encrypted
      ? this.decrypt(cookieValue)
      : this.verify(cookieValue);
  }

  // Clear cookie
  clearCookie(res, name, options = {}) {
    res.clearCookie(name, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: options.path || '/',
    });
  }
}

module.exports = CookieService;
```

## 3. Session Storage Strategies

### Redis Session Store

```javascript
// src/stores/redisSessionStore.js
const Redis = require('ioredis');
const session = require('express-session');

class RedisSessionStore extends session.Store {
  constructor(options = {}) {
    super();
    this.prefix = options.prefix || 'sess:';
    this.ttl = options.ttl || 86400; // 24 hours
    this.client = options.client || new Redis(options.url || process.env.REDIS_URL);

    this.client.on('error', (err) => {
      console.error('Redis session store error:', err);
    });
  }

  // Get session
  async get(sid, callback) {
    try {
      const key = this.prefix + sid;
      const data = await this.client.get(key);

      if (!data) {
        return callback(null, null);
      }

      const session = JSON.parse(data);
      callback(null, session);
    } catch (error) {
      callback(error);
    }
  }

  // Set session
  async set(sid, session, callback) {
    try {
      const key = this.prefix + sid;
      const ttl = this.getTTL(session);
      const data = JSON.stringify(session);

      if (ttl > 0) {
        await this.client.setex(key, ttl, data);
      } else {
        await this.client.set(key, data);
      }

      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Destroy session
  async destroy(sid, callback) {
    try {
      const key = this.prefix + sid;
      await this.client.del(key);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Touch session (update TTL)
  async touch(sid, session, callback) {
    try {
      const key = this.prefix + sid;
      const ttl = this.getTTL(session);

      if (ttl > 0) {
        await this.client.expire(key, ttl);
      }

      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Get all sessions
  async all(callback) {
    try {
      const keys = await this.scanKeys();
      const sessions = [];

      for (const key of keys) {
        const data = await this.client.get(key);
        if (data) {
          sessions.push({
            id: key.replace(this.prefix, ''),
            ...JSON.parse(data),
          });
        }
      }

      callback(null, sessions);
    } catch (error) {
      callback(error);
    }
  }

  // Get session count
  async length(callback) {
    try {
      const keys = await this.scanKeys();
      callback(null, keys.length);
    } catch (error) {
      callback(error);
    }
  }

  // Clear all sessions
  async clear(callback) {
    try {
      const keys = await this.scanKeys();

      if (keys.length > 0) {
        await this.client.del(...keys);
      }

      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Scan for session keys
  async scanKeys() {
    const keys = [];
    let cursor = '0';

    do {
      const [newCursor, foundKeys] = await this.client.scan(
        cursor,
        'MATCH',
        `${this.prefix}*`,
        'COUNT',
        100
      );
      cursor = newCursor;
      keys.push(...foundKeys);
    } while (cursor !== '0');

    return keys;
  }

  // Calculate TTL from session
  getTTL(session) {
    if (session?.cookie?.maxAge) {
      return Math.round(session.cookie.maxAge / 1000);
    }
    return this.ttl;
  }

  // Get sessions by user ID
  async getSessionsByUser(userId) {
    const keys = await this.scanKeys();
    const sessions = [];

    for (const key of keys) {
      const data = await this.client.get(key);
      if (data) {
        const session = JSON.parse(data);
        if (session.userId === userId) {
          sessions.push({
            id: key.replace(this.prefix, ''),
            ...session,
          });
        }
      }
    }

    return sessions;
  }

  // Destroy all sessions for user
  async destroyUserSessions(userId) {
    const sessions = await this.getSessionsByUser(userId);

    if (sessions.length > 0) {
      const keys = sessions.map(s => this.prefix + s.id);
      await this.client.del(...keys);
    }

    return sessions.length;
  }
}

module.exports = RedisSessionStore;
```

### Database Session Store

```javascript
// src/stores/databaseSessionStore.js
const session = require('express-session');
const { prisma } = require('../lib/prisma');

class DatabaseSessionStore extends session.Store {
  constructor(options = {}) {
    super();
    this.ttl = options.ttl || 86400;
    this.cleanupInterval = options.cleanupInterval || 3600000; // 1 hour

    // Start cleanup timer
    this.startCleanup();
  }

  // Get session
  async get(sid, callback) {
    try {
      const session = await prisma.session.findUnique({
        where: { sid },
      });

      if (!session || session.expiresAt < new Date()) {
        return callback(null, null);
      }

      callback(null, JSON.parse(session.data));
    } catch (error) {
      callback(error);
    }
  }

  // Set session
  async set(sid, sessionData, callback) {
    try {
      const expiresAt = this.getExpiry(sessionData);
      const data = JSON.stringify(sessionData);

      await prisma.session.upsert({
        where: { sid },
        update: {
          data,
          expiresAt,
          updatedAt: new Date(),
        },
        create: {
          sid,
          data,
          expiresAt,
          userId: sessionData.userId,
        },
      });

      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Destroy session
  async destroy(sid, callback) {
    try {
      await prisma.session.delete({
        where: { sid },
      }).catch(() => null); // Ignore if not found

      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Touch session
  async touch(sid, sessionData, callback) {
    try {
      const expiresAt = this.getExpiry(sessionData);

      await prisma.session.update({
        where: { sid },
        data: { expiresAt },
      });

      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Get all sessions
  async all(callback) {
    try {
      const sessions = await prisma.session.findMany({
        where: {
          expiresAt: { gt: new Date() },
        },
      });

      const result = sessions.map(s => ({
        id: s.sid,
        ...JSON.parse(s.data),
      }));

      callback(null, result);
    } catch (error) {
      callback(error);
    }
  }

  // Get session count
  async length(callback) {
    try {
      const count = await prisma.session.count({
        where: {
          expiresAt: { gt: new Date() },
        },
      });

      callback(null, count);
    } catch (error) {
      callback(error);
    }
  }

  // Clear all sessions
  async clear(callback) {
    try {
      await prisma.session.deleteMany();
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Get sessions by user
  async getSessionsByUser(userId) {
    return prisma.session.findMany({
      where: {
        userId,
        expiresAt: { gt: new Date() },
      },
    });
  }

  // Destroy user sessions
  async destroyUserSessions(userId, exceptSid = null) {
    const where = { userId };

    if (exceptSid) {
      where.sid = { not: exceptSid };
    }

    const result = await prisma.session.deleteMany({ where });
    return result.count;
  }

  // Calculate expiry
  getExpiry(sessionData) {
    const maxAge = sessionData?.cookie?.maxAge || this.ttl * 1000;
    return new Date(Date.now() + maxAge);
  }

  // Start cleanup timer
  startCleanup() {
    this.cleanupTimer = setInterval(async () => {
      try {
        const result = await prisma.session.deleteMany({
          where: {
            expiresAt: { lt: new Date() },
          },
        });

        if (result.count > 0) {
          console.log(`Cleaned up ${result.count} expired sessions`);
        }
      } catch (error) {
        console.error('Session cleanup error:', error);
      }
    }, this.cleanupInterval);
  }

  // Stop cleanup timer
  stopCleanup() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
  }
}

module.exports = DatabaseSessionStore;
```

## 4. CSRF Protection

### CSRF Token Service

```javascript
// src/services/csrfService.js
const crypto = require('crypto');

class CSRFService {
  constructor(options = {}) {
    this.tokenLength = options.tokenLength || 32;
    this.headerName = options.headerName || 'x-csrf-token';
    this.cookieName = options.cookieName || 'csrf';
    this.secret = options.secret || process.env.CSRF_SECRET;
  }

  // Generate CSRF token
  generateToken(sessionId) {
    const salt = crypto.randomBytes(8).toString('hex');
    const timestamp = Date.now().toString(36);

    const data = `${sessionId}.${salt}.${timestamp}`;
    const signature = crypto
      .createHmac('sha256', this.secret)
      .update(data)
      .digest('base64url');

    return `${data}.${signature}`;
  }

  // Verify CSRF token
  verifyToken(token, sessionId) {
    try {
      const parts = token.split('.');
      if (parts.length !== 4) return false;

      const [tokenSessionId, salt, timestamp, signature] = parts;

      // Verify session ID matches
      if (tokenSessionId !== sessionId) return false;

      // Check token age (max 24 hours)
      const tokenTime = parseInt(timestamp, 36);
      const maxAge = 24 * 60 * 60 * 1000;
      if (Date.now() - tokenTime > maxAge) return false;

      // Verify signature
      const data = `${tokenSessionId}.${salt}.${timestamp}`;
      const expectedSignature = crypto
        .createHmac('sha256', this.secret)
        .update(data)
        .digest('base64url');

      return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );
    } catch (error) {
      return false;
    }
  }

  // Middleware to generate token
  generateMiddleware() {
    return (req, res, next) => {
      if (!req.session) {
        return next(new Error('Session required for CSRF protection'));
      }

      // Generate token if not exists
      if (!req.session.csrfToken) {
        req.session.csrfToken = this.generateToken(req.session.id);
      }

      // Attach to request
      req.csrfToken = () => req.session.csrfToken;

      // Set token in response header and cookie
      res.setHeader('X-CSRF-Token', req.session.csrfToken);
      res.cookie(this.cookieName, req.session.csrfToken, {
        httpOnly: false, // Must be readable by JavaScript
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
      });

      next();
    };
  }

  // Middleware to verify token
  verifyMiddleware(options = {}) {
    const ignoreMethods = options.ignoreMethods || ['GET', 'HEAD', 'OPTIONS'];

    return (req, res, next) => {
      // Skip safe methods
      if (ignoreMethods.includes(req.method)) {
        return next();
      }

      // Get token from header or body
      const token = req.headers[this.headerName]
        || req.body?._csrf
        || req.query?._csrf;

      if (!token) {
        return res.status(403).json({
          error: 'CSRFError',
          message: 'CSRF token missing',
        });
      }

      if (!this.verifyToken(token, req.session.id)) {
        return res.status(403).json({
          error: 'CSRFError',
          message: 'CSRF token invalid',
        });
      }

      next();
    };
  }
}

module.exports = CSRFService;
```

### Double Submit Cookie Pattern

```javascript
// src/middleware/doubleSubmitCookie.js
const crypto = require('crypto');

class DoubleSubmitCookie {
  constructor(options = {}) {
    this.cookieName = options.cookieName || 'csrf_token';
    this.headerName = options.headerName || 'x-csrf-token';
    this.secret = options.secret || process.env.CSRF_SECRET;
  }

  // Generate token
  generateToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  // Create signed token
  createSignedToken(token) {
    const signature = crypto
      .createHmac('sha256', this.secret)
      .update(token)
      .digest('hex');

    return `${token}.${signature}`;
  }

  // Verify signed token
  verifySignedToken(signedToken) {
    const parts = signedToken.split('.');
    if (parts.length !== 2) return null;

    const [token, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', this.secret)
      .update(token)
      .digest('hex');

    if (!crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    )) {
      return null;
    }

    return token;
  }

  // Middleware
  protect(options = {}) {
    const ignoreMethods = options.ignoreMethods || ['GET', 'HEAD', 'OPTIONS'];

    return (req, res, next) => {
      // For GET requests, set the token
      if (req.method === 'GET') {
        const token = this.generateToken();
        const signedToken = this.createSignedToken(token);

        res.cookie(this.cookieName, signedToken, {
          httpOnly: false,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
        });

        req.csrfToken = () => signedToken;
        return next();
      }

      // Skip safe methods
      if (ignoreMethods.includes(req.method)) {
        return next();
      }

      // Get token from cookie and header
      const cookieToken = req.cookies[this.cookieName];
      const headerToken = req.headers[this.headerName] || req.body?._csrf;

      if (!cookieToken || !headerToken) {
        return res.status(403).json({
          error: 'CSRFError',
          message: 'CSRF token missing',
        });
      }

      // Verify both tokens match
      const verifiedCookieToken = this.verifySignedToken(cookieToken);
      const verifiedHeaderToken = this.verifySignedToken(headerToken);

      if (!verifiedCookieToken || !verifiedHeaderToken) {
        return res.status(403).json({
          error: 'CSRFError',
          message: 'CSRF token invalid',
        });
      }

      if (verifiedCookieToken !== verifiedHeaderToken) {
        return res.status(403).json({
          error: 'CSRFError',
          message: 'CSRF tokens do not match',
        });
      }

      next();
    };
  }
}

module.exports = DoubleSubmitCookie;
```

## 5. Session Fixation Prevention

### Session Regeneration Service

```javascript
// src/services/sessionRegenerationService.js
const crypto = require('crypto');

class SessionRegenerationService {
  constructor(store) {
    this.store = store;
  }

  // Regenerate session on authentication
  async regenerateOnAuth(req, userData) {
    const oldSessionId = req.session.id;
    const oldData = { ...req.session };
    delete oldData.cookie;

    // Regenerate session ID
    await this.regenerate(req);

    // Copy over non-sensitive data
    const safeData = this.filterSensitiveData(oldData);
    Object.assign(req.session, safeData);

    // Set new authenticated data
    req.session.userId = userData.id;
    req.session.role = userData.role;
    req.session.authenticatedAt = Date.now();
    req.session.lastActivity = Date.now();

    // Log session regeneration
    console.log(`Session regenerated: ${oldSessionId} -> ${req.session.id}`);

    return req.session;
  }

  // Regenerate session
  async regenerate(req) {
    return new Promise((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) return reject(err);
        resolve(req.session);
      });
    });
  }

  // Filter sensitive data
  filterSensitiveData(data) {
    const sensitiveKeys = ['userId', 'role', 'authenticatedAt', 'csrfToken'];
    const filtered = { ...data };

    for (const key of sensitiveKeys) {
      delete filtered[key];
    }

    return filtered;
  }

  // Regenerate on privilege escalation
  async regenerateOnPrivilegeChange(req, newRole) {
    const oldRole = req.session.role;

    if (this.isPrivilegeEscalation(oldRole, newRole)) {
      await this.regenerate(req);
      req.session.role = newRole;
      req.session.privilegeChangedAt = Date.now();

      console.log(`Privilege escalation: ${oldRole} -> ${newRole}`);
    }
  }

  // Check if this is privilege escalation
  isPrivilegeEscalation(oldRole, newRole) {
    const roleHierarchy = {
      USER: 1,
      MODERATOR: 2,
      ADMIN: 3,
      SUPERADMIN: 4,
    };

    return (roleHierarchy[newRole] || 0) > (roleHierarchy[oldRole] || 0);
  }

  // Validate session integrity
  validateSession(req) {
    const session = req.session;

    // Check if session has required fields
    if (!session.createdAt) {
      session.createdAt = Date.now();
    }

    // Check for session timeout
    const maxAge = session.cookie?.maxAge || 24 * 60 * 60 * 1000;
    const sessionAge = Date.now() - session.createdAt;

    if (sessionAge > maxAge) {
      return { valid: false, reason: 'Session expired' };
    }

    // Check for idle timeout (30 minutes)
    const idleTimeout = 30 * 60 * 1000;
    const idleTime = Date.now() - (session.lastActivity || session.createdAt);

    if (idleTime > idleTimeout) {
      return { valid: false, reason: 'Session idle timeout' };
    }

    // Update last activity
    session.lastActivity = Date.now();

    return { valid: true };
  }
}

module.exports = SessionRegenerationService;
```

### Middleware for Session Fixation Prevention

```javascript
// src/middleware/sessionFixation.js
const SessionRegenerationService = require('../services/sessionRegenerationService');

function sessionFixationPrevention(store) {
  const regenerationService = new SessionRegenerationService(store);

  return {
    // Middleware to validate session
    validate: (req, res, next) => {
      if (!req.session) {
        return next();
      }

      const result = regenerationService.validateSession(req);

      if (!result.valid) {
        return req.session.destroy((err) => {
          if (err) console.error('Session destroy error:', err);

          res.status(401).json({
            error: 'SessionExpired',
            message: result.reason,
          });
        });
      }

      next();
    },

    // Middleware to regenerate on auth
    regenerateOnAuth: async (req, res, next) => {
      if (!req.user) {
        return next();
      }

      try {
        await regenerationService.regenerateOnAuth(req, req.user);
        next();
      } catch (error) {
        next(error);
      }
    },

    // Service instance for manual operations
    service: regenerationService,
  };
}

module.exports = sessionFixationPrevention;
```

## 6. Distributed Session Management

### Distributed Session Service

```javascript
// src/services/distributedSessionService.js
const crypto = require('crypto');
const Redis = require('ioredis');

class DistributedSessionService {
  constructor(options = {}) {
    this.redis = options.redis || new Redis(process.env.REDIS_URL);
    this.prefix = options.prefix || 'dsess:';
    this.lockPrefix = options.lockPrefix || 'lock:';
    this.ttl = options.ttl || 86400;
    this.lockTtl = options.lockTtl || 10; // 10 seconds
  }

  // Create session with distributed lock
  async createSession(userId, metadata = {}) {
    const sessionId = crypto.randomUUID();
    const key = this.prefix + sessionId;

    const sessionData = {
      id: sessionId,
      userId,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      metadata,
    };

    // Use transaction for atomic operation
    await this.redis
      .multi()
      .setex(key, this.ttl, JSON.stringify(sessionData))
      .sadd(`${this.prefix}user:${userId}`, sessionId)
      .exec();

    return sessionData;
  }

  // Get session with lock
  async getSessionWithLock(sessionId) {
    const lockKey = this.lockPrefix + sessionId;
    const lockValue = crypto.randomUUID();

    // Acquire lock
    const acquired = await this.redis.set(
      lockKey,
      lockValue,
      'EX',
      this.lockTtl,
      'NX'
    );

    if (!acquired) {
      throw new Error('Could not acquire session lock');
    }

    try {
      const key = this.prefix + sessionId;
      const data = await this.redis.get(key);

      if (!data) {
        return null;
      }

      return {
        session: JSON.parse(data),
        lock: { key: lockKey, value: lockValue },
      };
    } catch (error) {
      // Release lock on error
      await this.releaseLock(lockKey, lockValue);
      throw error;
    }
  }

  // Update session with lock verification
  async updateSession(sessionId, updates, lock) {
    // Verify lock is still held
    const currentLock = await this.redis.get(lock.key);
    if (currentLock !== lock.value) {
      throw new Error('Session lock lost');
    }

    const key = this.prefix + sessionId;
    const data = await this.redis.get(key);

    if (!data) {
      throw new Error('Session not found');
    }

    const session = JSON.parse(data);
    const updated = {
      ...session,
      ...updates,
      lastActivity: Date.now(),
    };

    await this.redis.setex(key, this.ttl, JSON.stringify(updated));
    await this.releaseLock(lock.key, lock.value);

    return updated;
  }

  // Release lock
  async releaseLock(key, value) {
    // Lua script for atomic check-and-delete
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;

    await this.redis.eval(script, 1, key, value);
  }

  // Get all sessions for user
  async getUserSessions(userId) {
    const sessionIds = await this.redis.smembers(`${this.prefix}user:${userId}`);
    const sessions = [];

    for (const sessionId of sessionIds) {
      const data = await this.redis.get(this.prefix + sessionId);
      if (data) {
        sessions.push(JSON.parse(data));
      } else {
        // Clean up stale reference
        await this.redis.srem(`${this.prefix}user:${userId}`, sessionId);
      }
    }

    return sessions;
  }

  // Destroy session
  async destroySession(sessionId, userId) {
    const key = this.prefix + sessionId;

    await this.redis
      .multi()
      .del(key)
      .srem(`${this.prefix}user:${userId}`, sessionId)
      .exec();
  }

  // Destroy all user sessions
  async destroyUserSessions(userId, exceptSessionId = null) {
    const sessionIds = await this.redis.smembers(`${this.prefix}user:${userId}`);
    let destroyed = 0;

    for (const sessionId of sessionIds) {
      if (sessionId !== exceptSessionId) {
        await this.destroySession(sessionId, userId);
        destroyed++;
      }
    }

    return destroyed;
  }

  // Sync session across nodes (pub/sub)
  async publishSessionUpdate(sessionId, event, data) {
    await this.redis.publish('session:updates', JSON.stringify({
      sessionId,
      event,
      data,
      timestamp: Date.now(),
    }));
  }

  // Subscribe to session updates
  subscribeToUpdates(callback) {
    const subscriber = this.redis.duplicate();

    subscriber.subscribe('session:updates');
    subscriber.on('message', (channel, message) => {
      if (channel === 'session:updates') {
        callback(JSON.parse(message));
      }
    });

    return subscriber;
  }
}

module.exports = DistributedSessionService;
```

## 7. Session Monitoring and Auditing

### Session Audit Service

```javascript
// src/services/sessionAuditService.js
const { prisma } = require('../lib/prisma');

class SessionAuditService {
  // Log session event
  async logEvent(event) {
    await prisma.sessionAudit.create({
      data: {
        sessionId: event.sessionId,
        userId: event.userId,
        eventType: event.type,
        ipAddress: event.ip,
        userAgent: event.userAgent,
        metadata: event.metadata || {},
        timestamp: new Date(),
      },
    });
  }

  // Log login
  async logLogin(req, userId, sessionId) {
    await this.logEvent({
      sessionId,
      userId,
      type: 'LOGIN',
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      metadata: {
        method: req.body.method || 'password',
        success: true,
      },
    });
  }

  // Log logout
  async logLogout(req, userId, sessionId) {
    await this.logEvent({
      sessionId,
      userId,
      type: 'LOGOUT',
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  // Log failed login attempt
  async logFailedLogin(req, email, reason) {
    await this.logEvent({
      sessionId: null,
      userId: null,
      type: 'LOGIN_FAILED',
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      metadata: {
        email,
        reason,
      },
    });
  }

  // Log session regeneration
  async logRegeneration(req, userId, oldSessionId, newSessionId) {
    await this.logEvent({
      sessionId: newSessionId,
      userId,
      type: 'SESSION_REGENERATED',
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      metadata: {
        oldSessionId,
      },
    });
  }

  // Log session termination
  async logTermination(userId, sessionId, reason) {
    await this.logEvent({
      sessionId,
      userId,
      type: 'SESSION_TERMINATED',
      ip: null,
      userAgent: null,
      metadata: { reason },
    });
  }

  // Get user session history
  async getUserSessionHistory(userId, options = {}) {
    const { page = 1, limit = 50 } = options;

    return prisma.sessionAudit.findMany({
      where: { userId },
      orderBy: { timestamp: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  // Get active sessions with last activity
  async getActiveSessions(userId) {
    const sessions = await prisma.sessionAudit.findMany({
      where: {
        userId,
        eventType: 'LOGIN',
        timestamp: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
        },
      },
      orderBy: { timestamp: 'desc' },
    });

    // Filter out logged-out sessions
    const logoutEvents = await prisma.sessionAudit.findMany({
      where: {
        userId,
        eventType: { in: ['LOGOUT', 'SESSION_TERMINATED'] },
        sessionId: { in: sessions.map(s => s.sessionId) },
      },
    });

    const loggedOutIds = new Set(logoutEvents.map(e => e.sessionId));

    return sessions.filter(s => !loggedOutIds.has(s.sessionId));
  }

  // Detect suspicious activity
  async detectSuspiciousActivity(userId) {
    const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Check for failed logins
    const failedLogins = await prisma.sessionAudit.count({
      where: {
        eventType: 'LOGIN_FAILED',
        timestamp: { gte: last24Hours },
        metadata: {
          path: ['email'],
          string_contains: await this.getUserEmail(userId),
        },
      },
    });

    // Check for multiple locations
    const recentSessions = await prisma.sessionAudit.findMany({
      where: {
        userId,
        eventType: 'LOGIN',
        timestamp: { gte: last24Hours },
      },
      select: { ipAddress: true },
      distinct: ['ipAddress'],
    });

    // Check for unusual user agents
    const userAgents = await prisma.sessionAudit.findMany({
      where: {
        userId,
        eventType: 'LOGIN',
        timestamp: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
      select: { userAgent: true },
      distinct: ['userAgent'],
    });

    return {
      failedLoginAttempts: failedLogins,
      uniqueIPs: recentSessions.length,
      uniqueUserAgents: userAgents.length,
      suspicious: failedLogins > 5 || recentSessions.length > 3,
    };
  }

  async getUserEmail(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return user?.email;
  }
}

module.exports = new SessionAuditService();
```

## 8. Secure Logout Implementation

### Logout Service

```javascript
// src/services/logoutService.js
const sessionAuditService = require('./sessionAuditService');
const { prisma } = require('../lib/prisma');

class LogoutService {
  constructor(sessionStore) {
    this.sessionStore = sessionStore;
  }

  // Logout current session
  async logout(req) {
    const sessionId = req.session?.id;
    const userId = req.session?.userId;

    if (!sessionId) {
      return { success: true, message: 'No active session' };
    }

    // Log logout event
    await sessionAuditService.logLogout(req, userId, sessionId);

    // Destroy session
    await new Promise((resolve, reject) => {
      req.session.destroy((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Clear cookies
    this.clearAuthCookies(req.res);

    return { success: true };
  }

  // Logout all sessions
  async logoutAll(req) {
    const userId = req.session?.userId;
    const currentSessionId = req.session?.id;

    if (!userId) {
      throw new Error('No authenticated user');
    }

    // Get all user sessions
    const sessions = await this.sessionStore.getSessionsByUser(userId);

    // Destroy all sessions
    let destroyed = 0;
    for (const session of sessions) {
      await this.sessionStore.destroy(session.id || session.sid);
      destroyed++;

      // Log termination
      await sessionAuditService.logTermination(
        userId,
        session.id || session.sid,
        'User requested logout from all devices'
      );
    }

    // Clear cookies
    this.clearAuthCookies(req.res);

    return {
      success: true,
      sessionsDestroyed: destroyed,
    };
  }

  // Logout other sessions (keep current)
  async logoutOthers(req) {
    const userId = req.session?.userId;
    const currentSessionId = req.session?.id;

    if (!userId) {
      throw new Error('No authenticated user');
    }

    const sessions = await this.sessionStore.getSessionsByUser(userId);
    let destroyed = 0;

    for (const session of sessions) {
      const sessionId = session.id || session.sid;

      if (sessionId !== currentSessionId) {
        await this.sessionStore.destroy(sessionId);
        destroyed++;

        await sessionAuditService.logTermination(
          userId,
          sessionId,
          'User logged out from other devices'
        );
      }
    }

    return {
      success: true,
      sessionsDestroyed: destroyed,
      currentSession: currentSessionId,
    };
  }

  // Logout specific session
  async logoutSession(req, targetSessionId) {
    const userId = req.session?.userId;

    if (!userId) {
      throw new Error('No authenticated user');
    }

    // Verify session belongs to user
    const sessions = await this.sessionStore.getSessionsByUser(userId);
    const targetSession = sessions.find(s => (s.id || s.sid) === targetSessionId);

    if (!targetSession) {
      throw new Error('Session not found');
    }

    await this.sessionStore.destroy(targetSessionId);

    await sessionAuditService.logTermination(
      userId,
      targetSessionId,
      'User terminated specific session'
    );

    return { success: true };
  }

  // Clear auth cookies
  clearAuthCookies(res) {
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
    };

    res.clearCookie('sid', cookieOptions);
    res.clearCookie('refreshToken', cookieOptions);
    res.clearCookie('csrf', cookieOptions);
  }

  // Force logout on security event
  async forceLogout(userId, reason) {
    const sessions = await this.sessionStore.getSessionsByUser(userId);

    for (const session of sessions) {
      const sessionId = session.id || session.sid;
      await this.sessionStore.destroy(sessionId);

      await sessionAuditService.logTermination(
        userId,
        sessionId,
        `Security: ${reason}`
      );
    }

    // Optionally invalidate all refresh tokens
    await prisma.refreshToken.deleteMany({
      where: { userId },
    });

    return { sessionsDestroyed: sessions.length };
  }
}

module.exports = LogoutService;
```

## 9. Token-Based Session Management

### Stateless Session Service

```javascript
// src/services/statelessSessionService.js
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

class StatelessSessionService {
  constructor(options = {}) {
    this.accessSecret = options.accessSecret || process.env.JWT_ACCESS_SECRET;
    this.refreshSecret = options.refreshSecret || process.env.JWT_REFRESH_SECRET;
    this.accessTTL = options.accessTTL || '15m';
    this.refreshTTL = options.refreshTTL || '7d';
  }

  // Create session tokens
  createSession(user, metadata = {}) {
    const sessionId = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);

    const accessPayload = {
      sessionId,
      userId: user.id,
      role: user.role,
      permissions: user.permissions,
      ...metadata,
    };

    const refreshPayload = {
      sessionId,
      userId: user.id,
      tokenFamily: crypto.randomUUID(),
    };

    const accessToken = jwt.sign(accessPayload, this.accessSecret, {
      expiresIn: this.accessTTL,
      issuer: 'your-app',
      subject: String(user.id),
    });

    const refreshToken = jwt.sign(refreshPayload, this.refreshSecret, {
      expiresIn: this.refreshTTL,
      issuer: 'your-app',
      subject: String(user.id),
    });

    return {
      accessToken,
      refreshToken,
      sessionId,
      expiresIn: this.parseExpiry(this.accessTTL),
    };
  }

  // Verify access token
  verifyAccessToken(token) {
    try {
      return jwt.verify(token, this.accessSecret, {
        issuer: 'your-app',
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Access token expired');
      }
      throw new Error('Invalid access token');
    }
  }

  // Verify refresh token
  verifyRefreshToken(token) {
    try {
      return jwt.verify(token, this.refreshSecret, {
        issuer: 'your-app',
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Refresh token expired');
      }
      throw new Error('Invalid refresh token');
    }
  }

  // Refresh session
  async refresh(refreshToken, blacklist) {
    const decoded = this.verifyRefreshToken(refreshToken);

    // Check if token is blacklisted
    if (await blacklist.isBlacklisted(refreshToken)) {
      throw new Error('Token has been revoked');
    }

    // Get user data
    const user = await this.getUserData(decoded.userId);

    if (!user || !user.isActive) {
      throw new Error('User not found or inactive');
    }

    // Blacklist old refresh token
    await blacklist.add(refreshToken, decoded.exp);

    // Create new session with same sessionId
    return this.createSession(user, { sessionId: decoded.sessionId });
  }

  // Revoke session
  async revoke(token, blacklist) {
    try {
      const decoded = jwt.decode(token);
      if (decoded?.exp) {
        await blacklist.add(token, decoded.exp);
      }
    } catch (error) {
      // Token might be invalid, still try to blacklist
    }
  }

  // Parse expiry string to seconds
  parseExpiry(expiry) {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 0;

    const value = parseInt(match[1]);
    const unit = match[2];

    const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
    return value * multipliers[unit];
  }

  async getUserData(userId) {
    const { prisma } = require('../lib/prisma');
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        permissions: true,
        isActive: true,
      },
    });
  }
}

module.exports = StatelessSessionService;
```

### Token Blacklist

```javascript
// src/services/tokenBlacklist.js
const Redis = require('ioredis');
const crypto = require('crypto');

class TokenBlacklist {
  constructor(options = {}) {
    this.redis = options.redis || new Redis(process.env.REDIS_URL);
    this.prefix = options.prefix || 'blacklist:';
  }

  // Hash token for storage
  hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  // Add token to blacklist
  async add(token, expiresAt) {
    const hash = this.hashToken(token);
    const key = this.prefix + hash;

    // Calculate TTL (time until token expires)
    const ttl = typeof expiresAt === 'number'
      ? Math.max(0, expiresAt - Math.floor(Date.now() / 1000))
      : Math.floor((expiresAt.getTime() - Date.now()) / 1000);

    if (ttl > 0) {
      await this.redis.setex(key, ttl, '1');
    }
  }

  // Check if token is blacklisted
  async isBlacklisted(token) {
    const hash = this.hashToken(token);
    const key = this.prefix + hash;

    const exists = await this.redis.exists(key);
    return exists === 1;
  }

  // Remove from blacklist (for testing)
  async remove(token) {
    const hash = this.hashToken(token);
    const key = this.prefix + hash;

    await this.redis.del(key);
  }

  // Get blacklist stats
  async getStats() {
    let count = 0;
    let cursor = '0';

    do {
      const [newCursor, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        `${this.prefix}*`,
        'COUNT',
        100
      );
      cursor = newCursor;
      count += keys.length;
    } while (cursor !== '0');

    return { blacklistedTokens: count };
  }
}

module.exports = TokenBlacklist;
```

## 10. Best Practices

### Session Routes

```javascript
// src/routes/session.js
const express = require('express');
const router = express.Router();
const LogoutService = require('../services/logoutService');
const sessionAuditService = require('../services/sessionAuditService');
const { requireAuth } = require('../middleware/auth');

module.exports = (sessionStore) => {
  const logoutService = new LogoutService(sessionStore);

  // Get current session info
  router.get('/current', requireAuth, (req, res) => {
    res.json({
      sessionId: req.session.id,
      userId: req.session.userId,
      createdAt: req.session.createdAt,
      lastActivity: req.session.lastActivity,
    });
  });

  // Get all active sessions
  router.get('/active', requireAuth, async (req, res, next) => {
    try {
      const sessions = await sessionAuditService.getActiveSessions(req.session.userId);
      res.json({
        currentSessionId: req.session.id,
        sessions: sessions.map(s => ({
          sessionId: s.sessionId,
          createdAt: s.timestamp,
          ipAddress: s.ipAddress,
          userAgent: s.userAgent,
          isCurrent: s.sessionId === req.session.id,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  // Logout current session
  router.post('/logout', requireAuth, async (req, res, next) => {
    try {
      const result = await logoutService.logout(req);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  // Logout all sessions
  router.post('/logout/all', requireAuth, async (req, res, next) => {
    try {
      const result = await logoutService.logoutAll(req);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  // Logout other sessions
  router.post('/logout/others', requireAuth, async (req, res, next) => {
    try {
      const result = await logoutService.logoutOthers(req);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  // Logout specific session
  router.delete('/:sessionId', requireAuth, async (req, res, next) => {
    try {
      const result = await logoutService.logoutSession(req, req.params.sessionId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  // Get session history
  router.get('/history', requireAuth, async (req, res, next) => {
    try {
      const history = await sessionAuditService.getUserSessionHistory(
        req.session.userId,
        { page: req.query.page, limit: req.query.limit }
      );
      res.json({ history });
    } catch (error) {
      next(error);
    }
  });

  // Check for suspicious activity
  router.get('/security', requireAuth, async (req, res, next) => {
    try {
      const analysis = await sessionAuditService.detectSuspiciousActivity(
        req.session.userId
      );
      res.json(analysis);
    } catch (error) {
      next(error);
    }
  });

  return router;
};
```

### App Integration

```javascript
// src/app.js
const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const RedisSessionStore = require('./stores/redisSessionStore');
const { createSessionMiddleware } = require('./middleware/session');
const CSRFService = require('./services/csrfService');
const sessionFixationPrevention = require('./middleware/sessionFixation');

const app = express();

// Security headers
app.use(helmet());

// Parse cookies
app.use(cookieParser(process.env.COOKIE_SECRET));

// Parse JSON
app.use(express.json());

// Session store
const sessionStore = new RedisSessionStore({
  url: process.env.REDIS_URL,
  prefix: 'app:sess:',
  ttl: 86400,
});

// Session middleware
app.use(createSessionMiddleware(sessionStore));

// Session fixation prevention
const fixation = sessionFixationPrevention(sessionStore);
app.use(fixation.validate);

// CSRF protection
const csrfService = new CSRFService({
  secret: process.env.CSRF_SECRET,
});
app.use(csrfService.generateMiddleware());
app.use(csrfService.verifyMiddleware());

// Routes
app.use('/api/sessions', require('./routes/session')(sessionStore));

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.name || 'Error',
    message: err.message,
  });
});

module.exports = app;
```

## Questions to Consider

1. How would you implement session management for a mobile application?
2. What strategies would you use for session persistence during deployments?
3. How would you handle session migration between different storage backends?
4. What are the trade-offs between session-based and token-based authentication?
5. How would you implement session clustering for high availability?
6. What approaches would you use for detecting session hijacking in real-time?
7. How would you handle session management in a microservices architecture?
8. What strategies would you use for graceful session expiration UX?
