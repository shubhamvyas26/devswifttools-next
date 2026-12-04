import Link from 'next/link';
import { Footer } from '@/components/common/Footer';
import { ArrowRight, ArrowUpRight } from '@/components/common/SiteIcons';
import { PasteBox } from '@/components/home/PasteBox';
import { CatalogueFilter } from '@/components/home/CatalogueFilter';
import { TOOL_GROUPS, ISSUES_URL } from '@/data/site-tools';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'DevSwiftTools – Free Online Developer Tools | JSON Formatter, Converters & Generators',
  description:
    'Free privacy-first developer tools: JSON/XML/YAML formatters, Base64 encoder, diff checker, UUID generator, password generator, and more. 100% client-side processing, no data collection.',
  keywords: [
    'devswifttools',
    'developer tools',
    'json formatter',
    'json formatter online',
    'xml formatter',
    'yaml formatter',
    'diff checker',
    'data generator',
    'uuid generator',
    'password generator',
    'base64 encoder',
    'privacy-first tools',
    'free developer tools',
    'online developer tools',
  ],
  authors: [{ name: 'DevSwiftTools' }],
  creator: 'DevSwiftTools',
  publisher: 'DevSwiftTools',
  alternates: {
    canonical: 'https://devswifttools.com',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://devswifttools.com',
    siteName: 'DevSwiftTools',
    title: 'DevSwiftTools – Free Online Developer Tools',
    description:
      'Free privacy-first developer tools: JSON/XML/YAML formatters, Base64 encoder, diff checker, UUID generator, and more. 100% client-side processing.',
    images: [
      {
        url: 'https://devswifttools.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'DevSwiftTools - Free Developer Tools',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DevSwiftTools – Free Online Developer Tools',
    description:
      'Free privacy-first developer tools: JSON/XML/YAML formatters, Base64 encoder, diff checker, UUID generator, and more.',
    images: ['https://devswifttools.com/twitter-image.png'],
    creator: '@devswifttools',
    site: '@devswifttools',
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

const ToolsCatalogue = () => {
  const group = ([id, label, list]: (typeof TOOL_GROUPS)[number]) => (
    <div className="group" id={id} key={id}>
      <h3>{label} <small>{list.length}</small></h3>
      <ul>{list.map(([name, desc, href]) => (
        <li key={href} data-href={href}><Link href={href}><b>{name}</b><span>{desc}</span></Link></li>
      ))}</ul>
    </div>
  );
  // three balanced columns: Development (1 tool) sits under Data & security
  return (
    <div className="cat" id="cat">
      <div className="col">{group(TOOL_GROUPS[0])}</div>
      <div className="col">{group(TOOL_GROUPS[1])}</div>
      <div className="col">{group(TOOL_GROUPS[2])}{group(TOOL_GROUPS[3])}</div>
      <p className="nomatch" id="nomatch" hidden />
    </div>
  );
};

export default function Home() {
  return (
    <div className="dst">
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap">
          <div className="hero-head">
            <div>
              <h1 id="hero-title">Developer tools that never leave <span>your browser.</span></h1>
              <p className="hero-sub">Paste JSON, YAML, SQL, CSV, XML, Markdown or Base64 below and it&apos;s detected and formatted on the spot. <b>Free, no account, nothing uploaded.</b></p>
            </div>
            <div className="cta">
              <a className="btn btn-primary" href="#tools">Browse all 21 tools <ArrowRight /></a>
              <Link className="btn btn-quiet" href="/docs">Docs</Link>
            </div>
          </div>
          <PasteBox />
        </div>
      </section>

      <section className="band" id="tools" aria-labelledby="tools-title">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h2 className="title" id="tools-title">All 21 tools, each one link away.</h2>
              <p>Grouped the way you&apos;d look for them. Every tool runs in your browser, the same as the box above.</p>
            </div>
            <CatalogueFilter />
          </div>
          <ToolsCatalogue />
        </div>
      </section>

      <section className="band" id="privacy" aria-labelledby="privacy-title">
        <div className="wrap">
          <div className="sec-head"><div>
            <h2 className="title" id="privacy-title">Your data stays in this tab. That&apos;s the whole point.</h2>
            <p>Most online formatters send what you paste to a server. These don&apos;t, which matters when the payload is a customer record or a production config.</p>
          </div></div>
          <div className="facts">
            <div className="fact">
              <h3>Processed on your machine</h3>
              <p>Every formatter, converter and generator is JavaScript that runs in your browser. There is no server-side step.</p>
            </div>
            <div className="fact">
              <h3>No uploads, logs or tracking</h3>
              <p>Nothing you paste is uploaded or logged, and the tools carry no tracking scripts.</p>
            </div>
            <div className="fact">
              <h3>No account, ever, for tools</h3>
              <p>Open a tool and use it. There is no sign-up, no trial and no paywall.</p>
            </div>
          </div>
          <div className="verify">
            <div>
              <h3>Don&apos;t take our word for it.</h3>
              <p>You can check this in about ten seconds.</p>
              <ol>
                <li>Open DevTools and select the <b>Network</b> tab.</li>
                <li>Paste anything into any tool.</li>
                <li>Watch the request list stay empty while it formats.</li>
              </ol>
            </div>
            <figure className="netpanel" aria-label="Illustration of the DevTools Network tab">
              <div className="tabs"><span>Elements</span><span>Console</span><b>Network</b><span>Sources</span></div>
              <div className="cols"><span>Name</span><span>Status</span><span>Type</span><span>Size</span></div>
              <div className="void">No requests recorded<br />while formatting</div>
              <div className="foot"><span>0 requests</span><span>0 B transferred</span></div>
              <figcaption>Illustration: what the Network tab shows after the page has loaded.</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="band" id="community" aria-labelledby="community-title">
        <div className="wrap">
          <div className="sec-head"><div>
            <h2 className="title" id="community-title">Engineering articles, written by developers.</h2>
            <p>Alongside the tools, the Knowledge Hub collects long-form explanations and lessons from real systems.</p>
          </div></div>
          <ul className="rows">
            <li><Link href="/blogs">
              <h3>Knowledge Hub</h3>
              <div><p>Go, Node.js, distributed systems, databases and system design, written to be read end to end.</p><p>Free to read, no account needed.</p></div>
              <span className="go">Open the Hub <ArrowRight /></span>
            </Link></li>
          </ul>
        </div>
      </section>

      <section className="band" id="roadmap" aria-labelledby="roadmap-title">
        <div className="wrap">
          <div className="sec-head"><div>
            <h2 className="title" id="roadmap-title">On the workbench.</h2>
            <p>Being built now. They aren&apos;t ready to use yet, and they&apos;ll appear in the catalogue when they ship.</p>
          </div></div>
          <ul className="road">
            <li><b>Resume Builder</b><p>Write and format a developer resume in the browser.</p><span className="meter" style={{ '--v': '65%' } as React.CSSProperties}><i></i>65% built</span></li>
            <li><b>Crontab Generator</b><p>Build cron expressions and read them back in plain English.</p><span className="tag">In development</span></li>
            <li><b>Color Palette Tool</b><p>Create and export color palettes for UI work.</p><span className="tag">In development</span></li>
          </ul>
        </div>
      </section>

      <section className="close" id="feedback" aria-labelledby="feedback-title">
        <div className="wrap">
          <h2 className="title" id="feedback-title">Missing a tool? Found a bug?</h2>
          <ul className="rows">
            <li><a href={`${ISSUES_URL}?labels=tool-suggestion&title=Tool+suggestion:+`}>
              <h3>Suggest a tool</h3>
              <div><p>Tell us what you reach for that isn&apos;t here yet.</p><p>Opens a GitHub issue.</p></div>
              <span className="go">New suggestion <ArrowUpRight /></span>
            </a></li>
            <li><a href={`${ISSUES_URL}?labels=bug&title=Bug:+`}>
              <h3>Report a bug</h3>
              <div><p>Wrong output, broken layout, anything off. A sample input helps most.</p><p>Opens a GitHub issue.</p></div>
              <span className="go">New bug report <ArrowUpRight /></span>
            </a></li>
          </ul>
        </div>
      </section>
      <Footer />
    </div>
  );
}
