# Complete Routing Structure - DevSwiftTools

## 🗺️ Full Site Map

This document outlines the complete routing structure for maximum SEO and user experience.

---

## 📋 Route Index

### Homepage
```
/ - Homepage with tool overview and hero section
```

---

### Main Tool Pages (Tier 1 - Primary SEO Targets)

```
/tools/json-formatter       - JSON Formatter & Validator
/tools/xml-formatter        - XML Formatter & Validator
/tools/yaml-formatter       - YAML Formatter & Validator
/tools/resume              - ATS Resume Builder
/diffchecker               - Diff Checker (compare files/text)
/encoder                   - Base64 & URL Encoder/Decoder
/generation                - Mock Data Generator
/json-to-sql               - JSON to SQL Converter
```

**Total:** 8 main tool pages

---

### SEO Landing Pages (Tier 2 - Long-Tail Keywords)

```
/json-formatter-online              - "json formatter online"
/free-json-beautifier               - "free json beautifier"
/best-json-formatter                - "best json formatter"
/online-diff-checker                - "online diff checker"
/json-to-sql-converter-online       - "json to sql converter online"
/base64-encode-decode               - "base64 encode decode"
```

**Total:** 6 SEO landing pages (can expand to 20+)

**Note:** All landing pages use `canonical` tag pointing to main tool page.

---

### Information & Trust Pages (Tier 3 - E-E-A-T)

```
/about                     - About DevSwiftTools
/privacy                   - Privacy Policy
/terms                     - Terms of Service
/contact (optional)        - Contact form/email
```

**Total:** 3-4 pages

---

### Settings & Utilities

```
/settings (optional)       - User settings page with localStorage toggle
```

---

## 🎯 Routing Strategy

### Why This Structure?

1. **SEO-Optimized URLs:**
   - Clean, readable paths
   - Keyword-rich
   - No query parameters
   - Proper hierarchy

2. **User Experience:**
   - Predictable navigation
   - Bookmarkable URLs
   - Shareable links

3. **Performance:**
   - Static generation (SSG) for all pages
   - Fast navigation
   - Instant page loads

---

## 📁 File Structure (Next.js App Router)

```
src/app/
├── page.tsx                              # Homepage (/)
├── layout.tsx                            # Root layout
├── robots.ts                             # Robots.txt
├── sitemap.ts                            # Sitemap.xml
├── provider.tsx                          # App providers
├── client-layout.tsx                     # Client layout wrapper
│
├── tools/
│   ├── page.tsx                          # Tools index (/tools)
│   ├── json-formatter/
│   │   └── page.tsx                      # JSON formatter (/tools/json-formatter)
│   ├── xml-formatter/
│   │   └── page.tsx                      # XML formatter (/tools/xml-formatter)
│   ├── yaml-formatter/
│   │   └── page.tsx                      # YAML formatter (/tools/yaml-formatter)
│   └── resume/
│       └── page.tsx                      # Resume builder (/tools/resume)
│
├── diffchecker/
│   └── page.tsx                          # Diff checker (/diffchecker)
│
├── encoder/
│   └── page.tsx                          # Encoder/decoder (/encoder)
│
├── generation/
│   └── page.tsx                          # Data generator (/generation)
│
├── json-to-sql/
│   └── page.tsx                          # JSON to SQL (/json-to-sql)
│
├── json-formatter-online/
│   └── page.tsx                          # SEO landing (/json-formatter-online)
│
├── free-json-beautifier/
│   └── page.tsx                          # SEO landing (/free-json-beautifier)
│
├── best-json-formatter/
│   └── page.tsx                          # SEO landing (/best-json-formatter)
│
├── online-diff-checker/
│   └── page.tsx                          # SEO landing (/online-diff-checker)
│
├── json-to-sql-converter-online/
│   └── page.tsx                          # SEO landing (/json-to-sql-converter-online)
│
├── base64-encode-decode/
│   └── page.tsx                          # SEO landing (/base64-encode-decode)
│
├── about/
│   └── page.tsx                          # About page (/about)
│
├── privacy/
│   └── page.tsx                          # Privacy policy (/privacy)
│
├── terms/
│   └── page.tsx                          # Terms of service (/terms)
│
└── settings/ (optional)
    └── page.tsx                          # Settings (/settings)
```

---

## 🔗 Internal Linking Strategy

### Hub & Spoke Model

**Hub (Homepage):**
```
Homepage → All 8 main tools
Homepage → About, Privacy, Terms
```

**Spokes (Tools):**
```
Each tool page → Related tools
Each tool page → SEO landing pages (via canonical)
Each tool page → Footer links (About, Privacy, Terms)
```

**SEO Landing Pages:**
```
Landing page → Canonical to main tool
Landing page → CTA links to main tool
Landing page → Related tools
```

---

## 🎨 Visual Site Map

```
                    Homepage (/)
                         |
        +----------------+-----------------+
        |                |                 |
   Main Tools       SEO Landing        Trust Pages
   (Tier 1)          (Tier 2)           (Tier 3)
        |                |                 |
        |                |                 |
   ┌────┴─────┐     ┌────┴─────┐     ┌────┴─────┐
   |          |     |          |     |          |
JSON Form  XML F  Online     Free   About   Privacy
Resume B  Diff C  Diff Ch    JSON
Encoder   Data G
JSON-SQL
```

---

## 📊 Priority by Page Type

### Priority 1: Main Tool Pages (90-100%)
```
/tools/json-formatter       - Priority: 1.0
/tools/xml-formatter        - Priority: 0.9
/tools/yaml-formatter       - Priority: 0.9
/tools/resume               - Priority: 0.95
/diffchecker                - Priority: 0.8
/encoder                    - Priority: 0.8
/generation                 - Priority: 0.8
/json-to-sql                - Priority: 0.85
```

**Why high priority:**
- Primary conversion pages
- High search volume keywords
- Core product offering

---

### Priority 2: SEO Landing Pages (70-85%)
```
/json-formatter-online              - Priority: 0.85
/free-json-beautifier               - Priority: 0.75
/best-json-formatter                - Priority: 0.75
/online-diff-checker                - Priority: 0.75
/json-to-sql-converter-online       - Priority: 0.75
/base64-encode-decode               - Priority: 0.7
```

**Why medium-high priority:**
- Long-tail keyword targeting
- Traffic drivers
- Funnels to main tools

---

### Priority 3: Trust Pages (50-70%)
```
/                          - Priority: 1.0 (homepage)
/about                     - Priority: 0.6
/privacy                   - Priority: 0.5
/terms                     - Priority: 0.5
```

**Why medium priority:**
- Essential for trust/legal
- Lower direct conversion
- Still important for SEO (E-E-A-T)

---

## 🔄 Change Frequency

### Daily/Weekly:
```
/                          - Homepage (changefreq: daily)
```

### Monthly:
```
/tools/*                   - Main tools (changefreq: monthly)
/diffchecker, /encoder, etc.
```

### Quarterly:
```
SEO landing pages          - (changefreq: monthly)
/json-formatter-online, etc.
```

### Yearly:
```
/about, /privacy, /terms   - (changefreq: yearly)
```

---

## 🎯 Metadata Strategy by Route Type

### Main Tool Pages

**Title Format:**
```
{Tool Name} & {Secondary Keyword} - Free Online {Primary Keyword} | DevSwiftTools
```

**Description Format:**
```
Free online {tool} with {feature1}, {feature2}, {feature3}. {Benefit}. {Trust signal}.
```

**Keywords:**
```
Primary + variations + long-tail (15-25 keywords)
```

---

### SEO Landing Pages

**Title Format:**
```
{Long-tail keyword} - {Benefit} | DevSwiftTools
```

**Description Format:**
```
{Superlative} {long-tail keyword}. {Features}. {Trust signal}.
```

**Canonical:**
```
Points to main tool page
```

---

### Trust Pages

**Title Format:**
```
{Page Name} - DevSwiftTools
```

**Description Format:**
```
Learn about {topic} at DevSwiftTools. {Summary}.
```

**Robots:**
```
index, follow (for SEO benefit)
```

---

## 🚀 Expansion Opportunities

### Future Routes (Phase 2)

**Additional Tools:**
```
/sql-formatter              - SQL Formatter
/html-formatter             - HTML Formatter
/css-formatter              - CSS Formatter
/regex-tester               - Regex Tester
/jwt-decoder                - JWT Decoder
/timestamp-converter        - Timestamp Converter
/color-converter            - Color Converter
```

**Additional SEO Landing Pages:**
```
/json-validator-online
/json-minifier-online
/xml-validator-online
/yaml-validator-online
/free-diff-checker
/code-diff-checker
/text-compare-online
```

**Content Pages (Blog - Optional):**
```
/blog                       - Blog index
/blog/[slug]                - Individual posts
/blog/category/[category]   - Category pages
```

---

## 🎨 Route Naming Best Practices

### DO:
- ✅ Use hyphens for word separation (`json-formatter`)
- ✅ Keep URLs short and descriptive
- ✅ Include primary keyword
- ✅ Use lowercase only
- ✅ Be consistent across similar routes

### DON'T:
- ❌ Use underscores (`json_formatter`)
- ❌ Use query parameters for main pages (`?tool=json`)
- ❌ Use uppercase (`JSON-Formatter`)
- ❌ Use special characters (`json!formatter`)
- ❌ Make URLs unnecessarily long

---

## 📱 Mobile-Specific Routes

**Not needed** - all routes are responsive and mobile-optimized.

**No separate mobile routes** (`m.devswifttools.com`) - modern responsive design handles all devices.

---

## 🔐 Protected/Private Routes

**None currently** - all tools are public and free.

**Future consideration:**
```
/dashboard (if user accounts added)
/settings (if accounts added)
```

---

## 404 & Error Handling

### 404 Page
```
src/app/not-found.tsx
```

**Should include:**
- Clear "Page Not Found" message
- Search functionality
- Links to popular tools
- Link to homepage

### Error Boundaries
```
src/app/error.tsx
src/app/[tool]/error.tsx (per route if needed)
```

---

## 📊 Analytics & Tracking

### Route Tracking

**Events to track:**
- Page views per route
- Tool usage per route
- Navigation paths (which routes lead to conversions)
- Bounce rates per route
- Time on page per route

**Tools:**
- Google Analytics 4
- Google Search Console (for SEO data)
- Optional: Plausible (privacy-focused)

---

## 🎯 Route Performance Targets

### Core Web Vitals by Route Type

**Main Tool Pages:**
- LCP: < 1.5s
- FID: < 50ms
- CLS: < 0.05

**SEO Landing Pages:**
- LCP: < 2.0s (more content)
- FID: < 50ms
- CLS: < 0.1

**Trust Pages:**
- LCP: < 1.8s
- FID: < 50ms
- CLS: < 0.05

---

## 📋 Implementation Checklist

Per Route:
- [ ] Create page.tsx file
- [ ] Add metadata (title, description, keywords)
- [ ] Add structured data (if applicable)
- [ ] Add semantic HTML
- [ ] Add internal links
- [ ] Add breadcrumbs (if applicable)
- [ ] Add to sitemap
- [ ] Test mobile responsiveness
- [ ] Test Core Web Vitals
- [ ] Verify in Google Search Console

---

## 🏆 Success Metrics

### Route-Level KPIs

1. **Indexation:** 100% of routes indexed
2. **Rankings:** Each route ranking for target keywords
3. **Traffic:** Organic sessions per route
4. **Engagement:** Time on page, bounce rate
5. **Conversions:** Tool usage per route

---

**This routing structure is designed for maximum SEO, usability, and scalability.**

---

*Last Updated: December 2024*
