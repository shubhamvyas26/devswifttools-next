# Deployment Guide & Security Checklist

This guide covers everything you need to deploy DevSwiftTools securely to production.

---

## 📋 Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Environment Variables](#environment-variables)
3. [Database Security](#database-security)
4. [API Security](#api-security)
5. [Authentication Setup](#authentication-setup)
6. [Deployment Steps](#deployment-steps)
7. [Post-Deployment](#post-deployment)
8. [Monitoring & Maintenance](#monitoring--maintenance)
9. [Troubleshooting](#troubleshooting)

---

## ✅ Pre-Deployment Checklist

### Code Review
- [ ] All console.logs removed from production code
- [ ] Error messages don't expose sensitive information
- [ ] No hardcoded secrets or API keys
- [ ] All TODOs and FIXMEs addressed
- [ ] TypeScript compilation successful (`npm run build`)
- [ ] ESLint warnings resolved (`npm run lint`)

### Security Audit
- [ ] Rate limiting enabled on all APIs
- [ ] CORS configured properly
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (input sanitization)
- [ ] CSRF protection enabled
- [ ] Authentication required on protected routes
- [ ] Environment variables set correctly

### Database
- [ ] All migrations run successfully
- [ ] Database backed up
- [ ] Indexes created for performance
- [ ] Sample/test data removed
- [ ] Database connection string secure

### Testing
- [ ] All critical user flows tested
- [ ] Authentication flow works (Google, GitHub)
- [ ] Question submission works
- [ ] Voting system works
- [ ] Comment system works
- [ ] Mobile responsive tested
- [ ] Dark mode tested

---

## 🔐 Environment Variables

### Production Environment (.env.production)

```env
# ============================================
# DATABASE
# ============================================
TURSO_DATABASE_URL=libsql://your-production-db.turso.io
TURSO_AUTH_TOKEN=your-production-auth-token

# ⚠️ CRITICAL: Never commit these to git
# ⚠️ Use Vercel environment variables dashboard


# ============================================
# NEXTAUTH
# ============================================
NEXTAUTH_SECRET=<generate-with: openssl rand -base64 32>
NEXTAUTH_URL=https://your-domain.com

# ⚠️ MUST be a strong random string (min 32 characters)
# ⚠️ MUST match your production domain


# ============================================
# GOOGLE OAUTH
# ============================================
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Setup: https://console.cloud.google.com/apis/credentials
# Authorized redirect URIs:
#   - https://your-domain.com/api/auth/callback/google
#   - http://localhost:3000/api/auth/callback/google (dev only)


# ============================================
# GITHUB OAUTH
# ============================================
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret

# Setup: https://github.com/settings/developers
# Authorization callback URL:
#   - https://your-domain.com/api/auth/callback/github
#   - http://localhost:3000/api/auth/callback/github (dev only)


# ============================================
# OPTIONAL: ANALYTICS
# ============================================
# NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
# NEXT_PUBLIC_VERCEL_ANALYTICS=true
```

### How to Generate Secrets

```bash
# Generate NEXTAUTH_SECRET
openssl rand -base64 32

# Or use Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Environment Variable Security Rules

1. **NEVER commit `.env` files to git**
2. **Use Vercel's environment variables dashboard**
3. **Different secrets for dev/staging/prod**
4. **Rotate secrets every 90 days**
5. **Limit access to production secrets**

---

## 🗄️ Database Security

### 1. Turso Database Protection

#### Enable IP Restrictions (if available)
```bash
# Limit database access to Vercel IPs only
turso db update your-db --allow-ip vercel-ip-ranges
```

#### Use Separate Databases
```
Development: dev-devswifttools
Staging:     staging-devswifttools
Production:  prod-devswifttools
```

**Benefits:**
- Data isolation
- Safe testing
- Easy rollback

### 2. Connection Security

```typescript
// lib/db/turso.ts - Already implemented ✅
import { createClient } from '@libsql/client'

export const db = createClient({
  url: process.env.TURSO_DATABASE_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN!,
})

// ✅ Uses environment variables (not hardcoded)
// ✅ Connection pooling enabled
// ✅ SSL/TLS by default
```

### 3. SQL Injection Prevention

**✅ ALWAYS use parameterized queries:**

```typescript
// ✅ GOOD - Parameterized (safe)
await db.execute({
  sql: 'SELECT * FROM users WHERE email = ?',
  args: [userEmail]
})

// ❌ BAD - String interpolation (vulnerable)
await db.execute({
  sql: `SELECT * FROM users WHERE email = '${userEmail}'`
})
```

**All queries in the codebase already use parameterized queries ✅**

### 4. Database Backups

```bash
# Backup production database daily
turso db dump prod-devswifttools > backup-$(date +%Y%m%d).sql

# Store backups securely (e.g., S3, Google Cloud Storage)
```

**Recommended:** Set up automated daily backups

### 5. Row-Level Security

Consider adding policies for sensitive operations:

```sql
-- Example: Users can only update their own data
CREATE POLICY user_update_own ON users
  FOR UPDATE USING (id = auth.user_id());
```

---

## 🔒 API Security

### 1. Rate Limiting (Already Implemented ✅)

```typescript
// lib/api-security.ts
export async function secureApiRoute(request, options) {
  // Rate limits:
  // - strict: 5 requests/minute
  // - moderate: 10 requests/minute
  // - relaxed: 100 requests/minute
}
```

**Protected endpoints:**
- POST /api/interview/questions (10/min)
- POST /api/interview/comments (10/min)
- POST /api/interview/votes (20/min)
- POST /api/interview/answers/* (10/min)

### 2. Origin Validation (Already Implemented ✅)

```typescript
// Only allows requests from same origin in production
checkOrigin: true
```

### 3. Authentication Check (Already Implemented ✅)

```typescript
// Protected routes require authentication
requireAuth: true
```

### 4. Additional Security Headers

Add to `next.config.js`:

```javascript
async headers() {
  return [
    {
      source: '/:path*',
      headers: [
        {
          key: 'X-DNS-Prefetch-Control',
          value: 'on'
        },
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload'
        },
        {
          key: 'X-Content-Type-Options',
          value: 'nosniff'
        },
        {
          key: 'X-Frame-Options',
          value: 'DENY'
        },
        {
          key: 'X-XSS-Protection',
          value: '1; mode=block'
        },
        {
          key: 'Referrer-Policy',
          value: 'strict-origin-when-cross-origin'
        }
      ]
    }
  ]
}
```

### 5. CORS Configuration

```typescript
// lib/api-security.ts - Update if needed
const allowedOrigins = [
  'https://your-domain.com',
  'https://www.your-domain.com',
  // DO NOT include localhost in production
]
```

---

## 🔑 Authentication Setup

### 1. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add authorized redirect URIs:
   ```
   https://your-domain.com/api/auth/callback/google
   ```
6. Copy Client ID and Client Secret to environment variables

### 2. GitHub OAuth Setup

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Create New OAuth App
3. Set Homepage URL: `https://your-domain.com`
4. Set Authorization callback URL: `https://your-domain.com/api/auth/callback/github`
5. Copy Client ID and Client Secret to environment variables

### 3. NextAuth Configuration

```typescript
// lib/auth.ts - Already configured ✅
export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
  ],
  // ... other config
}
```

### 4. Session Security

- Sessions stored server-side (not in localStorage)
- HTTPS-only cookies in production
- Session timeout: 30 days
- Secure, HttpOnly, SameSite cookies

---

## 🚀 Deployment Steps

### Option 1: Vercel (Recommended)

#### Step 1: Prepare

```bash
# Build locally to verify
npm run build

# Should complete without errors
```

#### Step 2: Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Follow prompts:
# - Link to existing project or create new
# - Confirm settings
```

#### Step 3: Configure Environment Variables

1. Go to Vercel Dashboard → Your Project → Settings → Environment Variables
2. Add all variables from [Environment Variables](#environment-variables) section
3. Set for "Production" environment
4. **DO NOT** expose sensitive variables as `NEXT_PUBLIC_*`

#### Step 4: Deploy to Production

```bash
vercel --prod
```

### Option 2: Custom Server

#### Step 1: Build

```bash
npm run build
```

#### Step 2: Set Environment Variables

```bash
# Create .env.production
cp .env.example .env.production
# Edit and fill in production values
```

#### Step 3: Start Server

```bash
npm run start
```

#### Step 4: Configure Reverse Proxy (Nginx)

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## ✅ Post-Deployment

### 1. Verify Deployment

- [ ] Home page loads correctly
- [ ] Authentication works (Google, GitHub)
- [ ] Question submission works
- [ ] Database queries work
- [ ] Dark mode toggles
- [ ] Mobile responsive

### 2. Test Critical Flows

```bash
# Test question submission
1. Sign in
2. Go to /interview/community/question/new
3. Submit a question
4. Verify it appears in /interview/community

# Test voting
1. Find a question
2. Click upvote
3. Verify count increases

# Test comments
1. Open a question
2. Add a comment
3. Verify it appears
```

### 3. Monitor Errors

```bash
# Check Vercel logs
vercel logs

# Or use Vercel dashboard → Logs
```

### 4. Set Up Monitoring

**Recommended tools:**
- **Vercel Analytics** - Built-in, free
- **Sentry** - Error tracking
- **LogRocket** - Session replay
- **Uptime Robot** - Uptime monitoring

### 5. Configure Custom Domain (if using)

```bash
# Vercel
vercel domains add your-domain.com

# Update NEXTAUTH_URL
NEXTAUTH_URL=https://your-domain.com
```

---

## 📊 Monitoring & Maintenance

### Daily Checks
- [ ] Check error logs
- [ ] Monitor response times
- [ ] Check database size
- [ ] Review rate limit hits

### Weekly Tasks
- [ ] Review user-submitted questions
- [ ] Moderate flagged content
- [ ] Check for spam accounts
- [ ] Review analytics

### Monthly Tasks
- [ ] Update dependencies (`npm outdated`)
- [ ] Security audit (`npm audit`)
- [ ] Review and optimize database indexes
- [ ] Check and renew SSL certificates (if self-hosted)

### Quarterly Tasks
- [ ] Rotate secrets (NEXTAUTH_SECRET, etc.)
- [ ] Review and update OAuth credentials
- [ ] Database cleanup (old sessions, etc.)
- [ ] Performance audit

---

## 🐛 Troubleshooting

### Issue: "Authentication Error"

**Cause:** OAuth credentials incorrect or callback URLs don't match

**Fix:**
1. Verify `NEXTAUTH_URL` matches your domain
2. Check OAuth redirect URIs in Google/GitHub console
3. Regenerate OAuth credentials if needed

### Issue: "Database Connection Failed"

**Cause:** Turso credentials incorrect or network issue

**Fix:**
1. Verify `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`
2. Check if database is accessible: `turso db show your-db`
3. Regenerate auth token if needed

### Issue: "Rate Limit Exceeded"

**Cause:** Too many requests from same IP

**Fix:**
1. Check if it's legitimate traffic or attack
2. Adjust rate limits in `lib/api-security.ts` if needed
3. Add IP to allowlist if internal service

### Issue: "500 Internal Server Error"

**Cause:** Server-side error

**Fix:**
1. Check Vercel logs: `vercel logs`
2. Look for stack trace
3. Common causes:
   - Missing environment variable
   - Database query error
   - TypeScript compilation error

### Issue: "Session Expired Quickly"

**Cause:** Session configuration issue

**Fix:**
1. Check `NEXTAUTH_SECRET` is set
2. Verify cookies are working (not blocked)
3. Check browser console for errors

---

## 📝 TODO After Deployment

### Immediate (Within 24 hours)
- [ ] Test all critical user flows
- [ ] Set up error monitoring (Sentry)
- [ ] Configure uptime monitoring
- [ ] Add custom domain (if applicable)
- [ ] Set up SSL certificate (if self-hosted)
- [ ] Enable Vercel Analytics

### Short Term (Within 1 week)
- [ ] Create admin user account
- [ ] Seed initial topics and questions
- [ ] Set up automated database backups
- [ ] Configure email notifications (if needed)
- [ ] Add sitemap.xml for SEO
- [ ] Submit to Google Search Console

### Medium Term (Within 1 month)
- [ ] Implement content moderation workflow
- [ ] Add analytics dashboard for admins
- [ ] Set up A/B testing (if needed)
- [ ] Optimize database queries
- [ ] Add more OAuth providers (if needed)
- [ ] Implement user notifications

### Long Term (Ongoing)
- [ ] Monitor and optimize performance
- [ ] Regular security audits
- [ ] User feedback collection
- [ ] Feature improvements
- [ ] Scale database as needed

---

## 🔒 Security Best Practices Summary

### Do's ✅
- Use environment variables for all secrets
- Enable rate limiting on all APIs
- Use parameterized queries (SQL injection prevention)
- Validate and sanitize all user inputs
- Keep dependencies updated
- Use HTTPS everywhere
- Implement proper error handling
- Log security events
- Regular backups
- Monitor for suspicious activity

### Don'ts ❌
- Don't commit secrets to git
- Don't expose sensitive data in error messages
- Don't use `eval()` or similar dangerous functions
- Don't trust client-side data
- Don't skip authentication checks
- Don't use weak session secrets
- Don't expose database directly to internet
- Don't ignore security warnings
- Don't use outdated dependencies
- Don't skip input validation

---

## 📞 Emergency Contacts

**Database Issues:**
- Turso Support: [support@turso.tech](mailto:support@turso.tech)
- Turso Docs: https://docs.turso.tech

**Hosting Issues:**
- Vercel Support: https://vercel.com/support
- Vercel Status: https://vercel-status.com

**Security Issues:**
- Report immediately to: [your-email@domain.com]
- Rotate all secrets
- Review access logs

---

## ✅ Final Checklist Before Going Live

- [ ] All environment variables set in Vercel
- [ ] Database migrations run successfully
- [ ] OAuth providers configured correctly
- [ ] Rate limiting tested and working
- [ ] Authentication flow tested
- [ ] All critical features tested
- [ ] Error monitoring set up
- [ ] SSL certificate active
- [ ] Custom domain configured (if applicable)
- [ ] Database backups configured
- [ ] Security headers configured
- [ ] Content Security Policy reviewed
- [ ] Privacy policy page created
- [ ] Terms of service page created
- [ ] README.md updated with live URL

---

**You're ready to deploy! 🚀**

Remember: Security is an ongoing process, not a one-time setup. Keep monitoring, updating, and improving.
