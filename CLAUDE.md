# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

DevSwiftTools is an enterprise-grade developer productivity platform built with Next.js 15 and TypeScript. It consists of three main features:
1. **Developer Tools** - Client-side formatters, converters, and generators (JSON, XML, YAML, SQL, Base64, etc.)
2. **Interview Prep Platform** - Community-driven Q&A with shared answers, voting, and company tags
3. **Blog System** - Markdown-based technical blog with syntax highlighting

## Commands

```bash
npm run dev           # Development server with Turbopack
npm run dev:slow      # Development server without Turbopack
npm run build         # Production build
npm run lint          # ESLint check
npm run type-check    # TypeScript compilation check (tsc --noEmit)
npm run db:init       # Initialize Turso database
npm run db:shell      # Open Turso database shell
```

## Architecture

### Tech Stack
- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript 5.7 with strict mode
- **Database:** Turso (LibSQL edge database)
- **Auth:** NextAuth.js with Google & GitHub OAuth
- **State:** Zustand for client-side state management
- **Styling:** Tailwind CSS 4.0
- **Code Editor:** CodeMirror 6

### Path Alias
Use `@/*` for imports from `./src/*` (configured in tsconfig.json).

### Key Directories
- `src/app/` - Next.js 15 App Router pages and API routes
- `src/components/` - React components (use `"use client"` directive for interactive components)
- `src/lib/` - Utilities, database client, auth config, stores
- `src/lib/db/` - Turso database client
- `src/lib/store/` - Zustand stores (app, resume, toast)
- `src/types/` - TypeScript type definitions
- `src/data/` - Static data and registries

### API Security Pattern
All API routes should use the security middleware from `src/lib/api-security.ts`:

```typescript
import { secureApiRoute } from '@/lib/api-security'

export async function POST(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    rateLimit: 'moderate'  // 'strict' | 'moderate' | 'relaxed'
  })
  if (securityCheck) return securityCheck
  // API logic here
}
```

### Database Queries
Use parameterized queries with Turso client to prevent SQL injection:
```typescript
import { db } from '@/lib/db/client'
const result = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [userId] })
```

### Protected Routes
- `/admin/*` - Admin only
- `/profile/*` - Authenticated users
- `/api/questions/*` (POST), `/api/comments/*`, `/api/blogs/*` (POST) - Authenticated

### Privacy-First Design
Developer tools (formatters, converters, generators) process data client-side. No user data is sent to servers for these operations.

## Database Schema (Interview Platform)

Core tables: `users`, `topics`, `subtopics`, `questions`, `answers`, `question_answers` (many-to-many), `comments`, `votes`

Key features:
- Shared answers system: multiple questions can link to the same answer
- Auto-subtopic creation: subtopics created automatically when submitting questions

## Environment Variables

Required for development (`.env.local`):
```
TURSO_DATABASE_URL=libsql://your-database.turso.io
TURSO_AUTH_TOKEN=your-auth-token
NEXTAUTH_SECRET=your-nextauth-secret
NEXTAUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GITHUB_ID=...
GITHUB_SECRET=...
```

## Deployment

Hosted on Cloudflare Workers via OpenNext (`npm run deploy`). See `DEPLOYMENT_GUIDE.md` for secrets, config files, platform limits (no `fs` at request time, no ISR) and the security checklist.
