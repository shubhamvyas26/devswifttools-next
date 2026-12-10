import { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/seo/metadata";
import { Footer } from "@/components/common/Footer";
import { PageHead, PageFrame } from "@/components/common/PageHead";
import { ISSUES_URL, CONTACT } from "@/data/site-tools";
import Link from '@/components/common/Link';
export const metadata: Metadata = {
  title: "About: Privacy-First Developer Utilities",
  description:
    "Learn about DevSwiftTools mission to provide free, privacy-first developer utilities. Discover our commitment to security, performance, and developer experience. Built for developers, by developers.",
  keywords: [
    "about devswifttools",
    "developer tools",
    "privacy-first tools",
    "free developer utilities",
    "devswifttools team",
    "privacy-first development",
  ],
  authors: [{ name: "DevSwiftTools" }],
  creator: "DevSwiftTools",
  alternates: {
    canonical: `${SITE_CONFIG.url}/about`,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_CONFIG.url}/about`,
    siteName: "DevSwiftTools",
    title: "About DevSwiftTools - Privacy-First Developer Utilities",
    description:
      "Free, privacy-first developer tools built for developers, by developers. Learn about our mission, values, and commitment to your privacy.",
    images: [
      {
        url: `${SITE_CONFIG.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "About DevSwiftTools",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About DevSwiftTools - Privacy-First Developer Utilities",
    description:
      "Free, privacy-first developer tools built for developers, by developers.",
    images: [`${SITE_CONFIG.url}/twitter-image.png`],
    creator: "@devswifttools",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};
const CORE_VALUES = [
  { title: "Zero data transit", desc: "Data is processed entirely within your browser. It never leaves your machine or hits a server." },
  { title: "Instant execution", desc: "Tools are optimized to run in milliseconds. Validation and formatting are faster than context-switching to your IDE." },
  { title: "Workflow consolidation", desc: "A single, reliable toolbox for all your daily data tasks, without dozens of browser bookmarks." },
  { title: "Community driven", desc: "Built by a working developer, the project is open to feedback and constantly shaped by real-world feature requests." },
];

export default function AboutPage() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          title="About"
          claim="DevSwiftTools is a free, consolidated suite of data utilities: the speed developers need, without sending their data anywhere."
          actions={<Link className="btn btn-primary" href="/#tools">Open the tools</Link>}
        />

        <div className="read solo">
          <article className="prose">
            <h2 style={{ marginTop: 0 }}>The problem</h2>
            <ul className="rows">
              <li><b>Data leakage</b><span>Public tools create security liabilities. With proprietary code or privileged logs, the data <strong>must not</strong> leave your system.</span></li>
              <li><b>Locked-down networks</b><span>Regulated organizations often block external sites. These tools run offline once loaded.</span></li>
              <li><b>Client-side only</b><span>No servers and no external APIs are called while your input is processed.</span></li>
            </ul>

            <h2>How we build</h2>
            <p>
              We are obsessed with reducing friction. In modern development, &quot;tool-switching&quot; is a silent productivity killer. Every utility
              here is built to solve a specific, real-world developer pain point, turning multi-step tasks into single-click ones. Without cumbersome
              UIs, intrusive ads, or worry about data privacy, you stay in your flow state longer. Every millisecond saved formatting a JSON string or
              encoding a URL goes back into your core logic.
            </p>
            <ul className="rows">
              {CORE_VALUES.map((v) => <li key={v.title}><b>{v.title}</b><span>{v.desc}</span></li>)}
            </ul>

            <h2>Who builds it</h2>
            <p>
              I&apos;m a full-stack engineer with over <strong>6 years of experience</strong> building scalable applications. DevSwiftTools was born
              from a frustration I faced daily: working in a highly restricted corporate environment with critical data that could never leave the
              local system.
            </p>
            <p>
              When my company blocked standard online formatters, I decided to build a solution that didn&apos;t just work, but was architecturally
              secure. Every tool here is <strong>100% client-side</strong>: no server calls, and no data storage unless you choose local browser storage.
            </p>
            <p>
              I&apos;m passionate about automation and helping developers reclaim their most valuable asset: <strong>time</strong>. No more hunting
              through bookmarks for a dozen different tools. Offline, it&apos;s trekking, music, fitness, and more automation.
            </p>

            <h2>Get in touch</h2>
            <p>Found a bug, have a feature idea, or want to collaborate? Your feedback drives what gets built next.</p>
            <ul className="rows">
              <li><b>Contribute</b><span><Link href="/contribute">Add quiz questions and schemas</Link></span></li>
              <li><b>Report a bug</b><span><a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">Open a GitHub issue</a></span></li>
              <li><b>Email</b><span><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></span></li>
              {CONTACT.profiles.map(([name, url]) => (
                <li key={name}><b>{name}</b><span><a href={url} target="_blank" rel="me noopener noreferrer">{url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></span></li>
              ))}
            </ul>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
