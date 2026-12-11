import Link from '@/components/common/Link';
import { Footer } from '@/components/common/Footer';
import { ArrowRight, ArrowUpRight, CoffeeCup } from '@/components/common/SiteIcons';
import { PasteBox } from '@/components/home/PasteBox';
import { CatalogueFilter } from '@/components/home/CatalogueFilter';
import { HeroFlow } from '@/components/home/HeroFlow';
import { Showcase } from '@/components/home/Showcase';
import { YourTools } from '@/components/home/YourTools';
import { FILE_ACCEPT } from '@/lib/tools/registry';
import { TOOL_GROUPS, SECTIONS, SECTION_KINDS, ISSUES_URL, COFFEE_URL, SITE_TOOLS, listed, categoryHref } from '@/data/site-tools';

import type { Metadata } from 'next';
import { StructuredData } from '@/components/seo/StructuredData';
import { Fragment } from 'react';

export const metadata: Metadata = {
  title: { absolute: 'DevSwiftTools: Free Developer & Everyday Tools in Your Browser' },
  description:
    `${SITE_TOOLS.length} free tools that run in your browser: JSON, CSV and SQL formatters, PDF, image and video tools, a resume builder and more. No uploads.`,
  alternates: { canonical: 'https://www.devswifttools.com' },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://www.devswifttools.com',
    siteName: 'DevSwiftTools',
    title: 'DevSwiftTools: free tools that never leave your browser',
    description: 'Formatters, converters, PDF, image and video tools, a resume builder and more. Everything runs in your browser: no uploads, no account.',
    images: [{ url: 'https://www.devswifttools.com/og-image.png', width: 1200, height: 630, alt: 'DevSwiftTools: everyday tools that never leave your browser', type: 'image/png' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DevSwiftTools: free tools that never leave your browser',
    description: 'Formatters, converters, PDF, image and video tools, a resume builder and more. No uploads, no account.',
    images: ['https://www.devswifttools.com/og-image.png'],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-video-preview': -1, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

// Each group shows its first few tools and links to its category page; the rest stay in the markup (crawlable,
// and found by the filter) but hidden until someone filters. Groups sit on a subgrid, so headings, rows and the
// "All N" links line up across each row however long a group is.
const SHOWN = 5;
const TOOL_COUNT = SITE_TOOLS.length;

const ToolsCatalogue = () => (
  <>
    <nav className="cat-nav" aria-label="Tool sections">
      {SECTIONS.map((s, i) => {
        const n = TOOL_GROUPS.filter((g) => g.section === s.id).reduce((k, g) => k + listed(g).length, 0);
        const first = SECTIONS[i - 1]?.kind !== s.kind;
        return <Fragment key={s.id}>{first && <span className="cat-kind-tag">{SECTION_KINDS[s.kind]}</span>}<a href={`#sec-${s.id}`}>{s.label}<small>{n}</small></a></Fragment>;
      })}
    </nav>
    <div className="cat" id="cat">
      {SECTIONS.map((s, i) => {
        const groups = TOOL_GROUPS.filter((g) => g.section === s.id);
        return (
          <Fragment key={s.id}>
          {SECTIONS[i - 1]?.kind !== s.kind && <p className="cat-kind" data-kind={s.kind}>{SECTION_KINDS[s.kind]}</p>}
          <section className="cat-block" id={`sec-${s.id}`} data-sec={s.id} data-kind={s.kind} aria-labelledby={`sec-${s.id}-h`}>
            <header className="cat-sec">
              <h3 id={`sec-${s.id}-h`}>{s.label} <small>{groups.reduce((n, g) => n + listed(g).length, 0)} tools</small></h3>
              <p>{s.blurb}</p>
            </header>
            <div className="cat-grid">
              {groups.map((g) => {
                const list = listed(g);
                return (
                  <div className="group" id={g.id} key={g.id} data-sec={s.id}>
                    <h4><Link href={categoryHref(g.id)}>{g.label}</Link> <small>{list.length}</small></h4>
                    <ul>{list.map(([name, desc, href], i) => (
                      <li key={href} data-href={href} data-more={i >= SHOWN ? '' : undefined}><Link href={href}><b>{name}</b><span>{desc}</span></Link></li>
                    ))}</ul>
                    <div className="more-row">{list.length > SHOWN && <Link className="more" href={categoryHref(g.id)}>All {list.length} tools<span className="sr"> in {g.label}</span></Link>}</div>
                  </div>
                );
              })}
            </div>
          </section>
          </Fragment>
        );
      })}
      <p className="nomatch" id="nomatch" hidden />
    </div>
  </>
);

// what each catalogued tool opens, so a dropped file can list every tool that takes it
const FILE_INDEX = FILE_ACCEPT.filter(([s]) => SITE_TOOLS.some((t) => t.href === `/tools/${s}`));

export default function Home() {
  return (
    <div className="dst">
      <StructuredData type="organization" />
      <StructuredData type="website" />
      <section className="hero" aria-labelledby="hero-title">
        <HeroFlow />
        <div className="wrap">
          <div className="hero-head">
            <h1 id="hero-title"><span className="slot"><s className="was" aria-hidden="true" /><span className="now">Everyday</span></span> tools that never leave <em>your browser.</em></h1>
            <p className="hero-sub">Paste text or drop a file. JSON, CSV, an Excel sheet, SQL, a PDF, a photo: it&apos;s recognized on the spot and you get the tools that fit. <b>{TOOL_COUNT} tools, free, no account, nothing uploaded.</b></p>
            <div className="cta">
              <a className="btn btn-primary" href="#tools">Browse all tools <ArrowRight /></a>
              <Link className="btn btn-quiet" href="/learn">Start learning</Link>
            </div>
          </div>
          <PasteBox fileIndex={FILE_INDEX} />
        </div>
      </section>

      <YourTools />

      <section className="band" id="showcase" aria-labelledby="showcase-title">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h2 className="title" id="showcase-title">Watch a few of them work.</h2>
              <p>Eight of the most used, each playing what it does to real input. Pick one to watch it again.</p>
            </div>
            <Link className="btn btn-quiet" href="/docs">How it works</Link>
          </div>
          <Showcase />
        </div>
      </section>

      <section className="band" id="tools" aria-labelledby="tools-title">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h2 className="title" id="tools-title">All {TOOL_COUNT} tools, each one link away.</h2>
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
            <h2 className="title" id="community-title">Learn it properly, for free.</h2>
            <p>Alongside the tools: lessons and the best free resources on the web, and a path through everything interviews test.</p>
          </div></div>
          <ul className="rows">
            <li><Link href="/learn">
              <h3>Learn</h3>
              <div><p>DSA, system design, Go, JavaScript, networking, databases and more, by subject.</p><p>Free to read, no account needed.</p></div>
              <span className="go">Open Learn <ArrowRight /></span>
            </Link></li>
            <li><Link href="/interview">
              <h3>Interview path</h3>
              <div><p>Your language, then DSA, LLD, system design, databases, networking, OS and concurrency.</p><p>Progress stays in your browser.</p></div>
              <span className="go">Start the path <ArrowRight /></span>
            </Link></li>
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
            <li><Link href="/feedback">
              <h3>See what others asked for</h3>
              <div><p>Every suggestion and bug report, open and done, in one list.</p><p>Read from public GitHub issues.</p></div>
              <span className="go">All feedback <ArrowRight /></span>
            </Link></li>
          </ul>
          <div className="support">
            <span className="support-cup" aria-hidden="true"><CoffeeCup size={44} /></span>
            <div>
              <h3>Keep the tools free</h3>
              <p>No ads, no accounts, no tracking. If a tool saved you some time, a coffee keeps it that way.</p>
            </div>
            <a className="coffee" href={COFFEE_URL} target="_blank" rel="noopener noreferrer"><CoffeeCup size={17} /><span>Buy me a coffee</span></a>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
