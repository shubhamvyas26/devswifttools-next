# DevSwiftTools

**Enterprise-grade developer productivity platform with interview prep features built with Next.js 15 and TypeScript.**

[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

🎯 **Mission:** Build the ultimate developer productivity platform with powerful developer tools and community-driven interview preparation.

---

## 🚀 Features

### Developer Tools
- 🔧 **JSON Formatter** - Format, validate, and beautify JSON
- 📄 **XML Formatter** - Parse and format XML documents
- 📝 **YAML Formatter** - Format and validate YAML
- 🔄 **Diff Checker** - Side-by-side file comparison
- 🔐 **Base64 Encoder/Decoder** - Encode/decode Base64
- 🗄️ **JSON to SQL** - Convert JSON to SQL INSERT statements
- #️⃣ **Hash Generator** - MD5, SHA-1, SHA-256, SHA-512
- 🎲 **Mock Data Generator** - Generate test data

### Interview Prep Platform
- 💬 **Community Questions** - Browse real interview questions
- ✍️ **Submit Questions** - Share your interview experiences
- 🔗 **Shared Answers** - Link multiple questions to same answer
- 🏷️ **Topic Organization** - Organized by programming languages and concepts
- 🏢 **Company Tags** - Filter by company (Google, Meta, Amazon, etc.)
- ⭐ **Voting System** - Upvote helpful questions
- 💡 **Answer System** - Community-driven answers
- 🔍 **Search & Filter** - Find questions by topic, difficulty, company

### Core Features
- 🌓 **Dark Mode** - Beautiful light and dark themes
- 📱 **Mobile Responsive** - Perfect on all devices
- 🔒 **Privacy First** - Client-side processing for tools
- ⚡ **Blazing Fast** - Next.js 15 with Turbopack
- 🔐 **Authentication** - Google & GitHub OAuth
- 💾 **Database** - Turso (LibSQL) for edge performance

---

## 📁 Project Structure

```
devswifttools/
├── src/
│   ├── app/                    # Next.js 15 app router
│   │   ├── api/               # API routes
│   │   │   └── interview/     # Interview prep APIs
│   │   ├── interview/         # Interview prep pages
│   │   ├── tools/             # Developer tools pages
│   │   └── home/              # Home page
│   ├── components/            # React components
│   │   ├── interview/         # Interview prep components
│   │   ├── common/            # Shared components
│   │   └── tools/             # Tool components
│   └── lib/                   # Utilities and configs
│       ├── db/                # Database client
│       ├── auth.ts            # NextAuth config
│       └── api-security.ts    # API security middleware
├── scripts/                   # Database migration scripts
├── DEPLOYMENT_GUIDE.md        # Deployment & security checklist
└── README.md                  # This file
```

---

## 🛠️ Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript 5.7
- **Styling:** Tailwind CSS
- **Database:** Turso (LibSQL)
- **Auth:** NextAuth.js (Google, GitHub)
- **Deployment:** Cloudflare Workers (OpenNext)
- **State:** React Hooks
- **Forms:** Native React
- **Icons:** Lucide React

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Turso account (for database)
- Google OAuth credentials (for auth)
- GitHub OAuth credentials (for auth)

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd devswifttools
npm install
```

### 2. Environment Setup

Create `.env.local`:

```env
# Database
TURSO_DATABASE_URL=libsql://your-database.turso.io
TURSO_AUTH_TOKEN=your-auth-token

# NextAuth
NEXTAUTH_SECRET=your-nextauth-secret
NEXTAUTH_URL=http://localhost:3000

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# GitHub OAuth
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
```

### 3. Database Setup

```bash
# Run migrations
turso db shell your-database-name < scripts/migrate-to-shared-answers.sql

# (Optional) Seed sample data
turso db shell your-database-name < scripts/seed-interview-questions.sql
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 📦 Deployment

See **[DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)** for:
- Pre-deployment checklist
- Security configurations
- Database protection
- Environment variables
- Post-deployment steps

---

## 🔒 Security

- **API Security:** Rate limiting, origin validation, CSRF protection
- **Database:** Row-level security, parameterized queries
- **Authentication:** OAuth 2.0, secure session handling
- **Client-Side:** Input validation, XSS prevention
- **Environment:** All secrets in environment variables

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for detailed security checklist.

---

## 📝 Available Scripts

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run type-check   # Run TypeScript compiler check
```

---

## 🗄️ Database Schema

### Core Tables
- `users` - User accounts (OAuth)
- `topics` - Interview topics (Go, JavaScript, etc.)
- `subtopics` - Topic subtopics (Concurrency, Async, etc.)
- `questions` - Interview questions
- `answers` - Shared answer pool
- `question_answers` - Question-to-answer links (many-to-many)
- `comments` - Comments on questions/answers
- `votes` - Upvotes/downvotes

---

## 🤝 Contributing

This is a personal project but suggestions are welcome! Feel free to open issues for bugs or feature requests.

---

## 📄 License

MIT License - see LICENSE file for details

---

## 🔗 Links

- **Live Site:** [Your deployment URL]
- **Documentation:** See `DEPLOYMENT_GUIDE.md`
- **Issues:** [GitHub Issues]

---

## 💡 Key Features Explained

### Shared Answers System
Multiple questions can share the same answer, reducing duplication and making updates easier.

### Auto-Subtopic Creation
When submitting questions, subtopics are created automatically if they don't exist.

### Community Driven
Anyone can submit questions, upvote helpful content, and contribute answers.

### Privacy First
Developer tools process data client-side. No data sent to servers for formatting, conversion, etc.

---

Built with ❤️ using Next.js 15
