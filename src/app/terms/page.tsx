import { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/seo/metadata";
import Link from '@/components/common/Link';
import { Footer } from "@/components/common/Footer";
import { PageHead, PageFrame } from "@/components/common/PageHead";

export const metadata: Metadata = {
  title: "Terms of Service - DevSwiftTools",
  description:
    "Terms of Service for DevSwiftTools. Understand your rights and responsibilities when using our free developer tools.",
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: `${SITE_CONFIG.url}/terms`,
  },
};

const SECTIONS: [string, string][] = [
  ["acceptance", "1. Acceptance of terms"],
  ["service-description", "2. The local-first service"],
  ["use-license", "3. Rights and restrictions"],
  ["data-privacy", "4. Privacy and your data"],
  ["disclaimer-liability", "5. Liability and warranties"],
  ["contact", "6. Questions"],
];

export default function TermsPage() {
  const lastUpdated = "December 2024";
  const h = (id: string) => SECTIONS.find(([k]) => k === id)![1];
  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          title="Terms of service"
          claim="Please read these terms carefully. They outline our commitment to your privacy and your responsibilities as a user of our local-first developer utilities."
          actions={<Link className="btn btn-quiet" href="/privacy">Privacy policy</Link>}
        />
        <p className="meta-line" style={{ marginTop: 18 }}><span>Last updated {lastUpdated}</span></p>

        <div className="read">
          <nav className="side" aria-label="Sections">
            <h4>On this page</h4>
            {SECTIONS.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}
          </nav>
          <article className="prose">
            <p className="lede"><b>In short:</b></p>
            <ul>
              <li>Free for personal and commercial use.</li>
              <li>We never see or store your data.</li>
              <li>No accounts or tracking required.</li>
              <li>Tools provided as-is with best efforts.</li>
            </ul>

            <section id="acceptance">
              <h2>{h("acceptance")}</h2>
              <p>
                By accessing and using DevSwiftTools (&quot;the Service&quot;), you accept and agree to be bound by the terms and provisions of this
                agreement. Our platform is designed to be a safe haven for developers working with sensitive data.
              </p>
            </section>

            <section id="service-description">
              <h2>{h("service-description")}</h2>
              <p>DevSwiftTools provides browser-based utilities (Formatters, Converters, Generators).</p>
              <p>
                <strong>Technical assurance:</strong> All tools operate client-side. We do not transmit your input data to any server. Your browser acts
                as the isolated execution environment.
              </p>
            </section>

            <section id="use-license">
              <h2>{h("use-license")}</h2>
              <h3>You may</h3>
              <ul>
                <li>Use for personal or commercial projects</li>
                <li>Process unlimited sensitive data locally</li>
                <li>Access all tools without an account</li>
              </ul>
              <h3>You may not</h3>
              <ul>
                <li>Reverse engineer the core service logic</li>
                <li>Use the service to distribute malware</li>
                <li>Scrape or automate access via bots</li>
              </ul>
            </section>

            <section id="data-privacy">
              <h2>{h("data-privacy")}</h2>
              <p>
                Your data is your own. Because processing happens in your browser, DevSwiftTools never possesses your input. We are not responsible for
                data you choose to save to your local browser storage.
              </p>
              <p><Link href="/privacy">Read the full privacy policy</Link></p>
            </section>

            <section id="disclaimer-liability">
              <h2>{h("disclaimer-liability")}</h2>
              <p>
                THE SERVICE IS PROVIDED &quot;AS IS&quot;. We strive for 99.9% accuracy in our conversion logic, but users are responsible for verifying
                critical outputs before production deployment.
              </p>
              <p>
                In no event shall DevSwiftTools be liable for any indirect or consequential damages, including loss of profits or business interruption,
                arising from your use of the tools.
              </p>
            </section>

            <section id="contact">
              <h2>{h("contact")}</h2>
              <p>Write to <a href="mailto:devswifttools@gmail.com">devswifttools@gmail.com</a>.</p>
            </section>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
