import type { Metadata } from "next";
import { Footer } from "@/components/common/Footer";
import { ArrowUpRight } from "@/components/common/SiteIcons";
import { ISSUES_URL } from "@/data/site-tools";

export const metadata: Metadata = {
  title: "Feedback and tool suggestions",
  description: "Suggest a tool, report a bug, and see what others have asked for. Feedback lives in public GitHub issues.",
  alternates: { canonical: "https://devswifttools.com/feedback" },
};

// Rendered per request, but Cloudflare's edge caches the GitHub reply for 24 hours: visitors' browsers never contact
// GitHub, and the Worker's read-only page cache can't hold a page that refreshes itself (ISR).
export const dynamic = "force-dynamic";

const REPO = "shubhamvyas26/devswifttools";
type Issue = { number: number; title: string; html_url: string; state: "open" | "closed"; comments: number; created_at: string; labels: { name: string }[]; pull_request?: unknown };

async function issues(): Promise<Issue[] | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=50&sort=created&direction=desc`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "devswifttools", ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
      cache: "no-store",
      cf: { cacheTtl: 86400, cacheEverything: true },
    } as RequestInit);
    if (!res.ok) return null;
    const all = (await res.json()) as Issue[];
    return Array.isArray(all) ? all.filter((i) => !i.pull_request) : null;
  } catch {
    return null;
  }
}

const KIND: Record<string, string> = { "tool-suggestion": "Suggestion", bug: "Bug", enhancement: "Improvement" };
const kindOf = (i: Issue) => i.labels.map((l) => KIND[l.name]).find(Boolean) ?? "Feedback";
const when = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

/** The site's terminal mascot with a fresh idea. Decorative only; CSS animates it and reduced motion stills it. */
function IdeaBuddy() {
  return (
    <div className="fb-bot" aria-hidden="true">
      <span className="fb-bot-say">Got an idea? I&apos;m listening.</span>
      <svg width="132" height="132" viewBox="0 0 120 120">
        <ellipse className="fb-bot-shadow" cx="60" cy="114" rx="26" ry="4" fill="var(--ink)" opacity=".12" />
        <g className="fb-bot-idea">
          <g stroke="#f5c451" strokeWidth="2.4" strokeLinecap="round" className="fb-bot-rays"><path d="M96 6v5M110 14l-4 3M82 14l4 3M114 28h-5M78 28h5" /></g>
          <circle cx="96" cy="27" r="9" fill="#f5c451" />
          <rect x="91.5" y="35" width="9" height="6" rx="2" fill="var(--mute)" />
        </g>
        <g className="fb-bot-body">
          <rect x="44" y="96" width="10" height="13" rx="5" fill="var(--acc)" />
          <rect x="66" y="96" width="10" height="13" rx="5" fill="var(--acc)" />
          <path d="M22 74 Q12 80 14 90" stroke="var(--acc)" strokeWidth="6" strokeLinecap="round" fill="none" />
          <g className="fb-bot-arm"><path d="M98 70 Q108 60 106 48" stroke="var(--acc)" strokeWidth="6" strokeLinecap="round" fill="none" /></g>
          <rect x="22" y="40" width="76" height="60" rx="14" fill="var(--raise-2)" stroke="var(--acc)" strokeWidth="2.5" />
          <path d="M23.5 54h73" stroke="var(--acc)" strokeWidth="1.5" opacity=".5" />
          <circle cx="33" cy="47.5" r="2.3" fill="var(--acc)" /><circle cx="41" cy="47.5" r="2.3" fill="var(--mute)" /><circle cx="49" cy="47.5" r="2.3" fill="#6fe3b0" />
          <g className="fb-bot-eyes" fill="var(--ink)"><rect x="42" y="62" width="8" height="12" rx="4" /><rect x="70" y="62" width="8" height="12" rx="4" /></g>
          <circle cx="38" cy="79" r="4" fill="var(--acc)" opacity=".35" /><circle cx="82" cy="79" r="4" fill="var(--acc)" opacity=".35" />
          <path d="M52 80l5 4-5 4" stroke="#6fe3b0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect className="fb-bot-cursor" x="60" y="87" width="9" height="2.6" rx="1" fill="#6fe3b0" />
        </g>
      </svg>
    </div>
  );
}

function Block({ label, items }: { label: string; items: Issue[] }) {
  if (!items.length) return null;
  return (
    <div className="fb-block">
      <h2>{label} <small>{items.length}</small></h2>
      <ul className="fb-list">
        {items.map((i) => (
          <li key={i.number}>
            <a href={i.html_url} target="_blank" rel="noopener noreferrer">
              <span className="fb-kind" data-kind={kindOf(i)}>{kindOf(i)}</span>
              <b>{i.title}</b>
              <small>#{i.number} · {when(i.created_at)}{i.comments ? ` · ${i.comments} comment${i.comments === 1 ? "" : "s"}` : ""}</small>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function FeedbackPage() {
  const list = await issues();
  return (
    <div className="dst">
      <section className="band fb-page" aria-labelledby="fb-h">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h1 className="title" id="fb-h">Tell us what to build next.</h1>
              <p>Suggestions and bug reports are public GitHub issues, so you can see what others asked for and follow along. Nothing is collected on this site.</p>
            </div>
            <IdeaBuddy />
            <div className="cta">
              <a className="btn btn-primary" href={`${ISSUES_URL}?labels=tool-suggestion&title=Tool+suggestion:+`} target="_blank" rel="noopener noreferrer">Suggest a tool <ArrowUpRight /></a>
              <a className="btn btn-quiet" href={`${ISSUES_URL}?labels=bug&title=Bug:+`} target="_blank" rel="noopener noreferrer">Report a bug <ArrowUpRight /></a>
            </div>
          </div>
          {list === null ? (
            <p className="fb-empty">The list couldn&apos;t be loaded from GitHub right now. You can <a href={`https://github.com/${REPO}/issues`} target="_blank" rel="noopener noreferrer">read it on GitHub</a>.</p>
          ) : !list.length ? (
            <p className="fb-empty">No feedback yet. Be the first to suggest a tool.</p>
          ) : (
            <>
              <Block label="Open" items={list.filter((i) => i.state === "open")} />
              <Block label="Done" items={list.filter((i) => i.state === "closed")} />
            </>
          )}
          <p className="fb-note">Opening an issue needs a GitHub account. Please leave personal data out of public issues.</p>
        </div>
      </section>
      <Footer />
    </div>
  );
}
