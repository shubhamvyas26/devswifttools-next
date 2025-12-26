# DevSwiftTools

**Enterprise-grade, SEO-optimized developer productivity tools built with Next.js 15 and TypeScript.**

🎯 **Goal:** Rank #1 on Google for developer productivity tools.

---

## ✨ Features

- 🔧 **8 Developer Tools** - JSON/XML/YAML formatters, Base64 encoder, Diff checker, Data generator, JSON to SQL, Resume builder
- 🚀 **Blazing Fast** - LCP < 1.5s, FID < 50ms, CLS = 0
- 🔒 **Privacy-First** - 100% client-side processing, no data sent to servers
- 📱 **Mobile-Optimized** - Perfect experience on all devices
- 🎨 **Dark Mode** - Beautiful light and dark themes
- 🔍 **SEO Mastery** - Comprehensive structured data, rich snippets, 200+ keywords targeted
- ⚡ **State Management** - Toggleable Zustand/localStorage with privacy controls
- ♿ **Accessible** - WCAG 2.1 AA compliant

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linter
npm run lint

# Type check
npm run type-check
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

---

## 📁 Project Structure

```
devswifttools/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx            # Homepage
│   │   ├── provider.tsx        # App providers
│   │   ├── robots.ts           # Robots.txt
│   │   ├── sitemap.ts          # Sitemap.xml
│   │   ├── tools/              # Tool pages
│   │   │   ├── json-formatter/
│   │   │   ├── xml-formatter/
│   │   │   ├── yaml-formatter/
│   │   │   └── resume/
│   │   ├── diffchecker/
│   │   ├── encoder/
│   │   ├── generation/
│   │   ├── json-to-sql/
│   │   ├── about/
│   │   ├── privacy/
│   │   └── terms/
│   ├── components/             # React components
│   │   ├── seo/                # SEO components
│   │   ├── formatters/         # Formatter components
│   │   ├── settings/           # Settings components
│   │   └── ui/                 # UI components
│   └── lib/                    # Utilities and helpers
│       ├── seo/                # SEO utilities
│       ├── store/              # Zustand store
│       └── utils/              # General utilities
├── public/                     # Static assets
├── docs/                       # Documentation
│   ├── ARCHITECTURE.md
│   ├── SEO_STRATEGY.md
│   └── ROUTING_STRUCTURE.md
└── ...config files
```

---

## 🛠️ Tech Stack

### Core
- **Framework:** Next.js 15
- **Language:** TypeScript 5.7
- **Styling:** Tailwind CSS v4
- **State Management:** Zustand 4.4

### SEO & Performance
- **Metadata:** Next.js App Router Metadata API
- **Structured Data:** JSON-LD schemas
- **Theme:** next-themes (zero hydration issues)
- **Analytics:** web-vitals monitoring

### Developer Tools
- **Code Editor:** CodeMirror 6
- **Diff:** diff.js
- **XML/YAML:** xml-formatter, yaml
- **Forms:** react-hook-form
- **Icons:** lucide-react

---

## 📊 Performance Targets

- ✅ **LCP:** < 1.5s
- ✅ **FID:** < 50ms
- ✅ **CLS:** < 0.05
- ✅ **TTFB:** < 600ms
- ✅ **Lighthouse Score:** 95+

---

## 🔍 SEO Strategy

### Keyword Coverage (200+ keywords)
- Primary: `json formatter`, `xml formatter`, `diff checker`, `base64 encode`, `resume builder`
- Long-tail: `json formatter online`, `free json beautifier`, `best json formatter`

### Structured Data
- Organization Schema
- WebApplication Schema (per tool)
- FAQ Schema (6-10 FAQs per tool)
- BreadcrumbList Schema

### Technical SEO
- Dynamic metadata generation
- Canonical URLs
- OpenGraph & Twitter Cards
- Sitemap.xml (auto-generated)
- Robots.txt
- Mobile-first indexing
- Semantic HTML

---

## 🎨 Design System

### Colors
- Brand: Sky blue (#0284c7)
- Success: Green (#10b981)
- Error: Red (#ef4444)
- Warning: Yellow (#f59e0b)

### Typography
- Sans: Inter (variable font)
- Mono: Menlo, Monaco, Courier New

---

## 🔒 Privacy & Security

- ✅ **100% Client-Side Processing** - No data sent to servers
- ✅ **No Tracking** - Privacy-first approach
- ✅ **HTTPS** - Secure connection
- ✅ **Security Headers** - HSTS, CSP, X-Frame-Options
- ✅ **Toggleable localStorage** - User controls data persistence

---

## 📈 Roadmap

### Phase 1 (Current)
- [x] Project setup
- [ ] 8 main tool pages
- [ ] 6 SEO landing pages
- [ ] Trust pages (About, Privacy, Terms)
- [ ] Core components

### Phase 2
- [ ] Additional tools (SQL formatter, JWT decoder, etc.)
- [ ] User accounts (optional)
- [ ] Tool history and favorites
- [ ] Export/import settings

### Phase 3
- [ ] Blog for content marketing
- [ ] API documentation
- [ ] Chrome extension
- [ ] VSCode extension

---

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines first.

---

## 📄 License

MIT License - see LICENSE file for details.

---

## 🙏 Acknowledgments

Built with love for developers, by developers.

---

**Built to rank. Built to dominate. Built to last.**

🚀 Target: #1 on Google within 12 months.
