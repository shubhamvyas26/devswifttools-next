---
title: "Part 22: OAuth and Social Authentication"
description: "Implement OAuth 2.0 with Passport.js, integrate Google, GitHub, Facebook social login, and build your own OAuth server"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "oauth", "passport", "social-auth", "google", "github"]
difficulty: "Advanced"
readtime: "32"
---

# Part 22: OAuth and Social Authentication

OAuth 2.0 enables secure, delegated access to resources without sharing credentials. This module covers implementing OAuth providers, social login integration, and building your own OAuth server for API authorization.

## Table of Contents
1. OAuth 2.0 Fundamentals
2. OAuth Grant Types
3. Implementing OAuth with Passport.js
4. Google OAuth Integration
5. GitHub OAuth Integration
6. Custom OAuth Provider
7. OpenID Connect
8. Account Linking
9. OAuth Security Best Practices
10. Production Considerations

## 1. OAuth 2.0 Fundamentals

### OAuth Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     OAuth 2.0 Flow                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐           ┌────────────────┐                 │
│  │    User      │           │  Authorization │                 │
│  │  (Resource   │──────────>│    Server      │                 │
│  │   Owner)     │   Auth    │   (Google,     │                 │
│  └──────────────┘  Request  │   GitHub, etc) │                 │
│         │                   └────────────────┘                 │
│         │                          │                           │
│         │                    Auth Code                         │
│         v                          │                           │
│  ┌──────────────┐                  v                           │
│  │   Client     │           ┌────────────────┐                 │
│  │ Application  │<──────────│  Token         │                 │
│  │              │  Exchange │  Exchange      │                 │
│  └──────────────┘           └────────────────┘                 │
│         │                                                      │
│         │ Access Token                                         │
│         v                                                      │
│  ┌──────────────┐                                              │
│  │   Resource   │                                              │
│  │   Server     │                                              │
│  │   (API)      │                                              │
│  └──────────────┘                                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

Authorization Code Flow (Most Secure):

┌────────┐                               ┌────────────┐
│  User  │                               │   Auth     │
│        │ 1. Click "Login with Google"  │   Server   │
└────┬───┘                               └─────┬──────┘
     │                                         │
     │ 2. Redirect to authorization URL        │
     │────────────────────────────────────────>│
     │                                         │
     │ 3. User logs in and grants permission   │
     │<────────────────────────────────────────│
     │                                         │
     │ 4. Redirect back with authorization code│
     │<────────────────────────────────────────│
     │                                         │
┌────┴───┐                               ┌─────┴──────┐
│  App   │ 5. Exchange code for tokens   │   Token    │
│ Server │────────────────────────────────>  Endpoint │
│        │                               │            │
│        │ 6. Access + Refresh tokens    │            │
│        │<────────────────────────────────            │
└────────┘                               └────────────┘
```

### Project Setup

```bash
npm init -y
npm install express passport passport-google-oauth20 passport-github2
npm install passport-oauth2 express-session connect-redis ioredis
npm install jsonwebtoken axios cookie-parser helmet cors
npm install --save-dev dotenv
```

```javascript
// src/config/oauth.js
module.exports = {
  google: {
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: `${process.env.APP_URL}/api/auth/google/callback`,
    scope: ['profile', 'email'],
  },
  github: {
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: `${process.env.APP_URL}/api/auth/github/callback`,
    scope: ['user:email'],
  },
  twitter: {
    consumerKey: process.env.TWITTER_CONSUMER_KEY,
    consumerSecret: process.env.TWITTER_CONSUMER_SECRET,
    callbackURL: `${process.env.APP_URL}/api/auth/twitter/callback`,
  },
  facebook: {
    clientID: process.env.FACEBOOK_APP_ID,
    clientSecret: process.env.FACEBOOK_APP_SECRET,
    callbackURL: `${process.env.APP_URL}/api/auth/facebook/callback`,
    scope: ['email'],
  },
  session: {
    secret: process.env.SESSION_SECRET,
    maxAge: 24 * 60 * 60 * 1000,
  },
};
```

### Environment Configuration

```env
# .env
APP_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3001

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# GitHub OAuth
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret

# Session
SESSION_SECRET=your-session-secret
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-jwt-secret
```

## 2. OAuth Grant Types

### Authorization Code Grant

```javascript
// src/services/oauthService.js
const crypto = require('crypto');
const axios = require('axios');

class OAuthService {
  // Generate state parameter for CSRF protection
  generateState() {
    return crypto.randomBytes(32).toString('hex');
  }

  // Generate code verifier for PKCE
  generateCodeVerifier() {
    return crypto.randomBytes(32).toString('base64url');
  }

  // Generate code challenge from verifier
  generateCodeChallenge(verifier) {
    return crypto
      .createHash('sha256')
      .update(verifier)
      .digest('base64url');
  }

  // Build authorization URL
  buildAuthorizationUrl(provider, config, options = {}) {
    const state = this.generateState();
    const params = new URLSearchParams({
      client_id: config.clientID,
      redirect_uri: config.callbackURL,
      response_type: 'code',
      scope: config.scope.join(' '),
      state,
      ...options.additionalParams,
    });

    // Add PKCE if supported
    if (options.usePKCE) {
      const codeVerifier = this.generateCodeVerifier();
      const codeChallenge = this.generateCodeChallenge(codeVerifier);
      params.append('code_challenge', codeChallenge);
      params.append('code_challenge_method', 'S256');

      return {
        url: `${config.authorizationURL}?${params.toString()}`,
        state,
        codeVerifier,
      };
    }

    return {
      url: `${config.authorizationURL}?${params.toString()}`,
      state,
    };
  }

  // Exchange authorization code for tokens
  async exchangeCodeForTokens(code, config, codeVerifier = null) {
    const params = {
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.callbackURL,
      client_id: config.clientID,
      client_secret: config.clientSecret,
    };

    if (codeVerifier) {
      params.code_verifier = codeVerifier;
    }

    const response = await axios.post(config.tokenURL, params, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
    });

    return response.data;
  }

  // Refresh access token
  async refreshAccessToken(refreshToken, config) {
    const params = {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: config.clientID,
      client_secret: config.clientSecret,
    };

    const response = await axios.post(config.tokenURL, params, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
    });

    return response.data;
  }

  // Revoke token
  async revokeToken(token, config) {
    const params = {
      token,
      client_id: config.clientID,
      client_secret: config.clientSecret,
    };

    await axios.post(config.revocationURL, params, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
  }
}

module.exports = new OAuthService();
```

### Client Credentials Grant

```javascript
// src/services/clientCredentialsService.js
const axios = require('axios');

class ClientCredentialsService {
  // Get access token using client credentials
  async getClientToken(config) {
    const credentials = Buffer.from(
      `${config.clientID}:${config.clientSecret}`
    ).toString('base64');

    const response = await axios.post(
      config.tokenURL,
      {
        grant_type: 'client_credentials',
        scope: config.scope?.join(' '),
      },
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${credentials}`,
        },
      }
    );

    return response.data;
  }

  // Make API call with client token
  async callAPI(endpoint, token) {
    const response = await axios.get(endpoint, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  }
}

module.exports = new ClientCredentialsService();
```

## 3. Implementing OAuth with Passport.js

### Passport Configuration

```javascript
// src/config/passport.js
const passport = require('passport');
const { prisma } = require('../lib/prisma');

// Serialize user to session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
      },
    });
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Helper to find or create user from OAuth profile
async function findOrCreateUser(provider, profile, tokens) {
  const providerField = `${provider}Id`;
  const email = profile.emails?.[0]?.value;

  // Try to find existing account
  let account = await prisma.oAuthAccount.findFirst({
    where: {
      provider,
      providerAccountId: profile.id,
    },
    include: { user: true },
  });

  if (account) {
    // Update tokens
    await prisma.oAuthAccount.update({
      where: { id: account.id },
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt ? new Date(tokens.expiresAt) : null,
      },
    });

    return account.user;
  }

  // Check if user exists with same email
  let user = email
    ? await prisma.user.findUnique({ where: { email } })
    : null;

  if (user) {
    // Link new OAuth account to existing user
    await prisma.oAuthAccount.create({
      data: {
        provider,
        providerAccountId: profile.id,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt ? new Date(tokens.expiresAt) : null,
        userId: user.id,
      },
    });

    return user;
  }

  // Create new user with OAuth account
  user = await prisma.user.create({
    data: {
      email,
      name: profile.displayName || profile.username,
      avatar: profile.photos?.[0]?.value,
      isVerified: !!email, // Email from OAuth is verified
      oauthAccounts: {
        create: {
          provider,
          providerAccountId: profile.id,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: tokens.expiresAt ? new Date(tokens.expiresAt) : null,
        },
      },
    },
  });

  return user;
}

module.exports = { passport, findOrCreateUser };
```

### Session Configuration

```javascript
// src/config/session.js
const session = require('express-session');
const RedisStore = require('connect-redis').default;
const Redis = require('ioredis');
const config = require('./oauth');

const redis = new Redis(process.env.REDIS_URL);

const sessionConfig = {
  store: new RedisStore({
    client: redis,
    prefix: 'oauth:sess:',
  }),
  secret: config.session.secret,
  name: 'oauth.sid',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: config.session.maxAge,
    sameSite: 'lax', // Required for OAuth redirects
  },
};

module.exports = session(sessionConfig);
```

## 4. Google OAuth Integration

### Google Strategy Setup

```javascript
// src/strategies/google.js
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { passport, findOrCreateUser } = require('../config/passport');
const config = require('../config/oauth').google;

passport.use(new GoogleStrategy({
    clientID: config.clientID,
    clientSecret: config.clientSecret,
    callbackURL: config.callbackURL,
    scope: config.scope,
    passReqToCallback: true,
  },
  async (req, accessToken, refreshToken, params, profile, done) => {
    try {
      // Calculate token expiration
      const expiresAt = params.expires_in
        ? Date.now() + params.expires_in * 1000
        : null;

      const user = await findOrCreateUser('google', profile, {
        accessToken,
        refreshToken,
        expiresAt,
      });

      done(null, user);
    } catch (error) {
      done(error, null);
    }
  }
));

module.exports = passport;
```

### Google Auth Routes

```javascript
// src/routes/google.js
const express = require('express');
const passport = require('passport');
const router = express.Router();
const jwtService = require('../services/jwtService');

// Initiate Google OAuth
router.get('/',
  (req, res, next) => {
    // Store return URL
    const returnTo = req.query.returnTo || '/';
    req.session.returnTo = returnTo;
    next();
  },
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    accessType: 'offline', // For refresh token
    prompt: 'consent', // Force consent screen
  })
);

// Google OAuth callback
router.get('/callback',
  passport.authenticate('google', {
    failureRedirect: '/login?error=google_auth_failed',
    session: true,
  }),
  (req, res) => {
    // Generate JWT for API access
    const tokens = jwtService.generateTokenPair(req.user);

    const returnTo = req.session.returnTo || '/';
    delete req.session.returnTo;

    // Option 1: Redirect with token in fragment (for SPA)
    res.redirect(`${process.env.FRONTEND_URL}/auth/callback#accessToken=${tokens.accessToken}`);

    // Option 2: Set token in HTTP-only cookie
    // res.cookie('accessToken', tokens.accessToken, {
    //   httpOnly: true,
    //   secure: process.env.NODE_ENV === 'production',
    //   sameSite: 'strict',
    //   maxAge: 15 * 60 * 1000,
    // });
    // res.redirect(returnTo);
  }
);

module.exports = router;
```

### Google API Client

```javascript
// src/services/googleApiService.js
const { google } = require('googleapis');
const { prisma } = require('../lib/prisma');

class GoogleApiService {
  // Get OAuth2 client for user
  async getOAuth2Client(userId) {
    const account = await prisma.oAuthAccount.findFirst({
      where: {
        userId,
        provider: 'google',
      },
    });

    if (!account) {
      throw new Error('Google account not linked');
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${process.env.APP_URL}/api/auth/google/callback`
    );

    oauth2Client.setCredentials({
      access_token: account.accessToken,
      refresh_token: account.refreshToken,
    });

    // Handle token refresh
    oauth2Client.on('tokens', async (tokens) => {
      await prisma.oAuthAccount.update({
        where: { id: account.id },
        data: {
          accessToken: tokens.access_token,
          ...(tokens.refresh_token && { refreshToken: tokens.refresh_token }),
          expiresAt: new Date(tokens.expiry_date),
        },
      });
    });

    return oauth2Client;
  }

  // Get user's Google profile
  async getProfile(userId) {
    const auth = await this.getOAuth2Client(userId);
    const oauth2 = google.oauth2({ version: 'v2', auth });

    const { data } = await oauth2.userinfo.get();
    return data;
  }

  // List Google Calendar events
  async getCalendarEvents(userId, options = {}) {
    const auth = await this.getOAuth2Client(userId);
    const calendar = google.calendar({ version: 'v3', auth });

    const { data } = await calendar.events.list({
      calendarId: 'primary',
      timeMin: options.timeMin || new Date().toISOString(),
      maxResults: options.maxResults || 10,
      singleEvents: true,
      orderBy: 'startTime',
    });

    return data.items;
  }

  // Get Google Drive files
  async getDriveFiles(userId, options = {}) {
    const auth = await this.getOAuth2Client(userId);
    const drive = google.drive({ version: 'v3', auth });

    const { data } = await drive.files.list({
      pageSize: options.pageSize || 10,
      fields: 'nextPageToken, files(id, name, mimeType, modifiedTime)',
    });

    return data.files;
  }
}

module.exports = new GoogleApiService();
```

## 5. GitHub OAuth Integration

### GitHub Strategy Setup

```javascript
// src/strategies/github.js
const GitHubStrategy = require('passport-github2').Strategy;
const { passport, findOrCreateUser } = require('../config/passport');
const config = require('../config/oauth').github;
const axios = require('axios');

passport.use(new GitHubStrategy({
    clientID: config.clientID,
    clientSecret: config.clientSecret,
    callbackURL: config.callbackURL,
    scope: config.scope,
    passReqToCallback: true,
  },
  async (req, accessToken, refreshToken, profile, done) => {
    try {
      // GitHub may not return email in profile if it's private
      // Fetch emails separately if needed
      if (!profile.emails?.length) {
        try {
          const { data } = await axios.get('https://api.github.com/user/emails', {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: 'application/vnd.github.v3+json',
            },
          });

          // Find primary verified email
          const primaryEmail = data.find(e => e.primary && e.verified);
          if (primaryEmail) {
            profile.emails = [{ value: primaryEmail.email }];
          }
        } catch (error) {
          console.error('Failed to fetch GitHub emails:', error.message);
        }
      }

      const user = await findOrCreateUser('github', profile, {
        accessToken,
        refreshToken,
      });

      done(null, user);
    } catch (error) {
      done(error, null);
    }
  }
));

module.exports = passport;
```

### GitHub Auth Routes

```javascript
// src/routes/github.js
const express = require('express');
const passport = require('passport');
const router = express.Router();
const jwtService = require('../services/jwtService');

// Initiate GitHub OAuth
router.get('/',
  (req, res, next) => {
    req.session.returnTo = req.query.returnTo || '/';
    next();
  },
  passport.authenticate('github', {
    scope: ['user:email', 'read:user'],
  })
);

// GitHub OAuth callback
router.get('/callback',
  passport.authenticate('github', {
    failureRedirect: '/login?error=github_auth_failed',
    session: true,
  }),
  (req, res) => {
    const tokens = jwtService.generateTokenPair(req.user);

    const returnTo = req.session.returnTo || '/';
    delete req.session.returnTo;

    res.redirect(
      `${process.env.FRONTEND_URL}/auth/callback#accessToken=${tokens.accessToken}`
    );
  }
);

module.exports = router;
```

### GitHub API Client

```javascript
// src/services/githubApiService.js
const axios = require('axios');
const { prisma } = require('../lib/prisma');

class GitHubApiService {
  constructor() {
    this.baseURL = 'https://api.github.com';
  }

  // Get access token for user
  async getAccessToken(userId) {
    const account = await prisma.oAuthAccount.findFirst({
      where: {
        userId,
        provider: 'github',
      },
    });

    if (!account) {
      throw new Error('GitHub account not linked');
    }

    return account.accessToken;
  }

  // Create API client
  createClient(accessToken) {
    return axios.create({
      baseURL: this.baseURL,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github.v3+json',
      },
    });
  }

  // Get user profile
  async getProfile(userId) {
    const token = await this.getAccessToken(userId);
    const client = this.createClient(token);

    const { data } = await client.get('/user');
    return data;
  }

  // Get user repositories
  async getRepositories(userId, options = {}) {
    const token = await this.getAccessToken(userId);
    const client = this.createClient(token);

    const { data } = await client.get('/user/repos', {
      params: {
        per_page: options.perPage || 30,
        page: options.page || 1,
        sort: options.sort || 'updated',
        direction: options.direction || 'desc',
      },
    });

    return data;
  }

  // Get repository details
  async getRepository(userId, owner, repo) {
    const token = await this.getAccessToken(userId);
    const client = this.createClient(token);

    const { data } = await client.get(`/repos/${owner}/${repo}`);
    return data;
  }

  // Get user organizations
  async getOrganizations(userId) {
    const token = await this.getAccessToken(userId);
    const client = this.createClient(token);

    const { data } = await client.get('/user/orgs');
    return data;
  }

  // Create issue
  async createIssue(userId, owner, repo, issue) {
    const token = await this.getAccessToken(userId);
    const client = this.createClient(token);

    const { data } = await client.post(`/repos/${owner}/${repo}/issues`, {
      title: issue.title,
      body: issue.body,
      labels: issue.labels,
    });

    return data;
  }

  // Get pull requests
  async getPullRequests(userId, owner, repo, options = {}) {
    const token = await this.getAccessToken(userId);
    const client = this.createClient(token);

    const { data } = await client.get(`/repos/${owner}/${repo}/pulls`, {
      params: {
        state: options.state || 'open',
        per_page: options.perPage || 30,
        page: options.page || 1,
      },
    });

    return data;
  }
}

module.exports = new GitHubApiService();
```

## 6. Custom OAuth Provider

### Building an OAuth Server

```javascript
// src/oauth-server/models.js
const crypto = require('crypto');
const { prisma } = require('../lib/prisma');

// OAuth Client model operations
const OAuthClient = {
  async create(data) {
    const clientId = crypto.randomBytes(16).toString('hex');
    const clientSecret = crypto.randomBytes(32).toString('hex');

    return prisma.oAuthClient.create({
      data: {
        clientId,
        clientSecret,
        name: data.name,
        redirectUris: data.redirectUris,
        grants: data.grants || ['authorization_code', 'refresh_token'],
        scopes: data.scopes || ['read'],
        userId: data.userId,
      },
    });
  },

  async findByClientId(clientId) {
    return prisma.oAuthClient.findUnique({
      where: { clientId },
    });
  },

  async validateRedirectUri(clientId, redirectUri) {
    const client = await this.findByClientId(clientId);
    return client?.redirectUris.includes(redirectUri);
  },
};

// Authorization Code model operations
const AuthorizationCode = {
  async create(data) {
    const code = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    return prisma.authorizationCode.create({
      data: {
        code,
        clientId: data.clientId,
        userId: data.userId,
        redirectUri: data.redirectUri,
        scope: data.scope,
        codeChallenge: data.codeChallenge,
        codeChallengeMethod: data.codeChallengeMethod,
        expiresAt,
      },
    });
  },

  async find(code) {
    return prisma.authorizationCode.findUnique({
      where: { code },
      include: { user: true },
    });
  },

  async delete(code) {
    return prisma.authorizationCode.delete({
      where: { code },
    });
  },
};

// Access Token model operations
const AccessToken = {
  async create(data) {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    return prisma.accessToken.create({
      data: {
        token,
        clientId: data.clientId,
        userId: data.userId,
        scope: data.scope,
        expiresAt,
      },
    });
  },

  async find(token) {
    return prisma.accessToken.findUnique({
      where: { token },
      include: { user: true },
    });
  },

  async revoke(token) {
    return prisma.accessToken.delete({
      where: { token },
    });
  },

  async revokeAllForUser(userId, clientId) {
    return prisma.accessToken.deleteMany({
      where: { userId, clientId },
    });
  },
};

// Refresh Token model operations
const RefreshToken = {
  async create(data) {
    const token = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    return prisma.refreshToken.create({
      data: {
        token,
        clientId: data.clientId,
        userId: data.userId,
        scope: data.scope,
        expiresAt,
      },
    });
  },

  async find(token) {
    return prisma.refreshToken.findUnique({
      where: { token },
      include: { user: true },
    });
  },

  async revoke(token) {
    return prisma.refreshToken.delete({
      where: { token },
    });
  },
};

module.exports = {
  OAuthClient,
  AuthorizationCode,
  AccessToken,
  RefreshToken,
};
```

### Authorization Endpoint

```javascript
// src/oauth-server/authorizationEndpoint.js
const crypto = require('crypto');
const { OAuthClient, AuthorizationCode } = require('./models');

class AuthorizationEndpoint {
  // Handle authorization request
  async handleRequest(req, res) {
    const {
      response_type,
      client_id,
      redirect_uri,
      scope,
      state,
      code_challenge,
      code_challenge_method,
    } = req.query;

    // Validate client
    const client = await OAuthClient.findByClientId(client_id);
    if (!client) {
      return this.sendError(res, redirect_uri, 'invalid_client', state);
    }

    // Validate redirect URI
    if (!await OAuthClient.validateRedirectUri(client_id, redirect_uri)) {
      return res.status(400).json({ error: 'invalid_redirect_uri' });
    }

    // Validate response type
    if (response_type !== 'code') {
      return this.sendError(res, redirect_uri, 'unsupported_response_type', state);
    }

    // Validate scope
    const requestedScopes = scope ? scope.split(' ') : ['read'];
    const invalidScopes = requestedScopes.filter(s => !client.scopes.includes(s));
    if (invalidScopes.length > 0) {
      return this.sendError(res, redirect_uri, 'invalid_scope', state);
    }

    // Check if user is authenticated
    if (!req.user) {
      // Store authorization request and redirect to login
      req.session.pendingAuth = {
        client_id,
        redirect_uri,
        scope: requestedScopes.join(' '),
        state,
        code_challenge,
        code_challenge_method,
      };
      return res.redirect('/login');
    }

    // Show consent screen or process directly if already authorized
    const existingConsent = await this.checkExistingConsent(req.user.id, client_id, requestedScopes);

    if (existingConsent) {
      return this.issueAuthorizationCode(req, res, {
        client_id,
        redirect_uri,
        scope: requestedScopes.join(' '),
        state,
        code_challenge,
        code_challenge_method,
      });
    }

    // Render consent screen
    res.render('consent', {
      client,
      scopes: requestedScopes,
      user: req.user,
    });
  }

  // Handle consent form submission
  async handleConsent(req, res) {
    const { approve } = req.body;
    const pendingAuth = req.session.pendingAuth;

    if (!pendingAuth) {
      return res.status(400).json({ error: 'No pending authorization' });
    }

    delete req.session.pendingAuth;

    if (!approve) {
      return this.sendError(res, pendingAuth.redirect_uri, 'access_denied', pendingAuth.state);
    }

    // Save consent for future requests
    await this.saveConsent(req.user.id, pendingAuth.client_id, pendingAuth.scope.split(' '));

    return this.issueAuthorizationCode(req, res, pendingAuth);
  }

  // Issue authorization code
  async issueAuthorizationCode(req, res, params) {
    const authCode = await AuthorizationCode.create({
      clientId: params.client_id,
      userId: req.user.id,
      redirectUri: params.redirect_uri,
      scope: params.scope,
      codeChallenge: params.code_challenge,
      codeChallengeMethod: params.code_challenge_method,
    });

    const url = new URL(params.redirect_uri);
    url.searchParams.set('code', authCode.code);
    if (params.state) {
      url.searchParams.set('state', params.state);
    }

    res.redirect(url.toString());
  }

  // Send error response
  sendError(res, redirectUri, error, state) {
    if (!redirectUri) {
      return res.status(400).json({ error });
    }

    const url = new URL(redirectUri);
    url.searchParams.set('error', error);
    if (state) {
      url.searchParams.set('state', state);
    }

    res.redirect(url.toString());
  }

  // Check existing consent
  async checkExistingConsent(userId, clientId, scopes) {
    const consent = await prisma.oAuthConsent.findFirst({
      where: {
        userId,
        clientId,
      },
    });

    if (!consent) return false;

    // Check if all requested scopes are covered
    return scopes.every(s => consent.scopes.includes(s));
  }

  // Save user consent
  async saveConsent(userId, clientId, scopes) {
    await prisma.oAuthConsent.upsert({
      where: {
        userId_clientId: { userId, clientId },
      },
      update: {
        scopes,
        updatedAt: new Date(),
      },
      create: {
        userId,
        clientId,
        scopes,
      },
    });
  }
}

module.exports = new AuthorizationEndpoint();
```

### Token Endpoint

```javascript
// src/oauth-server/tokenEndpoint.js
const crypto = require('crypto');
const {
  OAuthClient,
  AuthorizationCode,
  AccessToken,
  RefreshToken,
} = require('./models');

class TokenEndpoint {
  // Handle token request
  async handleRequest(req, res) {
    const { grant_type } = req.body;

    switch (grant_type) {
      case 'authorization_code':
        return this.handleAuthorizationCode(req, res);
      case 'refresh_token':
        return this.handleRefreshToken(req, res);
      case 'client_credentials':
        return this.handleClientCredentials(req, res);
      default:
        return res.status(400).json({ error: 'unsupported_grant_type' });
    }
  }

  // Authorization code exchange
  async handleAuthorizationCode(req, res) {
    const {
      code,
      redirect_uri,
      client_id,
      client_secret,
      code_verifier,
    } = req.body;

    // Validate client
    const client = await OAuthClient.findByClientId(client_id);
    if (!client || client.clientSecret !== client_secret) {
      return res.status(401).json({ error: 'invalid_client' });
    }

    // Find authorization code
    const authCode = await AuthorizationCode.find(code);
    if (!authCode) {
      return res.status(400).json({ error: 'invalid_grant' });
    }

    // Validate code
    if (authCode.clientId !== client_id) {
      return res.status(400).json({ error: 'invalid_grant' });
    }

    if (authCode.redirectUri !== redirect_uri) {
      return res.status(400).json({ error: 'invalid_grant' });
    }

    if (authCode.expiresAt < new Date()) {
      await AuthorizationCode.delete(code);
      return res.status(400).json({ error: 'invalid_grant' });
    }

    // Validate PKCE
    if (authCode.codeChallenge) {
      if (!code_verifier) {
        return res.status(400).json({ error: 'invalid_grant' });
      }

      const challenge = this.generateCodeChallenge(
        code_verifier,
        authCode.codeChallengeMethod
      );

      if (challenge !== authCode.codeChallenge) {
        return res.status(400).json({ error: 'invalid_grant' });
      }
    }

    // Delete authorization code (one-time use)
    await AuthorizationCode.delete(code);

    // Issue tokens
    const accessToken = await AccessToken.create({
      clientId: client_id,
      userId: authCode.userId,
      scope: authCode.scope,
    });

    const refreshToken = await RefreshToken.create({
      clientId: client_id,
      userId: authCode.userId,
      scope: authCode.scope,
    });

    res.json({
      access_token: accessToken.token,
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: refreshToken.token,
      scope: authCode.scope,
    });
  }

  // Refresh token exchange
  async handleRefreshToken(req, res) {
    const { refresh_token, client_id, client_secret, scope } = req.body;

    // Validate client
    const client = await OAuthClient.findByClientId(client_id);
    if (!client || client.clientSecret !== client_secret) {
      return res.status(401).json({ error: 'invalid_client' });
    }

    // Find refresh token
    const storedToken = await RefreshToken.find(refresh_token);
    if (!storedToken) {
      return res.status(400).json({ error: 'invalid_grant' });
    }

    if (storedToken.clientId !== client_id) {
      return res.status(400).json({ error: 'invalid_grant' });
    }

    if (storedToken.expiresAt < new Date()) {
      await RefreshToken.revoke(refresh_token);
      return res.status(400).json({ error: 'invalid_grant' });
    }

    // Validate requested scope (must be subset of original)
    const requestedScope = scope || storedToken.scope;
    const originalScopes = storedToken.scope.split(' ');
    const requestedScopes = requestedScope.split(' ');

    if (!requestedScopes.every(s => originalScopes.includes(s))) {
      return res.status(400).json({ error: 'invalid_scope' });
    }

    // Revoke old tokens
    await RefreshToken.revoke(refresh_token);

    // Issue new tokens
    const accessToken = await AccessToken.create({
      clientId: client_id,
      userId: storedToken.userId,
      scope: requestedScope,
    });

    const newRefreshToken = await RefreshToken.create({
      clientId: client_id,
      userId: storedToken.userId,
      scope: requestedScope,
    });

    res.json({
      access_token: accessToken.token,
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: newRefreshToken.token,
      scope: requestedScope,
    });
  }

  // Client credentials grant
  async handleClientCredentials(req, res) {
    const { client_id, client_secret, scope } = req.body;

    // Validate client
    const client = await OAuthClient.findByClientId(client_id);
    if (!client || client.clientSecret !== client_secret) {
      return res.status(401).json({ error: 'invalid_client' });
    }

    if (!client.grants.includes('client_credentials')) {
      return res.status(400).json({ error: 'unauthorized_client' });
    }

    // Validate scope
    const requestedScopes = scope ? scope.split(' ') : ['read'];
    if (!requestedScopes.every(s => client.scopes.includes(s))) {
      return res.status(400).json({ error: 'invalid_scope' });
    }

    // Issue access token (no refresh token for client credentials)
    const accessToken = await AccessToken.create({
      clientId: client_id,
      userId: null,
      scope: requestedScopes.join(' '),
    });

    res.json({
      access_token: accessToken.token,
      token_type: 'Bearer',
      expires_in: 3600,
      scope: requestedScopes.join(' '),
    });
  }

  // Generate PKCE code challenge
  generateCodeChallenge(verifier, method) {
    if (method === 'plain') {
      return verifier;
    }

    // S256
    return crypto
      .createHash('sha256')
      .update(verifier)
      .digest('base64url');
  }
}

module.exports = new TokenEndpoint();
```

## 7. OpenID Connect

### OIDC Implementation

```javascript
// src/oauth-server/oidcProvider.js
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { prisma } = require('../lib/prisma');

class OIDCProvider {
  constructor() {
    this.issuer = process.env.OIDC_ISSUER || process.env.APP_URL;
    this.signingKey = process.env.OIDC_SIGNING_KEY;
  }

  // Generate ID token
  generateIdToken(user, client, nonce, accessToken) {
    const now = Math.floor(Date.now() / 1000);

    const payload = {
      iss: this.issuer,
      sub: String(user.id),
      aud: client.clientId,
      exp: now + 3600, // 1 hour
      iat: now,
      auth_time: now,
      nonce,
      // Standard claims
      name: user.name,
      email: user.email,
      email_verified: user.isVerified,
      picture: user.avatar,
    };

    // Add at_hash if access token provided
    if (accessToken) {
      payload.at_hash = this.generateAtHash(accessToken);
    }

    return jwt.sign(payload, this.signingKey, {
      algorithm: 'RS256',
      keyid: 'key1',
    });
  }

  // Generate access token hash
  generateAtHash(accessToken) {
    const hash = crypto
      .createHash('sha256')
      .update(accessToken)
      .digest();

    return hash.slice(0, 16).toString('base64url');
  }

  // OpenID Configuration endpoint
  getConfiguration() {
    return {
      issuer: this.issuer,
      authorization_endpoint: `${this.issuer}/oauth/authorize`,
      token_endpoint: `${this.issuer}/oauth/token`,
      userinfo_endpoint: `${this.issuer}/oauth/userinfo`,
      jwks_uri: `${this.issuer}/.well-known/jwks.json`,
      registration_endpoint: `${this.issuer}/oauth/register`,
      scopes_supported: ['openid', 'profile', 'email', 'address', 'phone'],
      response_types_supported: ['code', 'token', 'id_token', 'code token', 'code id_token', 'token id_token', 'code token id_token'],
      response_modes_supported: ['query', 'fragment'],
      grant_types_supported: ['authorization_code', 'refresh_token', 'client_credentials'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
      token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
      claims_supported: [
        'sub', 'iss', 'aud', 'exp', 'iat', 'auth_time', 'nonce',
        'name', 'email', 'email_verified', 'picture',
      ],
      code_challenge_methods_supported: ['S256', 'plain'],
    };
  }

  // JWKS endpoint
  getJWKS() {
    const publicKey = crypto.createPublicKey(this.signingKey);
    const jwk = publicKey.export({ format: 'jwk' });

    return {
      keys: [{
        ...jwk,
        kid: 'key1',
        use: 'sig',
        alg: 'RS256',
      }],
    };
  }

  // UserInfo endpoint
  async getUserInfo(userId, scope) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    const scopes = scope.split(' ');
    const claims = { sub: String(user.id) };

    if (scopes.includes('profile')) {
      claims.name = user.name;
      claims.picture = user.avatar;
      claims.updated_at = Math.floor(user.updatedAt.getTime() / 1000);
    }

    if (scopes.includes('email')) {
      claims.email = user.email;
      claims.email_verified = user.isVerified;
    }

    return claims;
  }
}

module.exports = new OIDCProvider();
```

### OIDC Routes

```javascript
// src/routes/oidc.js
const express = require('express');
const router = express.Router();
const oidcProvider = require('../oauth-server/oidcProvider');
const { AccessToken } = require('../oauth-server/models');

// OpenID Configuration
router.get('/.well-known/openid-configuration', (req, res) => {
  res.json(oidcProvider.getConfiguration());
});

// JWKS endpoint
router.get('/.well-known/jwks.json', (req, res) => {
  res.json(oidcProvider.getJWKS());
});

// UserInfo endpoint
router.get('/oauth/userinfo', async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'invalid_token' });
  }

  const token = authHeader.slice(7);
  const accessToken = await AccessToken.find(token);

  if (!accessToken || accessToken.expiresAt < new Date()) {
    return res.status(401).json({ error: 'invalid_token' });
  }

  const userInfo = await oidcProvider.getUserInfo(accessToken.userId, accessToken.scope);
  res.json(userInfo);
});

module.exports = router;
```

## 8. Account Linking

### Account Linking Service

```javascript
// src/services/accountLinkingService.js
const { prisma } = require('../lib/prisma');
const crypto = require('crypto');

class AccountLinkingService {
  // Get all linked accounts for user
  async getLinkedAccounts(userId) {
    const accounts = await prisma.oAuthAccount.findMany({
      where: { userId },
      select: {
        id: true,
        provider: true,
        providerAccountId: true,
        createdAt: true,
      },
    });

    return accounts;
  }

  // Link OAuth account to existing user
  async linkAccount(userId, provider, profile, tokens) {
    // Check if account is already linked
    const existing = await prisma.oAuthAccount.findFirst({
      where: {
        provider,
        providerAccountId: profile.id,
      },
    });

    if (existing) {
      if (existing.userId === userId) {
        throw new Error('Account already linked to your profile');
      }
      throw new Error('Account already linked to another user');
    }

    // Create OAuth account link
    const account = await prisma.oAuthAccount.create({
      data: {
        provider,
        providerAccountId: profile.id,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt ? new Date(tokens.expiresAt) : null,
        userId,
      },
    });

    return account;
  }

  // Unlink OAuth account
  async unlinkAccount(userId, provider) {
    // Check if this is the only login method
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        oauthAccounts: true,
      },
    });

    const hasPassword = !!user.passwordHash;
    const accountCount = user.oauthAccounts.length;

    if (!hasPassword && accountCount <= 1) {
      throw new Error('Cannot unlink the only login method. Set a password first.');
    }

    // Remove the OAuth account
    const deleted = await prisma.oAuthAccount.deleteMany({
      where: {
        userId,
        provider,
      },
    });

    if (deleted.count === 0) {
      throw new Error('Account not found');
    }

    return { success: true };
  }

  // Generate linking token for OAuth callback
  generateLinkingToken(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    return prisma.linkingToken.create({
      data: {
        token,
        userId,
        expiresAt,
      },
    });
  }

  // Verify linking token
  async verifyLinkingToken(token) {
    const linkingToken = await prisma.linkingToken.findUnique({
      where: { token },
    });

    if (!linkingToken || linkingToken.expiresAt < new Date()) {
      throw new Error('Invalid or expired linking token');
    }

    // Delete token after use
    await prisma.linkingToken.delete({
      where: { token },
    });

    return linkingToken.userId;
  }

  // Merge accounts (when linking reveals duplicate user)
  async mergeAccounts(primaryUserId, secondaryUserId) {
    return prisma.$transaction(async (tx) => {
      // Transfer OAuth accounts
      await tx.oAuthAccount.updateMany({
        where: { userId: secondaryUserId },
        data: { userId: primaryUserId },
      });

      // Transfer other data (posts, comments, etc.)
      await tx.post.updateMany({
        where: { authorId: secondaryUserId },
        data: { authorId: primaryUserId },
      });

      // Mark secondary account as merged
      await tx.user.update({
        where: { id: secondaryUserId },
        data: {
          isActive: false,
          mergedIntoId: primaryUserId,
          mergedAt: new Date(),
        },
      });

      return { success: true, primaryUserId };
    });
  }
}

module.exports = new AccountLinkingService();
```

### Account Linking Routes

```javascript
// src/routes/accountLinking.js
const express = require('express');
const passport = require('passport');
const router = express.Router();
const accountLinkingService = require('../services/accountLinkingService');
const { requireAuth } = require('../middleware/auth');

// Get linked accounts
router.get('/accounts', requireAuth, async (req, res) => {
  const accounts = await accountLinkingService.getLinkedAccounts(req.user.id);
  res.json({ accounts });
});

// Initiate account linking
router.get('/link/:provider', requireAuth, async (req, res, next) => {
  const { provider } = req.params;

  // Generate linking token
  const { token } = await accountLinkingService.generateLinkingToken(req.user.id);
  req.session.linkingToken = token;

  // Redirect to OAuth provider
  passport.authenticate(provider, {
    state: `link:${token}`,
  })(req, res, next);
});

// Handle linking callback
router.get('/link/:provider/callback', async (req, res, next) => {
  const { provider } = req.params;
  const { state } = req.query;

  if (!state?.startsWith('link:')) {
    return res.redirect('/settings/accounts?error=invalid_state');
  }

  const linkingToken = state.slice(5);

  passport.authenticate(provider, async (err, oauthUser, info) => {
    if (err || !oauthUser) {
      return res.redirect('/settings/accounts?error=oauth_failed');
    }

    try {
      const userId = await accountLinkingService.verifyLinkingToken(linkingToken);

      await accountLinkingService.linkAccount(userId, provider, oauthUser.profile, {
        accessToken: info.accessToken,
        refreshToken: info.refreshToken,
      });

      res.redirect('/settings/accounts?success=account_linked');
    } catch (error) {
      res.redirect(`/settings/accounts?error=${encodeURIComponent(error.message)}`);
    }
  })(req, res, next);
});

// Unlink account
router.delete('/unlink/:provider', requireAuth, async (req, res) => {
  const { provider } = req.params;

  try {
    await accountLinkingService.unlinkAccount(req.user.id, provider);
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;
```

## 9. OAuth Security Best Practices

### Security Middleware

```javascript
// src/middleware/oauthSecurity.js
const crypto = require('crypto');

// CSRF protection for OAuth state
function generateState(req, res, next) {
  const state = crypto.randomBytes(32).toString('hex');
  req.session.oauthState = state;
  req.oauthState = state;
  next();
}

function validateState(req, res, next) {
  const { state } = req.query;

  if (!state || state !== req.session.oauthState) {
    delete req.session.oauthState;
    return res.status(400).json({ error: 'Invalid state parameter' });
  }

  delete req.session.oauthState;
  next();
}

// PKCE support
function generatePKCE(req, res, next) {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');

  req.session.codeVerifier = codeVerifier;
  req.pkce = { codeVerifier, codeChallenge };
  next();
}

function validatePKCE(codeVerifier, codeChallenge, method = 'S256') {
  let expected;

  if (method === 'plain') {
    expected = codeVerifier;
  } else {
    expected = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
  }

  return crypto.timingSafeEqual(
    Buffer.from(expected),
    Buffer.from(codeChallenge)
  );
}

// Token binding
function bindTokenToClient(req, res, next) {
  const clientFingerprint = [
    req.ip,
    req.headers['user-agent'],
    req.headers['accept-language'],
  ].join('|');

  req.clientFingerprint = crypto
    .createHash('sha256')
    .update(clientFingerprint)
    .digest('hex');

  next();
}

// Rate limiting for token endpoint
const tokenRateLimiter = require('express-rate-limit')({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  keyGenerator: (req) => req.body.client_id || req.ip,
  message: { error: 'too_many_requests' },
});

module.exports = {
  generateState,
  validateState,
  generatePKCE,
  validatePKCE,
  bindTokenToClient,
  tokenRateLimiter,
};
```

### Token Security

```javascript
// src/services/tokenSecurityService.js
const crypto = require('crypto');
const { prisma } = require('../lib/prisma');

class TokenSecurityService {
  // Detect token reuse
  async detectTokenReuse(token, type) {
    const hash = crypto.createHash('sha256').update(token).digest('hex');

    const usedToken = await prisma.usedToken.findUnique({
      where: { tokenHash: hash },
    });

    if (usedToken) {
      // Token reuse detected - revoke entire token family
      await this.revokeTokenFamily(usedToken.familyId);
      return true;
    }

    return false;
  }

  // Mark token as used
  async markTokenUsed(token, familyId, userId) {
    const hash = crypto.createHash('sha256').update(token).digest('hex');

    await prisma.usedToken.create({
      data: {
        tokenHash: hash,
        familyId,
        userId,
        usedAt: new Date(),
      },
    });
  }

  // Revoke token family
  async revokeTokenFamily(familyId) {
    await prisma.$transaction([
      prisma.accessToken.deleteMany({ where: { familyId } }),
      prisma.refreshToken.deleteMany({ where: { familyId } }),
    ]);

    // Notify user of potential security breach
    await this.notifySecurityEvent(familyId, 'token_reuse_detected');
  }

  // Validate token binding
  validateTokenBinding(token, expectedFingerprint) {
    // Compare fingerprints
    return crypto.timingSafeEqual(
      Buffer.from(token.clientFingerprint || ''),
      Buffer.from(expectedFingerprint)
    );
  }

  // Introspect token
  async introspectToken(token) {
    const accessToken = await prisma.accessToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!accessToken) {
      return { active: false };
    }

    if (accessToken.expiresAt < new Date()) {
      return { active: false };
    }

    return {
      active: true,
      scope: accessToken.scope,
      client_id: accessToken.clientId,
      username: accessToken.user?.email,
      token_type: 'Bearer',
      exp: Math.floor(accessToken.expiresAt.getTime() / 1000),
      iat: Math.floor(accessToken.createdAt.getTime() / 1000),
      sub: String(accessToken.userId),
    };
  }

  // Notify security event
  async notifySecurityEvent(identifier, event) {
    // Log security event
    await prisma.securityEvent.create({
      data: {
        identifier,
        event,
        timestamp: new Date(),
      },
    });

    // Send notification (email, webhook, etc.)
    console.log(`Security event: ${event} for ${identifier}`);
  }
}

module.exports = new TokenSecurityService();
```

## 10. Production Considerations

### App Integration

```javascript
// src/app.js
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const { passport } = require('./config/passport');
const sessionMiddleware = require('./config/session');

// Import strategies
require('./strategies/google');
require('./strategies/github');

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // Allow OAuth redirects
      formAction: ["'self'", 'https://accounts.google.com', 'https://github.com'],
    },
  },
}));

// CORS for OAuth callbacks
app.use(cors({
  origin: [process.env.FRONTEND_URL],
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Session and Passport
app.use(sessionMiddleware);
app.use(passport.initialize());
app.use(passport.session());

// OAuth routes
app.use('/api/auth/google', require('./routes/google'));
app.use('/api/auth/github', require('./routes/github'));
app.use('/api/accounts', require('./routes/accountLinking'));

// OIDC provider routes
app.use(require('./routes/oidc'));

// Error handler
app.use((err, req, res, next) => {
  console.error('OAuth Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'OAuth error',
  });
});

module.exports = app;
```

### Frontend Integration

```javascript
// frontend/src/services/auth.js
class AuthService {
  constructor() {
    this.apiUrl = process.env.REACT_APP_API_URL;
  }

  // Initiate OAuth login
  loginWithGoogle(returnTo = '/') {
    const url = `${this.apiUrl}/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`;
    window.location.href = url;
  }

  loginWithGitHub(returnTo = '/') {
    const url = `${this.apiUrl}/api/auth/github?returnTo=${encodeURIComponent(returnTo)}`;
    window.location.href = url;
  }

  // Handle OAuth callback
  handleCallback() {
    const hash = window.location.hash.slice(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get('accessToken');

    if (accessToken) {
      this.setToken(accessToken);
      window.history.replaceState({}, '', window.location.pathname);
      return true;
    }

    return false;
  }

  // Store token
  setToken(token) {
    localStorage.setItem('accessToken', token);
  }

  // Get token
  getToken() {
    return localStorage.getItem('accessToken');
  }

  // Clear token
  clearToken() {
    localStorage.removeItem('accessToken');
  }

  // Check if authenticated
  isAuthenticated() {
    return !!this.getToken();
  }

  // Link account
  linkAccount(provider) {
    const url = `${this.apiUrl}/api/accounts/link/${provider}`;
    window.location.href = url;
  }

  // Unlink account
  async unlinkAccount(provider) {
    const response = await fetch(`${this.apiUrl}/api/accounts/unlink/${provider}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.getToken()}`,
      },
    });

    if (!response.ok) {
      throw new Error('Failed to unlink account');
    }

    return response.json();
  }
}

export default new AuthService();
```

### OAuth Login Component

```jsx
// frontend/src/components/OAuthLogin.jsx
import React from 'react';
import authService from '../services/auth';

function OAuthLogin() {
  return (
    <div className="oauth-buttons">
      <button
        onClick={() => authService.loginWithGoogle()}
        className="oauth-button google"
      >
        <svg className="icon" viewBox="0 0 24 24">
          {/* Google icon */}
        </svg>
        Continue with Google
      </button>

      <button
        onClick={() => authService.loginWithGitHub()}
        className="oauth-button github"
      >
        <svg className="icon" viewBox="0 0 24 24">
          {/* GitHub icon */}
        </svg>
        Continue with GitHub
      </button>
    </div>
  );
}

export default OAuthLogin;
```

## Questions to Consider

1. When should you use OAuth vs building your own authentication system?
2. How would you handle OAuth token refresh in a mobile application?
3. What strategies would you use to prevent OAuth account hijacking?
4. How would you implement single sign-on across multiple applications?
5. What are the security implications of implicit grant vs authorization code?
6. How would you handle OAuth provider downtime gracefully?
7. What approaches would you use for OAuth in serverless environments?
8. How would you implement OAuth scopes for fine-grained access control?
