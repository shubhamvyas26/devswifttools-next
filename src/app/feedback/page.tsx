import type { Metadata } from "next";
import { Footer } from "@/components/common/Footer";
import { ArrowUpRight } from "@/components/common/SiteIcons";
import { ISSUES_URL } from "@/data/site-tools";

export const metadata: Metadata = {
  title: "Feedback and tool suggestions",
  description: "Suggest a tool, report a bug, and see what others have asked for. Feedback lives in public GitHub issues.",
  alternates: { canonical: "https://devswifttools.com/feedback" },
};

// Fetched on the server and cached for 10 minutes: visitors' browsers never contact GitHub just by opening this page.
export const revalidate = 600;

const REPO = "shubhamvyas26/ devswifttools";
type Issue = { number: number; title: string; html_url: string; state: "open" | "closed"; comments: number; created_at: string; labels: { name: string }[]; pull_request?: unknown };

async function issues(): Promise<Issue[] | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=50&sort=created&direction=desc`, {
      headers: { Accept: "application/vnd.github+json", ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
      next: { revalidate: 600 },
    });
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
