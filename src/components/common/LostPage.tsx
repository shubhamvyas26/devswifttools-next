import Link from '@/components/common/Link';
import { Footer } from "@/components/common/Footer";
import { ArrowRight } from "@/components/common/SiteIcons";

/** The 404: a small explorer who lost the trail, checking a map that leads nowhere. Pure SVG + CSS; still under reduced motion. */
export function LostPage() {
  return (
    <div className="dst">
      <section className="lost" aria-labelledby="lost-h">
        <div className="wrap">
          <svg className="lost-art" viewBox="0 0 320 260" aria-hidden="true">
            <ellipse className="lost-shadow" cx="160" cy="232" rx="58" ry="8" />
            <g className="lost-steps">
              <ellipse cx="40" cy="236" rx="7" ry="3.5" /><ellipse cx="66" cy="228" rx="7" ry="3.5" />
              <ellipse cx="92" cy="238" rx="7" ry="3.5" /><ellipse cx="250" cy="226" rx="7" ry="3.5" />
              <ellipse cx="278" cy="236" rx="7" ry="3.5" />
            </g>
            <g className="lost-q">
              <text x="214" y="70">?</text><text x="238" y="48">?</text>
            </g>
            <g className="lost-bob">
              <rect className="lost-body" x="104" y="88" width="112" height="128" rx="56" />
              <rect className="lost-face" x="122" y="110" width="76" height="52" rx="16" />
              <g className="lost-eyes">
                <rect x="140" y="126" width="9" height="14" rx="4.5" />
                <rect x="171" y="126" width="9" height="14" rx="4.5" />
              </g>
              <ellipse className="lost-o" cx="160" cy="151" rx="4.5" ry="4" />
              <path className="lost-line" d="M160 88V66" />
              <circle className="lost-tip" cx="160" cy="62" r="6" />
              <g className="lost-map">
                <path className="lost-paper" d="M196 170l30 -8 26 8 30 -8v44l-30 8 -26 -8 -30 8z" />
                <path className="lost-fold" d="M226 162v44M252 170v44" />
                <path className="lost-route" d="M206 196q14 -18 30 -6t32 -16" />
                <text className="lost-x" x="262" y="184">×</text>
              </g>
              <rect className="lost-body" x="128" y="208" width="22" height="14" rx="7" />
              <rect className="lost-body" x="170" y="208" width="22" height="14" rx="7" />
            </g>
          </svg>
          <p className="lost-code">404</p>
          <h1 id="lost-h">This page wandered off the map.</h1>
          <p className="lost-sub">The link may be old, or the address has a typo. Everything that does exist is one search away.</p>
          <div className="cta">
            <Link className="btn btn-primary" href="/">Back to the home page <ArrowRight /></Link>
            <Link className="btn btn-quiet" href="/#tools">Browse all tools</Link>
          </div>
          <p className="lost-hint">Or press <kbd>/</kbd> to search tools, articles and pages.</p>
        </div>
      </section>
      <Footer />
    </div>
  );
}
