import type { Metadata } from 'next';
import Link from '@/components/common/Link';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { ISSUES_URL, SECTIONS, TOOL_GROUPS, SITE_TOOLS, listed } from '@/data/site-tools';
import { DocsSidebar } from '@/components/docs/DocsSidebar';
import { Journey, Anatomy } from '@/components/docs/HowItWorks';

import { Footer } from '@/components/common/Footer';

const TOOL_COUNT = SITE_TOOLS.length;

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
  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          title="Documentation"
          claim={<>How the site works, then every one of the {TOOL_COUNT} tools: what it takes, the steps, and the questions people ask. <b>Every tool runs in your browser.</b></>}
          actions={<Link className="btn btn-quiet" href="/#tools">All tools</Link>}
        />

        <div className="read">
          <DocsSidebar />

          <article className="prose docs">
            <section id="how-it-works" aria-labelledby="how-h">
              <h2 id="how-h" style={{ marginTop: 0 }}>How it works</h2>
              <p className="lede">Start on the home page with whatever you have: text or a file. The site works out what it is and shows the tools that fit, and the one you pick opens with your input already in it.</p>
              <Journey />
              <p>You can also start from a tool directly, from <Link href="/#tools">the catalogue</Link> or search. Either way, the input is processed by JavaScript in this tab and never sent to a server.</p>
            </section>

            <section id="tool-page" aria-labelledby="tool-page-h">
              <h2 id="tool-page-h">A tool page</h2>
              <p>Every tool is the same panel: options on top, input on the left, the result on the right, and a status strip underneath. Learn one and you know them all.</p>
              <Anatomy />
            </section>

            <section id="finding" aria-labelledby="finding-h">
              <h2 id="finding-h">Finding a tool</h2>
              <ul className="rows docs-keys">
                <li><b><kbd>⌘</kbd> <kbd>K</kbd> or <kbd>/</kbd></b><span>Search tools, categories, articles and pages from anywhere. Arrow keys move, <kbd>↵</kbd> opens.</span></li>
                <li><b>The catalogue</b><span>Every tool on <Link href="/#tools">the home page</Link>, grouped by what you&apos;re working with. Type in its filter to narrow it.</span></li>
                <li><b>Docs on every tool</b><span>The Docs button on a tool page opens its entry below: steps, uses and answers.</span></li>
              </ul>
            </section>

            <section id="tools" aria-labelledby="tools-h">
              <h2 id="tools-h">Every tool</h2>
              <p>One page per category. Each tool there has what it does, how to use it, what it&apos;s good for and its common questions.</p>
              {SECTIONS.map((s) => (
                <div className="docs-sec" key={s.id}>
                  <h3>{s.label}</h3>
                  <ul className="docs-groups">
                    {TOOL_GROUPS.filter((g) => g.section === s.id).map((g) => (
                      <li key={g.id}><Link href={`/docs/${g.id}`}><b>{g.label}</b><span>{g.blurb}</span><small>{listed(g).length}</small></Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            <section id="help" aria-labelledby="help-h">
              <h2 id="help-h">Getting help</h2>
              <p>Something wrong, missing or unclear? Tell us and it goes on the list.</p>
              <ul className="rows">
                <li><b>Suggest or report</b><span><Link href="/feedback">Send feedback</Link>, or <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">open a GitHub issue</a> with the input that broke and what you expected.</span></li>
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
