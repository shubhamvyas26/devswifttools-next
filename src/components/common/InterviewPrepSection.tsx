'use client';
import React, { useState } from 'react';
import Link from 'next/link';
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
  ArrowRight,
  Terminal,
  Layers,
  Cpu,
  Bookmark,
  ArrowUpRight,
  Command,
  ExternalLink
} from 'lucide-react';
import interviewData from '@/data/interview-experiences.json';

interface BlogCardProps {
  category: string;
  title: string;
  readTime: string;
  level: string;
  description: string;
  slug: string;
  topic: string;
  categorySlug: string;
}

const BlogCard: React.FC<BlogCardProps> = ({ category, title, readTime, level, description, slug, topic, categorySlug }) => (
  <Link
    href={`/blogs/${topic}/${categorySlug}/${slug}`}
    className="group relative bg-white dark:bg-[#0F172A] p-6 rounded-3xl border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 transition-all duration-300 block"
  >
    <div className="flex items-center justify-between mb-4">
      <span className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 text-[10px] font-bold uppercase tracking-wider">
        {category}
      </span>
      <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
        <BookOpenCheck size={12} /> {readTime}
      </span>
    </div>
    <h4 className="text-lg font-bold text-slate-900 dark:text-white mb-2 group-hover:text-sky-500 transition-colors leading-tight">
      {title}
    </h4>
    <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-6">
      {description}
    </p>
    <div className="flex items-center justify-between pt-4 border-t border-slate-50 dark:border-slate-800">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{level}</span>
      <div className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center group-hover:bg-sky-500 group-hover:text-white transition-all">
        <ArrowUpRight size={14} />
      </div>
    </div>
  </Link>
);

interface CompanyPillProps {
  name: string;
  active: boolean;
  onClick: () => void;
}

const CompanyPill: React.FC<CompanyPillProps> = ({ name, active, onClick }) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
      active
      ? 'bg-sky-500 border-sky-500 text-white shadow-lg shadow-sky-500/20'
      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 hover:border-sky-500/30'
    }`}
  >
    {name}
  </button>
);

interface InterviewExperienceCardProps {
  experience: {
    id: string;
    company: string;
    position: string;
    location: string;
    date: string;
    outcome: string;
    difficulty: string;
    totalRounds: number;
    rounds: Array<{
      round: number;
      type: string;
      duration: string;
      topics: string[];
      questions: Array<{
        question: string;
        hints?: string;
        relatedBlogs?: string[];
      }>;
    }>;
    tips: string[];
  };
  onViewDetails: () => void;
}

const InterviewExperienceCard: React.FC<InterviewExperienceCardProps> = ({ experience, onViewDetails }) => {
  const companyInitial = experience.company.charAt(0);
  const outcomeColor = experience.outcome.includes('Accepted') ? 'emerald' :
                        experience.outcome.includes('Declined') ? 'amber' : 'red';
  const difficultyColor = experience.difficulty === 'Hard' || experience.difficulty === 'Very Hard' ? 'red' :
                          experience.difficulty === 'Medium' ? 'amber' : 'green';

  return (
    <div className="bg-white dark:bg-[#0F172A] p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 hover:shadow-xl transition-all group">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-12 h-12 bg-sky-500 dark:bg-sky-600 rounded-2xl flex items-center justify-center text-white font-black text-xl">
          {companyInitial}
        </div>
        <div>
          <h4 className="font-bold text-slate-900 dark:text-white">{experience.company}</h4>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{experience.position}</p>
        </div>
      </div>
      <div className="space-y-4 mb-8">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">Total Rounds</span>
          <span className="text-sky-500 font-bold">{experience.totalRounds} rounds</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">Process Difficulty</span>
          <span className={`text-${difficultyColor}-500 font-bold`}>{experience.difficulty}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">Outcome</span>
          <span className={`text-${outcomeColor}-500 font-bold`}>{experience.outcome}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">Location</span>
          <span className="text-slate-600 dark:text-slate-400 font-medium">{experience.location}</span>
        </div>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400 italic mb-6 line-clamp-2">
        "{experience.tips[0]}"
      </p>
      <button
        onClick={onViewDetails}
        className="w-full py-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs font-bold group-hover:bg-sky-500 group-hover:text-white transition-all flex items-center justify-center gap-2"
      >
        View Full Experience <ExternalLink size={12} />
      </button>
    </div>
  );
};

export const InterviewPrepSection = () => {
  const [activeTab, setActiveTab] = useState('blogs');
  const [selectedCompany, setSelectedCompany] = useState('All Companies');
  const [selectedExperience, setSelectedExperience] = useState<typeof interviewData.experiences[0] | null>(null);

  const companies = ['All Companies', ...Array.from(new Set(interviewData.experiences.map(exp => exp.company)))];

  const filteredExperiences = selectedCompany === 'All Companies'
    ? interviewData.experiences
    : interviewData.experiences.filter(exp => exp.company === selectedCompany);

  const highlightedBlogs = interviewData.highlightedBlogs;

  return (
    <div className="text-slate-900 dark:text-slate-100 font-sans">
      {/* --- HERO SECTION --- */}
      <section className="relative pt-32 pb-20 px-6 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[600px] bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-sky-500/10 via-transparent to-transparent opacity-50 pointer-events-none" />

        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-500/10 border border-sky-100 dark:border-sky-500/20 text-sky-600 dark:text-sky-400 text-[11px] font-bold uppercase tracking-widest mb-8">
              <Zap size={14} fill="currentColor" />
              <span>Deep-Dive Engineering Prep</span>
            </div>
            <h1 className="text-6xl md:text-7xl font-black tracking-tight mb-8 leading-[0.95]">
              First Principles <br />
              <span className="text-slate-400 dark:text-slate-600">Interview Mastery.</span>
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 max-w-xl mb-10 leading-relaxed">
              Learn from real interview experiences at top companies. Master the concepts, understand the questions, prepare systematically.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/blogs"
                className="px-8 py-4 bg-sky-500 text-white rounded-2xl font-bold hover:bg-sky-600 transition-all flex items-center gap-2 shadow-xl shadow-sky-500/20"
              >
                Start Learning <ArrowRight size={18} />
              </Link>
              <button
                onClick={() => setActiveTab('interviews')}
                className="px-8 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
              >
                Browse Experiences
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="relative bg-slate-50 dark:bg-slate-900/50 rounded-[3rem] p-4 border border-slate-200 dark:border-slate-800 rotate-2 shadow-2xl">
              <div className="bg-white dark:bg-[#0F172A] rounded-[2.5rem] p-8 -rotate-2 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center text-white">
                    <Command size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Real Interview Questions</h3>
                    <p className="text-[10px] text-slate-400">From {interviewData.experiences.length} verified experiences</p>
                  </div>
                </div>
                <div className="space-y-4 mb-8">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-500 italic">"{interviewData.experiences[0].rounds[1].questions[0].question}"</p>
                  </div>
                </div>
                <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] font-bold text-sky-500 uppercase mb-3">Learn the concepts</p>
                  <Link
                    href="/blogs"
                    className="flex items-center justify-between group cursor-pointer"
                  >
                    <span className="text-sm font-bold group-hover:text-sky-500 transition-colors">Browse Fundamentals Blogs</span>
                    <ChevronRight size={16} className="text-slate-300 group-hover:translate-x-1 transition-all" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- INTEGRATED CONTENT SECTION --- */}
      <section className="py-24 bg-slate-50 dark:bg-[#0B1120]/50 border-y border-slate-100 dark:border-slate-900">
        <div className="max-w-7xl mx-auto px-6">

          {/* Navigation Tabs */}
          <div className="flex flex-col md:flex-row items-center justify-between mb-16 gap-8">
            <div className="flex p-1.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <button
                onClick={() => setActiveTab('blogs')}
                className={`px-6 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'blogs' ? 'bg-sky-500 text-white shadow-lg' : 'text-slate-500'}`}
              >
                Fundamentals Journal
              </button>
              <button
                onClick={() => setActiveTab('interviews')}
                className={`px-6 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'interviews' ? 'bg-sky-500 text-white shadow-lg' : 'text-slate-500'}`}
              >
                Interview Experiences
              </button>
            </div>

            <div className="flex items-center gap-3 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-hide">
              {companies.map(company => (
                <CompanyPill
                  key={company}
                  name={company}
                  active={selectedCompany === company}
                  onClick={() => setSelectedCompany(company)}
                />
              ))}
            </div>
          </div>

          {activeTab === 'blogs' ? (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {highlightedBlogs.slice(0, 6).map(blog => (
                  <BlogCard
                    key={blog.id}
                    category={blog.category}
                    title={blog.title}
                    description={blog.description}
                    readTime={blog.readTime}
                    level={blog.difficulty}
                    slug={blog.slug}
                    topic={blog.topic}
                    categorySlug={blog.category.toLowerCase().replace(/\s+/g, '_')}
                  />
                ))}
              </div>
              <div className="mt-12 text-center">
                <Link
                  href="/blogs"
                  className="inline-flex items-center gap-2 px-8 py-4 bg-sky-500 text-white rounded-2xl font-bold hover:bg-sky-600 transition-all shadow-lg shadow-sky-500/20"
                >
                  View All Blogs <ArrowRight size={18} />
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredExperiences.map(exp => (
                  <InterviewExperienceCard
                    key={exp.id}
                    experience={exp}
                    onViewDetails={() => setSelectedExperience(exp)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* --- PREPARATION BRIDGE SECTION --- */}
      <section className="py-24 px-6 relative">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center gap-12 bg-slate-900 rounded-[3.5rem] p-12 md:p-20 overflow-hidden relative">
            <div className="absolute top-0 right-0 w-96 h-96 bg-sky-500/10 blur-[100px] rounded-full" />

            <div className="flex-1 relative z-10">
              <h2 className="text-4xl md:text-5xl font-black text-white mb-6 leading-tight">
                Don't study harder. <br />
                <span className="text-sky-400 underline decoration-sky-500/30 underline-offset-8">Study in sequence.</span>
              </h2>
              <p className="text-slate-400 text-lg mb-10 max-w-md">
                Our curriculum-led approach ensures you have the fundamental mental models before you look at company-specific questions.
              </p>
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="text-2xl font-black text-white">{highlightedBlogs.length}+</div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Concept Blogs</div>
                </div>
                <div className="space-y-2">
                  <div className="text-2xl font-black text-white">{interviewData.experiences.length}</div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Interview Experiences</div>
                </div>
              </div>
            </div>

            <div className="flex-1 w-full space-y-4 relative z-10">
              <Link
                href="/blogs/networking/network_fundamentals"
                className="p-6 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 flex items-center justify-between group cursor-pointer hover:bg-white/10 transition-all"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold">01</div>
                  <div>
                    <p className="text-[10px] font-bold text-sky-400 uppercase tracking-widest">Step One</p>
                    <p className="text-sm font-bold text-white">Master Networking Primitives</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-slate-600 group-hover:text-white transition-all" />
              </Link>
              <Link
                href="/blogs"
                className="p-6 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 flex items-center justify-between group cursor-pointer hover:bg-white/10 transition-all"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">02</div>
                  <div>
                    <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Step Two</p>
                    <p className="text-sm font-bold text-white">Understand Data Consistency</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-slate-600 group-hover:text-white transition-all" />
              </Link>
              <Link
                href="/blogs"
                className="p-6 bg-sky-500 rounded-2xl flex items-center justify-between group cursor-pointer shadow-xl shadow-sky-500/20"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-white text-sky-500 flex items-center justify-center font-bold">03</div>
                  <div>
                    <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest">Step Three</p>
                    <p className="text-sm font-bold text-white">Solve Distributed Challenges</p>
                  </div>
                </div>
                <ArrowRight size={18} className="text-white" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* --- EXPERIENCE DETAIL MODAL --- */}
      {selectedExperience && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6"
          onClick={() => setSelectedExperience(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-8 flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-2">
                  {selectedExperience.company} Interview Experience
                </h2>
                <p className="text-slate-500 dark:text-slate-400">
                  {selectedExperience.position} • {selectedExperience.location}
                </p>
              </div>
              <button
                onClick={() => setSelectedExperience(null)}
                className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
              >
                ✕
              </button>
            </div>

            <div className="p-8 space-y-8">
              {/* Overview */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Outcome</p>
                  <p className="font-bold text-slate-900 dark:text-white">{selectedExperience.outcome}</p>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Difficulty</p>
                  <p className="font-bold text-slate-900 dark:text-white">{selectedExperience.difficulty}</p>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Rounds</p>
                  <p className="font-bold text-slate-900 dark:text-white">{selectedExperience.totalRounds}</p>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Date</p>
                  <p className="font-bold text-slate-900 dark:text-white">{selectedExperience.date}</p>
                </div>
              </div>

              {/* Rounds */}
              <div>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-6">Interview Rounds</h3>
                <div className="space-y-6">
                  {selectedExperience.rounds.map((round) => (
                    <div key={round.round} className="border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                            Round {round.round}: {round.type}
                          </h4>
                          <p className="text-sm text-slate-500 dark:text-slate-400">{round.duration}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {round.topics.map(topic => (
                            <span
                              key={topic}
                              className="px-3 py-1 bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 text-xs font-bold rounded-lg"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-4">
                        {round.questions.map((q, idx) => (
                          <div key={idx} className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                            <p className="font-bold text-slate-900 dark:text-white mb-2">Q: {q.question}</p>
                            {q.hints && (
                              <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                                <span className="font-semibold">Hint:</span> {q.hints}
                              </p>
                            )}
                            {q.relatedBlogs && q.relatedBlogs.length > 0 && (
                              <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                                <p className="text-xs font-bold text-sky-500 uppercase mb-2">Learn more about this:</p>
                                <div className="flex flex-wrap gap-2">
                                  {q.relatedBlogs.map(blogSlug => {
                                    const blog = highlightedBlogs.find(b => b.slug === blogSlug);
                                    return blog ? (
                                      <Link
                                        key={blogSlug}
                                        href={`/blogs/${blog.topic}/${blog.category}/${blog.slug}`}
                                        className="inline-flex items-center gap-1 px-3 py-1 bg-sky-500 text-white text-xs font-bold rounded-lg hover:bg-sky-600 transition-all"
                                      >
                                        {blog.title.split(':')[0]} <ExternalLink size={10} />
                                      </Link>
                                    ) : (
                                      <span
                                        key={blogSlug}
                                        className="inline-flex items-center gap-1 px-3 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-lg"
                                      >
                                        {blogSlug}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tips */}
              <div>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-4">Preparation Tips</h3>
                <ul className="space-y-3">
                  {selectedExperience.tips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-slate-700 dark:text-slate-300">
                      <span className="text-sky-500 font-bold mt-1">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* CTA */}
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
                <Link
                  href="/blogs"
                  className="w-full inline-flex items-center justify-center gap-2 px-8 py-4 bg-sky-500 text-white rounded-2xl font-bold hover:bg-sky-600 transition-all"
                >
                  Start Learning the Fundamentals <ArrowRight size={18} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
