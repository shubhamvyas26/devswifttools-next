import React from 'react';
import { 
  MessageSquare, 
  Users, 
  TrendingUp, 
  Compass, 
  ChevronRight, 
  Search, 
  Filter, 
  Building2, 
  ShieldCheck, 
  BookOpenCheck,
  Zap,
  LayoutGrid,
  Globe,
  Star,
  ArrowRight
} from 'lucide-react';

const FeatureCard = ({ icon: Icon, title, description, badge, colorClass }) => (
  <div className="group relative p-8 rounded-[2rem] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 transition-all duration-300 shadow-sm hover:shadow-xl hover:shadow-sky-500/5">
    <div className={`w-14 h-14 rounded-2xl ${colorClass} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
      <Icon size={28} />
    </div>
    {badge && (
      <span className="absolute top-8 right-8 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
        {badge}
      </span>
    )}
    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3">{title}</h3>
    <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed mb-6">
      {description}
    </p>
    <div className="flex items-center gap-2 text-sky-500 font-bold text-xs uppercase tracking-widest group-hover:gap-3 transition-all cursor-pointer">
      Learn More <ArrowRight size={14} />
    </div>
  </div>
);

const CompanyPill = ({ name }) => (
  <span className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-sky-500/10 hover:text-sky-500 hover:border-sky-500/30 transition-all cursor-pointer">
    {name}
  </span>
);

export const InterviewPrepSection = () => {
  return (
    <section className="py-24 bg-slate-50 dark:bg-[#0B1120] overflow-hidden">
      <div className="max-w-7xl mx-auto px-6">
        
        {/* --- Hero / Header Section --- */}
        <div className="grid lg:grid-cols-2 gap-16 items-center mb-24">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 text-[10px] font-bold uppercase tracking-[0.2em] mb-6 border border-sky-500/20">
              <Zap size={12} fill="currentColor" />
              <span>Community-Driven Prep</span>
            </div>
            <h2 className="text-5xl md:text-6xl font-black text-slate-900 dark:text-white leading-[1.1] tracking-tighter mb-8">
              Don't just practice.<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-500 to-indigo-500">Master the System.</span>
            </h2>
            <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed mb-10 max-w-xl">
              A sequencing-first learning platform. Follow curated topic paths, explore real-world questions asked at top-tier companies, and read verified anonymous interview experiences.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <button className="px-8 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-2xl font-bold text-sm shadow-xl shadow-sky-500/10 hover:scale-[1.02] transition-all flex items-center justify-center gap-3 group">
                <Compass size={18} />
                Explore Paths
                <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </button>
              <button className="px-8 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-all flex items-center justify-center gap-2">
                <MessageSquare size={18} />
                Share Experience
              </button>
            </div>
          </div>

          {/* Interactive UI Preview Side */}
          <div className="relative">
            <div className="absolute -inset-10 bg-sky-500/10 dark:bg-sky-500/5 blur-[120px] rounded-full" />
            <div className="relative bg-white dark:bg-[#0F172A] rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl p-2">
              <div className="bg-slate-50 dark:bg-[#161B22] rounded-[2.2rem] overflow-hidden">
                {/* Mock Filter UI */}
                <div className="p-6 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-6">
                    <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <LayoutGrid size={16} className="text-sky-500" />
                      Question Bank
                    </h4>
                    <span className="text-[10px] font-bold text-emerald-500 flex items-center gap-1">
                      <Globe size={10} /> 12 New Today
                    </span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                    <CompanyPill name="Google" />
                    <CompanyPill name="Meta" />
                    <CompanyPill name="Netflix" />
                    <CompanyPill name="Uber" />
                    <CompanyPill name="Stripe" />
                  </div>
                </div>
                {/* Mock Question List */}
                <div className="p-4 space-y-3">
                  {[
                    { q: "Design a global rate limiter for 10M RPS", topic: "System Design", company: "Google" },
                    { q: "Explain eventual consistency vs strong consistency", topic: "Databases", company: "Amazon" },
                  ].map((item, i) => (
                    <div key={i} className="p-4 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] font-bold text-sky-500 uppercase">{item.topic}</span>
                        <span className="text-[10px] text-slate-400">{item.company}</span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 line-clamp-1">{item.q}</p>
                    </div>
                  ))}
                  <div className="flex items-center justify-center py-2">
                    <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                      <Filter size={12} /> View All 542 Questions
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* --- Detailed Feature Grid --- */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          
          <FeatureCard 
            icon={BookOpenCheck}
            badge=""
            title="Sequenced Topic Blogs"
            description="Don't learn in a vacuum. Our roadmap takes you from foundational protocols to advanced distributed architectures in a logical order."
            colorClass="bg-sky-500/10 text-sky-500"
          />

          <FeatureCard 
            icon={Building2}
            title="Interview Question Bank"
            description="Filter hundreds of real-world questions by company, role (L4/L5/L6), and specific technical topics like Sharding or Pub/Sub."
            badge=""
            colorClass="bg-indigo-500/10 text-indigo-500"
          />

          <FeatureCard 
            icon={ShieldCheck}
            badge=""
            title="Anonymous Reviews"
            description="Get the inside scoop on the hiring process. Read anonymous reviews about culture, bar-raising, and actual interview loops."
            colorClass="bg-emerald-500/10 text-emerald-500"
          />

        </div>

        {/* --- Stats / Social Proof Strip --- */}
        <div className="mt-20 py-10 border-y border-slate-200 dark:border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            { label: "Active Questions", val: "850+" },
            { label: "Company Reviews", val: "1.2k" },
            { label: "Topic Modules", val: "45" },
            { label: "Avg. User Rating", val: "4.9/5" },
          ].map((stat, i) => (
            <div key={i} className="text-center md:text-left">
              <div className="text-2xl font-black text-slate-900 dark:text-white mb-1">{stat.val}</div>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-widest">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
