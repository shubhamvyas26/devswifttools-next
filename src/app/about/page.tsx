import { Metadata } from "next";
import { SITE_CONFIG } from "@/lib/seo/metadata";
import {
  Shield,
  Zap,
  Users,
  Lock,
  Code,
  Mail,
  ChevronRight,
  CloudOff,
  Dumbbell,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Compass,
  MessageSquare,
  Music,
  Terminal,
} from "lucide-react";
import { Footer } from "@/components/common/Footer";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Us - DevSwiftTools | Privacy-First Developer Utilities",
  description:
    "Learn about DevSwiftTools mission to provide free, privacy-first developer utilities. Discover our commitment to security, performance, and developer experience. Built for developers, by developers.",
  keywords: [
    "about devswifttools",
    "developer tools",
    "privacy-first tools",
    "free developer utilities",
    "open source tools",
    "devswifttools team",
    "privacy-first development",
  ],
  authors: [{ name: "DevSwiftTools" }],
  creator: "DevSwiftTools",
  alternates: {
    canonical: `${SITE_CONFIG.url}/about`,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_CONFIG.url}/about`,
    siteName: "DevSwiftTools",
    title: "About DevSwiftTools - Privacy-First Developer Utilities",
    description:
      "Free, privacy-first developer tools built for developers, by developers. Learn about our mission, values, and commitment to your privacy.",
    images: [
      {
        url: `${SITE_CONFIG.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "About DevSwiftTools",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About DevSwiftTools - Privacy-First Developer Utilities",
    description:
      "Free, privacy-first developer tools built for developers, by developers.",
    images: [`${SITE_CONFIG.url}/twitter-image.png`],
    creator: "@devswifttools",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};
/* ---------------- DATA ---------------- */

const CORE_VALUES = [
  {
    icon: Shield,
    // CHANGED: Renamed from 'Zero Trust Architecture' for clarity
    title: "Zero Data Transit",
    desc: "Data is processed entirely within your browser. It never leaves your machine or hits a server, ensuring absolute privacy.",
    gradient: "from-blue-600 to-sky-500",
  },
  {
    icon: Zap,
    title: "Instant Execution",
    desc: "Tools are optimized to run in milliseconds. Validation and formatting are faster than context-switching to your IDE.",
    gradient: "from-orange-600 to-yellow-500",
  },
  {
    icon: Code,
    title: "Workflow Consolidation",
    desc: "A single, reliable toolbox for all your daily data tasks—eliminating the need for dozens of browser bookmarks.",
    gradient: "from-green-600 to-teal-500",
  },
  {
    icon: Users,
    title: "Community Driven",
    desc: "Built by a working developer, the project is open to feedback and constantly shaped by real-world feature requests.",
    gradient: "from-indigo-600 to-purple-500",
  },
];

/* ---------------- COMPONENTS ---------------- */

const ValueCard: React.FC<{
  icon: React.ElementType;
  title: string;
  desc: string;
  gradient: string;
}> = ({ icon: Icon, title, desc, gradient }) => (
  <div className="p-6 bg-white dark:bg-slate-900/40 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-md transition-all hover:shadow-xl hover:border-indigo-500/50 hover:bg-slate-50 dark:hover:bg-slate-800/60">
    <div
      className={`p-3 rounded-xl w-fit mb-4 bg-linear-to-r ${gradient} shadow-md shadow-gray-400/20 dark:shadow-gray-900/40`}
    >
      <Icon className="w-6 h-6 text-white" />
    </div>
    <h3 className="text-xl font-bold mb-2 text-slate-900 dark:text-gray-100">
      {title}
    </h3>
    <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
      {desc}
    </p>
  </div>
);

// Main Component
export default function AboutPage() {
  return (
    <>
      {/* Applying reference's main wrapper styles */}
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden ">
        {/* Grid Background Decor */}
        <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

        <div className="relative z-10 max-w-300 mx-auto px-6 py-24 space-y-32">
          {/* 1. HERO SECTION - Updated gradient styling */}
          <header className="text-center space-y-6 max-w-4xl mx-auto pt-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest mb-4">
              <Sparkles size={12} className="animate-pulse" /> Our Purpose
            </div>
            {/* H1 now uses solid color for the main text and applies the custom gradient only to the span */}
            <h1 className="text-6xl max-md:text-5xl  font-black tracking-tight text-slate-900 dark:text-gray-100 mb-6">
              Productivity Without <br />
              {/* Custom indigo-cyan gradient applied here */}
              <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 to-cyan-500">
                Privacy Tradeoffs.
              </span>
            </h1>

            <p className="max-w-xl mx-auto text-xl text-slate-500 dark:text-slate-400 leading-relaxed">
              DevSwiftTools is a free, consolidated suite of data utilities. We
              exist to give developers the speed they need, enforced by the
              security they demand.
            </p>
          </header>

          {/* 2. WHY DEVTOOLS EXISTS (CORE PROBLEM) - Trust Grid Style */}
          <section className="space-y-16">
            <h2 className="text-4xl font-extrabold text-center text-gray-900 dark:text-gray-100">
              The Problem We Solved
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Card 1: Data Leakage Risk */}
              <div className="flex flex-col p-8 rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 shadow-lg">
                <div className="w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-600 mb-6">
                  <Lock size={22} />
                </div>
                <h3 className="text-xl font-bold mb-2 tracking-tight">
                  Data Leakage Risk
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  Public tools create security liabilities. When dealing with
                  proprietary code or privileged logs, the data **must not**
                  leave your system.
                </p>
              </div>

              {/* Card 2: Air-Gapped Compliance */}
              <div className="flex flex-col p-8 rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 shadow-lg">
                <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 flex items-center justify-center text-yellow-600 mb-6">
                  <CloudOff size={22} />
                </div>
                <h3 className="text-xl font-bold mb-2 tracking-tight">
                  Air-Gapped Compliance
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  Regulated organizations often block external sites. Our tool
                  runs completely offline once loaded, bypassing network
                  restrictions safely.
                </p>
              </div>

              {/* Card 3: Zero-Data Guarantee (The Solution) - Highlighted */}
              <div className="flex flex-col p-8 rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 shadow-xl ">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 mb-6">
                  <ShieldCheck size={22} />
                </div>
                <h3 className="text-xl font-bold mb-2 tracking-tight">
                  100% Client-Side
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  **Zero-Data Processing Guaranteed.** No servers, no external
                  APIs are called during computation. Fast, compliant, and
                  private.
                </p>
              </div>
            </div>
          </section>

          {/* 3. OUR CORE PHILOSOPHY & VALUES - Category Grid Style */}
          <section className="space-y-16">
            <h2 className="text-4xl font-extrabold text-center text-gray-900 dark:text-gray-100">
              Our Core Philosophy
            </h2>
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              {/* Category Info (Sticky style) */}
              <div className="lg:col-span-4 sticky top-12 p-6 h-full rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 shadow-lg">
                <h3 className="text-3xl font-bold tracking-tight mb-4 flex items-center gap-3 text-indigo-600 dark:text-indigo-400">
                  <UserCheck size={24} />
                  Developer Obsession
                </h3>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
                  We are obsessed with reducing friction. In modern development,
                  "tool-switching" is a silent productivity killer. Every
                  utility in our suite is built to solve a specific, real-world
                  developer pain point—turning complex, multi-step tasks into
                  single-click solutions. By eliminating the need to navigate
                  cumbersome UIs, bypass intrusive ads, or worry about data
                  privacy, we allow you to stay in your "flow state" longer.
                  Every millisecond saved in formatting a JSON string or
                  encoding a URL is a millisecond redirected back into your core
                  logic.
                </p>
                <div className="mt-6 flex gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">
                    Stable & Evolving
                  </span>
                </div>
              </div>

              {/* Values Grid (Tool Card Style) */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {CORE_VALUES.map((value) => (
                  <ValueCard key={value.title} {...value} />
                ))}
              </div>
            </div>
          </section>

          <section className="mt-32 relative overflow-hidden rounded-[2.5rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg transition-all duration-500">
            {/* Background Accents */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-500/5 rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2 pointer-events-none" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-0">
              {/* Left Column: The Narrative (7/12) */}
              <div className="lg:col-span-7 p-8 md:p-12 lg:border-r border-slate-100 dark:border-slate-800">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest mb-6">
                  <Terminal size={14} />
                  <span>Behind the Code</span>
                </div>

                <h2 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-6">
                  Built for the{" "}
                  <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-600 to-purple-500">
                    Security-Conscious
                  </span>{" "}
                  Developer.
                </h2>

                <div className="space-y-4 text-slate-600 dark:text-slate-400 leading-relaxed">
                  <p>
                    I’m a Full-Stack Engineer with over{" "}
                    <strong>6 years of experience</strong> building scalable
                    applications. DevSwiftTools was born from a frustration I
                    faced daily: working in a highly restricted corporate
                    environment with critical data that could{" "}
                    <span className="text-slate-900 dark:text-slate-100 font-medium">
                      never leave the local system.
                    </span>
                  </p>
                  <p>
                    When my company blocked standard online formatters, I
                    decided to build a solution that didn't just "work," but one
                    that was architecturally secure. Every tool here is{" "}
                    <strong>100% client-side</strong>—no server calls, no data
                    storage (unless you explicitly configure local browser
                    storage).
                  </p>
                  <p>
                    I’m passionate about automation and helping developers
                    reclaim their most valuable asset: <strong>time.</strong> No
                    more hunting through bookmarks for a dozen different tools.
                  </p>
                </div>
              </div>

              {/* Right Column: Profile & Stats (5/12) */}
              <div className="lg:col-span-5 bg-slate-50/50 dark:bg-slate-900/50 p-8 md:p-12 flex flex-col justify-between">
                <div className="space-y-6">
                  {/* Profile Card */}
                  <div className="p-6 rounded-3xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-12 h-12 rounded-2xl bg-linear-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl">
                        FS
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white">
                          Full-Stack Engineer
                        </h3>
                        <p className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold tracking-wider uppercase">
                          Lead Creator
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Personal Interests - Compact and Classy */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 ml-1">
                      When I'm Offline
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { icon: Compass, label: "Trekking" },
                        { icon: Music, label: "Music" },
                        { icon: Dumbbell, label: "Fitness" },
                        { icon: Zap, label: "Automation" },
                      ].map((item, i) => (
                        <span
                          key={i}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300"
                        >
                          <item.icon size={14} className="text-indigo-500" />
                          {item.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Contact / CTA */}
                <div className="mt-12 space-y-4">
                  <Link
                    href="mailto:devswifttools@gmail.com"
                    className="w-full group flex items-center justify-between p-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white transition-all hover:ring-4 hover:ring-indigo-500/20"
                  >
                    <div className="flex items-center gap-3">
                      <MessageSquare size={18} />
                      <span className="font-bold">Share Feedback</span>
                    </div>
                    <TrendingUp
                      size={18}
                      className="opacity-50 group-hover:translate-x-1 transition-transform"
                    />
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* INTERVIEW PREP SECTION */}
          <section className="mt-32">
            <div className="relative overflow-hidden p-12 rounded-[2.5rem] bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-xl">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-bold uppercase tracking-widest mb-6">
                <MessageSquare size={12} />
                <span>New Feature</span>
              </div>

              {/* Title & Description */}
              <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-6">
                Interview Prep Platform
              </h2>
              <p className="text-white/90 text-lg md:text-xl leading-relaxed max-w-3xl mb-12">
                Practice real interview questions from top tech companies.
                Share your experiences, get answers from the community,
                and ace your next interview with confidence.
              </p>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                <div className="p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                  <MessageSquare className="w-5 h-5 mb-3 text-white/90" />
                  <div className="text-3xl font-bold mb-1">500+</div>
                  <div className="text-white/80 text-sm">Interview Questions</div>
                </div>
                <div className="p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                  <Users className="w-5 h-5 mb-3 text-white/90" />
                  <div className="text-3xl font-bold mb-1">20+</div>
                  <div className="text-white/80 text-sm">Topics Covered</div>
                </div>
                <div className="p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                  <TrendingUp className="w-5 h-5 mb-3 text-white/90" />
                  <div className="text-3xl font-bold mb-1">Free</div>
                  <div className="text-white/80 text-sm">Always Free to Use</div>
                </div>
              </div>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 items-center">
                <Link
                  href="/interview"
                  className="inline-flex items-center px-8 py-3.5 bg-white text-indigo-600 rounded-full font-bold text-sm shadow-lg hover:shadow-xl hover:bg-slate-50 transition-all group"
                >
                  <Compass className="size-5 mr-3" />
                  Explore Interview Prep
                  <ChevronRight
                    size={16}
                    className="ml-2 group-hover:translate-x-1 transition-transform"
                  />
                </Link>
                <Link
                  href="/interview/community/question/new"
                  className="inline-flex items-center px-8 py-3.5 border-2 border-white text-white rounded-full font-bold text-sm hover:bg-white/10 transition-all group"
                >
                  <MessageSquare className="size-5 mr-3" />
                  Share a Question
                  <ChevronRight
                    size={16}
                    className="ml-2 group-hover:translate-x-1 transition-transform"
                  />
                </Link>
              </div>
            </div>
          </section>

          {/* 5. CALL TO ACTION / CONTACT - Matching Primary CTA style */}
          <section className="text-center pt-8">
            <h2 className="text-3xl font-bold mb-4 text-gray-900 dark:text-gray-100">
              Ready to Contribute?
            </h2>
            <p className="text-lg text-slate-500 dark:text-slate-400 mb-8 max-w-xl mx-auto">
              Found a bug, have a feature idea, or just want to collaborate?
              Your feedback drives our development.
            </p>
            <Link
              href="mailto:devswifttools@gmail.com"
              className="inline-flex items-center px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold text-sm shadow-xl shadow-indigo-600/20 transition-all group"
            >
              <Mail className="size-5 mr-3" />
              Get in Touch
              <ChevronRight
                size={16}
                className="ml-2 group-hover:translate-x-1 transition-transform"
              />
            </Link>
          </section>
        </div>

        <Footer />
      </div>
    </>
  );
}
