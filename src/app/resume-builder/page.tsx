import React from 'react';
import { 
  FileText, 
  ShieldCheck, 
  Layout, 
  Download, 
  MoveHorizontal, 
  Eye, 
  CloudOff, 
  Terminal,
  Zap,
  CheckCircle2,
  Lock,
  ArrowRight,
  MousePointer2,
  Layers,
  Sparkles,
  Smartphone,
  Search
} from 'lucide-react';
import { Footer } from '@/components/common/Footer';

// SEO Metadata for Next.js App Router
export const metadata = {
  title: 'Resume Builder – Free, Privacy-First PDF Resumes | DevSwiftTools',
  description: 'The open-source, 100% client-side resume builder. Create professional, ATS-friendly resumes without data collection. Choose from developer-centric templates.',
  keywords: ['resume builder', 'pdf resume', 'ats resume', 'developer resume', 'free resume tool', 'privacy-first resume'],
  alternates: {
    canonical: '/resume-builder',
  },
};

const TEMPLATE_CATEGORIES = [
  {
    category: "Developer Focused",
    description: "Prioritizes GitHub, tech stacks, and open-source contributions.",
    templates: [
      { name: "The Commit", desc: "Minimalist, code-focused layout.", color: "bg-indigo-500" },
      { name: "Senior Architect", desc: "Balanced for deep experience.", color: "bg-purple-600" },
      { name: "DevOps Pro", desc: "Emphasis on tools and certifications.", color: "bg-slate-800" }
    ]
  },
  {
    category: "Professional & ATS",
    description: "Designed to pass automated filters with 100% readability.",
    templates: [
      { name: "Standard Corporate", desc: "Safe, clean, and classic.", color: "bg-blue-600" },
      { name: "Executive Suite", desc: "Sophisticated typography.", color: "bg-emerald-700" },
      { name: "Modern Minimal", desc: "White space optimized.", color: "bg-slate-500" }
    ]
  }
];

const CORE_CAPABILITIES = [
  {
    icon: Layout,
    title: "Modular Sections",
    desc: "Add custom sections for Patents, Speaking Gigs, or Tech Stacks with one click."
  },
  {
    icon: MoveHorizontal,
    title: "Drag & Drop UI",
    desc: "Reorder your experience or education simply by dragging. No more copy-pasting."
  },
  {
    icon: Sparkles,
    title: "Live Render",
    desc: "Watch your PDF update in real-time as you type. What you see is exactly what you get."
  }
];

export default function ResumeBuilderPage() {
  return (
    // <div className="min-h-screen bg-white dark:bg-[#030712] text-slate-900 dark:text-slate-100 font-sans selection:bg-indigo-100 dark:selection:bg-indigo-500/30 transition-colors duration-300">
      <div className='min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden' >
      {/* Dynamic Background Pattern */}
      {/* <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-200 bg-linear-to-b from-indigo-500/5 via-transparent to-transparent opacity-50 dark:opacity-20" />
        <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]" 
             style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg width='25' height='25' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M30 0 L30 60 M0 30 L60 30' fill='none' stroke='currentColor' stroke-width='1'/%3E%3C/svg%3E")` }}>
        </div>
      </div> */}
     <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>
      <div className="relative z-10">
        
        {/* 1. HERO SECTION */}
        <section className="relative pt-32 pb-24 px-6 overflow-hidden">
          <div className="max-w-7xl mx-auto flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              Now Live & Fully Local
            </div>
            
            <h1 className="text-6xl md:text-5xl font-black tracking-tight mb-8 leading-[0.95] max-w-5xl">
              The Resume Builder <br />
              <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-600 via-purple-500 to-cyan-500">
                You Actually Control.
              </span>
            </h1>
            
            <p className="text-xl text-slate-500 dark:text-slate-400 max-w-2xl mb-12 leading-relaxed font-light italic">
              "Your career data should never live on someone else's server."
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-4 mb-20">
              <a href="/resume-builder/editor" className="group px-10 py-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold flex items-center gap-3 transition-all shadow-xl shadow-indigo-500/20 active:scale-95">
                Start Building Free
                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </a>
              <div className="flex items-center gap-6 px-8 py-5 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm text-sm font-medium">
                <span className="flex items-center gap-1.5"><CheckCircle2 size={16} className="text-emerald-500"/> No Account</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 size={16} className="text-emerald-500"/> No Watermark</span>
              </div>
            </div>

            {/* Visual Mockup */}
            <div className="w-full max-w-6xl mx-auto">
              <div className="relative rounded-[2.5rem] p-2 bg-linear-to-b from-slate-200 to-transparent dark:from-slate-800 dark:to-transparent border border-white/20 shadow-2xl overflow-hidden group">
                <div className="bg-white dark:bg-slate-900 rounded-[2.2rem] p-4 lg:p-8 flex flex-col lg:flex-row gap-8 min-h-125 border border-slate-200 dark:border-slate-800">
                  {/* Mock Sidebar */}
                  <div className="w-full lg:w-1/3 space-y-4">
                    <div className="h-8 w-1/2 bg-slate-100 dark:bg-slate-800 rounded-lg" />
                    <div className="space-y-2">
                       {[1,2,3,4].map(i => (
                         <div key={i} className="h-12 w-full bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800" />
                       ))}
                    </div>
                  </div>
                  {/* Mock Paper */}
                  <div className="hidden lg:flex flex-1 bg-slate-100 dark:bg-slate-950 rounded-2xl items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 relative group-hover:bg-slate-50 dark:group-hover:bg-slate-900 transition-colors">
                     <div className="text-center">
                        <FileText size={48} className="mx-auto mb-4 text-indigo-500 opacity-50" />
                        <p className="font-mono text-xs opacity-40">RESUME_V1.PDF (RENDERING...)</p>
                     </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. CAPABILITIES GRID */}
        <section className="py-24 px-6 max-w-7xl mx-auto border-t border-slate-100 dark:border-slate-800">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {CORE_CAPABILITIES.map((cap, i) => (
              <div key={i} className="group p-2">
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-8 group-hover:scale-110 transition-transform">
                  <cap.icon size={28} />
                </div>
                <h3 className="text-2xl font-black mb-4">{cap.title}</h3>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-light">
                  {cap.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. TEMPLATE SHOWCASE (High Detail) */}
        <section className="py-24 bg-slate-50/50 dark:bg-slate-900/10 border-y border-slate-100 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-6">
            <div className="mb-20">
              <h2 className="text-4xl md:text-5xl font-black mb-6">Battle-Tested Templates</h2>
              <p className="text-slate-500 dark:text-slate-400 max-w-2xl font-light text-lg">
                Every template is hand-coded in React and styled to perfection. No messy HTML-to-PDF converters—just crisp, high-quality vector PDFs.
              </p>
            </div>

            <div className="space-y-32">
              {TEMPLATE_CATEGORIES.map((cat, i) => (
                <div key={i} className="space-y-12">
                  <div className="flex items-baseline gap-4">
                    <h3 className="text-2xl font-bold">{cat.category}</h3>
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                    {cat.templates.map((tpl, j) => (
                      <div key={j} className="group">
                        <div className="aspect-[3/4] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden relative mb-6 group-hover:shadow-2xl group-hover:-translate-y-2 transition-all duration-500">
                           {/* Simulated Template Preview */}
                           <div className="absolute inset-4 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden p-6 space-y-4">
                              <div className={`h-12 w-12 rounded-full ${tpl.color} opacity-20`} />
                              <div className="h-4 w-3/4 bg-slate-100 dark:bg-slate-800 rounded-md" />
                              <div className="space-y-2">
                                <div className="h-2 w-full bg-slate-50 dark:bg-slate-800/50 rounded" />
                                <div className="h-2 w-full bg-slate-50 dark:bg-slate-800/50 rounded" />
                                <div className="h-2 w-2/3 bg-slate-50 dark:bg-slate-800/50 rounded" />
                              </div>
                              <div className="pt-4 grid grid-cols-2 gap-2">
                                <div className="h-8 bg-slate-50 dark:bg-slate-800 rounded" />
                                <div className="h-8 bg-slate-50 dark:bg-slate-800 rounded" />
                              </div>
                           </div>
                           <div className="absolute inset-0 bg-indigo-600/90 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-8 text-center text-white">
                             <Sparkles size={32} className="mb-4" />
                             <p className="font-bold mb-4">Optimized for Humans & ATS</p>
                             <button className="px-6 py-3 bg-white text-indigo-600 rounded-xl font-bold text-sm">Select Style</button>
                           </div>
                        </div>
                        <h4 className="text-lg font-bold group-hover:text-indigo-500 transition-colors">{tpl.name}</h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400 font-light mt-1">{tpl.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. PRIVACY DEEP-DIVE */}
        <section className="py-32 px-6">
           <div className="max-w-7xl mx-auto">
              <div className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-[4rem] p-8 lg:p-20 relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-[50%] h-full bg-linear-to-l from-indigo-500/20 to-transparent pointer-events-none" />
                 
                 <div className="relative z-10 flex flex-col lg:flex-row gap-20 items-center">
                    <div className="flex-1 space-y-8">
                       <div className="w-16 h-16 bg-white/10 dark:bg-slate-900/10 rounded-2xl flex items-center justify-center">
                          <ShieldCheck size={40} className="text-indigo-400 dark:text-indigo-600" />
                       </div>
                       <h2 className="text-5xl lg:text-6xl font-black leading-[0.9] tracking-tight">
                         The "Privacy-First" <br /> Guarantee.
                       </h2>
                       <div className="space-y-6 max-w-xl text-lg text-slate-400 dark:text-slate-500 font-light">
                          <p>
                            Most "free" tools are data traps. They store your work history, email, and location to sell as market insights. 
                          </p>
                          <p className="border-l-4 border-indigo-500 pl-6 italic font-normal text-white dark:text-slate-900">
                            "DevSwiftTools uses local-first architecture. Your resume is processed exclusively in your computer's RAM. We never see it."
                          </p>
                       </div>
                       <div className="flex flex-wrap gap-4 pt-4">
                          {[
                            { icon: CloudOff, text: "No Server Uploads" },
                            { icon: Lock, text: "Encrypted Local Storage" },
                            { icon: Smartphone, text: "PWA Supported" }
                          ].map((pill, i) => (
                            <div key={i} className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 dark:bg-slate-900/5 border border-white/10 dark:border-slate-900/10 text-sm font-medium">
                               <pill.icon size={16} />
                               {pill.text}
                            </div>
                          ))}
                       </div>
                    </div>
                    
                    <div className="w-full lg:w-[400px] aspect-square flex flex-col items-center justify-center p-12 bg-indigo-600 rounded-[3rem] shadow-2xl shadow-indigo-500/40">
                       <Terminal size={80} className="mb-8 opacity-20" />
                       <p className="text-center font-mono text-sm leading-relaxed">
                         {`{`} <br />
                         &nbsp;&nbsp;"privacy": true,<br />
                         &nbsp;&nbsp;"tracking": false,<br />
                         &nbsp;&nbsp;"user_data": "LOCAL_ONLY",<br />
                         &nbsp;&nbsp;"status": "SECURE"<br />
                         {`}`}
                       </p>
                    </div>
                 </div>
              </div>
           </div>
        </section>

        {/* 5. SEO & RESOURCE CONTENT */}
        <section className="py-24 px-6 max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            <div className="space-y-12">
              <div>
                <h2 className="text-3xl font-black mb-6 flex items-center gap-3">
                  <Search className="text-indigo-500" /> 
                  ATS Optimized
                </h2>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-light">
                  Applicant Tracking Systems (ATS) scan for structural data. We use semantic JSON schemas behind the scenes to ensure your PDF is perfectly indexable by Workday, Greenhouse, and Lever.
                </p>
              </div>
              <div>
                <h2 className="text-3xl font-black mb-6 flex items-center gap-3">
                  <Download className="text-cyan-500" /> 
                  Vector Quality PDF
                </h2>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-light">
                  Unlike tools that generate images, we produce true vector PDFs. Your text remains selectable, and your layout stays crisp whether it's printed or viewed on a 4K display.
                </p>
              </div>
            </div>

            <div className="p-10 rounded-[2.5rem] bg-indigo-50 dark:bg-indigo-500/5 border border-indigo-100 dark:border-indigo-500/10">
              <h3 className="text-2xl font-black mb-6">Developer Resume Guide</h3>
              <div className="space-y-6">
                <div className="group flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-600 shrink-0 mt-1">1</div>
                  <p className="text-sm text-slate-600 dark:text-slate-400"><strong>Lead with Tech:</strong> Place your tech stack at the top. Recruiters spend only 6 seconds on initial screening.</p>
                </div>
                <div className="group flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-600 shrink-0 mt-1">2</div>
                  <p className="text-sm text-slate-600 dark:text-slate-400"><strong>Impact Over Tasks:</strong> Don't list "Wrote React code." Use "Refactored legacy UI components, reducing bundle size by 30%."</p>
                </div>
                <div className="group flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-600 shrink-0 mt-1">3</div>
                  <p className="text-sm text-slate-600 dark:text-slate-400"><strong>Link Socials:</strong> Ensure your GitHub, LinkedIn, and personal portfolio are hyperlinked correctly in the header.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. FINAL CTA */}
        <section className="py-24 px-6 text-center">
          <div className="max-w-3xl mx-auto space-y-10">
            <h2 className="text-5xl md:text-7xl font-black tracking-tighter">Ready to ship <br /> your next career?</h2>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <a href="/resume-builder/editor" className="px-12 py-6 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-3xl font-black text-xl hover:scale-105 transition-transform">
                Open Builder Now
              </a>
              <a href="https://github.com/anthropics/devswifttools" target="_blank" rel="noopener noreferrer" className="px-12 py-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 rounded-3xl font-black text-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                View Source
              </a>
            </div>
            <p className="text-slate-400 font-medium text-sm">Open Source • Free Forever • No Data Selling</p>
          </div>
        </section>

      </div>

      {/* FOOTER */}
      <Footer />
    </div>
  );
}