import { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/seo/metadata";
import Link from '@/components/common/Link';
import { Footer } from "@/components/common/Footer";
import { PageHead, PageFrame } from "@/components/common/PageHead";
export const metadata: Metadata = {
  title: "Privacy Policy - DevSwiftTools",
  description:
    "DevSwiftTools privacy policy. Learn how we protect your data with client-side processing. We do not collect, store, or transmit your data.",
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: `${SITE_CONFIG.url}/privacy`,
  },
};

const SECTIONS: [string, string][] = [
  ["section-1", "1. Information we do not collect"],
  ["section-2", "2. How our tools work"],
  ["section-3", "3. Local storage"],
  ["section-4", "4. Analytics and tracking"],
  ["section-5", "5. Cookies"],
  ["section-6", "6. Third-party services"],
  ["section-7", "7. Data security"],
  ["section-8", "8. Your rights"],
  ["section-9", "9. Children's privacy"],
  ["section-10", "10. Changes to this policy"],
  ["section-11", "11. Contact us"],
];

export default function PrivacyPage() {
  const h = (id: string) => SECTIONS.find(([k]) => k === id)![1];
  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          title="Privacy policy"
          claim="This policy explains our commitment to privacy through 100% client-side data processing."
          actions={<Link className="btn btn-quiet" href="/terms">Terms of service</Link>}
        />
        <p className="meta-line" style={{ marginTop: 18 }}><span>Last updated December 2024</span></p>

        <div className="read">
          <nav className="side" aria-label="Sections">
            <h4>On this page</h4>
            {SECTIONS.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}
          </nav>
          <article className="prose">
            <p className="lede">
              <b>In short:</b> we don&apos;t collect, store, or transmit your data. Everything happens entirely in your browser.
            </p>

            <section id="section-1">
              <h2>{h("section-1")}</h2>
              <p>DevSwiftTools operates with a zero-data-collection policy for input data. We do NOT collect, store, or transmit:</p>
              <ul>
                <li>Any data you input into our tools (JSON, XML, YAML, etc.)</li>
                <li>Files you upload or paste</li>
                <li>Code or configurations you format</li>
                <li>Personal information of any kind</li>
              </ul>
              <p>Your data never leaves your machine.</p>
            </section>

            <section id="section-2">
              <h2>{h("section-2")}</h2>
              <p>All tools function using client-side JavaScript. This architecture ensures:</p>
              <ul>
                <li>Data processing happens locally in your web browser.</li>
                <li>No data is sent to external servers.</li>
                <li>Your data remains on your device at all times.</li>
                <li>Tools continue to work offline once loaded.</li>
              </ul>
              <p>Fast performance meets guaranteed privacy.</p>
            </section>

            <section id="section-3">
              <h2>{h("section-3")}</h2>
              <p>We use browser <code>localStorage</code> to save functional preferences, such as:</p>
              <ul>
                <li>Theme preference (light/dark mode)</li>
                <li>Tool settings and configurations</li>
                <li>Recent items (optional feature)</li>
              </ul>
              <p>This data is <strong>only in your browser</strong>. You can clear it anytime via browser settings.</p>
            </section>

            <section id="section-4">
              <h2>{h("section-4")}</h2>
              <p>We use privacy-friendly analytics to understand usage patterns (e.g., page views, visit counts).</p>
              <p>We explicitly DO NOT track:</p>
              <ul>
                <li>Individual users across sessions</li>
                <li>Personal information</li>
                <li>Specific actions within tools (content)</li>
              </ul>
              <p>Analytics are GDPR-compliant and do not use cookies for tracking.</p>
            </section>

            <section id="section-5">
              <h2>{h("section-5")}</h2>
              <p>DevSwiftTools uses minimal cookies only for essential functionality (like theme preference) and privacy-friendly analytics.</p>
              <p>We DO NOT use cookies for advertising or cross-site tracking.</p>
            </section>

            <section id="section-6">
              <h2>{h("section-6")}</h2>
              <p>We use standard services for website operation (Hosting, CDN, optional Analytics).</p>
              <p>These services <em>cannot</em> access your input data because it never leaves your browser.</p>
            </section>

            <section id="section-7">
              <h2>{h("section-7")}</h2>
              <p>Since we don&apos;t collect or store your data, the risk of a data breach involving user content is eliminated.</p>
              <ul>
                <li><strong>Client-side architecture:</strong> No backend to hack.</li>
                <li><strong>HTTPS encryption:</strong> Secure connection to our website.</li>
                <li><strong>No databases:</strong> No user data stored anywhere.</li>
              </ul>
            </section>

            <section id="section-8">
              <h2>{h("section-8")}</h2>
              <p>Due to our architecture, your rights are simple:</p>
              <ul>
                <li><strong>Access/Delete data:</strong> This is achieved by clearing your browser&apos;s local storage.</li>
                <li><strong>Opt-out:</strong> Use browser privacy settings/ad blockers for analytics.</li>
              </ul>
            </section>

            <section id="section-9">
              <h2>{h("section-9")}</h2>
              <p>DevSwiftTools does not knowingly collect information from children under 13.</p>
              <p>Our services are designed for professional developers and are not targeted at children.</p>
            </section>

            <section id="section-10">
              <h2>{h("section-10")}</h2>
              <p>We may update this policy periodically. The &quot;Last updated&quot; date at the top will always reflect the most recent version.</p>
              <p>Material changes will be communicated via a notice on our website.</p>
            </section>

            <section id="section-11">
              <h2>{h("section-11")}</h2>
              <p>If you have questions about this privacy policy, write to <a href="mailto:devswifttools@gmail.com">devswifttools@gmail.com</a>.</p>
            </section>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
