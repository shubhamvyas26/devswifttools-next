---
title: "Part 21: Authentication Fundamentals"
description: "Master authentication patterns including session-based auth, JWT tokens, password hashing, refresh tokens, and multi-factor authentication"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "authentication", "jwt", "sessions", "security", "mfa"]
difficulty: "Intermediate"
readtime: "30"
---

# Part 21: Authentication Fundamentals

Authentication is the process of verifying user identity. This module covers essential authentication concepts, patterns, and implementations including session-based auth, JWT tokens, password hashing, and multi-factor authentication.

## Table of Contents
1. Authentication Overview
2. Password Hashing and Storage
3. Session-Based Authentication
4. JSON Web Tokens (JWT)
5. Refresh Token Strategies
6. Password Reset Flow
7. Multi-Factor Authentication
8. Rate Limiting and Brute Force Protection
9. Authentication Middleware
10. Best Practices

## 1. Authentication Overview

### Authentication Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Authentication Flow                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐    ┌───────────┐    ┌───────────┐    ┌─────────┐ │
│  │  Client  │───>│   Auth    │───>│  Verify   │───>│ Session │ │
│  │          │    │  Request  │    │ Identity  │    │ / Token │ │
│  └──────────┘    └───────────┘    └───────────┘    └─────────┘ │
│       │                                                  │      │
│       │              ┌──────────────┐                    │      │
│       └──────────────│  Protected   │<───────────────────┘      │
│                      │   Resource   │                           │
│                      └──────────────┘                           │
└─────────────────────────────────────────────────────────────────┘

Session vs Token Authentication:

┌─────────────────────────────────────────────────────────────────┐
│                    Session-Based                                │
├─────────────────────────────────────────────────────────────────┤
│  Client ──> Server ──> Session Store (Redis/DB)                 │
│     │                        │                                  │
│     └── Session ID (Cookie)──┘                                  │
│                                                                 │
│  + Server controls sessions                                     │
│  + Easy to invalidate                                           │
│  - Requires session storage                                     │
│  - Not ideal for mobile/API                                     │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                    Token-Based (JWT)                            │
├─────────────────────────────────────────────────────────────────┤
│  Client ──> Server ──> Verify Signature                         │
│     │                                                           │
│     └── JWT (Header/Storage)                                    │
│                                                                 │
│  + Stateless                                                    │
│  + Works across domains                                         │
│  - Cannot easily invalidate                                     │
│  - Token size overhead                                          │
└─────────────────────────────────────────────────────────────────┘
```

### Project Setup

```bash
npm init -y
npm install express bcrypt jsonwebtoken express-session connect-redis ioredis
npm install speakeasy qrcode helmet express-rate-limit
npm install --save-dev @types/express @types/bcrypt @types/jsonwebtoken
```

```javascript
// src/config/auth.js
module.exports = {
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'your-access-secret-key',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
    issuer: 'your-app-name',
    audience: 'your-app-users',
  },
  session: {
    secret: process.env.SESSION_SECRET || 'your-session-secret',
    name: 'sid',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
  password: {
    saltRounds: 12,
    minLength: 8,
    maxLength: 128,
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP
    loginMax: 5, // Login attempts
  },
};
```

## 2. Password Hashing and Storage

### Secure Password Hashing with bcrypt

```javascript
// src/services/passwordService.js
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const config = require('../config/auth');

class PasswordService {
  // Hash password
  async hash(password) {
    this.validatePassword(password);
    return bcrypt.hash(password, config.password.saltRounds);
  }

  // Verify password
  async verify(password, hash) {
    return bcrypt.compare(password, hash);
  }

  // Validate password strength
  validatePassword(password) {
    const errors = [];

    if (password.length < config.password.minLength) {
      errors.push(`Password must be at least ${config.password.minLength} characters`);
    }

    if (password.length > config.password.maxLength) {
      errors.push(`Password must not exceed ${config.password.maxLength} characters`);
    }

    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (!/[^a-zA-Z0-9]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    // Check for common passwords
    const commonPasswords = ['password', '123456', 'qwerty', 'admin'];
    if (commonPasswords.includes(password.toLowerCase())) {
      errors.push('Password is too common');
    }

    if (errors.length > 0) {
      const error = new Error('Password validation failed');
      error.validationErrors = errors;
      throw error;
    }

    return true;
  }

  // Generate secure random password
  generateRandomPassword(length = 16) {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    const randomBytes = crypto.randomBytes(length);

    for (let i = 0; i < length; i++) {
      password += charset[randomBytes[i] % charset.length];
    }

    return password;
  }

  // Generate password reset token
  generateResetToken() {
    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    return { token, hash, expires };
  }

  // Verify reset token
  verifyResetToken(token, hash) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    return crypto.timingSafeEqual(
      Buffer.from(hash, 'hex'),
      Buffer.from(tokenHash, 'hex')
    );
  }
}

module.exports = new PasswordService();
```

### User Model with Password Handling

```javascript
// src/models/User.js
const { prisma } = require('../lib/prisma');
const passwordService = require('../services/passwordService');

class UserModel {
  // Create user with hashed password
  async create(userData) {
    const { password, ...data } = userData;

    // Hash password before storing
    const passwordHash = await passwordService.hash(password);

    const user = await prisma.user.create({
      data: {
        ...data,
        passwordHash,
      },
    });

    // Never return password hash
    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  // Find user for authentication
  async findForAuth(email) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        role: true,
        isActive: true,
        isVerified: true,
        mfaEnabled: true,
        mfaSecret: true,
        failedLoginAttempts: true,
        lockedUntil: true,
      },
    });
  }

  // Update password
  async updatePassword(userId, newPassword) {
    const passwordHash = await passwordService.hash(newPassword);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
      },
    });
  }

  // Check if password was changed after token issued
  passwordChangedAfter(user, timestamp) {
    if (user.passwordChangedAt) {
      const changedTimestamp = Math.floor(user.passwordChangedAt.getTime() / 1000);
      return timestamp < changedTimestamp;
    }
    return false;
  }

  // Update failed login attempts
  async incrementFailedAttempts(userId) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: { increment: 1 },
      },
    });

    // Lock account after 5 failed attempts
    if (user.failedLoginAttempts >= 5) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          lockedUntil: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes
        },
      });
    }

    return user;
  }

  // Reset failed attempts on successful login
  async resetFailedAttempts(userId) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });
  }
}

module.exports = new UserModel();
```

## 3. Session-Based Authentication

### Session Configuration with Redis

```javascript
// src/config/session.js
const session = require('express-session');
const RedisStore = require('connect-redis').default;
const Redis = require('ioredis');
const config = require('./auth');

const redisClient = new Redis(process.env.REDIS_URL);

redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

const sessionConfig = {
  store: new RedisStore({
    client: redisClient,
    prefix: 'sess:',
  }),
  secret: config.session.secret,
  name: config.session.name,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: config.session.maxAge,
    sameSite: 'strict',
  },
};

// In production, trust proxy and use secure cookies
if (process.env.NODE_ENV === 'production') {
  sessionConfig.cookie.secure = true;
}

module.exports = {
  sessionMiddleware: session(sessionConfig),
  redisClient,
};
```

### Session Authentication Service

```javascript
// src/services/sessionAuthService.js
const UserModel = require('../models/User');
const passwordService = require('./passwordService');
const { redisClient } = require('../config/session');

class SessionAuthService {
  // Login and create session
  async login(req, email, password) {
    // Find user
    const user = await UserModel.findForAuth(email);

    if (!user) {
      throw new Error('Invalid credentials');
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingTime = Math.ceil((user.lockedUntil - Date.now()) / 60000);
      throw new Error(`Account locked. Try again in ${remainingTime} minutes`);
    }

    // Check if account is active
    if (!user.isActive) {
      throw new Error('Account is deactivated');
    }

    // Verify password
    const isValidPassword = await passwordService.verify(password, user.passwordHash);

    if (!isValidPassword) {
      await UserModel.incrementFailedAttempts(user.id);
      throw new Error('Invalid credentials');
    }

    // Reset failed attempts
    await UserModel.resetFailedAttempts(user.id);

    // Create session
    req.session.userId = user.id;
    req.session.role = user.role;
    req.session.createdAt = Date.now();

    // Return user data (without sensitive fields)
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
  }

  // Logout and destroy session
  async logout(req) {
    return new Promise((resolve, reject) => {
      const sessionId = req.session.id;

      req.session.destroy((err) => {
        if (err) {
          reject(err);
        } else {
          resolve({ message: 'Logged out successfully' });
        }
      });
    });
  }

  // Get current user from session
  async getCurrentUser(req) {
    if (!req.session.userId) {
      return null;
    }

    const user = await UserModel.findById(req.session.userId);
    return user;
  }

  // Invalidate all sessions for a user
  async invalidateAllSessions(userId) {
    const pattern = 'sess:*';
    const keys = [];

    // Scan for all session keys
    let cursor = '0';
    do {
      const [newCursor, foundKeys] = await redisClient.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        100
      );
      cursor = newCursor;
      keys.push(...foundKeys);
    } while (cursor !== '0');

    // Check each session and delete if belongs to user
    for (const key of keys) {
      const sessionData = await redisClient.get(key);
      if (sessionData) {
        const session = JSON.parse(sessionData);
        if (session.userId === userId) {
          await redisClient.del(key);
        }
      }
    }
  }

  // Refresh session expiry
  refreshSession(req) {
    req.session.touch();
  }
}

module.exports = new SessionAuthService();
```

### Session Middleware

```javascript
// src/middleware/sessionAuth.js
const sessionAuthService = require('../services/sessionAuthService');

// Require authentication
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Please log in to access this resource',
    });
  }

  // Refresh session on activity
  sessionAuthService.refreshSession(req);
  next();
}

// Require specific role
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.userId) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Please log in to access this resource',
      });
    }

    if (!roles.includes(req.session.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have permission to access this resource',
      });
    }

    next();
  };
}

// Check if authenticated (doesn't require)
function isAuthenticated(req, res, next) {
  req.isAuthenticated = !!req.session.userId;
  next();
}

module.exports = {
  requireAuth,
  requireRole,
  isAuthenticated,
};
```

## 4. JSON Web Tokens (JWT)

### JWT Service Implementation

```javascript
// src/services/jwtService.js
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/auth');
const { prisma } = require('../lib/prisma');

class JWTService {
  // Generate access token
  generateAccessToken(payload) {
    return jwt.sign(payload, config.jwt.accessSecret, {
      expiresIn: config.jwt.accessExpiresIn,
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
      subject: String(payload.userId),
    });
  }

  // Generate refresh token
  generateRefreshToken(payload) {
    const token = jwt.sign(
      { ...payload, tokenId: crypto.randomUUID() },
      config.jwt.refreshSecret,
      {
        expiresIn: config.jwt.refreshExpiresIn,
        issuer: config.jwt.issuer,
        audience: config.jwt.audience,
        subject: String(payload.userId),
      }
    );

    return token;
  }

  // Generate token pair
  generateTokenPair(user) {
    const payload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      accessToken: this.generateAccessToken(payload),
      refreshToken: this.generateRefreshToken(payload),
      expiresIn: this.getExpirySeconds(config.jwt.accessExpiresIn),
    };
  }

  // Verify access token
  verifyAccessToken(token) {
    try {
      return jwt.verify(token, config.jwt.accessSecret, {
        issuer: config.jwt.issuer,
        audience: config.jwt.audience,
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Access token expired');
      }
      if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid access token');
      }
      throw error;
    }
  }

  // Verify refresh token
  verifyRefreshToken(token) {
    try {
      return jwt.verify(token, config.jwt.refreshSecret, {
        issuer: config.jwt.issuer,
        audience: config.jwt.audience,
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Refresh token expired');
      }
      if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid refresh token');
      }
      throw error;
    }
  }

  // Decode token without verification (for debugging)
  decodeToken(token) {
    return jwt.decode(token, { complete: true });
  }

  // Get expiry in seconds from string like '15m', '7d'
  getExpirySeconds(expiresIn) {
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) return 0;

    const value = parseInt(match[1]);
    const unit = match[2];

    const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
    return value * multipliers[unit];
  }

  // Extract token from Authorization header
  extractFromHeader(authHeader) {
    if (!authHeader) return null;

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null;
    }

    return parts[1];
  }
}

module.exports = new JWTService();
```

### JWT Authentication Service

```javascript
// src/services/jwtAuthService.js
const UserModel = require('../models/User');
const passwordService = require('./passwordService');
const jwtService = require('./jwtService');
const { prisma } = require('../lib/prisma');

class JWTAuthService {
  // Login and generate tokens
  async login(email, password) {
    // Find user
    const user = await UserModel.findForAuth(email);

    if (!user) {
      throw new Error('Invalid credentials');
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingTime = Math.ceil((user.lockedUntil - Date.now()) / 60000);
      throw new Error(`Account locked. Try again in ${remainingTime} minutes`);
    }

    // Check if account is active
    if (!user.isActive) {
      throw new Error('Account is deactivated');
    }

    // Verify password
    const isValidPassword = await passwordService.verify(password, user.passwordHash);

    if (!isValidPassword) {
      await UserModel.incrementFailedAttempts(user.id);
      throw new Error('Invalid credentials');
    }

    // Reset failed attempts
    await UserModel.resetFailedAttempts(user.id);

    // Check if MFA is enabled
    if (user.mfaEnabled) {
      // Return partial auth - MFA required
      return {
        requiresMFA: true,
        tempToken: jwtService.generateAccessToken({
          userId: user.id,
          purpose: 'mfa',
        }),
      };
    }

    // Generate tokens
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      ...jwtService.generateTokenPair(user),
    };
  }

  // Refresh access token
  async refreshTokens(refreshToken) {
    // Verify refresh token
    const decoded = jwtService.verifyRefreshToken(refreshToken);

    // Check if token is blacklisted
    const isBlacklisted = await this.isTokenBlacklisted(refreshToken);
    if (isBlacklisted) {
      throw new Error('Refresh token has been revoked');
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        passwordChangedAt: true,
      },
    });

    if (!user || !user.isActive) {
      throw new Error('User not found or inactive');
    }

    // Check if password was changed after token was issued
    if (UserModel.passwordChangedAfter(user, decoded.iat)) {
      throw new Error('Password changed. Please log in again');
    }

    // Blacklist old refresh token (rotation)
    await this.blacklistToken(refreshToken, decoded.exp);

    // Generate new token pair
    return jwtService.generateTokenPair(user);
  }

  // Logout - blacklist refresh token
  async logout(refreshToken) {
    try {
      const decoded = jwtService.verifyRefreshToken(refreshToken);
      await this.blacklistToken(refreshToken, decoded.exp);
    } catch (error) {
      // Token might be expired, but we still want to "logout"
    }

    return { message: 'Logged out successfully' };
  }

  // Blacklist a token
  async blacklistToken(token, expiresAt) {
    const hash = require('crypto').createHash('sha256').update(token).digest('hex');
    const ttl = Math.max(0, expiresAt - Math.floor(Date.now() / 1000));

    if (ttl > 0) {
      await prisma.tokenBlacklist.create({
        data: {
          tokenHash: hash,
          expiresAt: new Date(expiresAt * 1000),
        },
      });
    }
  }

  // Check if token is blacklisted
  async isTokenBlacklisted(token) {
    const hash = require('crypto').createHash('sha256').update(token).digest('hex');

    const blacklisted = await prisma.tokenBlacklist.findUnique({
      where: { tokenHash: hash },
    });

    return !!blacklisted;
  }

  // Revoke all tokens for user (on password change, etc.)
  async revokeAllUserTokens(userId) {
    // In a real implementation, you might store token family IDs
    // For now, we'll mark the user's tokenVersion
    await prisma.user.update({
      where: { id: userId },
      data: {
        tokenVersion: { increment: 1 },
      },
    });
  }
}

module.exports = new JWTAuthService();
```

### JWT Middleware

```javascript
// src/middleware/jwtAuth.js
const jwtService = require('../services/jwtService');
const { prisma } = require('../lib/prisma');

// Authenticate JWT
async function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = jwtService.extractFromHeader(authHeader);

  if (!token) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'No token provided',
    });
  }

  try {
    const decoded = jwtService.verifyAccessToken(token);

    // Fetch user to ensure they still exist and are active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        tokenVersion: true,
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'User not found or inactive',
      });
    }

    // Attach user to request
    req.user = user;
    req.token = decoded;

    next();
  } catch (error) {
    if (error.message === 'Access token expired') {
      return res.status(401).json({
        error: 'TokenExpired',
        message: 'Access token expired',
      });
    }

    return res.status(401).json({
      error: 'Unauthorized',
      message: error.message,
    });
  }
}

// Optional authentication (doesn't fail if no token)
async function optionalJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = jwtService.extractFromHeader(authHeader);

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwtService.verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    req.user = user?.isActive ? user : null;
  } catch (error) {
    req.user = null;
  }

  next();
}

// Require specific role
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Insufficient permissions',
      });
    }

    next();
  };
}

module.exports = {
  authenticateJWT,
  optionalJWT,
  requireRole,
};
```

## 5. Refresh Token Strategies

### Refresh Token Rotation

```javascript
// src/services/refreshTokenService.js
const crypto = require('crypto');
const { prisma } = require('../lib/prisma');
const jwtService = require('./jwtService');
const config = require('../config/auth');

class RefreshTokenService {
  // Generate refresh token with family tracking
  async createRefreshToken(userId, familyId = null) {
    const token = crypto.randomBytes(64).toString('hex');
    const hash = this.hashToken(token);
    const family = familyId || crypto.randomUUID();

    const expiresAt = new Date(
      Date.now() + jwtService.getExpirySeconds(config.jwt.refreshExpiresIn) * 1000
    );

    await prisma.refreshToken.create({
      data: {
        tokenHash: hash,
        userId,
        familyId: family,
        expiresAt,
      },
    });

    return { token, familyId: family };
  }

  // Rotate refresh token
  async rotateToken(oldToken) {
    const oldHash = this.hashToken(oldToken);

    // Find the old token
    const storedToken = await prisma.refreshToken.findUnique({
      where: { tokenHash: oldHash },
      include: { user: true },
    });

    if (!storedToken) {
      throw new Error('Invalid refresh token');
    }

    // Check if token is expired
    if (storedToken.expiresAt < new Date()) {
      await this.revokeTokenFamily(storedToken.familyId);
      throw new Error('Refresh token expired');
    }

    // Check if token was already used (replay attack detection)
    if (storedToken.usedAt) {
      // Token reuse detected - revoke entire family
      await this.revokeTokenFamily(storedToken.familyId);
      throw new Error('Token reuse detected. All tokens revoked');
    }

    // Mark old token as used
    await prisma.refreshToken.update({
      where: { tokenHash: oldHash },
      data: { usedAt: new Date() },
    });

    // Create new token in same family
    const { token: newToken } = await this.createRefreshToken(
      storedToken.userId,
      storedToken.familyId
    );

    // Generate new access token
    const accessToken = jwtService.generateAccessToken({
      userId: storedToken.userId,
      email: storedToken.user.email,
      role: storedToken.user.role,
    });

    return {
      accessToken,
      refreshToken: newToken,
      expiresIn: jwtService.getExpirySeconds(config.jwt.accessExpiresIn),
    };
  }

  // Revoke single token
  async revokeToken(token) {
    const hash = this.hashToken(token);
    await prisma.refreshToken.delete({
      where: { tokenHash: hash },
    }).catch(() => null);
  }

  // Revoke entire token family
  async revokeTokenFamily(familyId) {
    await prisma.refreshToken.deleteMany({
      where: { familyId },
    });
  }

  // Revoke all user tokens
  async revokeAllUserTokens(userId) {
    await prisma.refreshToken.deleteMany({
      where: { userId },
    });
  }

  // Clean up expired tokens
  async cleanupExpiredTokens() {
    const result = await prisma.refreshToken.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });

    return result.count;
  }

  // Hash token for storage
  hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}

module.exports = new RefreshTokenService();
```

### Sliding Window Refresh

```javascript
// src/services/slidingRefreshService.js
const refreshTokenService = require('./refreshTokenService');
const jwtService = require('./jwtService');
const config = require('../config/auth');

class SlidingRefreshService {
  // Refresh with sliding window
  async refreshWithSliding(accessToken, refreshToken) {
    try {
      // Try to verify access token
      const decoded = jwtService.verifyAccessToken(accessToken);

      // If access token is valid but close to expiry, refresh it
      const expiresIn = decoded.exp - Math.floor(Date.now() / 1000);
      const threshold = 5 * 60; // 5 minutes

      if (expiresIn > threshold) {
        // Token still valid, no need to refresh
        return { accessToken, refreshToken, refreshed: false };
      }

      // Token close to expiry, refresh it
      return await this.performRefresh(refreshToken);
    } catch (error) {
      if (error.message === 'Access token expired') {
        // Access token expired, use refresh token
        return await this.performRefresh(refreshToken);
      }
      throw error;
    }
  }

  async performRefresh(refreshToken) {
    const result = await refreshTokenService.rotateToken(refreshToken);
    return { ...result, refreshed: true };
  }
}

module.exports = new SlidingRefreshService();
```

## 6. Password Reset Flow

### Password Reset Service

```javascript
// src/services/passwordResetService.js
const crypto = require('crypto');
const { prisma } = require('../lib/prisma');
const passwordService = require('./passwordService');
const jwtAuthService = require('./jwtAuthService');

class PasswordResetService {
  // Request password reset
  async requestReset(email) {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Don't reveal if email exists
      return { message: 'If email exists, reset link will be sent' };
    }

    // Generate reset token
    const { token, hash, expires } = passwordService.generateResetToken();

    // Store reset token
    await prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: hash,
        expiresAt: expires,
      },
    });

    // Send email with reset link
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;

    // In production, send via email service
    console.log('Password reset URL:', resetUrl);

    return { message: 'If email exists, reset link will be sent' };
  }

  // Verify reset token
  async verifyToken(token) {
    const hash = crypto.createHash('sha256').update(token).digest('hex');

    const resetRecord = await prisma.passwordReset.findFirst({
      where: {
        tokenHash: hash,
        expiresAt: { gt: new Date() },
        usedAt: null,
      },
      include: { user: true },
    });

    if (!resetRecord) {
      throw new Error('Invalid or expired reset token');
    }

    return { valid: true, userId: resetRecord.userId };
  }

  // Reset password with token
  async resetPassword(token, newPassword) {
    const hash = crypto.createHash('sha256').update(token).digest('hex');

    const resetRecord = await prisma.passwordReset.findFirst({
      where: {
        tokenHash: hash,
        expiresAt: { gt: new Date() },
        usedAt: null,
      },
    });

    if (!resetRecord) {
      throw new Error('Invalid or expired reset token');
    }

    // Update password
    const passwordHash = await passwordService.hash(newPassword);

    await prisma.$transaction([
      // Update user password
      prisma.user.update({
        where: { id: resetRecord.userId },
        data: {
          passwordHash,
          passwordChangedAt: new Date(),
        },
      }),

      // Mark reset token as used
      prisma.passwordReset.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
    ]);

    // Revoke all existing tokens
    await jwtAuthService.revokeAllUserTokens(resetRecord.userId);

    return { message: 'Password reset successful' };
  }

  // Change password (authenticated)
  async changePassword(userId, currentPassword, newPassword) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });

    // Verify current password
    const isValid = await passwordService.verify(currentPassword, user.passwordHash);
    if (!isValid) {
      throw new Error('Current password is incorrect');
    }

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await passwordService.hash(newPassword),
        passwordChangedAt: new Date(),
      },
    });

    // Revoke all existing tokens
    await jwtAuthService.revokeAllUserTokens(userId);

    return { message: 'Password changed successfully' };
  }

  // Cleanup expired reset tokens
  async cleanupExpiredTokens() {
    const result = await prisma.passwordReset.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { usedAt: { not: null } },
        ],
      },
    });

    return result.count;
  }
}

module.exports = new PasswordResetService();
```

## 7. Multi-Factor Authentication

### TOTP Implementation

```javascript
// src/services/mfaService.js
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const { prisma } = require('../lib/prisma');

class MFAService {
  // Generate MFA secret
  generateSecret(email) {
    const secret = speakeasy.generateSecret({
      name: `YourApp:${email}`,
      issuer: 'YourApp',
      length: 32,
    });

    return {
      secret: secret.base32,
      otpauthUrl: secret.otpauth_url,
    };
  }

  // Generate QR code
  async generateQRCode(otpauthUrl) {
    return QRCode.toDataURL(otpauthUrl);
  }

  // Verify TOTP code
  verifyToken(secret, token) {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 1, // Allow 1 step before/after
    });
  }

  // Enable MFA for user
  async enableMFA(userId, secret, token) {
    // Verify the token first
    const isValid = this.verifyToken(secret, token);

    if (!isValid) {
      throw new Error('Invalid verification code');
    }

    // Encrypt secret before storing
    const encryptedSecret = this.encryptSecret(secret);

    // Generate backup codes
    const backupCodes = this.generateBackupCodes();
    const hashedBackupCodes = backupCodes.map(code =>
      crypto.createHash('sha256').update(code).digest('hex')
    );

    // Update user
    await prisma.user.update({
      where: { id: userId },
      data: {
        mfaEnabled: true,
        mfaSecret: encryptedSecret,
        mfaBackupCodes: hashedBackupCodes,
      },
    });

    return {
      enabled: true,
      backupCodes, // Show these once to user
    };
  }

  // Disable MFA
  async disableMFA(userId, password, token) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        passwordHash: true,
        mfaSecret: true,
      },
    });

    // Verify password
    const passwordService = require('./passwordService');
    const isValidPassword = await passwordService.verify(password, user.passwordHash);

    if (!isValidPassword) {
      throw new Error('Invalid password');
    }

    // Verify TOTP
    const secret = this.decryptSecret(user.mfaSecret);
    const isValidToken = this.verifyToken(secret, token);

    if (!isValidToken) {
      throw new Error('Invalid verification code');
    }

    // Disable MFA
    await prisma.user.update({
      where: { id: userId },
      data: {
        mfaEnabled: false,
        mfaSecret: null,
        mfaBackupCodes: [],
      },
    });

    return { disabled: true };
  }

  // Verify MFA during login
  async verifyMFA(userId, code) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        mfaSecret: true,
        mfaBackupCodes: true,
      },
    });

    // Try TOTP verification first
    const secret = this.decryptSecret(user.mfaSecret);

    if (this.verifyToken(secret, code)) {
      return { verified: true, method: 'totp' };
    }

    // Try backup code
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');

    if (user.mfaBackupCodes.includes(codeHash)) {
      // Remove used backup code
      await prisma.user.update({
        where: { id: userId },
        data: {
          mfaBackupCodes: user.mfaBackupCodes.filter(c => c !== codeHash),
        },
      });

      return { verified: true, method: 'backup' };
    }

    throw new Error('Invalid verification code');
  }

  // Generate backup codes
  generateBackupCodes(count = 10) {
    const codes = [];
    for (let i = 0; i < count; i++) {
      const code = crypto.randomBytes(4).toString('hex').toUpperCase();
      codes.push(`${code.slice(0, 4)}-${code.slice(4)}`);
    }
    return codes;
  }

  // Regenerate backup codes
  async regenerateBackupCodes(userId, password) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, mfaEnabled: true },
    });

    if (!user.mfaEnabled) {
      throw new Error('MFA is not enabled');
    }

    const passwordService = require('./passwordService');
    const isValid = await passwordService.verify(password, user.passwordHash);

    if (!isValid) {
      throw new Error('Invalid password');
    }

    const backupCodes = this.generateBackupCodes();
    const hashedBackupCodes = backupCodes.map(code =>
      crypto.createHash('sha256').update(code).digest('hex')
    );

    await prisma.user.update({
      where: { id: userId },
      data: { mfaBackupCodes: hashedBackupCodes },
    });

    return { backupCodes };
  }

  // Encrypt secret for storage
  encryptSecret(secret) {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(process.env.MFA_ENCRYPTION_KEY, 'hex');
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(secret, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag().toString('hex');

    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
  }

  // Decrypt secret
  decryptSecret(encryptedSecret) {
    const [ivHex, authTagHex, encrypted] = encryptedSecret.split(':');
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(process.env.MFA_ENCRYPTION_KEY, 'hex');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }
}

module.exports = new MFAService();
```

## 8. Rate Limiting and Brute Force Protection

### Rate Limiter Implementation

```javascript
// src/middleware/rateLimiter.js
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const Redis = require('ioredis');
const config = require('../config/auth');

const redis = new Redis(process.env.REDIS_URL);

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
  message: {
    error: 'TooManyRequests',
    message: 'Too many requests, please try again later',
    retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
  },
});

// Strict limiter for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.rateLimit.loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
    prefix: 'rl:auth:',
  }),
  keyGenerator: (req) => {
    // Rate limit by IP + email combination for login
    return `${req.ip}:${req.body?.email || 'unknown'}`;
  },
  message: {
    error: 'TooManyLoginAttempts',
    message: 'Too many login attempts, please try again in 15 minutes',
  },
  skip: (req) => {
    // Skip rate limiting for successful requests
    return req.rateLimit?.success === true;
  },
});

// Password reset limiter
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 requests per hour
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
    prefix: 'rl:reset:',
  }),
  message: {
    error: 'TooManyResetRequests',
    message: 'Too many password reset requests, please try again later',
  },
});

// Create account limiter
const createAccountLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 accounts per hour
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
    prefix: 'rl:signup:',
  }),
  message: {
    error: 'TooManySignupRequests',
    message: 'Too many accounts created, please try again later',
  },
});

module.exports = {
  apiLimiter,
  authLimiter,
  passwordResetLimiter,
  createAccountLimiter,
};
```

### Progressive Delay

```javascript
// src/services/progressiveDelayService.js
const Redis = require('ioredis');

const redis = new Redis(process.env.REDIS_URL);

class ProgressiveDelayService {
  constructor() {
    this.prefix = 'delay:';
    this.maxDelay = 60000; // 60 seconds max
    this.baseDelay = 1000; // 1 second base
    this.multiplier = 2;
  }

  // Calculate delay based on failed attempts
  calculateDelay(attempts) {
    if (attempts <= 0) return 0;

    const delay = this.baseDelay * Math.pow(this.multiplier, attempts - 1);
    return Math.min(delay, this.maxDelay);
  }

  // Record failed attempt and get delay
  async recordFailedAttempt(identifier) {
    const key = `${this.prefix}${identifier}`;

    const attempts = await redis.incr(key);

    // Set expiry on first attempt
    if (attempts === 1) {
      await redis.expire(key, 3600); // 1 hour
    }

    return {
      attempts,
      delay: this.calculateDelay(attempts),
    };
  }

  // Check if delay is required
  async checkDelay(identifier) {
    const key = `${this.prefix}${identifier}`;
    const lastAttemptKey = `${key}:last`;

    const [attempts, lastAttempt] = await Promise.all([
      redis.get(key),
      redis.get(lastAttemptKey),
    ]);

    if (!attempts || !lastAttempt) {
      return { shouldDelay: false, remainingDelay: 0 };
    }

    const delay = this.calculateDelay(parseInt(attempts));
    const elapsed = Date.now() - parseInt(lastAttempt);
    const remaining = Math.max(0, delay - elapsed);

    return {
      shouldDelay: remaining > 0,
      remainingDelay: remaining,
      attempts: parseInt(attempts),
    };
  }

  // Update last attempt timestamp
  async updateLastAttempt(identifier) {
    const key = `${this.prefix}${identifier}:last`;
    await redis.setex(key, 3600, Date.now().toString());
  }

  // Reset on successful login
  async reset(identifier) {
    const key = `${this.prefix}${identifier}`;
    await Promise.all([
      redis.del(key),
      redis.del(`${key}:last`),
    ]);
  }
}

module.exports = new ProgressiveDelayService();
```

## 9. Authentication Middleware

### Complete Auth Middleware

```javascript
// src/middleware/auth.js
const jwtService = require('../services/jwtService');
const { prisma } = require('../lib/prisma');

// Main authentication middleware
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = jwtService.extractFromHeader(authHeader);

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwtService.verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        tokenVersion: true,
        permissions: true,
      },
    });

    if (!user || !user.isActive) {
      req.user = null;
      return next();
    }

    // Check token version for forced logout
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) {
      req.user = null;
      return next();
    }

    req.user = user;
    req.token = decoded;
    next();
  } catch (error) {
    req.user = null;
    req.authError = error.message;
    next();
  }
}

// Require authentication
function requireAuth(req, res, next) {
  if (!req.user) {
    const status = req.authError === 'Access token expired' ? 401 : 401;
    return res.status(status).json({
      error: req.authError === 'Access token expired' ? 'TokenExpired' : 'Unauthorized',
      message: req.authError || 'Authentication required',
    });
  }
  next();
}

// Require specific roles
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Insufficient role permissions',
      });
    }

    next();
  };
}

// Require specific permissions
function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    const userPermissions = req.user.permissions || [];
    const hasPermission = permissions.every(p => userPermissions.includes(p));

    if (!hasPermission) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Insufficient permissions',
      });
    }

    next();
  };
}

// Resource ownership check
function requireOwnership(getResourceUserId) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    try {
      const resourceUserId = await getResourceUserId(req);

      if (resourceUserId !== req.user.id && req.user.role !== 'ADMIN') {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'You do not own this resource',
        });
      }

      next();
    } catch (error) {
      return res.status(404).json({
        error: 'NotFound',
        message: 'Resource not found',
      });
    }
  };
}

module.exports = {
  authenticate,
  requireAuth,
  requireRole,
  requirePermission,
  requireOwnership,
};
```

## 10. Best Practices

### Auth Routes Implementation

```javascript
// src/routes/auth.js
const express = require('express');
const router = express.Router();
const jwtAuthService = require('../services/jwtAuthService');
const passwordResetService = require('../services/passwordResetService');
const mfaService = require('../services/mfaService');
const { authenticate, requireAuth } = require('../middleware/auth');
const { authLimiter, passwordResetLimiter, createAccountLimiter } = require('../middleware/rateLimiter');
const { body, validationResult } = require('express-validator');

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'ValidationError',
      errors: errors.array(),
    });
  }
  next();
};

// Register
router.post('/register',
  createAccountLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }),
    body('name').trim().isLength({ min: 2 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password, name } = req.body;
      const result = await jwtAuthService.register({ email, password, name });
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Login
router.post('/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const result = await jwtAuthService.login(email, password);

      if (result.requiresMFA) {
        return res.json({
          requiresMFA: true,
          tempToken: result.tempToken,
        });
      }

      // Set refresh token in HTTP-only cookie
      res.cookie('refreshToken', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.json({
        user: result.user,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Verify MFA
router.post('/mfa/verify',
  authLimiter,
  [
    body('tempToken').notEmpty(),
    body('code').isLength({ min: 6, max: 8 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { tempToken, code } = req.body;
      const result = await jwtAuthService.verifyMFALogin(tempToken, code);

      res.cookie('refreshToken', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({
        user: result.user,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Refresh token
router.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Refresh token not found',
      });
    }

    const result = await jwtAuthService.refreshTokens(refreshToken);

    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
    });
  } catch (error) {
    res.clearCookie('refreshToken');
    next(error);
  }
});

// Logout
router.post('/logout', authenticate, async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    await jwtAuthService.logout(refreshToken);

    res.clearCookie('refreshToken');
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

// Get current user
router.get('/me', authenticate, requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

// Request password reset
router.post('/forgot-password',
  passwordResetLimiter,
  [body('email').isEmail().normalizeEmail()],
  validate,
  async (req, res, next) => {
    try {
      const { email } = req.body;
      const result = await passwordResetService.requestReset(email);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Reset password
router.post('/reset-password',
  [
    body('token').notEmpty(),
    body('password').isLength({ min: 8 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { token, password } = req.body;
      const result = await passwordResetService.resetPassword(token, password);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Change password (authenticated)
router.post('/change-password',
  authenticate,
  requireAuth,
  [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 8 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const result = await passwordResetService.changePassword(
        req.user.id,
        currentPassword,
        newPassword
      );

      res.clearCookie('refreshToken');
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// MFA setup - generate secret
router.post('/mfa/setup',
  authenticate,
  requireAuth,
  async (req, res, next) => {
    try {
      const { secret, otpauthUrl } = mfaService.generateSecret(req.user.email);
      const qrCode = await mfaService.generateQRCode(otpauthUrl);

      res.json({
        secret,
        qrCode,
      });
    } catch (error) {
      next(error);
    }
  }
);

// MFA enable
router.post('/mfa/enable',
  authenticate,
  requireAuth,
  [
    body('secret').notEmpty(),
    body('code').isLength({ min: 6, max: 6 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { secret, code } = req.body;
      const result = await mfaService.enableMFA(req.user.id, secret, code);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// MFA disable
router.post('/mfa/disable',
  authenticate,
  requireAuth,
  [
    body('password').notEmpty(),
    body('code').isLength({ min: 6, max: 8 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { password, code } = req.body;
      const result = await mfaService.disableMFA(req.user.id, password, code);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
```

### Security Headers

```javascript
// src/middleware/security.js
const helmet = require('helmet');

const securityMiddleware = [
  // Helmet for security headers
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: true,
    crossOriginOpenerPolicy: true,
    crossOriginResourcePolicy: { policy: 'same-site' },
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'deny' },
    hidePoweredBy: true,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    ieNoOpen: true,
    noSniff: true,
    originAgentCluster: true,
    permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    xssFilter: true,
  }),
];

module.exports = securityMiddleware;
```

### App Integration

```javascript
// src/app.js
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const securityMiddleware = require('./middleware/security');
const { sessionMiddleware } = require('./config/session');
const { authenticate } = require('./middleware/auth');
const { apiLimiter } = require('./middleware/rateLimiter');
const authRoutes = require('./routes/auth');

const app = express();

// Security middleware
app.use(securityMiddleware);

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true,
}));

// Parse JSON and cookies
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// Session middleware (if using sessions)
app.use(sessionMiddleware);

// Apply rate limiting
app.use('/api', apiLimiter);

// Authentication middleware
app.use(authenticate);

// Routes
app.use('/api/auth', authRoutes);

// Protected routes example
app.get('/api/protected', requireAuth, (req, res) => {
  res.json({ message: 'Protected resource', user: req.user });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);

  const status = err.status || 500;
  const message = err.message || 'Internal server error';

  res.status(status).json({
    error: err.name || 'Error',
    message: process.env.NODE_ENV === 'production' && status === 500
      ? 'Internal server error'
      : message,
  });
});

module.exports = app;
```

## Questions to Consider

1. When would you choose session-based authentication over JWT?
2. How would you implement single sign-out across multiple devices?
3. What additional security measures would you add for high-value financial applications?
4. How would you handle authentication in a microservices architecture?
5. What strategies would you use to detect and prevent credential stuffing attacks?
6. How would you implement passwordless authentication (magic links, WebAuthn)?
7. What are the trade-offs between storing refresh tokens in cookies vs local storage?
8. How would you implement account recovery when MFA device is lost?
