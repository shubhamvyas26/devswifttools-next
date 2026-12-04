import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { ISSUES_URL } from '@/data/site-tools';
import {  TOOL_CATEGORIES, getToolsByCategory } from '@/data/tools.registry';
import { ToolDocSection } from '@/components/docs/ToolDocSection';
import { DocsSidebar } from '@/components/docs/DocsSidebar';
import { Footer } from '@/components/common/Footer';

export const metadata: Metadata = {
  title: 'Documentation - DevSwiftTools | Complete Developer Tools Guide',
  description:
    'Complete documentation for all DevSwiftTools. Learn how to use JSON formatters, XML formatters, converters, generators, and security tools. Comprehensive guides with examples and best practices.',
  keywords: [
    'devswifttools documentation',
    'developer tools guide',
    'json formatter guide',
    'xml formatter tutorial',
    'tool documentation',
    'how to use json formatter',
    'api tools tutorial',
    'developer tools help',
  ],
  authors: [{ name: 'DevSwiftTools' }],
  creator: 'DevSwiftTools',
  alternates: {
    canonical: 'https://devswifttools.com/docs',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://devswifttools.com/docs',
    siteName: 'DevSwiftTools',
    title: 'Documentation - DevSwiftTools',
    description:
      'Complete documentation for all DevSwiftTools. Learn how to use formatters, converters, generators, and security tools with comprehensive guides.',
    images: [
      {
        url: 'https://devswifttools.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'DevSwiftTools Documentation',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Documentation - DevSwiftTools',
    description:
      'Complete documentation for all DevSwiftTools. Learn how to use formatters, converters, and generators with comprehensive guides.',
    images: ['https://devswifttools.com/twitter-image.png'],
    creator: '@devswifttools',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function DocsPage() {
  const toolsByCategory = getToolsByCategory();

  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          title="Documentation"
          claim={<>What each tool accepts, what it gives back, and the options in between. <b>Every tool runs in your browser.</b></>}
          actions={<Link className="btn btn-quiet" href="/#tools">All tools</Link>}
        />

        <div className="read">
          <DocsSidebar />

          <article className="prose">
            <section id="introduction" aria-labelledby="introduction-h">
              <h2 id="introduction-h" style={{ marginTop: 0 }}>Introduction</h2>
              <p className="lede">
                DevSwiftTools is a set of formatters, converters and generators for the payloads developers handle every day.
                Each one runs entirely in your browser: what you paste is processed by JavaScript in the tab and never sent to a server.
              </p>
              <ul className="rows">
                <li><b>Runs in your browser</b><span>Your input never leaves the tab. Each tool page counts its own network requests in the status strip, so you can check.</span></li>
                <li><b>No account</b><span>Every tool is free to use without signing up.</span></li>
                <li><b>Keyboard first</b><span>Press <kbd>⌘</kbd> <kbd>K</kbd> or <kbd>/</kbd> anywhere to jump to a tool.</span></li>
              </ul>
              <p>Each tool below has a description, its features, when to use it, its options, worked examples, and its limits.</p>
            </section>

            {Object.entries(TOOL_CATEGORIES).map(([categoryId, category]) => {
              const tools = toolsByCategory[categoryId as keyof typeof toolsByCategory];
              if (!tools || tools.length === 0) return null;
              return (
                <section key={categoryId} aria-labelledby={`category-${categoryId}`}>
                  <h2 id={`category-${categoryId}`}>{category.title}</h2>
                  <p>{category.description}.</p>
                  {tools.map(tool => <ToolDocSection key={tool.id} tool={tool} />)}
                </section>
              );
            })}

            <section id="help" aria-labelledby="help-h">
              <h2 id="help-h">Getting help</h2>
              <p>Something wrong, missing or unclear? Tell us and it goes on the list.</p>
              <ul className="rows">
                <li><b>Report a bug</b><span><a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">Open a GitHub issue</a> with the input that broke and what you expected.</span></li>
                <li><b>Email</b><span><a href="mailto:devswifttools@gmail.com">devswifttools@gmail.com</a></span></li>
              </ul>
            </section>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
