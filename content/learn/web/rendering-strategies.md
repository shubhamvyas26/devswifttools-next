---
title: Rendering strategies
summary: >-
  Static generation, server rendering, client rendering and streaming:
  where each produces HTML, what it costs, React Server Components and
  islands, hydration, and choosing a strategy page by page.
status: published
updated: '2026-12-11'
level: intermediate
---

# Rendering strategies

A content site built as a client-rendered single-page app ships a 900 KB JavaScript bundle. Search engines index it slowly, the blog posts show a spinner for two seconds on phones, and the team's Core Web Vitals are poor. The pages are articles: the same HTML for every reader. Pre-rendering them at build time makes them load almost instantly from a CDN, with almost no JavaScript.

Modern frameworks can produce HTML at build time, on the server per request, or in the browser, and mix all three in one app. The right choice depends on each page: how often its content changes, whether it's personal, and how interactive it is.

## Where is the HTML made?

![Flowchart: for a page request, static generation (SSG) makes HTML at build time, fast and the same for all; server rendering (SSR) makes it per request, fresh and personal; client rendering (CSR) makes it in the browser after JavaScript loads](/diagrams/web-ssr/modes.svg)

- **Static site generation (SSG)**: HTML built ahead of time and served from a CDN. Fastest and cheapest, ideal for docs, blogs and marketing pages. Content changes need a rebuild, or **incremental regeneration** that rebuilds pages on a schedule or on demand.
- **Server-side rendering (SSR)**: HTML built per request on a server or at the edge. Fresh and personal (dashboards, search results, logged-in pages), at the cost of server time on every request. Cache what you can.
- **Client-side rendering (CSR)**: the server sends a shell and JavaScript builds the page in the browser. Fine for highly interactive apps behind a login, such as editors and tools, where SEO doesn't matter. The cost is slow first load on weak devices.

**Hydration** is the step where JavaScript attaches event handlers to server-rendered HTML to make it interactive. Until it finishes, the page looks ready but doesn't respond, and hydrating a whole page means shipping and running code for every component, even static ones.

## Server components send less JavaScript

![Flowchart: server components fetch data, render HTML and ship no JavaScript; client components such as buttons and forms are hydrated with JS; both are combined into streamed HTML, with the shell first and slow parts as they finish; the browser becomes interactive sooner](/diagrams/web-ssr/hydrate.svg)

Newer approaches cut the hydration cost:

- **React Server Components** (stable in React 19, used by Next.js's App Router and React Router): components that run only on the server, can fetch data directly, and send no JavaScript to the browser. Only components marked `'use client'` are hydrated.
- **Islands architecture** (Astro, and Fresh for Deno): a mostly static page with small interactive "islands" hydrated independently.
- **Streaming SSR**: send the page shell immediately and stream slower sections as their data arrives, using Suspense boundaries, instead of waiting for the slowest query.
- **Partial prerendering**: a static shell from the CDN with dynamic holes filled per request.
- **Resumability** (Qwik): avoid hydration by serialising enough state to resume on interaction.

## Choosing per page

Most frameworks (Next.js, Nuxt, SvelteKit, Remix and React Router, Astro, Angular) let you choose per route:

- Same for everyone and changes rarely: **static**.
- Same for everyone, changes often: **static with revalidation**, or SSR with CDN caching.
- Personal or depends on the request: **SSR**, streamed, with server components for the static parts.
- Highly interactive app behind a login: **CSR** or SSR plus client components.

Whatever you choose, measure: bundle size per route, LCP and INP from real users, and server response time. And remember that hosting changes too: static pages are almost free, while SSR needs servers or edge functions, which cost money per request.

## Questions interviewers ask

- **SSR versus SSG versus CSR?** HTML per request on the server, at build time, or in the browser.
- **What is hydration?** Attaching JavaScript behaviour to server-rendered HTML so it becomes interactive.
- **What problem do React Server Components solve?** They render on the server and ship no JavaScript, so only interactive parts are hydrated.
- **What is the islands architecture?** Static pages with small, independently hydrated interactive components.
- **Why stream server-rendered HTML?** The browser can render the shell and fast parts while slow data is still loading.
- **How would you render a blog and a dashboard in one app?** Static for blog posts, server rendering for the personal dashboard.
