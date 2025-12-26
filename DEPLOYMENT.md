# 🚀 Deployment Guide - DevSwiftTools

## Quick Deploy to Vercel (Recommended)

### One-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/shubhamvyas26/devswifttools-next)

### Manual Deployment Steps

#### 1. Prerequisites
- GitHub account
- Vercel account (free tier available)
- Repository pushed to GitHub

#### 2. Deploy via Vercel Dashboard

1. Go to [Vercel Dashboard](https://vercel.com/new)
2. Click "Import Project"
3. Import your GitHub repository: `shubhamvyas26/devswifttools-next`
4. Configure project:
   - **Framework Preset**: Next.js
   - **Root Directory**: `./`
   - **Build Command**: `npm run build` (auto-detected)
   - **Output Directory**: `.next` (auto-detected)

5. Add Environment Variables (Optional):
   ```
   NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app
   NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX (if using Google Analytics)
   ```

6. Click "Deploy"

#### 3. Deploy via Vercel CLI

```bash
# Install Vercel CLI globally
npm i -g vercel

# Login to Vercel
vercel login

# Deploy to production
vercel --prod

# Follow the prompts
```

---

## Performance Optimizations Included

### ✅ Automatic Optimizations
- **Edge Network**: Deployed to Vercel's global edge network
- **Compression**: Brotli & Gzip compression enabled
- **Image Optimization**: Automatic WebP/AVIF conversion
- **Static Generation**: All pages pre-rendered at build time
- **Code Splitting**: Automatic code splitting for faster loads
- **Tree Shaking**: Unused code removed automatically

### ✅ Custom Optimizations
- **Caching Strategy**:
  - Static assets: 1 year cache with immutable
  - Tool pages: Edge caching with stale-while-revalidate
  - Sitemap/Robots: 1 hour cache with revalidation

- **Security Headers**:
  - X-Frame-Options: DENY
  - X-Content-Type-Options: nosniff
  - Strict-Transport-Security (HSTS)
  - XSS Protection
  - Referrer Policy

- **Performance Headers**:
  - DNS Prefetch Control
  - ETags for cache validation
  - Compression enabled

---

## Custom Domain Setup

### 1. Add Domain in Vercel

1. Go to your project in Vercel Dashboard
2. Navigate to **Settings** → **Domains**
3. Add your custom domain: `devswifttools.com`

### 2. Configure DNS Records

Add these DNS records in your domain provider:

**For Apex Domain (devswifttools.com):**
```
Type: A
Name: @
Value: 76.76.21.21
```

**For WWW Subdomain:**
```
Type: CNAME
Name: www
Value: cname.vercel-dns.com
```

**Verify DNS:**
```bash
# Check if DNS is propagated
dig devswifttools.com
dig www.devswifttools.com
```

### 3. SSL Certificate

Vercel automatically provisions SSL certificates for your domain. This usually takes a few minutes after DNS propagation.

---

## Post-Deployment Checklist

### 1. Update SEO Configuration

Update the following files with your production domain:

**`src/app/layout.tsx`** (line 16):
```typescript
metadataBase: new URL('https://devswifttools.com'),
```

**`src/components/seo/StructuredData.tsx`**:
```typescript
url: 'https://devswifttools.com',
```

### 2. Google Search Console Setup

Follow the guide in `GOOGLE_SEARCH_CONSOLE_SETUP.md`:

1. Add your domain to Google Search Console
2. Verify ownership using HTML file or meta tag
3. Submit sitemap: `https://devswifttools.com/sitemap.xml`
4. Request indexing for priority pages

### 3. Analytics Setup (Optional)

**Google Analytics 4:**

1. Create GA4 property at [Google Analytics](https://analytics.google.com)
2. Get your Measurement ID (e.g., `G-XXXXXXXXXX`)
3. Add to Vercel environment variables:
   ```
   NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
   ```
4. Redeploy the project

**Vercel Analytics:**

1. Go to project settings in Vercel
2. Enable **Analytics** (built-in, free)
3. Enable **Speed Insights** for Core Web Vitals

### 4. Performance Monitoring

Monitor your site's performance:

- **Vercel Analytics**: Real-time performance metrics
- **Google PageSpeed Insights**: https://pagespeed.web.dev/
- **Google Search Console**: Monitor indexing and search performance
- **Lighthouse**: Built into Chrome DevTools

### 5. Create OG Images

Create social sharing images (important for SEO):

**Required Images:**
- `/public/og-image.png` (1200 x 630 px)
- `/public/twitter-image.png` (1200 x 600 px)
- `/public/apple-touch-icon.png` (180 x 180 px)

**Quick Generation:**
- Use [Canva](https://canva.com) (free templates)
- Use [OG Image Playground](https://og-playground.vercel.app/)
- Use Figma with brand colors

---

## Vercel Configuration Details

### `vercel.json` Features

1. **Regions**: Deployed to `iad1` (US East) - closest to most users
2. **Function Timeout**: 10 seconds max duration
3. **Caching**: Aggressive caching for static assets
4. **Security Headers**: XSS, Frame Options, CSP
5. **Redirects**: Automatic HTTPS redirect

### Build Optimization

- **Build Time**: ~2 minutes (first deploy)
- **Incremental Builds**: ~30 seconds (subsequent deploys)
- **Zero Downtime**: Atomic deployments
- **Automatic Rollbacks**: One-click rollback if issues occur

---

## Troubleshooting

### Build Failures

**Issue**: Build fails with TypeScript errors
```bash
# Solution: Run build locally first
npm run build

# If successful locally, check Vercel build logs
vercel logs
```

**Issue**: Out of memory during build
```bash
# Add to package.json scripts:
"build": "NODE_OPTIONS='--max-old-space-size=4096' next build"
```

### Deployment Issues

**Issue**: 404 on dynamic routes
- Ensure `vercel.json` is in the root directory
- Check rewrites configuration

**Issue**: Environment variables not working
- Ensure variables start with `NEXT_PUBLIC_` for client-side
- Redeploy after adding environment variables

### DNS Issues

**Issue**: Domain not resolving
```bash
# Check DNS propagation
https://dnschecker.org/

# Wait 24-48 hours for full propagation
# Clear browser cache: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
```

---

## Monitoring & Maintenance

### Regular Tasks

**Weekly:**
- Check Vercel Analytics for traffic patterns
- Monitor error rates in Vercel logs
- Review Core Web Vitals scores

**Monthly:**
- Update dependencies: `npm update`
- Review Google Search Console for SEO issues
- Check for broken links
- Update content and tool descriptions

**Quarterly:**
- Review and optimize bundle size
- Update Next.js to latest stable version
- Audit security headers and policies

### Useful Commands

```bash
# Check deployment status
vercel ls

# View deployment logs
vercel logs <deployment-url>

# View environment variables
vercel env ls

# Promote deployment to production
vercel promote <deployment-url>

# Rollback to previous deployment
vercel rollback

# Remove deployment
vercel remove <deployment-url>
```

---

## Alternative Deployment Options

### Netlify

```bash
# Install Netlify CLI
npm i -g netlify-cli

# Login
netlify login

# Deploy
netlify deploy --prod
```

**netlify.toml:**
```toml
[build]
  command = "npm run build"
  publish = ".next"

[[plugins]]
  package = "@netlify/plugin-nextjs"
```

### Self-Hosted (Docker)

```dockerfile
FROM node:18-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000
CMD ["node", "server.js"]
```

---

## Support

- **Documentation**: Check all `.md` files in the repository
- **Issues**: Report at [GitHub Issues](https://github.com/shubhamvyas26/devswifttools-next/issues)
- **Vercel Support**: https://vercel.com/support

---

## Performance Targets

### Core Web Vitals Goals

- **LCP (Largest Contentful Paint)**: < 2.5s ✅
- **FID (First Input Delay)**: < 100ms ✅
- **CLS (Cumulative Layout Shift)**: < 0.1 ✅
- **TTFB (Time to First Byte)**: < 600ms ✅

### Lighthouse Scores

- **Performance**: 95+ ✅
- **Accessibility**: 100 ✅
- **Best Practices**: 100 ✅
- **SEO**: 100 ✅

---

**Last Updated**: December 2025
**Vercel CLI Version**: Latest
**Next.js Version**: 15.5.9
