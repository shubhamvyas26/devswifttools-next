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
  ArrowRight,
  Bug,
  Clock,
  EyeOff,
  Files,
  Fingerprint,
  Heart,
  Lightbulb,
  Palette,
  RefreshCw,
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

const BLOGS = [
  { category: 'Systems', title: 'System Design for Senior Engineers', excerpt: 'A deep dive into load balancing and consistency models used at scale.', level: 'Expert' },
  { category: 'Security', title: 'The Zero Knowledge Frontend', excerpt: 'How to build web tools that never see or touch user data.', level: 'Advanced' },
  { category: 'Architecture', title: 'Modern API Versioning', excerpt: 'Why header based versioning is becoming the industry standard.', level: 'Intermediate' }
];

const EXPERIENCES = [
  // { company: 'Google', role: 'L4 Backend', outcome: 'Offer', focus: 'Algorithms' },
  // { company: 'Uber', role: 'Senior Product Engineer', outcome: 'Pending', focus: 'System Design' },
  // { company: 'OpenAI', role: 'Fullstack Engineer', outcome: 'Offer', focus: 'Realtime Apps' }
];

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <main className="relative z-10 max-w-300 mx-auto px-4 sm:px-6 lg:px-8 py-24 space-y-32">
        {/* HERO SECTION */}
        <section className="text-center max-w-3xl mx-auto mb-20 pt-10 flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest mb-8">
            <Sparkles size={12} className="animate-pulse" /> 100% Client-Side Processing
          </div>
          <h1 className="text-6xl max-md:text-5xl font-black mb-6 leading-[1.1] text-slate-900 dark:text-gray-100">
              Engineering Utilities <br /> 
              {/* Custom indigo-cyan gradient applied here */}
              <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 to-cyan-500">Simplified.</span>
            </h1>
          <p className="max-w-xl mx-auto text-lg text-slate-500 dark:text-slate-400 leading-relaxed mb-10">
            A privacy first suite of tools for data manipulation. No server logs, no tracking just pure browser based efficiency.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/tools/json-formatter" className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold text-sm shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 group">
              Launch Tools <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link href="/docs" className="px-8 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 rounded-full font-bold text-sm transition-all">
              Documentation
            </Link>
          </div>
        </section>

       <section id="privacy" className="mb-38 relative">
           <div className="p-12 md:p-20 rounded-[3rem] bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 shadow-md relative overflow-hidden group">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-px bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent"></div>
              
              {/* Animated Glow Backdrops */}
              <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none group-hover:bg-indigo-500/10 transition-colors"></div>
              <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none"></div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center relative z-10">
                 <div>
                    <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-black uppercase tracking-[0.15em] mb-6">
                       <ShieldCheck size={14} strokeWidth={2.5} /> Secure Architecture
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black mb-8 leading-[1.1] tracking-tight">Work on Your Code <br/><span className="text-slate-400">Without Leaks.</span></h2>
                    <p className="text-lg text-slate-500 dark:text-slate-400 mb-12 leading-relaxed">
                       Enterprises often block online tools due to intellectual property risks. We solve this by ensuring <span className="text-slate-950 dark:text-white font-bold underline decoration-indigo-500/30 underline-offset-4">no data ever leaves your computer</span>. All logic is executed locally within your own browser session.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                       {[
                         { icon: EyeOff, title: "Zero Server Calls", text: "Your data stays in your browser. We have no backend for tool processing." },
                       ].map((item, i) => (
                         <div key={i} className="flex flex-col gap-4">
                            <div className="w-10 h-10 rounded-2xl bg-indigo-500/5 dark:bg-white/5 flex items-center justify-center text-indigo-500 border border-indigo-500/10">
                               <item.icon size={20} />
                            </div>
                            <div>
                               <h4 className="font-black text-base mb-2">{item.title}</h4>
                               <p className="text-sm text-slate-500 leading-relaxed">{item.text}</p>
                            </div>
                         </div>
                       ))}
                    </div>
                 </div>

                 <div className="relative">
                    <div className="absolute -inset-0.5 bg-gradient-to-br from-indigo-500/20 to-emerald-500/20 rounded-[2.5rem] blur-xl opacity-50 group-hover:opacity-100 transition-opacity"></div>
                    <div className="relative rounded-[2.5rem] bg-slate-950 border border-white/10 shadow-md overflow-hidden">
                       {/* Terminal Header */}
                       <div className="flex items-center justify-between px-6 py-4 bg-white/5 border-b border-white/5">
                          <div className="flex gap-2">
                             <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
                             <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
                             <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500 tracking-widest uppercase">
                             <Terminal size={12} /> Privacy_Security.js
                          </div>
                       </div>
                       {/* Terminal Body */}
                       <div className="p-8 font-mono text-sm leading-relaxed">
                          <div className="flex gap-4 mb-2">
                             <span className="text-slate-600 select-none">01</span>
                             <p className="text-indigo-400">{"const toolCore = {"}</p>
                          </div>
                          <div className="flex gap-4 mb-2">
                             <span className="text-slate-600 select-none">02</span>
                             <p className="pl-4 text-emerald-400">"mode": <span className="text-white">"offline_first"</span>,</p>
                          </div>
                          <div className="flex gap-4 mb-2">
                             <span className="text-slate-600 select-none">03</span>
                             <p className="pl-4 text-emerald-400">"execution": <span className="text-white">"local_machine"</span>,</p>
                          </div>
                          <div className="flex gap-4 mb-2">
                             <span className="text-slate-600 select-none">04</span>
                             <p className="pl-4 text-emerald-400">"remote_api": <span className="text-white">false</span>,</p>
                          </div>
                          <div className="flex gap-4 mb-2">
                             <span className="text-slate-600 select-none">05</span>
                             <p className="pl-4 text-emerald-400">"telemetry": <span className="text-white">"none"</span>,</p>
                          </div>
                          <div className="flex gap-4">
                             <span className="text-slate-600 select-none">06</span>
                             <p className="text-indigo-400">{"}"}</p>
                          </div>
                       </div>
                       {/* Status Bar */}
                       <div className="px-8 pb-8">
                          <div className="mt-8 pt-8 border-t border-white/5 flex flex-col gap-4">
                             <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-500">
                                <span>Security Check</span>
                                <span className="text-emerald-500">Passed</span>
                             </div>
                             <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 w-full animate-[shimmer_2s_infinite]"></div>
                             </div>
                             <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-tighter">
                                <div className="w-1 h-1 rounded-full bg-emerald-500 animate-ping"></div> Local Compute Verified
                             </div>
                          </div>
                       </div>
                    </div>
                 </div>
              </div>
           </div>
        </section>

        {/* COMMUNITY & MISSION SECTION */}
        <section id="community" className="mb-38">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-indigo-500 font-black text-xs uppercase tracking-widest mb-6">
                 <Users size={16} /> Community Driven
              </div>
              <h2 className="text-4xl md:text-5xl font-black mb-6 leading-tight tracking-tight">One Hub. <br/>Zero Distraction.</h2>
              <p className="text-lg text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                DevSwiftTools was born out of a simple frustration: the tools developers need every day are scattered across a dozen sites, many of which are cluttered with ads or track your data.
              </p>
              <p className="text-lg text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                We are building a single, secure environment where you can find everything you need. By gathering resources and interview prep in one place, we save you time and protect your privacy.
              </p>
              
              <div className="p-4 rounded-3xl bg-emerald-500/5 border border-emerald-500/20 flex gap-4">
                 <ShieldCheck className="text-emerald-500 shrink-0" size={24} />
                 <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">Your Identity is Protected</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      All feedback and interview experiences shared here are completely <b>anonymous</b>. We ensure your data is scrubbed of identifying markers so you can help the community without risking your employer relationship.
                    </p>
                 </div>
              </div>
            </div>

            <div className="relative group">
               <div className="absolute -inset-4 bg-indigo-500/10 rounded-[2rem] blur-2xl"></div>
               <div className="relative py-14 px-10 rounded-[3rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md">
                  <h3 className="text-2xl font-black mb-8">Help us improve</h3>
                  <div className="space-y-6">
                    <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-indigo-50 transition-colors cursor-pointer group/item">
                       <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-3">
                             <MessageSquare className="text-indigo-500" size={20} />
                             <span className="font-bold">Share Interview Experience</span>
                          </div>
                          <ArrowRight size={16} className="text-slate-300 group-hover/item:translate-x-1 transition-transform" />
                       </div>
                       <p className="text-xs text-slate-500">Help fellow developers crack the hiring bars at top tech companies.</p>
                    </div>
                    <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-indigo-50 transition-colors cursor-pointer group/item">
                       <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-3">
                             <Lightbulb className="text-amber-500" size={20} />
                             <span className="font-bold">Suggest a New Tool</span>
                          </div>
                          <ArrowRight size={16} className="text-slate-300 group-hover/item:translate-x-1 transition-transform" />
                       </div>
                       <p className="text-xs text-slate-500">Is there a utility you use daily? Tell us and we'll build a local-first version.</p>
                    </div>
                  </div>
                  <div className="mt-10 flex items-center justify-center gap-2 text-[10px] font-black uppercase text-slate-400 tracking-tighter">
                     <Heart size={10} className="text-red-500" /> Built for the community
                  </div>
               </div>
            </div>
          </div>
        </section>

        {/* TOOLS GRID */}
        <section id="tools" className="mb-38 space-y-24">
          {Object.entries(TOOL_CATEGORIES).map(([key, category]) => (
            <div key={key} className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              <div className="lg:col-span-4">
                <h3 className="text-2xl font-black tracking-tighter mb-4">{category.title}</h3>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed mb-6">{category.description}</p>
                <div className="flex items-center gap-2 text-indigo-500 font-bold text-xs uppercase cursor-pointer hover:gap-3 transition-all">
                   Explore Category <ArrowRight size={14} />
                </div>
              </div>
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {category.tools.map((tool, idx) => (
                  <div key={idx} className="group p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 transition-all flex items-center justify-between cursor-pointer">
                     <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-xl ${tool.bg} ${tool.color} flex items-center justify-center`}>
                           <tool.icon size={18} strokeWidth={2.5} />
                        </div>
                        <span className="font-bold text-sm tracking-tight group-hover:text-indigo-500">{tool.title}</span>
                     </div>
                     <ArrowUpRight size={14} className="text-slate-300 dark:text-slate-700 group-hover:text-indigo-500" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* KNOWLEDGE HUB */}
        <section id="blog" className="mb-38 p-12 md:p-20 rounded-[3rem] bg-slate-950 text-white relative overflow-hidden">
           <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-indigo-600/10 rounded-full blur-[100px] translate-y-1/2 translate-x-1/2"></div>
           <div className="relative z-10">
              <div className="mb-16">
                 <h2 className="text-4xl font-black mb-4 tracking-tight">Open Knowledge Hub</h2>
                 <p className="text-slate-400 max-w-md">Expert technical articles and real-world interview insights.</p>
              </div>

              {/* Weekly Blogs */}
              <div className="mb-20">
                <div className="flex items-center gap-4 mb-10">
                   <h3 className="text-xl font-bold">Engineering Blogs</h3>
                   <div className="h-px flex-1 bg-white/10"></div>
                   <div className="flex items-center gap-2 text-indigo-400 text-[10px] font-black uppercase tracking-widest">
                      <RefreshCw size={12} className="animate-spin" /> New Blogs Every Week
                   </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   {BLOGS.map((blog, i) => (
                     <div key={i} className="group p-8 rounded-3xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all cursor-pointer">
                        <div className="flex justify-between items-start mb-6">
                           <span className="px-2 py-1 bg-indigo-500/20 text-indigo-400 rounded text-[9px] font-black uppercase tracking-widest">{blog.category}</span>
                           <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">{blog.level}</span>
                        </div>
                        <h4 className="text-lg font-bold mb-4 group-hover:text-indigo-400 transition-colors">{blog.title}</h4>
                        <p className="text-xs text-slate-400 leading-relaxed mb-6 line-clamp-2">{blog.excerpt}</p>
                        <div className="pt-4 border-t border-white/5 text-[10px] font-black text-slate-500 group-hover:text-white flex items-center gap-2">
                           Read Full Article <ArrowRight size={12} />
                        </div>
                     </div>
                   ))}
                </div>
              </div>

              {/* Interview Experiences WIP */}
              {
                EXPERIENCES.length > 0 && (
                  <div>
                    <div className="flex items-center gap-4 mb-10">
                      <h3 className="text-xl font-bold">Interview Experiences</h3>
                      <div className="h-px flex-1 bg-white/10"></div>
                    </div>
                    <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
                        {EXPERIENCES.map((exp: any, i) => (
                          exp && (<div key={i} className="group p-8 rounded-3xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all cursor-pointer">
                            <div className="flex justify-between mb-6">
                              <div className="w-10 h-10 rounded-lg bg-white text-slate-950 flex items-center justify-center font-black text-xs">{exp.company[0]}</div>
                              <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 rounded text-[9px] font-black uppercase tracking-widest">{exp.outcome}</span>
                            </div>
                            <h4 className="text-lg font-bold mb-1">{exp.company}</h4>
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-6">{exp.role}</p>
                            <p className="text-xs text-slate-400 mb-6">Focus Area: <span className="text-white">{exp.focus}</span></p>
                            <div className="pt-4 border-t border-white/5 text-[10px] font-black text-slate-500 group-hover:text-white">Explore Prep Steps</div>
                        </div>)
                      ))}
                      </div>
                  </div>
                )
              }
           </div>
        </section>

        {/* WIP & FEEDBACK SECTION */}
        <section className="">
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              <div className="lg:col-span-1">
                 <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-black uppercase tracking-widest mb-6">
                    <Sparkles size={12} /> Active Progress
                 </div>
                 <h2 className="text-3xl font-black mb-6 tracking-tighter">Building Tools <br/>You Need.</h2>
                 <p className="text-slate-500 dark:text-slate-400 mb-8 leading-relaxed">
                    We're adding new blogs every single week. Our team is constantly monitoring developer needs to ensure our toolbelt is always ahead of the curve.
                 </p>
                 <div className="flex flex-col gap-3">
                    <button className="flex items-center justify-between px-6 py-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition-all text-sm font-bold">
                       <span className="flex items-center gap-3"><Bug size={16} className="text-red-500" /> Report a Bug</span>
                       <ChevronRight size={16} className="text-slate-400" />
                    </button>
                    <button className="flex items-center justify-between px-6 py-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition-all text-sm font-bold">
                       <span className="flex items-center gap-3"><Lightbulb size={16} className="text-amber-500" /> Feature Request</span>
                       <ChevronRight size={16} className="text-slate-400" />
                    </button>
                 </div>
              </div>
              
              <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="p-8 rounded-[2.5rem] bg-indigo-600 dark:bg-indigo-800 text-white relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                       <Files size={120} />
                    </div>
                    <div className="relative z-10">
                       <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-6">
                          <Files size={20} />
                       </div>
                       <div className="flex items-center gap-3 mb-2">
                          <h4 className="text-2xl font-black">Resume Builder</h4>
                          <span className="px-2 py-0.5 rounded bg-white text-indigo-600 text-[9px] font-black uppercase tracking-tighter">Developing</span>
                       </div>
                       <p className="text-indigo-100 text-sm mb-8 leading-relaxed">
                          A local first resume creator. Craft your professional story using Markdown without uploading personal data.
                       </p>
                       <div className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                          <div className="h-full bg-white w-2/3"></div>
                       </div>
                       <div className="mt-2 text-[10px] font-black uppercase opacity-60">Completion Status: 65%</div>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 gap-6">
                    <div className="p-6 rounded-[2rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-6">
                       <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                          <Clock size={24} />
                       </div>
                       <div>
                          <h4 className="font-black text-slate-900 dark:text-white">Crontab Generator</h4>
                          <p className="text-xs text-slate-500">Visual editor for schedules.</p>
                       </div>
                    </div>
                    <div className="p-6 rounded-[2rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-6">
                       <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                          <Palette size={24} />
                       </div>
                       <div>
                          <h4 className="font-black text-slate-900 dark:text-white">Color Palette Tool</h4>
                          <p className="text-xs text-slate-500">Convert HEX, RGB, and HSL.</p>
                       </div>
                    </div>
                 </div>
              </div>
           </div>
        </section>
      </main>
      <Footer></Footer>
    </div>
  );
}
