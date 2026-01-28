import { getAllBlogs, formatName } from "@/lib/blog-utils";
import Link from "next/link";
import { BookOpen, Folder, FileText, ChevronRight, Clock, Cpu, Github, Linkedin, Mail, ShieldCheck, Twitter, Zap, Target } from "lucide-react";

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
    <div className="min-h-screen bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 font-sans selection:bg-indigo-100 dark:selection:bg-indigo-900">
      {/* Background Grid */}
      <div className="absolute inset-0 z-0 h-[700px] w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:linear-gradient(to_bottom,#000_60%,transparent_100%)]"></div>

      {/* --- HERO SECTION --- */}
      <section className="relative z-10 pt-28 pb-20 px-4">
        <div className="max-w-[1200px] mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest mb-8">
            <Target className="w-3.5 h-3.5" />
            <span>The Engineer's Knowledge Base</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-8 leading-[1.05]">
            Master the Concepts. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500">
              Build Your Expertise.
            </span>
          </h1>

          <p className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto mb-12 leading-relaxed">
            Deep-dive technical articles covering networking protocols, algorithms,
            system design, and everything you need to excel in software engineering.
          </p>
        </div>
      </section>

      {/* --- STATS SECTION --- */}
      <section className="relative z-10 py-16 px-4">
        <div className="max-w-[1200px] mx-auto">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-center">
              <div className="text-4xl font-black text-indigo-600 mb-2">{totalBlogs}+</div>
              <p className="text-sm text-slate-500 font-medium">Technical Articles</p>
            </div>
            <div className="p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-center">
              <div className="text-4xl font-black text-indigo-600 mb-2">{topics.length}</div>
              <p className="text-sm text-slate-500 font-medium">Topics Covered</p>
            </div>
            <div className="p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-center">
              <div className="text-4xl font-black text-indigo-600 mb-2">100%</div>
              <p className="text-sm text-slate-500 font-medium">Free & Open</p>
            </div>
          </div>
        </div>
      </section>

      {/* --- FUNDAMENTALS BLOG SECTION --- */}
      <section className="relative z-10 py-24 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-100 dark:border-slate-800/50">
        <div className="max-w-[1200px] mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 mb-4 text-xs font-bold uppercase tracking-widest text-indigo-500">
                <BookOpen size={14} />
                <span>Knowledge Base</span>
              </div>
              <h2 className="text-3xl font-bold mb-4">
                Engineering Fundamentals
              </h2>
              <p className="text-slate-500 dark:text-slate-400">
                Deep-dive technical blogs designed to build the mental models
                required for senior-level interviews.
              </p>
            </div>
          </div>

          {/* Blog Topics */}
          <div className="space-y-12">
            {topics.map((topic) => {
              const categories = blogs[topic];
              return (
                <div key={topic} className="space-y-6">
                  <div className="flex items-center gap-3 mb-8">
                    <Folder className="w-5 h-5 text-indigo-600" />
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                      {formatName(topic)}
                    </h3>
                  </div>

                  {Object.entries(categories).map(([category, posts]: [string, any]) => (
                    <div key={category} className="ml-8 space-y-4">
                      <h4 className="text-lg font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <ChevronRight className="w-4 h-4 text-indigo-500" />
                        {formatName(category)}
                      </h4>

                      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {posts.map((post: any) => (
                          <Link
                            key={post.slug}
                            href={`/blogs/${topic}/${category}/${post.slug}`}
                            className="flex flex-col group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden hover:shadow-xl hover:shadow-indigo-500/5 hover:border-indigo-500/40 transition-all duration-300"
                          >
                            <div className="p-6 flex-1">
                              <h5 className="text-base font-bold mb-3 group-hover:text-indigo-500 transition-colors leading-tight line-clamp-2">
                                {post.title}
                              </h5>
                              {post.description && (
                                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-3">
                                  {post.description}
                                </p>
                              )}
                            </div>
                            <div className="p-6 pt-0 flex items-center justify-between text-[11px] font-bold text-slate-400">
                              <div className="flex items-center gap-2">
                                <Clock size={12} />
                                {post.readtime} min read
                              </div>
                              <span className="flex items-center gap-1 group-hover:text-indigo-500 transition-colors">
                                Read{" "}
                                <ChevronRight
                                  size={12}
                                  className="group-hover:translate-x-1 transition-transform"
                                />
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
