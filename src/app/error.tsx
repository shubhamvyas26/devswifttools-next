"use client";

import { useEffect } from "react";
import Link from '@/components/common/Link';
import { Footer } from "@/components/common/Footer";
import { ISSUES_URL } from "@/data/site-tools";

/** A prefilled GitHub issue: the visitor sees exactly what is sent and posts it themselves. */
function issueUrl(error: Error & { digest?: string }) {
  const stack = (error.stack || "").slice(0, 3000); // shortcut: GitHub rejects very long URLs, so the stack is cut at 3000 characters
  const body = [
    "**What I was doing**", "", "<!-- optional: a sentence helps -->", "",
    "**Error**", "```", error.message || "(no message)", "```",
    `- Page: ${location.href}`, `- Reference: ${error.digest || "none"}`,
    `- Time: ${new Date().toISOString()}`, `- Browser: ${navigator.userAgent}`, "",
    "<details><summary>Stack trace</summary>", "", "```", stack || "(none)", "```", "</details>",
  ].join("\n");
  const title = `Error: ${(error.message || "page crashed").slice(0, 80)}`;
  return `${ISSUES_URL}?labels=bug&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

/** Any page that throws lands here: the 404's robot, unplugged, with a way back. Pure SVG + CSS; still under reduced motion. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="dst">
      <section className="lost oops" aria-labelledby="oops-h">
        <div className="wrap">
          <svg className="lost-art" viewBox="0 0 320 260" aria-hidden="true">
            <ellipse className="lost-shadow" cx="150" cy="232" rx="58" ry="8" />
            <path className="oops-cable" d="M200 196c24 6 30 30 54 30" />
            <g className="oops-plug">
              <rect x="252" y="217" width="22" height="16" rx="4" />
              <path d="M274 221h8M274 229h8" />
            </g>
            <g className="oops-socket"><rect x="296" y="210" width="12" height="30" rx="3" /></g>
            <g className="lost-bob">
              <rect className="lost-body" x="94" y="88" width="112" height="128" rx="56" />
              <rect className="lost-face" x="112" y="110" width="76" height="52" rx="16" />
              <path className="oops-eyes" d="M131 127l10 10M141 127l-10 10M159 127l10 10M169 127l-10 10" />
              <path className="lost-line" d="M137 152q13 -7 26 0" />
              <path className="lost-line" d="M150 88V66" />
              <circle className="lost-tip oops-tip" cx="150" cy="62" r="6" />
              <g className="oops-spark"><path d="M162 50l8 -8M164 62h11M160 40l3 -10" /></g>
              <rect className="lost-body" x="118" y="208" width="22" height="14" rx="7" />
              <rect className="lost-body" x="160" y="208" width="22" height="14" rx="7" />
            </g>
          </svg>
          <p className="lost-code">Error</p>
          <h1 id="oops-h">Something broke on this page.</h1>
          <p className="lost-sub">That one is on us, not you. Trying again usually fixes it. If it keeps happening, report it and we will fix it.</p>
          <div className="cta">
            <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
            <a className="btn btn-quiet" href={typeof window === "undefined" ? ISSUES_URL : issueUrl(error)} target="_blank" rel="noopener noreferrer">Report it on GitHub</a>
          </div>
          <p className="lost-hint">
            The report opens a GitHub issue already filled in with the error, the page and your browser. Nothing is sent until you submit it.
            {error.digest ? <> Reference <code>{error.digest}</code>.</> : null} Or go <Link href="/">back to the home page</Link>.
          </p>
          {process.env.NODE_ENV === "development" && (
            <details className="oops-detail">
              <summary>What went wrong (shown in development only)</summary>
              <pre>{error.message || "No message"}</pre>
            </details>
          )}
        </div>
      </section>
      <Footer />
    </div>
  );
}
