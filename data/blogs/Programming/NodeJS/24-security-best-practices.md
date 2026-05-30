---
title: "Part 24: Security Best Practices"
description: "Comprehensive security practices including input validation, SQL injection, XSS protection, security headers, and defense-in-depth strategies"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "security", "xss", "sql-injection", "owasp", "headers"]
difficulty: "Advanced"
readtime: "35"
---

# Part 24: Security Best Practices

Security is paramount in modern web applications. This module covers comprehensive security practices including input validation, SQL injection prevention, XSS protection, security headers, and defense-in-depth strategies for Node.js applications.

## Table of Contents
1. Security Fundamentals
2. Input Validation and Sanitization
3. SQL Injection Prevention
4. XSS Protection
5. Security Headers
6. Secure Data Handling
7. API Security
8. Dependency Security
9. Security Monitoring and Logging
10. Defense in Depth

## 1. Security Fundamentals

### Security Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Defense in Depth                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Network Layer                         │   │
│  │  - Firewall, DDoS Protection, TLS/SSL                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                           │                                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                  Application Layer                       │   │
│  │  - Input Validation, Authentication, Authorization       │   │
│  └─────────────────────────────────────────────────────────┘   │
│                           │                                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Data Layer                            │   │
│  │  - Encryption, Access Control, Audit Logging            │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

OWASP Top 10 Protection:

┌──────────────────────┬─────────────────────────────────────────┐
│ Vulnerability        │ Protection Measures                      │
├──────────────────────┼─────────────────────────────────────────┤
│ Injection            │ Parameterized queries, input validation  │
│ Broken Auth          │ Secure session management, MFA           │
│ Sensitive Data       │ Encryption, secure storage               │
│ XXE                  │ Disable external entities                │
│ Broken Access        │ RBAC, authorization checks               │
│ Misconfiguration     │ Security hardening, least privilege      │
│ XSS                  │ Output encoding, CSP                     │
│ Insecure Deserial    │ Schema validation, signed data           │
│ Vulnerable Deps      │ Regular updates, security scanning       │
│ Insufficient Logging │ Comprehensive audit trails               │
└──────────────────────┴─────────────────────────────────────────┘
```

### Security Configuration

```javascript
// src/config/security.js
module.exports = {
  // Content Security Policy
  csp: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'strict-dynamic'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'https:'],
    fontSrc: ["'self'"],
    objectSrc: ["'none'"],
    frameSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    upgradeInsecureRequests: [],
  },

  // CORS settings
  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    credentials: true,
    maxAge: 86400,
  },

  // Rate limiting
  rateLimit: {
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  },

  // Password policy
  password: {
    minLength: 12,
    maxLength: 128,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSymbols: true,
    preventReuse: 5,
  },

  // Session settings
  session: {
    maxAge: 24 * 60 * 60 * 1000,
    idleTimeout: 30 * 60 * 1000,
    absoluteTimeout: 12 * 60 * 60 * 1000,
  },

  // Encryption
  encryption: {
    algorithm: 'aes-256-gcm',
    keyDerivation: 'scrypt',
  },
};
```

## 2. Input Validation and Sanitization

### Validation Service

```javascript
// src/services/validationService.js
const validator = require('validator');

class ValidationService {
  // Validate email
  validateEmail(email) {
    if (!email || typeof email !== 'string') {
      return { valid: false, error: 'Email is required' };
    }

    const sanitized = email.trim().toLowerCase();

    if (!validator.isEmail(sanitized)) {
      return { valid: false, error: 'Invalid email format' };
    }

    if (sanitized.length > 254) {
      return { valid: false, error: 'Email too long' };
    }

    return { valid: true, value: sanitized };
  }

  // Validate password
  validatePassword(password, options = {}) {
    const config = {
      minLength: 12,
      maxLength: 128,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSymbols: true,
      ...options,
    };

    const errors = [];

    if (!password || typeof password !== 'string') {
      return { valid: false, errors: ['Password is required'] };
    }

    if (password.length < config.minLength) {
      errors.push(`Password must be at least ${config.minLength} characters`);
    }

    if (password.length > config.maxLength) {
      errors.push(`Password must not exceed ${config.maxLength} characters`);
    }

    if (config.requireUppercase && !/[A-Z]/.test(password)) {
      errors.push('Password must contain uppercase letters');
    }

    if (config.requireLowercase && !/[a-z]/.test(password)) {
      errors.push('Password must contain lowercase letters');
    }

    if (config.requireNumbers && !/[0-9]/.test(password)) {
      errors.push('Password must contain numbers');
    }

    if (config.requireSymbols && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain special characters');
    }

    // Check for common passwords
    const commonPasswords = ['password', '123456', 'qwerty'];
    if (commonPasswords.includes(password.toLowerCase())) {
      errors.push('Password is too common');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // Validate and sanitize string
  validateString(value, options = {}) {
    const {
      required = true,
      minLength = 1,
      maxLength = 255,
      pattern = null,
      allowHtml = false,
    } = options;

    if (!value && !required) {
      return { valid: true, value: null };
    }

    if (!value || typeof value !== 'string') {
      return { valid: false, error: 'Value is required' };
    }

    // Trim whitespace
    let sanitized = value.trim();

    // Check length
    if (sanitized.length < minLength) {
      return { valid: false, error: `Must be at least ${minLength} characters` };
    }

    if (sanitized.length > maxLength) {
      return { valid: false, error: `Must not exceed ${maxLength} characters` };
    }

    // Check pattern
    if (pattern && !pattern.test(sanitized)) {
      return { valid: false, error: 'Invalid format' };
    }

    // Sanitize HTML
    if (!allowHtml) {
      sanitized = validator.escape(sanitized);
    }

    // Remove null bytes
    sanitized = sanitized.replace(/\0/g, '');

    return { valid: true, value: sanitized };
  }

  // Validate integer
  validateInteger(value, options = {}) {
    const { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER, required = true } = options;

    if (value === undefined || value === null) {
      if (!required) {
        return { valid: true, value: null };
      }
      return { valid: false, error: 'Value is required' };
    }

    const num = parseInt(value, 10);

    if (isNaN(num)) {
      return { valid: false, error: 'Must be a valid integer' };
    }

    if (num < min) {
      return { valid: false, error: `Must be at least ${min}` };
    }

    if (num > max) {
      return { valid: false, error: `Must not exceed ${max}` };
    }

    return { valid: true, value: num };
  }

  // Validate URL
  validateUrl(url, options = {}) {
    const { protocols = ['http', 'https'], requireTld = true } = options;

    if (!url || typeof url !== 'string') {
      return { valid: false, error: 'URL is required' };
    }

    const sanitized = url.trim();

    if (!validator.isURL(sanitized, { protocols, require_tld: requireTld })) {
      return { valid: false, error: 'Invalid URL format' };
    }

    // Prevent SSRF - block internal IPs
    const urlObj = new URL(sanitized);
    if (this.isInternalHost(urlObj.hostname)) {
      return { valid: false, error: 'Internal URLs not allowed' };
    }

    return { valid: true, value: sanitized };
  }

  // Check if host is internal
  isInternalHost(hostname) {
    const internalPatterns = [
      /^localhost$/i,
      /^127\.\d+\.\d+\.\d+$/,
      /^10\.\d+\.\d+\.\d+$/,
      /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/,
      /^192\.168\.\d+\.\d+$/,
      /^0\.0\.0\.0$/,
      /^::1$/,
      /^fc00:/i,
      /^fe80:/i,
    ];

    return internalPatterns.some(pattern => pattern.test(hostname));
  }

  // Validate UUID
  validateUUID(value) {
    if (!value || typeof value !== 'string') {
      return { valid: false, error: 'UUID is required' };
    }

    if (!validator.isUUID(value)) {
      return { valid: false, error: 'Invalid UUID format' };
    }

    return { valid: true, value: value.toLowerCase() };
  }

  // Validate JSON
  validateJSON(value, schema = null) {
    try {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value;

      if (schema) {
        const Ajv = require('ajv');
        const ajv = new Ajv({ allErrors: true });
        const validate = ajv.compile(schema);

        if (!validate(parsed)) {
          return {
            valid: false,
            errors: validate.errors.map(e => `${e.instancePath} ${e.message}`),
          };
        }
      }

      return { valid: true, value: parsed };
    } catch (error) {
      return { valid: false, error: 'Invalid JSON' };
    }
  }

  // Sanitize filename
  sanitizeFilename(filename) {
    if (!filename || typeof filename !== 'string') {
      return null;
    }

    // Remove path traversal
    let sanitized = filename.replace(/\.\./g, '');

    // Remove directory separators
    sanitized = sanitized.replace(/[/\\]/g, '');

    // Remove special characters
    sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '');

    // Limit length
    if (sanitized.length > 255) {
      const ext = sanitized.split('.').pop();
      sanitized = sanitized.slice(0, 250 - ext.length) + '.' + ext;
    }

    return sanitized || null;
  }
}

module.exports = new ValidationService();
```

### Request Validation Middleware

```javascript
// src/middleware/validateRequest.js
const validationService = require('../services/validationService');

// Validation schema builder
function createValidator(schema) {
  return async (req, res, next) => {
    const errors = [];
    const sanitized = {
      body: {},
      params: {},
      query: {},
    };

    // Validate body
    if (schema.body) {
      for (const [field, rules] of Object.entries(schema.body)) {
        const result = validateField(req.body?.[field], rules);
        if (!result.valid) {
          errors.push({ field: `body.${field}`, message: result.error || result.errors });
        } else {
          sanitized.body[field] = result.value;
        }
      }
    }

    // Validate params
    if (schema.params) {
      for (const [field, rules] of Object.entries(schema.params)) {
        const result = validateField(req.params?.[field], rules);
        if (!result.valid) {
          errors.push({ field: `params.${field}`, message: result.error || result.errors });
        } else {
          sanitized.params[field] = result.value;
        }
      }
    }

    // Validate query
    if (schema.query) {
      for (const [field, rules] of Object.entries(schema.query)) {
        const result = validateField(req.query?.[field], rules);
        if (!result.valid) {
          errors.push({ field: `query.${field}`, message: result.error || result.errors });
        } else {
          sanitized.query[field] = result.value;
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        error: 'ValidationError',
        errors,
      });
    }

    // Attach sanitized values
    req.validated = sanitized;
    next();
  };
}

function validateField(value, rules) {
  switch (rules.type) {
    case 'email':
      return validationService.validateEmail(value);
    case 'password':
      return validationService.validatePassword(value, rules);
    case 'string':
      return validationService.validateString(value, rules);
    case 'integer':
      return validationService.validateInteger(value, rules);
    case 'url':
      return validationService.validateUrl(value, rules);
    case 'uuid':
      return validationService.validateUUID(value);
    case 'json':
      return validationService.validateJSON(value, rules.schema);
    default:
      return { valid: true, value };
  }
}

module.exports = { createValidator };
```

## 3. SQL Injection Prevention

### Secure Database Queries

```javascript
// src/services/secureQueryService.js
const { prisma } = require('../lib/prisma');

class SecureQueryService {
  // Safe parameterized query
  async findUserByEmail(email) {
    // Prisma automatically uses parameterized queries
    return prisma.user.findUnique({
      where: { email },
    });
  }

  // Safe raw query with parameters
  async searchUsers(searchTerm) {
    // SAFE: Using parameterized query
    const users = await prisma.$queryRaw`
      SELECT id, name, email
      FROM users
      WHERE name ILIKE ${`%${searchTerm}%`}
      OR email ILIKE ${`%${searchTerm}%`}
      LIMIT 50
    `;

    return users;
  }

  // Safe dynamic query building
  async filterUsers(filters) {
    const where = {};

    // Build where clause safely
    if (filters.role) {
      // Validate against allowed values
      const allowedRoles = ['USER', 'ADMIN', 'MODERATOR'];
      if (allowedRoles.includes(filters.role)) {
        where.role = filters.role;
      }
    }

    if (filters.isActive !== undefined) {
      where.isActive = Boolean(filters.isActive);
    }

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return prisma.user.findMany({ where });
  }

  // Safe dynamic sorting
  async getSortedUsers(sortField, sortOrder) {
    // Whitelist allowed sort fields
    const allowedFields = ['name', 'email', 'createdAt'];
    const allowedOrders = ['asc', 'desc'];

    const field = allowedFields.includes(sortField) ? sortField : 'createdAt';
    const order = allowedOrders.includes(sortOrder) ? sortOrder : 'desc';

    return prisma.user.findMany({
      orderBy: { [field]: order },
    });
  }

  // Safe LIKE query with escaping
  async searchWithEscaping(pattern) {
    // Escape special characters for LIKE
    const escaped = pattern
      .replace(/\\/g, '\\\\')
      .replace(/%/g, '\\%')
      .replace(/_/g, '\\_');

    return prisma.$queryRaw`
      SELECT * FROM posts
      WHERE title LIKE ${`%${escaped}%`} ESCAPE '\\'
    `;
  }

  // Unsafe example (DO NOT USE)
  // async unsafeQuery(userInput) {
  //   // VULNERABLE TO SQL INJECTION!
  //   return prisma.$queryRawUnsafe(
  //     `SELECT * FROM users WHERE name = '${userInput}'`
  //   );
  // }
}

module.exports = new SecureQueryService();
```

### Query Builder with Security

```javascript
// src/utils/queryBuilder.js
class SecureQueryBuilder {
  constructor(baseModel) {
    this.model = baseModel;
    this.conditions = {};
    this.ordering = {};
    this.pagination = {};
    this.selections = {};
  }

  // Add where condition
  where(field, operator, value) {
    // Validate field against schema
    if (!this.isValidField(field)) {
      throw new Error(`Invalid field: ${field}`);
    }

    // Map operators
    const operatorMap = {
      '=': 'equals',
      '!=': 'not',
      '>': 'gt',
      '>=': 'gte',
      '<': 'lt',
      '<=': 'lte',
      'like': 'contains',
      'in': 'in',
      'notIn': 'notIn',
    };

    const prismaOperator = operatorMap[operator];
    if (!prismaOperator) {
      throw new Error(`Invalid operator: ${operator}`);
    }

    if (!this.conditions.AND) {
      this.conditions.AND = [];
    }

    this.conditions.AND.push({
      [field]: { [prismaOperator]: value },
    });

    return this;
  }

  // Add ordering
  orderBy(field, direction = 'asc') {
    if (!this.isValidField(field)) {
      throw new Error(`Invalid field: ${field}`);
    }

    const validDirections = ['asc', 'desc'];
    if (!validDirections.includes(direction)) {
      throw new Error(`Invalid direction: ${direction}`);
    }

    this.ordering = { [field]: direction };
    return this;
  }

  // Add pagination
  paginate(page = 1, limit = 10) {
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const safePage = Math.max(1, page);

    this.pagination = {
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    };

    return this;
  }

  // Select specific fields
  select(...fields) {
    for (const field of fields) {
      if (!this.isValidField(field)) {
        throw new Error(`Invalid field: ${field}`);
      }
      this.selections[field] = true;
    }

    return this;
  }

  // Validate field against allowed fields
  isValidField(field) {
    const allowedFields = this.getAllowedFields();
    return allowedFields.includes(field);
  }

  // Get allowed fields (should be overridden per model)
  getAllowedFields() {
    return ['id', 'name', 'email', 'createdAt', 'updatedAt'];
  }

  // Build and execute query
  async execute() {
    const { prisma } = require('../lib/prisma');

    const query = {
      where: this.conditions,
      orderBy: this.ordering,
      ...this.pagination,
    };

    if (Object.keys(this.selections).length > 0) {
      query.select = this.selections;
    }

    return prisma[this.model].findMany(query);
  }
}

module.exports = SecureQueryBuilder;
```

## 4. XSS Protection

### XSS Prevention Service

```javascript
// src/services/xssService.js
const createDOMPurify = require('dompurify');
const { JSDOM } = require('jsdom');

const window = new JSDOM('').window;
const DOMPurify = createDOMPurify(window);

class XSSService {
  // Sanitize HTML content
  sanitizeHTML(html, options = {}) {
    const config = {
      ALLOWED_TAGS: options.allowedTags || ['b', 'i', 'em', 'strong', 'a', 'p', 'br', 'ul', 'ol', 'li'],
      ALLOWED_ATTR: options.allowedAttrs || ['href', 'title', 'target'],
      ALLOW_DATA_ATTR: false,
      ADD_ATTR: ['target'],
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
      ...options.config,
    };

    // Add rel="noopener noreferrer" to links
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
      if (node.tagName === 'A' && node.hasAttribute('target')) {
        node.setAttribute('rel', 'noopener noreferrer');
      }
    });

    const clean = DOMPurify.sanitize(html, config);

    DOMPurify.removeHook('afterSanitizeAttributes');

    return clean;
  }

  // Escape for HTML context
  escapeHTML(str) {
    if (!str) return '';

    const escapeMap = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;',
      '`': '&#x60;',
      '=': '&#x3D;',
    };

    return String(str).replace(/[&<>"'`=/]/g, char => escapeMap[char]);
  }

  // Escape for JavaScript context
  escapeJS(str) {
    if (!str) return '';

    return String(str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t')
      .replace(/<\/script/gi, '<\\/script');
  }

  // Escape for URL context
  escapeURL(str) {
    if (!str) return '';
    return encodeURIComponent(str);
  }

  // Escape for CSS context
  escapeCSS(str) {
    if (!str) return '';

    return String(str).replace(/[^\w-]/g, char => {
      return '\\' + char.charCodeAt(0).toString(16) + ' ';
    });
  }

  // Validate and sanitize URL
  sanitizeURL(url) {
    if (!url) return '';

    const trimmed = url.trim();

    // Block dangerous protocols
    const dangerousProtocols = ['javascript:', 'data:', 'vbscript:'];
    const lowerUrl = trimmed.toLowerCase();

    for (const protocol of dangerousProtocols) {
      if (lowerUrl.startsWith(protocol)) {
        return '';
      }
    }

    // Encode special characters
    try {
      const parsed = new URL(trimmed, 'https://example.com');
      return parsed.href;
    } catch {
      return this.escapeURL(trimmed);
    }
  }

  // Strip all HTML tags
  stripTags(html) {
    if (!html) return '';
    return DOMPurify.sanitize(html, { ALLOWED_TAGS: [] });
  }

  // Create safe JSON for embedding in HTML
  safeJSON(obj) {
    return JSON.stringify(obj)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/'/g, '\\u0027');
  }
}

module.exports = new XSSService();
```

### XSS Middleware

```javascript
// src/middleware/xssProtection.js
const xssService = require('../services/xssService');

// Sanitize request body
function sanitizeBody(options = {}) {
  const { fields = null, allowHTML = [] } = options;

  return (req, res, next) => {
    if (!req.body) return next();

    sanitizeObject(req.body, fields, allowHTML);
    next();
  };
}

function sanitizeObject(obj, fields, allowHTML) {
  for (const [key, value] of Object.entries(obj)) {
    // Skip if not in specified fields
    if (fields && !fields.includes(key)) continue;

    if (typeof value === 'string') {
      if (allowHTML.includes(key)) {
        obj[key] = xssService.sanitizeHTML(value);
      } else {
        obj[key] = xssService.escapeHTML(value);
      }
    } else if (typeof value === 'object' && value !== null) {
      sanitizeObject(value, null, allowHTML);
    }
  }
}

// Response sanitization helper
function createSafeResponse(res) {
  const originalJson = res.json.bind(res);

  res.json = (data) => {
    const sanitized = sanitizeResponseData(data);
    return originalJson(sanitized);
  };

  return res;
}

function sanitizeResponseData(data) {
  if (typeof data === 'string') {
    return xssService.escapeHTML(data);
  }

  if (Array.isArray(data)) {
    return data.map(sanitizeResponseData);
  }

  if (typeof data === 'object' && data !== null) {
    const sanitized = {};
    for (const [key, value] of Object.entries(data)) {
      sanitized[key] = sanitizeResponseData(value);
    }
    return sanitized;
  }

  return data;
}

module.exports = {
  sanitizeBody,
  createSafeResponse,
};
```

## 5. Security Headers

### Helmet Configuration

```javascript
// src/middleware/securityHeaders.js
const helmet = require('helmet');

const securityHeaders = helmet({
  // Content Security Policy
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'strict-dynamic'"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // Consider using hashes
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameSrc: ["'none'"],
      childSrc: ["'none'"],
      workerSrc: ["'self'", 'blob:'],
      connectSrc: ["'self'"],
      mediaSrc: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      manifestSrc: ["'self'"],
      upgradeInsecureRequests: [],
    },
    reportOnly: false,
  },

  // Cross-Origin settings
  crossOriginEmbedderPolicy: { policy: 'require-corp' },
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'same-origin' },

  // DNS Prefetch Control
  dnsPrefetchControl: { allow: false },

  // Frameguard (X-Frame-Options)
  frameguard: { action: 'deny' },

  // Hide X-Powered-By
  hidePoweredBy: true,

  // HSTS
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true,
  },

  // IE No Open
  ieNoOpen: true,

  // No Sniff (X-Content-Type-Options)
  noSniff: true,

  // Origin Agent Cluster
  originAgentCluster: true,

  // Permitted Cross-Domain Policies
  permittedCrossDomainPolicies: { permittedPolicies: 'none' },

  // Referrer Policy
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },

  // XSS Filter (legacy, but still useful)
  xssFilter: true,
});

// Additional custom headers
function customSecurityHeaders(req, res, next) {
  // Permissions Policy
  res.setHeader('Permissions-Policy', [
    'accelerometer=()',
    'camera=()',
    'geolocation=()',
    'gyroscope=()',
    'magnetometer=()',
    'microphone=()',
    'payment=()',
    'usb=()',
  ].join(', '));

  // Cache Control for sensitive pages
  if (req.path.includes('/api/auth') || req.path.includes('/api/user')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  }

  // Clear-Site-Data on logout
  if (req.path === '/api/auth/logout' && req.method === 'POST') {
    res.setHeader('Clear-Site-Data', '"cache", "cookies", "storage"');
  }

  next();
}

module.exports = {
  securityHeaders,
  customSecurityHeaders,
};
```

### CSP Nonce Implementation

```javascript
// src/middleware/cspNonce.js
const crypto = require('crypto');

// Generate nonce for each request
function generateNonce(req, res, next) {
  const nonce = crypto.randomBytes(16).toString('base64');
  res.locals.cspNonce = nonce;
  next();
}

// Apply nonce to CSP
function applyNonceCSP(req, res, next) {
  const nonce = res.locals.cspNonce;

  res.setHeader('Content-Security-Policy', [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}'`,
    `style-src 'self' 'nonce-${nonce}'`,
    `img-src 'self' data: https:`,
    `font-src 'self'`,
    `object-src 'none'`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
  ].join('; '));

  next();
}

module.exports = {
  generateNonce,
  applyNonceCSP,
};
```

## 6. Secure Data Handling

### Encryption Service

```javascript
// src/services/encryptionService.js
const crypto = require('crypto');

class EncryptionService {
  constructor(options = {}) {
    this.algorithm = options.algorithm || 'aes-256-gcm';
    this.masterKey = Buffer.from(
      process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex'),
      'hex'
    );
  }

  // Encrypt data
  encrypt(plaintext) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.masterKey, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'base64');
    encrypted += cipher.final('base64');

    const authTag = cipher.getAuthTag();

    return {
      ciphertext: encrypted,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
    };
  }

  // Decrypt data
  decrypt(encrypted) {
    const decipher = crypto.createDecipheriv(
      this.algorithm,
      this.masterKey,
      Buffer.from(encrypted.iv, 'base64')
    );

    decipher.setAuthTag(Buffer.from(encrypted.authTag, 'base64'));

    let decrypted = decipher.update(encrypted.ciphertext, 'base64', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  // Encrypt to string
  encryptToString(plaintext) {
    const encrypted = this.encrypt(plaintext);
    return `${encrypted.iv}.${encrypted.authTag}.${encrypted.ciphertext}`;
  }

  // Decrypt from string
  decryptFromString(encryptedString) {
    const [iv, authTag, ciphertext] = encryptedString.split('.');
    return this.decrypt({ iv, authTag, ciphertext });
  }

  // Hash sensitive data for searching
  hashForSearch(data) {
    return crypto
      .createHmac('sha256', this.masterKey)
      .update(data.toLowerCase())
      .digest('hex');
  }

  // Generate random token
  generateToken(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  // Derive key from password
  deriveKey(password, salt, options = {}) {
    const { iterations = 100000, keyLength = 32 } = options;

    return crypto.pbkdf2Sync(
      password,
      salt,
      iterations,
      keyLength,
      'sha512'
    );
  }

  // Create envelope encryption key
  async createDataKey() {
    const dataKey = crypto.randomBytes(32);
    const encryptedDataKey = this.encrypt(dataKey.toString('hex'));

    return {
      plaintext: dataKey,
      encrypted: this.encryptToString(dataKey.toString('hex')),
    };
  }
}

module.exports = new EncryptionService();
```

### Sensitive Data Handler

```javascript
// src/services/sensitiveDataHandler.js
const encryptionService = require('./encryptionService');
const crypto = require('crypto');

class SensitiveDataHandler {
  // Mask sensitive data for logging
  maskSensitive(data, fields = []) {
    if (!data || typeof data !== 'object') return data;

    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'apiKey',
      'creditCard',
      'ssn',
      'authorization',
      ...fields,
    ];

    const masked = { ...data };

    for (const field of sensitiveFields) {
      if (masked[field]) {
        masked[field] = this.maskValue(masked[field]);
      }
    }

    return masked;
  }

  // Mask a value
  maskValue(value) {
    if (!value) return value;
    const str = String(value);

    if (str.length <= 4) {
      return '****';
    }

    return str.slice(0, 2) + '*'.repeat(str.length - 4) + str.slice(-2);
  }

  // Redact PII from text
  redactPII(text) {
    if (!text) return text;

    // Email
    text = text.replace(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
      '[EMAIL REDACTED]'
    );

    // Phone numbers
    text = text.replace(
      /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g,
      '[PHONE REDACTED]'
    );

    // SSN
    text = text.replace(
      /\b\d{3}[-]?\d{2}[-]?\d{4}\b/g,
      '[SSN REDACTED]'
    );

    // Credit card
    text = text.replace(
      /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g,
      '[CARD REDACTED]'
    );

    return text;
  }

  // Tokenize sensitive data
  tokenize(value, purpose = 'general') {
    const token = crypto.randomUUID();
    const encrypted = encryptionService.encryptToString(
      JSON.stringify({ value, purpose, createdAt: Date.now() })
    );

    // Store mapping (in production, use a secure token vault)
    this.tokenStore = this.tokenStore || new Map();
    this.tokenStore.set(token, encrypted);

    return token;
  }

  // Detokenize
  detokenize(token) {
    const encrypted = this.tokenStore?.get(token);
    if (!encrypted) return null;

    const decrypted = encryptionService.decryptFromString(encrypted);
    return JSON.parse(decrypted).value;
  }

  // Secure comparison
  secureCompare(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') {
      return false;
    }

    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);

    if (bufA.length !== bufB.length) {
      return false;
    }

    return crypto.timingSafeEqual(bufA, bufB);
  }

  // Hash for indexing (deterministic but one-way)
  hashForIndex(value, salt = '') {
    return crypto
      .createHash('sha256')
      .update(value + salt)
      .digest('hex');
  }
}

module.exports = new SensitiveDataHandler();
```

## 7. API Security

### API Security Middleware

```javascript
// src/middleware/apiSecurity.js
const crypto = require('crypto');

// Request signing verification
function verifyRequestSignature(secret) {
  return (req, res, next) => {
    const signature = req.headers['x-signature'];
    const timestamp = req.headers['x-timestamp'];

    if (!signature || !timestamp) {
      return res.status(401).json({
        error: 'MissingSignature',
        message: 'Request signature required',
      });
    }

    // Check timestamp freshness (5 minutes)
    const requestTime = parseInt(timestamp, 10);
    const now = Date.now();

    if (Math.abs(now - requestTime) > 5 * 60 * 1000) {
      return res.status(401).json({
        error: 'ExpiredRequest',
        message: 'Request timestamp too old',
      });
    }

    // Build signature payload
    const payload = [
      req.method,
      req.originalUrl,
      timestamp,
      req.body ? JSON.stringify(req.body) : '',
    ].join('\n');

    // Calculate expected signature
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    // Timing-safe comparison
    if (!crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    )) {
      return res.status(401).json({
        error: 'InvalidSignature',
        message: 'Request signature invalid',
      });
    }

    next();
  };
}

// Request ID middleware
function requestId(req, res, next) {
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-ID', req.id);
  next();
}

// API versioning
function apiVersion(req, res, next) {
  const version = req.headers['api-version'] || req.query.version || 'v1';
  req.apiVersion = version;
  res.setHeader('API-Version', version);
  next();
}

// Idempotency key handling
const idempotencyStore = new Map();

function idempotency(ttl = 86400000) {
  return async (req, res, next) => {
    const idempotencyKey = req.headers['idempotency-key'];

    if (!idempotencyKey) {
      return next();
    }

    const cacheKey = `${req.method}:${req.path}:${idempotencyKey}`;
    const cached = idempotencyStore.get(cacheKey);

    if (cached) {
      if (cached.pending) {
        return res.status(409).json({
          error: 'ConcurrentRequest',
          message: 'Request with this idempotency key is in progress',
        });
      }

      return res.status(cached.status).json(cached.body);
    }

    // Mark as pending
    idempotencyStore.set(cacheKey, { pending: true });

    // Intercept response
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      idempotencyStore.set(cacheKey, {
        status: res.statusCode,
        body,
        timestamp: Date.now(),
      });

      // Schedule cleanup
      setTimeout(() => idempotencyStore.delete(cacheKey), ttl);

      return originalJson(body);
    };

    next();
  };
}

// Request timeout
function requestTimeout(ms) {
  return (req, res, next) => {
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        res.status(408).json({
          error: 'RequestTimeout',
          message: 'Request timed out',
        });
      }
    }, ms);

    res.on('finish', () => clearTimeout(timeout));
    next();
  };
}

module.exports = {
  verifyRequestSignature,
  requestId,
  apiVersion,
  idempotency,
  requestTimeout,
};
```

### API Key Management

```javascript
// src/services/apiKeyService.js
const crypto = require('crypto');
const { prisma } = require('../lib/prisma');

class ApiKeyService {
  // Generate API key
  async generateKey(userId, options = {}) {
    const {
      name = 'API Key',
      scopes = ['read'],
      expiresAt = null,
      rateLimit = 1000,
    } = options;

    // Generate key parts
    const prefix = 'sk';
    const keyId = crypto.randomBytes(8).toString('hex');
    const secret = crypto.randomBytes(32).toString('hex');

    // Format: prefix_keyId_secret
    const apiKey = `${prefix}_${keyId}_${secret}`;

    // Hash for storage
    const keyHash = crypto
      .createHash('sha256')
      .update(apiKey)
      .digest('hex');

    // Store in database
    await prisma.apiKey.create({
      data: {
        keyId,
        keyHash,
        keyPrefix: `${prefix}_${keyId}_`,
        name,
        scopes,
        userId,
        expiresAt,
        rateLimit,
      },
    });

    // Return key once (cannot be retrieved later)
    return {
      key: apiKey,
      keyId,
      prefix: `${prefix}_${keyId}_`,
    };
  }

  // Validate API key
  async validateKey(apiKey) {
    // Extract key ID
    const parts = apiKey.split('_');
    if (parts.length !== 3) {
      return { valid: false, error: 'Invalid key format' };
    }

    const [prefix, keyId, secret] = parts;

    // Find key by ID
    const storedKey = await prisma.apiKey.findUnique({
      where: { keyId },
      include: { user: true },
    });

    if (!storedKey) {
      return { valid: false, error: 'Key not found' };
    }

    // Verify hash
    const keyHash = crypto
      .createHash('sha256')
      .update(apiKey)
      .digest('hex');

    if (!crypto.timingSafeEqual(
      Buffer.from(keyHash),
      Buffer.from(storedKey.keyHash)
    )) {
      return { valid: false, error: 'Invalid key' };
    }

    // Check expiration
    if (storedKey.expiresAt && storedKey.expiresAt < new Date()) {
      return { valid: false, error: 'Key expired' };
    }

    // Check if revoked
    if (storedKey.revokedAt) {
      return { valid: false, error: 'Key revoked' };
    }

    // Update last used
    await prisma.apiKey.update({
      where: { keyId },
      data: { lastUsedAt: new Date() },
    });

    return {
      valid: true,
      keyId,
      userId: storedKey.userId,
      scopes: storedKey.scopes,
      rateLimit: storedKey.rateLimit,
      user: storedKey.user,
    };
  }

  // Revoke API key
  async revokeKey(keyId, userId) {
    const key = await prisma.apiKey.findUnique({
      where: { keyId },
    });

    if (!key || key.userId !== userId) {
      throw new Error('Key not found');
    }

    await prisma.apiKey.update({
      where: { keyId },
      data: { revokedAt: new Date() },
    });

    return { revoked: true };
  }

  // List user's API keys
  async listKeys(userId) {
    const keys = await prisma.apiKey.findMany({
      where: {
        userId,
        revokedAt: null,
      },
      select: {
        keyId: true,
        keyPrefix: true,
        name: true,
        scopes: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });

    return keys;
  }
}

module.exports = new ApiKeyService();
```

## 8. Dependency Security

### Dependency Audit

```javascript
// src/scripts/auditDependencies.js
const { execSync } = require('child_process');
const fs = require('fs');

async function auditDependencies() {
  console.log('Running security audit...\n');

  // Run npm audit
  try {
    const auditResult = execSync('npm audit --json', {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const audit = JSON.parse(auditResult);

    if (audit.metadata.vulnerabilities.total > 0) {
      console.log('Vulnerabilities found:\n');
      console.log(`  Critical: ${audit.metadata.vulnerabilities.critical}`);
      console.log(`  High: ${audit.metadata.vulnerabilities.high}`);
      console.log(`  Moderate: ${audit.metadata.vulnerabilities.moderate}`);
      console.log(`  Low: ${audit.metadata.vulnerabilities.low}\n`);

      // Generate report
      const report = generateReport(audit);
      fs.writeFileSync('security-audit.json', JSON.stringify(report, null, 2));
      console.log('Full report saved to security-audit.json');

      // Exit with error if critical/high vulnerabilities
      if (
        audit.metadata.vulnerabilities.critical > 0 ||
        audit.metadata.vulnerabilities.high > 0
      ) {
        process.exit(1);
      }
    } else {
      console.log('No vulnerabilities found!');
    }
  } catch (error) {
    if (error.stdout) {
      const audit = JSON.parse(error.stdout);
      console.error('Audit failed with vulnerabilities');
      process.exit(1);
    }
    console.error('Audit failed:', error.message);
    process.exit(1);
  }
}

function generateReport(audit) {
  return {
    timestamp: new Date().toISOString(),
    summary: audit.metadata.vulnerabilities,
    vulnerabilities: Object.entries(audit.vulnerabilities || {}).map(
      ([name, vuln]) => ({
        package: name,
        severity: vuln.severity,
        via: vuln.via,
        fixAvailable: vuln.fixAvailable,
        recommendation: vuln.fixAvailable
          ? `Update to ${vuln.fixAvailable.name}@${vuln.fixAvailable.version}`
          : 'Manual review required',
      })
    ),
  };
}

auditDependencies();
```

### Secure Package Loading

```javascript
// src/utils/secureRequire.js
const path = require('path');
const fs = require('fs');

// Allowed packages whitelist
const ALLOWED_PACKAGES = new Set([
  'express',
  'lodash',
  'axios',
  // Add your allowed packages
]);

// Secure require function
function secureRequire(moduleName) {
  // Prevent path traversal
  if (moduleName.includes('..') || moduleName.includes('./')) {
    throw new Error(`Path traversal not allowed: ${moduleName}`);
  }

  // Check whitelist
  const baseName = moduleName.split('/')[0];
  if (!ALLOWED_PACKAGES.has(baseName)) {
    console.warn(`Loading non-whitelisted package: ${moduleName}`);
  }

  return require(moduleName);
}

// Verify package integrity
async function verifyPackageIntegrity(packageName) {
  const packagePath = require.resolve(`${packageName}/package.json`);
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf-8'));

  // Check for known malicious packages
  const maliciousPackages = ['event-stream@3.3.6']; // Example

  const fullName = `${packageJson.name}@${packageJson.version}`;
  if (maliciousPackages.includes(fullName)) {
    throw new Error(`Malicious package detected: ${fullName}`);
  }

  return {
    name: packageJson.name,
    version: packageJson.version,
    verified: true,
  };
}

module.exports = {
  secureRequire,
  verifyPackageIntegrity,
};
```

## 9. Security Monitoring and Logging

### Security Logger

```javascript
// src/services/securityLogger.js
const winston = require('winston');
const path = require('path');

class SecurityLogger {
  constructor() {
    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        // Security events file
        new winston.transports.File({
          filename: path.join('logs', 'security.log'),
          level: 'info',
        }),
        // Critical security events
        new winston.transports.File({
          filename: path.join('logs', 'security-critical.log'),
          level: 'warn',
        }),
      ],
    });

    // Add console in development
    if (process.env.NODE_ENV !== 'production') {
      this.logger.add(
        new winston.transports.Console({
          format: winston.format.simple(),
        })
      );
    }
  }

  // Log authentication event
  logAuth(event, details) {
    this.logger.info({
      category: 'authentication',
      event,
      ...this.sanitize(details),
    });
  }

  // Log authorization event
  logAuthz(event, details) {
    this.logger.info({
      category: 'authorization',
      event,
      ...this.sanitize(details),
    });
  }

  // Log security violation
  logViolation(event, details) {
    this.logger.warn({
      category: 'violation',
      event,
      ...this.sanitize(details),
    });
  }

  // Log suspicious activity
  logSuspicious(event, details) {
    this.logger.warn({
      category: 'suspicious',
      event,
      ...this.sanitize(details),
    });
  }

  // Log data access
  logDataAccess(event, details) {
    this.logger.info({
      category: 'data_access',
      event,
      ...this.sanitize(details),
    });
  }

  // Sanitize sensitive data
  sanitize(data) {
    if (!data) return data;

    const sensitive = [
      'password',
      'token',
      'secret',
      'authorization',
      'cookie',
    ];

    const sanitized = { ...data };

    for (const key of Object.keys(sanitized)) {
      if (sensitive.some(s => key.toLowerCase().includes(s))) {
        sanitized[key] = '[REDACTED]';
      }
    }

    return sanitized;
  }

  // Create audit trail
  async createAuditEntry(entry) {
    const { prisma } = require('../lib/prisma');

    await prisma.securityAudit.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        resource: entry.resource,
        resourceId: entry.resourceId,
        ipAddress: entry.ip,
        userAgent: entry.userAgent,
        metadata: entry.metadata || {},
        timestamp: new Date(),
      },
    });
  }
}

module.exports = new SecurityLogger();
```

### Intrusion Detection

```javascript
// src/services/intrusionDetectionService.js
const Redis = require('ioredis');
const securityLogger = require('./securityLogger');

class IntrusionDetectionService {
  constructor() {
    this.redis = new Redis(process.env.REDIS_URL);
    this.thresholds = {
      failedLogins: 5,
      rateLimitHits: 50,
      invalidTokens: 10,
      suspiciousRequests: 20,
    };
    this.windowMs = 15 * 60 * 1000; // 15 minutes
  }

  // Record event
  async recordEvent(type, identifier, metadata = {}) {
    const key = `ids:${type}:${identifier}`;
    const now = Date.now();

    await this.redis
      .multi()
      .zadd(key, now, `${now}:${JSON.stringify(metadata)}`)
      .expire(key, Math.ceil(this.windowMs / 1000))
      .exec();

    // Check threshold
    await this.checkThreshold(type, identifier);
  }

  // Check if threshold exceeded
  async checkThreshold(type, identifier) {
    const key = `ids:${type}:${identifier}`;
    const cutoff = Date.now() - this.windowMs;

    // Count recent events
    const count = await this.redis.zcount(key, cutoff, '+inf');
    const threshold = this.thresholds[type];

    if (count >= threshold) {
      await this.triggerAlert(type, identifier, count);
    }
  }

  // Trigger security alert
  async triggerAlert(type, identifier, count) {
    const alertKey = `ids:alert:${type}:${identifier}`;

    // Prevent alert spam
    const alerted = await this.redis.get(alertKey);
    if (alerted) return;

    await this.redis.setex(alertKey, 300, '1'); // 5 minute cooldown

    securityLogger.logSuspicious('threshold_exceeded', {
      type,
      identifier,
      count,
      threshold: this.thresholds[type],
      action: 'alert_triggered',
    });

    // Take action based on severity
    await this.takeAction(type, identifier);
  }

  // Take automated action
  async takeAction(type, identifier) {
    switch (type) {
      case 'failedLogins':
        // Lock account temporarily
        await this.lockAccount(identifier);
        break;

      case 'rateLimitHits':
        // Block IP temporarily
        await this.blockIP(identifier);
        break;

      case 'invalidTokens':
        // Revoke all tokens
        await this.revokeTokens(identifier);
        break;

      default:
        // Log for manual review
        break;
    }
  }

  // Lock account
  async lockAccount(userId) {
    const { prisma } = require('../lib/prisma');

    await prisma.user.update({
      where: { id: userId },
      data: {
        lockedUntil: new Date(Date.now() + 30 * 60 * 1000),
        lockReason: 'Too many failed login attempts',
      },
    });

    securityLogger.logAuth('account_locked', {
      userId,
      duration: '30 minutes',
      reason: 'Failed login threshold exceeded',
    });
  }

  // Block IP
  async blockIP(ip) {
    await this.redis.setex(
      `blocked:ip:${ip}`,
      3600, // 1 hour
      JSON.stringify({ reason: 'Rate limit exceeded', blockedAt: Date.now() })
    );

    securityLogger.logViolation('ip_blocked', {
      ip,
      duration: '1 hour',
      reason: 'Rate limit threshold exceeded',
    });
  }

  // Check if IP is blocked
  async isIPBlocked(ip) {
    const blocked = await this.redis.get(`blocked:ip:${ip}`);
    return !!blocked;
  }

  // Revoke tokens
  async revokeTokens(userId) {
    const { prisma } = require('../lib/prisma');

    await prisma.refreshToken.deleteMany({
      where: { userId },
    });

    securityLogger.logAuth('tokens_revoked', {
      userId,
      reason: 'Invalid token threshold exceeded',
    });
  }
}

module.exports = new IntrusionDetectionService();
```

## 10. Defense in Depth

### App Integration

```javascript
// src/app.js
const express = require('express');
const { securityHeaders, customSecurityHeaders } = require('./middleware/securityHeaders');
const { generateNonce, applyNonceCSP } = require('./middleware/cspNonce');
const { sanitizeBody } = require('./middleware/xssProtection');
const { createValidator } = require('./middleware/validateRequest');
const { requestId, requestTimeout, idempotency } = require('./middleware/apiSecurity');
const intrusionDetection = require('./services/intrusionDetectionService');
const securityLogger = require('./services/securityLogger');

const app = express();

// Trust proxy if behind load balancer
app.set('trust proxy', 1);

// Request tracking
app.use(requestId);

// Security headers
app.use(securityHeaders);
app.use(customSecurityHeaders);

// CSP nonce
app.use(generateNonce);
app.use(applyNonceCSP);

// Request timeout
app.use(requestTimeout(30000));

// Parse body
app.use(express.json({ limit: '10kb' }));

// Sanitize input
app.use(sanitizeBody());

// IP blocking check
app.use(async (req, res, next) => {
  const ip = req.ip;

  if (await intrusionDetection.isIPBlocked(ip)) {
    securityLogger.logViolation('blocked_ip_request', { ip });
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Access denied',
    });
  }

  next();
});

// Idempotency for POST/PUT/PATCH
app.use(idempotency());

// Routes with validation
app.post('/api/users',
  createValidator({
    body: {
      email: { type: 'email' },
      password: { type: 'password', minLength: 12 },
      name: { type: 'string', minLength: 2, maxLength: 100 },
    },
  }),
  (req, res) => {
    // Use req.validated for sanitized input
    res.json({ success: true, data: req.validated.body });
  }
);

// Error handler
app.use((err, req, res, next) => {
  // Log security-relevant errors
  if (err.name === 'ValidationError' || err.status === 401 || err.status === 403) {
    securityLogger.logViolation('error', {
      type: err.name,
      message: err.message,
      path: req.path,
      ip: req.ip,
    });
  }

  const status = err.status || 500;
  res.status(status).json({
    error: err.name || 'Error',
    message: status === 500 ? 'Internal server error' : err.message,
    requestId: req.id,
  });
});

module.exports = app;
```

## Questions to Consider

1. How would you implement security scanning in your CI/CD pipeline?
2. What strategies would you use for secure configuration management?
3. How would you handle security in a serverless environment?
4. What approaches would you use for secure file upload handling?
5. How would you implement secure logging without exposing sensitive data?
6. What strategies would you use for security testing automation?
7. How would you handle security incidents and breach response?
8. What approaches would you use for secure API design from the start?
