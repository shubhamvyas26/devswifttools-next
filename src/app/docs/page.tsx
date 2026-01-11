import type { Metadata } from 'next';
import { Terminal, Shield, Zap, Lock, MessageSquare, Users, TrendingUp, ChevronRight } from 'lucide-react';
import {  TOOL_CATEGORIES, getToolsByCategory } from '@/data/tools.registry';
import { ToolDocSection } from '@/components/docs/ToolDocSection';
import { DocsSidebar } from '@/components/docs/DocsSidebar';
import { Footer } from '@/components/common/Footer';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Documentation - DevSwiftTools | Complete Developer Tools Guide',
  description:
    'Complete documentation for all DevSwiftTools. Learn how to use JSON formatters, XML formatters, converters, generators, and security tools. Comprehensive guides with examples and best practices.',
  keywords: [
    'devswifttools documentation',
    'developer tools guide',
    'json formatter guide',
    'xml formatter tutorial',
    'tool documentation',
    'how to use json formatter',
    'api tools tutorial',
    'developer tools help',
  ],
  authors: [{ name: 'DevSwiftTools' }],
  creator: 'DevSwiftTools',
  alternates: {
    canonical: 'https://devswifttools.com/docs',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://devswifttools.com/docs',
    siteName: 'DevSwiftTools',
    title: 'Documentation - DevSwiftTools',
    description:
      'Complete documentation for all DevSwiftTools. Learn how to use formatters, converters, generators, and security tools with comprehensive guides.',
    images: [
      {
        url: 'https://devswifttools.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'DevSwiftTools Documentation',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Documentation - DevSwiftTools',
    description:
      'Complete documentation for all DevSwiftTools. Learn how to use formatters, converters, and generators with comprehensive guides.',
    images: ['https://devswifttools.com/twitter-image.png'],
    creator: '@devswifttools',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function DocsPage() {
  const toolsByCategory = getToolsByCategory();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300">
      {/* Hero Section */}
      {/* <section className="border-b border-slate-200/60 dark:border-white/15 bg-linear-to-br from-indigo-50 via-white to-purple-50 dark:from-gray-900 dark:via-[#030712] dark:to-indigo-950/20">
        <div className="max-w-360 mx-auto px-6 py-16">
          <div className="max-w-3xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-indigo-600 dark:bg-indigo-500 rounded-xl">
                <BookOpen size={28} className="text-white" />
              </div>
              <h1 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-gray-100">
                Documentation
              </h1>
            </div>
            <p className="text-xl text-gray-600 dark:text-gray-300 leading-relaxed">
              Complete guides and references for all DevSwiftTools. Learn how to use every feature
              with detailed examples and best practices.
            </p>
          </div>
        </div>
      </section> */}
      {/*         <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>
 */}

      {/* Main Content */}
      <div className=" mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-12">
          {/* Sidebar - Table of Contents */}
          <div className="hidden lg:block">
            <DocsSidebar />
          </div>

          {/* Main Documentation Content */}
          <main className="min-w-0 py-8">
            {/* Introduction */}
            <section
              id="introduction"
              className="space-y-8 pb-12 mb-12 border-b border-slate-200/60 dark:border-white/15"
            >
              <div className="space-y-4">
                <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100">
                  What is DevSwiftTools?
                </h2>
                <p className="text-lg leading-relaxed text-gray-700 dark:text-gray-300">
                  DevSwiftTools is a comprehensive suite of developer productivity tools designed to
                  streamline your workflow. Every tool runs entirely in your browser with zero
                  server-side processing, ensuring complete privacy and lightning-fast performance.
                </p>
              </div>

              {/* Core Philosophy */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 rounded-xl space-y-3">
                  <div className="p-2.5 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg w-fit">
                    <Shield size={24} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">
                    Privacy First
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    All processing happens locally in your browser. Your data never leaves your
                    device, and we never see, store, or transmit your information.
                  </p>
                </div>

                <div className="p-6 bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 rounded-xl space-y-3">
                  <div className="p-2.5 bg-green-100 dark:bg-green-900/30 rounded-lg w-fit">
                    <Zap size={24} className="text-green-600 dark:text-green-400" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">
                    Blazing Fast
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    Client-side processing means instant results with zero network latency. No
                    waiting for server responses or upload times.
                  </p>
                </div>

                <div className="p-6 bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 rounded-xl space-y-3">
                  <div className="p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-lg w-fit">
                    <Terminal size={24} className="text-purple-600 dark:text-purple-400" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">
                    Developer First
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    Built by developers, for developers. Clean interfaces, keyboard shortcuts, and
                    powerful features designed for productivity.
                  </p>
                </div>

                <div className="p-6 bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 rounded-xl space-y-3">
                  <div className="p-2.5 bg-orange-100 dark:bg-orange-900/30 rounded-lg w-fit">
                    <Lock size={24} className="text-orange-600 dark:text-orange-400" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">
                    100% Free
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    All tools are completely free with no limitations, no accounts, and no hidden
                    costs. Forever.
                  </p>
                </div>
              </div>

              {/* How to Use */}
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                  How to Use This Documentation
                </h3>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  This documentation is organized by tool category. Each tool section includes:
                </p>
                <ul className="space-y-2 ml-6">
                  <li className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                    <span>
                      <strong>Description:</strong> What the tool does and why you'd use it
                    </span>
                  </li>
                  <li className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                    <span>
                      <strong>Features:</strong> Complete list of capabilities
                    </span>
                  </li>
                  <li className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                    <span>
                      <strong>Use Cases:</strong> Real-world scenarios and applications
                    </span>
                  </li>
                  <li className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                    <span>
                      <strong>Options:</strong> Configuration and customization settings
                    </span>
                  </li>
                  <li className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                    <span>
                      <strong>Examples:</strong> Input/output examples with explanations
                    </span>
                  </li>
                </ul>
              </div>
            </section>

            {/* Tool Categories */}
            {Object.entries(TOOL_CATEGORIES).map(([categoryId, category]) => {
              const tools = toolsByCategory[categoryId as keyof typeof toolsByCategory];
              if (!tools || tools.length === 0) return null;

              return (
                <div key={categoryId} className="space-y-12 mb-16">
                  {/* Category Header */}
                  <div
                    id={`category-${categoryId}`}
                    className="space-y-3 scroll-mt-20"
                  >
                    <h2 className="text-4xl font-black text-slate-900 dark:text-gray-100">
                      {category.title}
                    </h2>
                    <p className="text-lg text-gray-600 dark:text-gray-400">
                      {category.description}
                    </p>
                  </div>

                  {/* Tools in this category */}
                  <div className="space-y-16">
                    {tools.map((tool) => (
                      <ToolDocSection key={tool.id} tool={tool} />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* INTERVIEW PREP SECTION */}
            <section className="mt-16 mb-16">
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
                  Beyond developer tools, we've built a comprehensive interview prep platform.
                  Practice real interview questions from top tech companies, share your experiences,
                  get answers from the community, and ace your next interview with confidence.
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
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <Link
                    href="/interview"
                    className="inline-flex items-center px-8 py-3.5 bg-white text-indigo-600 rounded-full font-bold text-sm shadow-lg hover:shadow-xl hover:bg-slate-50 transition-all group"
                  >
                    <Terminal className="size-5 mr-3" />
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

            {/* Getting Help */}
            <section className="mt-16 p-8 bg-linear-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/20 dark:to-purple-950/20 border border-indigo-200/60 dark:border-indigo-900/30 rounded-2xl">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-gray-100 mb-4">
                Need More Help?
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-6">
                Can't find what you're looking for? We're here to help!
              </p>
              <div className="flex flex-wrap gap-4">
                <a
                  href="mailto:devswifttools@gmail.com"
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
                >
                  Contact Support
                </a>
                <a
                  href="https://github.com/shubhamvyas26/devswifttools/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100 font-semibold rounded-lg border border-gray-300 dark:border-gray-600 transition-colors"
                >
                  GitHub Issues
                </a>
              </div>
            </section>
          </main>
        </div>
      </div>
      <Footer></Footer>
    </div>
  );
}
