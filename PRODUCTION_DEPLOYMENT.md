# Production Deployment Checklist

This guide will help you deploy DevSwiftTools to production on Vercel.

## Pre-Deployment Checklist

### 1. Environment Variables Setup

Set the following environment variables in your Vercel dashboard:

#### Required Variables
```bash
# App Configuration
NEXT_PUBLIC_APP_NAME=DevSwiftTools
NEXT_PUBLIC_APP_URL=https://devswifttools.com
NODE_ENV=production

# Turso Database
TURSO_DATABASE_URL=libsql://your-database-name.turso.io
TURSO_AUTH_TOKEN=your-turso-auth-token

# NextAuth
NEXTAUTH_URL=https://devswifttools.com
NEXTAUTH_SECRET=your-generated-secret-min-32-chars

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# GitHub OAuth
GITHUB_ID=your-github-client-id
GITHUB_SECRET=your-github-client-secret
```

#### Optional Variables
```bash
# Upstash Redis (for rate limiting)
UPSTASH_REDIS_REST_URL=https://your-redis-instance.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-upstash-redis-token

# Google Analytics
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

### 2. Generate NEXTAUTH_SECRET

Run this command to generate a secure secret:
```bash
openssl rand -base64 32
```

### 3. Configure OAuth Providers

#### Google OAuth Setup
1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create OAuth 2.0 Client ID
3. Add authorized redirect URIs:
   - `https://devswifttools.com/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google` (for local testing)
4. Copy Client ID and Secret to Vercel environment variables

#### GitHub OAuth Setup
1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Create New OAuth App
3. Set Authorization callback URL:
   - `https://devswifttools.com/api/auth/callback/github`
4. Copy Client ID and Secret to Vercel environment variables

### 4. Setup Turso Database

1. Create account at [Turso](https://turso.tech/app)
2. Create a new database
3. Run schema migration:
   ```bash
   turso db shell your-database-name < /Users/shubhamvyas/Documents/devswifttools/sql/database/schema.sql
   ```
4. Seed initial data (optional):
   ```bash
   turso db shell your-database-name < /Users/shubhamvyas/Documents/devswifttools/sql/seed_no_auth_required.sql
   ```
5. Get Database URL and Auth Token from Turso dashboard
6. Add to Vercel environment variables

## Deployment Steps

### Step 1: Push to GitHub
```bash
git add .
git commit -m "Production deployment ready"
git push origin main
```

### Step 2: Import to Vercel
1. Go to [Vercel Dashboard](https://vercel.com/new)
2. Import your GitHub repository
3. Configure project:
   - Framework Preset: **Next.js**
   - Build Command: `npm run build`
   - Output Directory: `.next`
   - Install Command: `npm install`

### Step 3: Set Environment Variables
1. Go to Project Settings → Environment Variables
2. Add all required environment variables from `.env.example`
3. Select environments: Production, Preview, Development

### Step 4: Deploy
1. Click "Deploy"
2. Wait for build to complete
3. Verify deployment at your production URL

## Post-Deployment Verification

### 1. Test Core Features
- [ ] Home page loads correctly
- [ ] Dark mode toggle works
- [ ] Font size settings persist
- [ ] All formatter tools work (JSON, XML, YAML, SQL, HTML, JSON5)
- [ ] All converter tools work (Base64, JSON to SQL, etc.)
- [ ] All generator tools work (UUID, Password, Mock Data, Hash)
- [ ] Diff checker works

### 2. Test Interview Prep Features
- [ ] Interview home page loads with correct question counts
- [ ] Google OAuth login works
- [ ] GitHub OAuth login works
- [ ] User can ask a question
- [ ] User can view questions
- [ ] User can comment on questions
- [ ] User can upvote questions
- [ ] User can view their contributions page
- [ ] Community page filters work (Latest, Top, Unanswered, All)

### 3. Test SEO & Performance
- [ ] Sitemap accessible at `/sitemap.xml`
- [ ] Robots.txt accessible at `/robots.txt`
- [ ] Meta tags are correct (view page source)
- [ ] Open Graph tags present
- [ ] Twitter Card tags present
- [ ] Google Search Console verification
- [ ] Page load time < 3 seconds
- [ ] Lighthouse score > 90

### 4. Test Security
- [ ] HTTPS is enforced
- [ ] Security headers are set (check vercel.json)
- [ ] Console logs removed in production
- [ ] No sensitive data exposed in client
- [ ] OAuth redirects work correctly

## Performance Optimization

### Vercel Configuration
The following optimizations are already configured in `vercel.json`:

1. **Static Asset Caching**: 1 year cache for images, fonts, and static files
2. **ISR (Incremental Static Regeneration)**: Pages revalidate every hour
3. **Edge Functions**: API routes run in Vercel's edge network
4. **Security Headers**: CSP, HSTS, X-Frame-Options, etc.

### Next.js Configuration
The following optimizations are already configured in `next.config.ts`:

1. **Image Optimization**: AVIF and WebP formats
2. **Code Splitting**: Automatic chunk splitting for better performance
3. **Tree Shaking**: Removes unused code from bundles
4. **Minification**: Production builds are minified
5. **Console Removal**: console.log removed in production (keeps error/warn)

## Monitoring & Analytics

### Setup Google Analytics (Optional)
1. Create GA4 property at [Google Analytics](https://analytics.google.com)
2. Get Measurement ID (G-XXXXXXXXXX)
3. Add to Vercel environment variables:
   ```
   NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
   ```

### Vercel Analytics
1. Go to Project Settings → Analytics
2. Enable Vercel Analytics (included in free tier)
3. View real-time performance metrics

### Error Tracking
Monitor errors in:
- Vercel Runtime Logs
- Browser Console (in development)
- Google Search Console for crawl errors

## Maintenance

### Regular Tasks
- [ ] Review error logs weekly
- [ ] Update dependencies monthly: `npm update`
- [ ] Check security vulnerabilities: `npm audit`
- [ ] Monitor database usage in Turso dashboard
- [ ] Review analytics for user behavior insights

### Database Maintenance
- [ ] Backup database regularly
- [ ] Monitor row count (Turso free tier: 10k rows)
- [ ] Clean up old/spam questions periodically

### Content Updates
- [ ] Add new interview questions regularly
- [ ] Update seed data if needed
- [ ] Keep topic categories current

## Rollback Plan

If deployment fails or has critical issues:

1. **Instant Rollback**:
   - Go to Vercel Dashboard → Deployments
   - Click on previous successful deployment
   - Click "Promote to Production"

2. **Fix and Redeploy**:
   - Fix issues locally
   - Test thoroughly
   - Push to GitHub
   - Vercel auto-deploys

## Support & Resources

- **Vercel Documentation**: https://vercel.com/docs
- **Next.js Documentation**: https://nextjs.org/docs
- **Turso Documentation**: https://docs.turso.tech
- **NextAuth Documentation**: https://next-auth.js.org

## Troubleshooting

### Build Fails
- Check build logs in Vercel
- Verify all environment variables are set
- Test build locally: `npm run build`

### OAuth Not Working
- Verify redirect URIs match exactly
- Check NEXTAUTH_URL is set correctly
- Ensure NEXTAUTH_SECRET is generated and set

### Database Connection Issues
- Verify TURSO_DATABASE_URL format
- Check TURSO_AUTH_TOKEN is valid
- Test connection locally

### Performance Issues
- Enable Vercel Analytics to identify bottlenecks
- Check ISR settings in page files
- Review bundle size: `npm run build` shows chunk sizes
