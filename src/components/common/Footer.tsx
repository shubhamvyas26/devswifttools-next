import Link from "next/link";
import { BrandMark } from "./SiteIcons";

/** Site footer from the impeccable redesign. */
export const Footer = () => (
  <div className="dst dst-contents">
    <footer>
      <div className="wrap">
        <div className="about">
          <Link className="brand" href="/" aria-label="DevSwiftTools home"><BrandMark size={24} /><span className="wordmark">devswift<span>tools</span></span></Link>
          <p>Free developer tools that run entirely in your browser. Built and maintained by Shubham Vyas.</p>
        </div>
        <div><h4>Tools</h4><ul><li><Link href="/#formatters">Formatters</Link></li><li><Link href="/#converters">Converters</Link></li><li><Link href="/#data">Data &amp; security</Link></li><li><Link href="/#development">Development</Link></li></ul></div>
        <div><h4>Read</h4><ul><li><Link href="/interview">Interview prep</Link></li><li><Link href="/interview#downloads">Free downloads</Link></li></ul></div>
        <div><h4>Project</h4><ul><li><Link href="/docs">Docs</Link></li><li><Link href="/feedback">Feedback &amp; suggestions</Link></li><li><a href="https://buymeacoffee.com/shubhamvyas26" target="_blank" rel="noopener noreferrer">Buy me a coffee</a></li></ul></div>
      </div>
    </footer>
  </div>
);
