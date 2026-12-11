import Link from '@/components/common/Link';
import { BrandMark, ArrowUpRight } from "./SiteIcons";
import { SECTIONS, TOOL_GROUPS, SITE_TOOLS, ISSUES_URL, COFFEE_URL, CONTACT, listed } from "@/data/site-tools";

// Real counts, set in mono like everything the site measures: the footer doubles as a map of the catalogue.
const COUNT = Object.fromEntries(SECTIONS.map((s) => [s.id, TOOL_GROUPS.filter((g) => g.section === s.id).reduce((n, g) => n + listed(g).length, 0)]));

/** Site footer: the catalogue by section, reading and project links, and a status strip like a tool panel's. */
export const Footer = () => (
  <div className="dst dst-contents">
    <footer className="ft">
      <div className="wrap">
        <div className="ft-main">
          <div className="ft-about">
            <Link className="brand" href="/" aria-label="DevSwiftTools home"><BrandMark size={24} /><span className="wordmark">devswift<span>tools</span></span></Link>
            <p>Free tools for developers and everyday files. Paste text or drop a file; it is processed in your browser and never uploaded.</p>
            <p className="ft-by">Built and maintained by Shubham Vyas.</p>
          </div>

          <nav className="ft-col ft-tools" aria-labelledby="ft-tools">
            <h2 id="ft-tools">Tools</h2>
            <ul>
              {SECTIONS.map((s) => <li key={s.id}><Link href={`/#sec-${s.id}`}><span>{s.label}</span><small>{COUNT[s.id]}</small></Link></li>)}
            </ul>
          </nav>

          <nav className="ft-col" aria-labelledby="ft-learn">
            <h2 id="ft-learn">Learn</h2>
            <ul>
              <li><Link href="/learn">Courses &amp; lessons</Link></li>
              <li><Link href="/interview">Interview prep</Link></li>
              <li><Link href="/docs">Docs</Link></li>
            </ul>
          </nav>

          <nav className="ft-col" aria-labelledby="ft-project">
            <h2 id="ft-project">Project</h2>
            <ul>
              <li><Link href="/about">About</Link></li>
              <li><Link href="/feedback">Suggest a tool</Link></li>
              <li><Link href="/quiz">Quiz</Link></li>
              <li><Link href="/arcade">Arcade</Link></li>
              <li><Link href="/contribute">Contribute</Link></li>
              <li><a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">Report a bug <ArrowUpRight /><span className="sr-only"> (opens GitHub)</span></a></li>
              <li><a href={COFFEE_URL} target="_blank" rel="noopener noreferrer">Buy me a coffee <ArrowUpRight /><span className="sr-only"> (opens in a new tab)</span></a></li>
              <li><Link href="/settings">Settings</Link></li>
            </ul>
          </nav>

          <nav className="ft-col" aria-labelledby="ft-contact">
            <h2 id="ft-contact">Contact</h2>
            <ul>
              <li><a href={`mailto:${CONTACT.email}`} >{CONTACT.email.replace(/@.*/, "")}@<wbr />{CONTACT.email.replace(/.*@/, "")}</a></li>
              {CONTACT.profiles.map(([name, url]) => (
                <li key={name}><a href={url} target="_blank" rel="me noopener noreferrer">{name} <ArrowUpRight /><span className="sr-only"> (opens in a new tab)</span></a></li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="ft-strip">
          <span>© 2025 Shubham Vyas</span>
          <span className="ft-n">{SITE_TOOLS.length} tools · processed in your browser</span>
          <span className="ft-legal">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <a href="#" className="ft-top">Back to top</a>
          </span>
        </div>
      </div>
    </footer>
  </div>
);
