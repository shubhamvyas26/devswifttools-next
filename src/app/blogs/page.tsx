import { getAllBlogs, formatName } from "@/lib/blog-utils";
import Link from "next/link";
import {
  BookOpen,
  Folder,
  FileText,
  ChevronRight,
  Clock,
  Cpu,
  Github,
  Linkedin,
  Mail,
  ShieldCheck,
  Twitter,
  Zap,
  Target,
  Layers,
  ArrowUpRight,
  Activity,
} from "lucide-react";
import { Footer } from "@/components/common/Footer";

export default function BlogsPage() {
  const blogs = getAllBlogs();
  const topics = Object.keys(blogs);

  // Get total blog count
  let totalBlogs = 0;
  topics.forEach((topic) => {
    Object.values(blogs[topic]).forEach((categories: any) => {
      totalBlogs += categories.length;
    });
  });

  if (topics.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] py-16">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center">
            <BookOpen className="w-16 h-16 mx-auto mb-4 text-slate-400 dark:text-slate-600" />
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-4">
              No blogs found
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Add markdown files to the{" "}
              <code className="px-2 py-1 bg-slate-200 dark:bg-slate-800 rounded">
                data/blogs/
              </code>{" "}
              directory
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 font-sans selection:bg-indigo-100 dark:selection:bg-indigo-900">
      {/* Background Grid */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>
      {/* --- HERO SECTION --- */}
      <div className="p-4">
        <section className="grid max-w-6xl mx-auto lg:grid-cols-12 gap-8 items-center border-b border-slate-100 dark:border-slate-900 py-16">
          {/* Left Column: Typography (7/12) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest">
              <Cpu className="w-3 h-3" />
              <span>Technical Documentation</span>
            </div>

            <h1 className="text-5xl md:text-6xl font-black tracking-tight leading-[1] transition-all">
              Master Systems. <br />
              <span className="text-indigo-500">Scale Architecture.</span>
            </h1>

            <p className="text-lg text-slate-500 dark:text-slate-400 max-w-lg leading-relaxed font-medium">
              A curated repository of deep dive technical insights covering
              protocols, distributed systems, and high performance software
              logic.
            </p>

            {/* <div className="flex flex-wrap gap-3">
            <button className="px-5 py-2.5 bg-slate-900 dark:bg-white dark:text-slate-900 text-white text-sm font-bold rounded-lg hover:opacity-90 transition-opacity">
              Start Learning
            </button>
            <button className="px-5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-bold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              View Archive
            </button>
          </div> */}
          </div>

          {/* Right Column: Stats & Meta (5/12) */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            {/* Stat 1 */}
            <div className="p-6 bg-white z-1 dark:bg-slate-900/50 shadow-md rounded-2xl border border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
                  <BookOpen className="w-4 h-4 text-indigo-500" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-tighter text-slate-400">
                  Articles
                </span>
              </div>
              <div className="text-3xl font-black">{totalBlogs}+</div>
            </div>

            {/* Stat 2 */}
            <div className="p-6 z-1 bg-white dark:bg-slate-900/50 rounded-2xl shadow-md border border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
                  <Layers className="w-4 h-4 text-purple-500" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-tighter text-slate-400">
                  Domains
                </span>
              </div>
              <div className="text-3xl font-black">{topics.length}</div>
            </div>

            {/* Large Activity Card (Spans 2 columns) */}
            <div className="col-span-2 p-6 bg-indigo-500 dark:bg-indigo-800 text-white dark:text-slate-200 rounded-2xl shadow-md shadow-indigo-500/20 relative overflow-hidden group">
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 animate-pulse" />
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">
                      Knowledge Status
                    </span>
                  </div>
                  <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">
                    LIVE
                  </span>
                </div>
                <div className="text-xl font-bold mb-2">
                  Weekly Deep-Dive: <br />
                  REST APIs Demystified
                </div>
                <p className="text-xs text-indigo-100 font-medium">
                  Released 2 hours ago • 12 min read
                </p>
              </div>
              {/* Decorative Background Icon */}
              <Zap className="absolute -right-4 -bottom-4 w-24 h-24 text-white/10 rotate-12 group-hover:rotate-0 transition-transform duration-500" />
            </div>
          </div>
        </section>
        {/* <section className="relative z-10 pt-32 pb-16 px-6">
        <div className="max-w-6xl mx-auto text-center">
          <div
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full 
            bg-indigo-50/80 dark:bg-indigo-500/10 
            border border-indigo-100 dark:border-indigo-500/20 
            text-indigo-600 dark:text-indigo-400 
            text-[11px] font-bold uppercase tracking-[0.2em] mb-8 animate-in fade-in slide-in-from-bottom-4"
          >
            <Target className="w-3.5 h-3.5" />
            <span>The Engineer's Knowledge Base</span>
          </div>

          <h1 className="text-6xl sm:text-4xl font-black mb-6 leading-[1.1] text-slate-900 dark:text-gray-100">
            Master Concepts. <br />
            <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 via-purple-500 to-cyan-400">
              Build Expertise.
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-500 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed font-medium">
            Deep-dive technical insights covering protocols, architectures, and
            the core logic of high-scale software engineering.
          </p>
        </div>
      </section> */}
        {/* --- STATS SECTION --- */}
        {/* <section className="relative z-10 py-12 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">
            <div className="group p-6 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border border-slate-200 dark:border-slate-800 rounded-3xl hover:border-indigo-500/30 transition-all text-center">
              <div className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white mb-1 group-hover:text-indigo-500 transition-colors">
                {totalBlogs}+
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Articles
              </p>
            </div>
            <div className="group p-6 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border border-slate-200 dark:border-slate-800 rounded-3xl hover:border-indigo-500/30 transition-all text-center">
              <div className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white mb-1 group-hover:text-indigo-500 transition-colors">
                {topics.length}
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Domains
              </p>
            </div>
            <div className="hidden md:block group p-6 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border border-slate-200 dark:border-slate-800 rounded-3xl hover:border-indigo-500/30 transition-all text-center">
              <div className="text-4xl md:text-5xl font-black text-indigo-500 mb-1">
                ∞
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Open Access
              </p>
            </div>
          </div>
        </div>
      </section> */}

        {/* --- FUNDAMENTALS BLOG SECTION --- */}
        <section className="relative z-10 py-12 pb-40">
          <div className="max-w-6xl mx-auto">
            {/* <div className="flex items-center gap-4 mb-20 pb-8">
            <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-500">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">
                Engineering Fundamentals
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Structured models for system architecture and high-level design.
              </p>
            </div>
          </div> */}

            <div className="space-y-32">
              {topics.map((topic) => {
                const categories = blogs[topic];
                return (
                  <div key={topic} className="relative group/topic">
                    {/* Topic Header */}
                    <div className="flex items-center gap-4 mb-12">
                      <div className="h-10 w-1 bg-indigo-500 rounded-full" />
                      <h3 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                        {formatName(topic)}
                      </h3>
                    </div>

                    <div className="space-y-20">
                      {Object.entries(categories).map(
                        ([category, posts]: [string, any]) => {
                          // Split category to handle subcategories (e.g., "category/subcategory")
                          const categoryParts = category.split('/')
                          const displayName = categoryParts.map(part => formatName(part)).join(' / ')

                          return (
                          <div
                            key={category}
                            className="pl-6 border-l-2 border-slate-100 dark:border-slate-800 ml-0.5"
                          >
                            <div className="flex items-center gap-2 mb-8">
                              <div className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm text-indigo-500">
                                <ChevronRight size={14} className="rotate-0" />
                              </div>
                              <h4 className="text-xl font-bold text-slate-700 dark:text-slate-300 tracking-tight">
                                {displayName}
                              </h4>
                            </div>

                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                              {posts.map((post: any) => (
                                <a
                                  key={post.slug}
                                  href={`/blogs/${topic}/${category}/${post.slug}`}
                                  className="group relative flex flex-col h-full bg-white dark:bg-slate-900/40 border cursor border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden hover:scale-[1.02] hover:border-indigo-500/40"
                                >
                                  <div className="absolute right-1 top-2 p-2 rounded-full flex items-center gap-1 ">
                                    <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                                  </div>
                                  <div className="p-7 flex-1">
                                    <h5 className="text-lg font-bold mb-3 group-hover:text-indigo-500 transition-colors leading-snug tracking-tight">
                                      {post.title}
                                    </h5>
                                    {post.description && (
                                      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-3">
                                        {post.description}
                                      </p>
                                    )}
                                  </div>
                                  <div className="px-7 py-4 flex justify-between bg-slate-50/50 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-800/50 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-500/5 transition-colors">
                                    <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-indigo-600 dark:text-indigo-400">
                                      Read now
                                    </span>
                                    <div className="flex items-center gap-2 px-2.5 py-1  text-slate-400 text-[10px] font-bold uppercase tracking-widest ">
                                      <Clock size={10} />
                                      {post.readtime} Min
                                    </div>
                                  </div>
                                </a>
                              ))}
                            </div>
                          </div>
                        )
                        }
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
      <Footer />
    </div>
  );
}
