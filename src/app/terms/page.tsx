import { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/seo/metadata";
import {
  ShieldCheck,
  Scale,
  FileText,
  Lock,
  AlertCircle,
  Mail,
  ChevronRight,
  CheckCircle2,
  Info,
  ExternalLink,
  Zap,
  Gavel,
} from "lucide-react";
import Link from "next/link";
import { Footer } from "@/components/common/Footer";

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

export default function TermsPage() {
  const lastUpdated = "December 2024";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden">
      {/* Background Accents */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <div className="relative max-w-5xl mx-auto px-6 py-20 lg:py-32">
        {/* HEADER SECTION */}
        <header className="w-full text-center flex flex-col items-center mb-20 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold uppercase tracking-[0.2em] border border-indigo-100 dark:border-indigo-800/50">
            Legal Framework
          </div>
          <h1 className="text-5xl md:text-6xl font-black tracking-tight leading-[1.1] text-slate-950 dark:text-white">
            Terms of{" "}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-600 to-purple-600">
              Service.
            </span>
          </h1>
          <p className="text-xl text-slate-500 dark:text-slate-400 font-light max-w-2xl leading-relaxed">
            Please read these terms carefully. They outline our commitment to
            your privacy and your responsibilities as a user of our local-first
            developer utilities.
          </p>
          <div className="flex items-center gap-4 text-sm text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <FileText size={16} /> Updated: {lastUpdated}
            </span>
            <span className="w-1.2 h-1.2 rounded-full bg-slate-300"></span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={16} /> 100% Client-Side Verified
            </span>
          </div>
        </header>

        <div className="grid lg:grid-cols-12 gap-16">
          {/* NAVIGATION / QUICK LINKS (Sticky) */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-32 space-y-4">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-6">
                Contents
              </h4>
              {[
                "Acceptance",
                "The Service",
                "Use License",
                "Liability",
                "Summary",
              ].map((item, i) => (
                <Link
                  href={`#${item.toLowerCase().replace(" ", "-")}`}
                  key={i}
                  className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors w-full text-left group"
                >
                  <ChevronRight
                    size={14}
                    className="text-indigo-500 opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all"
                  />
                  {item}
                </Link>
              ))}
            </div>
          </aside>

          {/* MAIN CONTENT AREA */}
          <main className="lg:col-span-9 space-y-20">
            {/* SECTION 1: ACCEPTANCE */}
            <section className="space-y-6" id="acceptance">
              <div className="flex items-center gap-3 text-indigo-600">
                <Gavel size={24} />
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  1. Acceptance of Terms
                </h2>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-lg font-light">
                By accessing and using DevSwiftTools ("the Service"), you accept
                and agree to be bound by the terms and provisions of this
                agreement. Our platform is designed to be a safe haven for
                developers working with sensitive data.
              </p>
            </section>

            {/* SECTION 2: SERVICE DESCRIPTION */}
            <section className="space-y-6" id="service-description">
              <div className="flex items-center gap-3 text-indigo-600">
                <Zap size={24} />
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  2. The "Local-First" Service
                </h2>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-light">
                DevSwiftTools provides browser-based utilities (Formatters,
                Converters, Generators).
                <span className="block mt-4 p-4 bg-indigo-50 dark:bg-indigo-900/20 border-l-4 border-indigo-500 rounded-r-xl text-indigo-900 dark:text-indigo-200">
                  <strong>Technical Assurance:</strong> All tools operate
                  client-side. We do not transmit your input data to any server.
                  Your browser acts as the isolated execution environment.
                </span>
              </p>
            </section>

            {/* SECTION 3: USE LICENSE */}
            <section className="space-y-8" id="use-license">
              <div className="flex items-center gap-3 text-indigo-600">
                <Scale size={24} />
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  3. Rights & Restrictions
                </h2>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm">
                  <h4 className="font-bold mb-4 flex items-center gap-2 text-emerald-600">
                    <CheckCircle2 size={18} /> You May:
                  </h4>
                  <ul className="space-y-3 text-sm text-slate-500 dark:text-slate-400 font-light">
                    <li>• Use for personal or commercial projects</li>
                    <li>• Process unlimited sensitive data locally</li>
                    <li>• Access all tools without an account</li>
                  </ul>
                </div>
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm">
                  <h4 className="font-bold mb-4 flex items-center gap-2 text-rose-600">
                    <AlertCircle size={18} /> You May NOT:
                  </h4>
                  <ul className="space-y-3 text-sm text-slate-500 dark:text-slate-400 font-light">
                    <li>• Reverse engineer the core service logic</li>
                    <li>• Use the service to distribute malware</li>
                    <li>• Scrape or automate access via bots</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* SECTION 4: DATA PRIVACY */}
            <section
              id="data-privacy"
              className="p-8 rounded-4xl bg-slate-900 dark:bg-indigo-600 text-white relative overflow-hidden shadow-2xl"
            >
              <div className="absolute top-0 right-0 p-6 opacity-10">
                <Lock size={120} />
              </div>
              <div className="relative z-10 space-y-4">
                <h2 className="text-2xl font-bold">
                  Privacy & Data Sovereignty
                </h2>
                <p className="text-indigo-100/80 leading-relaxed font-light">
                  Your data is your own. Because processing happens in your
                  browser, DevSwiftTools never possesses your input. We are not
                  responsible for data you choose to save to your local browser
                  storage.
                </p>
                <Link
                  href="/privacy"
                  className="flex items-center max-w-50 text-center gap-2 text-sm font-bold bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition-colors border border-white/20"
                >
                  View Full Privacy Policy <ExternalLink size={14} />
                </Link>
              </div>
            </section>

            {/* SECTION 5: DISCLAIMER & LIABILITY */}
            <section className="space-y-6" id="disclaimer-&-liability">
              <div className="flex items-center gap-3 text-indigo-600">
                <Info size={24} />
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Liability & Warranties
                </h2>
              </div>
              <div className="space-y-4 text-slate-600 dark:text-slate-400 font-light leading-relaxed">
                <p>
                  THE SERVICE IS PROVIDED "AS IS". We strive for 99.9% accuracy
                  in our conversion logic, but users are responsible for
                  verifying critical outputs before production deployment.
                </p>
                <p>
                  In no event shall DevSwiftTools be liable for any indirect or
                  consequential damages, including loss of profits or business
                  interruption, arising from your use of the tools.
                </p>
              </div>
            </section>

            {/* SECTION 6: CONTACT */}
            <section
              id="contact"
              className="pt-12 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-8"
            >
              <div className="space-y-2">
                <h4 className="font-bold">Questions?</h4>
                <p className="text-sm text-slate-400">
                  Our legal team is available for inquiries.
                </p>
              </div>
              <a
                href="mailto:devswifttools@gmail.com"
                className="flex items-center gap-3 px-6 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white rounded-xl transition-all font-bold text-sm group"
              >
                <Mail
                  size={18}
                  className="text-indigo-600 group-hover:text-white"
                />
                devswifttools@gmail.com
              </a>
            </section>

            {/* THE SUMMARY BOX (Simplified) */}
            <div className="p-10 rounded-[2.5rem] bg-indigo-600/5 dark:bg-indigo-600/10 border border-indigo-100 dark:border-indigo-500/20">
              <h3 className="text-xl font-bold text-indigo-700 dark:text-indigo-400 mb-6 flex items-center gap-2">
                <Zap size={20} /> The "Too Long; Didn't Read"
              </h3>
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  "Free for personal & commercial use.",
                  "We never see or store your data.",
                  "No accounts or tracking required.",
                  "Tools provided 'as-is' with best efforts.",
                ].map((text, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 text-sm text-slate-600 dark:text-slate-300"
                  >
                    <CheckCircle2
                      size={16}
                      className="text-indigo-500 mt-0.5 shrink-0"
                    />
                    {text}
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>

        {/* FOOTER MINI */}
      </div>
      <Footer />
    </div>
  );
}
