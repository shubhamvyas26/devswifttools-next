import Link from 'next/link';
import {
  FlaskConical,
  Terminal,
  ChevronRight,
  ShieldCheck,
  Lock,
  CloudOff,
  Key,
  Database,
  Code2,
  FileText,
  Braces,
  Hash,
  Type,
  ArrowUpRight,
  Sparkles,
  Zap,
  MessageSquare,
  Users,
  TrendingUp,
} from 'lucide-react';
import { Footer } from '@/components/common/Footer';

/* ---------------- SEO (STATIC) ---------------- */
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'DevSwiftTools – Free Online Developer Tools | JSON Formatter, Converters & Generators',
  description:
    'Free privacy-first developer tools: JSON/XML/YAML formatters, Base64 encoder, diff checker, UUID generator, password generator, and more. 100% client-side processing, no data collection.',
  keywords: [
    'devswifttools',
    'developer tools',
    'json formatter',
    'json formatter online',
    'xml formatter',
    'yaml formatter',
    'diff checker',
    'data generator',
    'uuid generator',
    'password generator',
    'base64 encoder',
    'privacy-first tools',
    'free developer tools',
    'online developer tools',
  ],
  authors: [{ name: 'DevSwiftTools' }],
  creator: 'DevSwiftTools',
  publisher: 'DevSwiftTools',
  alternates: {
    canonical: 'https://devswifttools.com',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://devswifttools.com',
    siteName: 'DevSwiftTools',
    title: 'DevSwiftTools – Free Online Developer Tools',
    description:
      'Free privacy-first developer tools: JSON/XML/YAML formatters, Base64 encoder, diff checker, UUID generator, and more. 100% client-side processing.',
    images: [
      {
        url: 'https://devswifttools.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'DevSwiftTools - Free Developer Tools',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DevSwiftTools – Free Online Developer Tools',
    description:
      'Free privacy-first developer tools: JSON/XML/YAML formatters, Base64 encoder, diff checker, UUID generator, and more.',
    images: ['https://devswifttools.com/twitter-image.png'],
    creator: '@devswifttools',
    site: '@devswifttools',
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

/* ---------------- DATA ---------------- */

const TOOL_CATEGORIES = {
  formatters: {
    title: 'Formatters',
    description: 'Structure and beautify raw data.',
    tools: [
      { icon: Code2, title: 'JSON Formatter', route: '/tools/json-formatter', color: 'text-blue-500', bg: 'bg-blue-500/10' },
      { icon: FileText, title: 'XML Formatter', route: '/tools/xml-formatter', color: 'text-orange-500', bg: 'bg-orange-500/10' },
      { icon: Terminal, title: 'YAML Lint', route: '/tools/yaml-formatter', color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
      { icon: Database, title: 'SQL Beautifier', route: '/tools/sql-formatter', color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
    ],
  },
  generators: {
    title: 'Security & Auth',
    description: 'Cryptographic data generation.',
    tools: [
      { icon: Hash, title: 'UUID v4', route: '/tools/uuid-generator', color: 'text-cyan-500', bg: 'bg-cyan-500/10' },
      { icon: Key, title: 'Password Gen', route: '/tools/password-generator', color: 'text-pink-500', bg: 'bg-pink-500/10' },
      { icon: FlaskConical, title: 'Schema Data Gen', route: '/tools/schema-generator', color: 'text-green-500', bg: 'bg-green-500/10' },
      { icon: ShieldCheck, title: 'SHA-256', route: '/tools/hash-generator', color: 'text-slate-500', bg: 'bg-slate-500/10' },
      { icon: Lock, title: 'Base64', route: '/tools/base64-generator', color: 'text-violet-500', bg: 'bg-violet-500/10' },
    ],
  },
  converters: {
    title: 'Transformation',
    description: 'Protocol and case shifting.',
    tools: [
      { icon: Braces, title: 'JSON - CSV', route: '/tools/json-to-csv', color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
      { icon: Type, title: 'Markdown - HTML', route: '/tools/md-to-html', color: 'text-orange-500', bg: 'bg-orange-500/10' },
      { icon: Database, title: 'JSON - SQL', route: '/tools/json-to-sql', color: 'text-teal-500', bg: 'bg-teal-500/10' },
      { icon: Lock, title: 'Base64 to Img', route: '/tools/base64-to-image', color: 'text-violet-500', bg: 'bg-violet-500/10' },
    ],
  }
};

const ToolCard = ({ tool }) => (
  <a
    href={tool.route}
    className="group flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-indigo-500/50 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all duration-200"
  >
    <div className="flex items-center gap-4">
      <div className={`w-10 h-10 flex items-center justify-center rounded-lg ${tool.bg} ${tool.color}`}>
        <tool.icon size={18} strokeWidth={2.5} />
      </div>
      <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-gray-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
        {tool.title}
      </span>
    </div>
    <ArrowUpRight size={14} className="text-slate-300 dark:text-slate-700 group-hover:text-indigo-500 transition-colors" />
  </a>
);

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden ">
      {/* Background Decor */}
     <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <main className="relative z-10 max-w-300 mx-auto px-6 pt-24 pb-32">
        
        {/* HERO SECTION */}
        <section className="text-center mb-32">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest mb-8">
            <Sparkles size={12} className="animate-pulse" /> 100% Client-Side Processing
          </div>
          <h1 className="text-6xl max-md:text-5xl font-black mb-6 leading-[1.1] text-slate-900 dark:text-gray-100">
              Engineering Utilities <br /> 
              {/* Custom indigo-cyan gradient applied here */}
              <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 to-cyan-500">Simplified.</span>
            </h1>
          <p className="max-w-xl mx-auto text-lg text-slate-500 dark:text-slate-400 leading-relaxed mb-10">
            A privacy-first suite of tools for data manipulation. No server logs, no tracking—just pure browser-based efficiency.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/tools/json-formatter" className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold text-sm shadow-xl shadow-indigo-600/20 transition-all flex items-center gap-2 group">
              Get Started <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link href="/docs" className="px-8 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 rounded-full font-bold text-sm transition-all">
              Documentation
            </Link>
          </div>
        </section>

        {/* TRUST GRID */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-32">
          {[
            { icon: Lock, title: "Edge Processing", desc: "Data never leaves your browser tab." },
            { icon: CloudOff, title: "Offline Support", desc: "Works perfectly without an active connection." },
            { icon: Zap, title: "Zero Latency", desc: "Native JS performance for massive datasets." }
          ].map((item, i) => (
            <div key={i} className="flex flex-col p-8 rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 mb-6">
                <item.icon size={22} />
              </div>
              <h3 className="text-xl font-bold mb-2 tracking-tight">{item.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </section>

        {/* TOOL CATEGORIES */}
        <section id="tools" className="space-y-20">
          {Object.entries(TOOL_CATEGORIES).map(([key, category]) => (
            <div key={key} className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-4 sticky top-12">
                <h2 className="text-3xl font-bold tracking-tight mb-4 flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-slate-950 dark:bg-white text-white dark:text-slate-950 flex items-center justify-center text-xs">
                    {key[0].toUpperCase()}
                  </span>
                  {category.title}
                </h2>
                <p className="text-slate-500 leading-relaxed max-w-sm">
                  {category.description}
                </p>
                <div className="mt-8 flex gap-2">
                   <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                   <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">Stable v2.0</span>
                </div>
              </div>
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {category.tools.map((tool, idx) => (
                  <ToolCard key={idx} tool={tool} />
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* INTERVIEW PREP SECTION */}
        <section className="mt-40 mb-32">
          <div className="p-12 rounded-[2.5rem] bg-gradient-to-br from-indigo-600 to-purple-600 text-white relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-white text-xs font-bold uppercase tracking-widest mb-6">
                <MessageSquare size={12} />
                <span>New Feature</span>
              </div>
              <h2 className="text-4xl font-bold tracking-tight mb-4 leading-tight">Interview Prep Platform</h2>
              <p className="text-white/90 text-lg mb-8 max-w-2xl">
                Practice real interview questions from top tech companies. Share your experiences, get answers from the community, and ace your next interview with confidence.
              </p>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                <div className="p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                  <div className="flex items-center gap-4 mb-3">
                    <div className="p-2 rounded-lg bg-white/20">
                      <MessageSquare className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-3xl font-bold">500+</div>
                  </div>
                  <div className="text-sm text-white/80">Interview Questions</div>
                </div>
                <div className="p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                  <div className="flex items-center gap-4 mb-3">
                    <div className="p-2 rounded-lg bg-white/20">
                      <Users className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-3xl font-bold">20+</div>
                  </div>
                  <div className="text-sm text-white/80">Topics Covered</div>
                </div>
                <div className="p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                  <div className="flex items-center gap-4 mb-3">
                    <div className="p-2 rounded-lg bg-white/20">
                      <TrendingUp className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-3xl font-bold">Free</div>
                  </div>
                  <div className="text-sm text-white/80">Always Free to Use</div>
                </div>
              </div>

              {/* CTA Buttons */}
              <div className="flex flex-wrap gap-4">
                <Link
                  href="/interview"
                  className="px-8 py-3.5 bg-white text-indigo-600 rounded-full font-bold text-sm shadow-xl hover:scale-105 transition-transform flex items-center gap-2"
                >
                  Explore Interview Prep
                  <ChevronRight size={16} />
                </Link>
                <Link
                  href="/interview/community/question/new"
                  className="px-8 py-3.5 bg-transparent border-2 border-white text-white rounded-full font-bold text-sm hover:bg-white/10 transition-all"
                >
                  Share a Question
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURED: ROADMAP */}
        <section className="mt-40 p-12 rounded-[2.5rem] bg-slate-950 dark:bg-white text-white dark:text-slate-950 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-600/20 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2" />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-4xl font-bold tracking-tight mb-6 leading-tight">Coming soon to <br/> your terminal.</h2>
              <p className="text-slate-400 dark:text-slate-500 mb-8 max-w-md">We're building more visual tools for your daily development workflow. V3 will include a Visual Regex Builder and a JWT Debugger.</p>
              <button className="px-6 py-3 rounded-full bg-indigo-600 text-white font-bold text-sm hover:scale-105 transition-transform">
                Suggest a Feature
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Regex UI', prog: '75%' },
                { label: 'JWT Bench', prog: '20%' },
                { label: 'Minifier', prog: '10%' },
                { label: 'Hex Hub', prog: '5%' }
              ].map((item, i) => (
                <div key={i} className="p-4 rounded-2xl border border-white/10 dark:border-slate-900/10 bg-white/5 dark:bg-slate-900/5 backdrop-blur-sm">
                  <div className="text-[10px] font-bold uppercase tracking-widest mb-2 opacity-50">{item.label}</div>
                  <div className="text-2xl font-bold">{item.prog}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer></Footer>
    </div>
  );
}
