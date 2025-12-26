import { Metadata } from 'next';
import { SITE_CONFIG } from '@/lib/seo/metadata';
import {
  CloudOff,
  ShieldCheck,
  Lock,
  Mail,
  ChevronRight,
  Sun,
  Moon,
  Zap,
  Disc,
  XCircle,
  AlertTriangle,
  FileText,
  Settings,
  Globe,
  Users,
} from 'lucide-react';
import { Footer } from '@/components/common/Footer';

export const metadata: Metadata = {
  title: 'Privacy Policy - DevSwiftTools',
  description:
    'DevSwiftTools privacy policy. Learn how we protect your data with client-side processing. We do not collect, store, or transmit your data.',
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: `${SITE_CONFIG.url}/privacy`,
  },
};


/* ---------------- CUSTOM STYLES & CONFIG ---------------- */

// Custom styles for global themes and shared assets (grid, gradients)
const CustomStyles = () => (
  <style>
    {`
      .bg-linear-to-r {
        background-image: linear-gradient(to right, var(--tw-gradient-stops));
      }
      .bg-clip-text {
        -webkit-background-clip: text;
        background-clip: text;
      }
      /* Reference background pattern */
      .bg-grid-pattern {
        background-image: linear-gradient(to right,#80808012 1px,transparent 1px),linear-gradient(to bottom,#80808012 1px,transparent 1px);
        background-size: 32px 32px;
        mask-image: radial-gradient(ellipse 60% 50% at 50% 0%,#000 70%,transparent 100%);
      }
      body {
        font-family: 'Inter', sans-serif;
      }
      /* Defining the specific dark background color from the reference */
      .dark-bg {
        background-color: #020617;
      }
      /* Custom utility for the main policy text block */
      .policy-text {
        @apply text-slate-500 dark:text-slate-400 leading-relaxed text-base;
      }
      .policy-heading {
        @apply text-3xl font-bold tracking-tight mb-4 text-slate-900 dark:text-gray-100;
      }
    `}
  </style>
);

/* ---------------- COMPONENTS ---------------- */

// Custom section component for consistent styling
const PolicySection: React.FC<{
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  id: string;
  accentColor: string;
}> = ({ title, icon: Icon, children, id, accentColor }) => (
  // Removed shadow-xl from the card
  <section id={id} className="space-y-6 p-8 rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
    {/* Simplified section icon and title color to use a consistent accent */}
    <div className={`flex items-center space-x-3 text-${accentColor}-600 dark:text-${accentColor}-400`}>
      <Icon className="size-6" />
      <h2 className="text-2xl font-extrabold">{title}</h2>
    </div>
    <div className="space-y-4">{children}</div>
  </section>
);


// Main Component
export default function PrivacyPage() {
  return (
    <>
      <CustomStyles />
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#030712] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden ">
        
        {/* Grid Background Decor */}
        <div className="absolute inset-0 bg-grid-pattern pointer-events-none" />
        
        <div className="relative z-10 max-w-360 mx-auto px-6 py-24 space-y-16 lg:space-y-24">
          
          {/* HERO SECTION (Policy Header) - Simplified H1 colors */}
          <header className="text-center space-y-6 max-w-4xl mx-auto pt-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest mb-4">
                <Lock size={12} className="animate-pulse" /> Absolute Security
            </div>
            
            <h1 className="text-5xl lg:text-7xl font-black tracking-tighter mb-6 leading-[1.1] text-slate-900 dark:text-gray-100">
              Data Stays <br /> 
              {/* Simplified H1 color to meet "minimal colors in headers" */}
              <span className="text-indigo-600 dark:text-indigo-400">In Your Browser.</span>
            </h1>

            <p className="max-w-xl mx-auto text-xl text-slate-500 dark:text-slate-400 leading-relaxed">
              This policy explains our commitment to privacy through 100% client-side data processing.
            </p>
             <p className="text-sm text-gray-600 dark:text-gray-400">
                Last Updated: December 2024
            </p>
            
          </header>

          {/* TL;DR BOX - Reduced shadow and simplified background */}
          <div className="p-8 rounded-3xl bg-indigo-50/50 dark:bg-slate-900/60 border border-indigo-200/50 dark:border-indigo-900/50 max-w-4xl mx-auto">
            <div className="flex items-start space-x-4">
              <ShieldCheck className="size-8 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-2xl font-extrabold text-indigo-800 dark:text-indigo-200 mb-2">
                  TL;DR: Our Core Principle
                </h2>
                <p className="text-lg font-semibold text-indigo-700 dark:text-indigo-300">
                  We don't collect, store, or transmit your data. Everything happens entirely in your browser.
                </p>
              </div>
            </div>
          </div>


          {/* POLICY SECTIONS GRID */}
          <div className="max-w-4xl mx-auto space-y-12">

            {/* Section 1 & 2 - Core Functionality (Consistent Indigo Accent) */}
            <div className="grid md:grid-cols-2 gap-6">
                <PolicySection
                  id="section-1"
                  title="1. Information We DO NOT Collect"
                  icon={CloudOff}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    DevSwiftTools operates with a zero-data-collection policy for input data. We do NOT collect, store, or transmit:
                  </p>
                  <ul className="list-disc pl-5 policy-text space-y-1">
                    <li>Any data you input into our tools (JSON, XML, YAML, etc.)</li>
                    <li>Files you upload or paste</li>
                    <li>Code or configurations you format</li>
                    <li>Personal information of any kind</li>
                  </ul>
                  <p className="policy-text font-semibold text-red-600 dark:text-red-400">
                    Your data never leaves your machine.
                  </p>
                </PolicySection>

                <PolicySection
                  id="section-2"
                  title="2. How Our Tools Work"
                  icon={Zap}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    All tools function using client-side JavaScript. This architecture ensures:
                  </p>
                  <ul className="list-disc pl-5 policy-text space-y-1">
                    <li>Data processing happens locally in your web browser.</li>
                    <li>No data is sent to external servers.</li>
                    <li>Your data remains on your device at all times.</li>
                    <li>Tools continue to work offline once loaded.</li>
                  </ul>
                  <p className="policy-text font-semibold text-teal-600 dark:text-teal-400">
                    Fast performance meets guaranteed privacy.
                  </p>
                </PolicySection>
            </div>

            {/* Section 3 & 4 - Local Data Handling (Consistent Indigo Accent) */}
            <div className="grid md:grid-cols-2 gap-6">
                <PolicySection
                  id="section-3"
                  title="3. Local Storage"
                  icon={Settings}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    We use browser <code className="bg-slate-100 dark:bg-slate-800 p-1 rounded">localStorage</code> to save functional preferences, such as:
                  </p>
                  <ul className="list-disc pl-5 policy-text space-y-1">
                    <li>Theme preference (light/dark mode)</li>
                    <li>Tool settings and configurations</li>
                    <li>Recent items (optional feature)</li>
                  </ul>
                  <p className="policy-text">
                    This data is **only in your browser**. You can clear it anytime via browser settings.
                  </p>
                </PolicySection>

                <PolicySection
                  id="section-4"
                  title="4. Analytics & Tracking"
                  icon={Disc}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    We use privacy-friendly analytics to understand usage patterns (e.g., page views, visit counts).
                  </p>
                  <p className="policy-text font-semibold">We explicitly DO NOT track:</p>
                  <ul className="list-disc pl-5 policy-text space-y-1">
                    <li>Individual users across sessions</li>
                    <li>Personal information</li>
                    <li>Specific actions within tools (content)</li>
                  </ul>
                  <p className="policy-text">
                    Analytics are GDPR-compliant and do not use cookies for tracking.
                  </p>
                </PolicySection>
            </div>
            
            {/* Section 7 - Data Security (Full Width Highlight) - Consistent Indigo Accent */}
            <PolicySection
              id="section-7"
              title="7. Data Security"
              icon={Lock}
              accentColor="indigo"
            >
              <p className="policy-text text-lg font-semibold text-indigo-700 dark:text-indigo-300">
                Since we don't collect or store your data, the risk of a data breach involving user content is eliminated.
              </p>
              <ul className="list-disc pl-5 policy-text space-y-1">
                <li>
                  <strong>Client-side architecture:</strong> No backend to hack.
                </li>
                <li>
                  <strong>HTTPS encryption:</strong> Secure connection to our website.
                </li>
                <li>
                  <strong>No databases:</strong> No user data stored anywhere.
                </li>
              </ul>
            </PolicySection>

            {/* Section 5 & 6 & 9 - Details (Consistent Indigo Accent) */}
            <div className="grid md:grid-cols-3 gap-6">
                <PolicySection
                  id="section-5"
                  title="5. Cookies"
                  icon={Globe}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    DevSwiftTools uses minimal cookies only for essential functionality (like theme preference) and privacy-friendly analytics.
                  </p>
                  <p className="policy-text font-semibold">We DO NOT use cookies for advertising or cross-site tracking.</p>
                </PolicySection>
                
                <PolicySection
                  id="section-6"
                  title="6. Third-Party Services"
                  icon={FileText}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    We use standard services for website operation (Hosting, CDN, optional Analytics).
                  </p>
                  <p className="policy-text">
                    These services *cannot* access your input data because it never leaves your browser.
                  </p>
                </PolicySection>

                 <PolicySection
                  id="section-9"
                  title="9. Children's Privacy"
                  icon={Users}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    DevSwiftTools does not knowingly collect information from children under 13.
                  </p>
                  <p className="policy-text">
                    Our services are designed for professional developers and are not targeted at children.
                  </p>
                </PolicySection>
            </div>
            
            {/* Section 8 & 10 - Rights and Changes (Consistent Indigo Accent) */}
             <div className="grid md:grid-cols-2 gap-6">
                 <PolicySection
                  id="section-8"
                  title="8. Your Rights"
                  icon={XCircle}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    Due to our architecture, your rights are simple:
                  </p>
                  <ul className="list-disc pl-5 policy-text space-y-1">
                    <li>
                      <strong>Access/Delete data:</strong> This is achieved by clearing your browser's local storage.
                    </li>
                    <li>
                      <strong>Opt-out:</strong> Use browser privacy settings/ad blockers for analytics.
                    </li>
                  </ul>
                </PolicySection>

                <PolicySection
                  id="section-10"
                  title="10. Changes to This Policy"
                  icon={AlertTriangle}
                  accentColor="indigo" // Consistent color
                >
                  <p className="policy-text">
                    We may update this policy periodically. The "Last Updated" date in the header will always reflect the most recent version.
                  </p>
                  <p className="policy-text font-semibold">
                    Material changes will be communicated via a notice on our website.
                  </p>
                </PolicySection>
            </div>


            {/* Section 11 - Contact Us (CTA Style) */}
            <section className="text-center pt-8">
              <h2 className="text-3xl font-bold mb-4 text-gray-900 dark:text-gray-100">
                11. Contact Us
              </h2>
              <p className="text-lg text-slate-500 dark:text-slate-400 mb-8 max-w-xl mx-auto">
                If you have questions about this privacy policy, please reach out to our dedicated privacy team.
              </p>
              <a
                href="mailto:privacy@devswifttools.com"
                className="inline-flex items-center px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold text-sm shadow-lg shadow-indigo-600/20 transition-all group"
              >
                <Mail className="size-5 mr-3" />
                privacy@devswifttools.com
                <ChevronRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
              </a>
            </section>
          </div>
        </div>

        {/* Footer */}
        <Footer></Footer>
      </div>
    </>
  );
}