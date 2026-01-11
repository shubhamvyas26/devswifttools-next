'use client'

import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  ChevronUp,
  Bookmark,
  Share2,
  Clock,
  Zap,
  ShieldCheck,
  ThumbsUp,
  ThumbsDown
} from 'lucide-react'
import Link from 'next/link'
import MarkdownRenderer from '@/components/interview/shared/MarkdownRenderer'

interface QuestionDetailClientProps {
  question: {
    id: string
    title: string
    question_content: string
    answer_content: string | null
    topic_name: string
    subtopic_name: string
    difficulty: string
    tags: string[]
    upvotes: number
    view_count: number
    comment_count: number
    created_at_label: string
    author_name: string | null
    answer_author_name: string | null
    question_count: number | null
    youtube_url: string | null
    blog_urls: string[]
  }
  relatedTopics: string[]
  nextQuestionUrl?: string
  prevQuestionUrl?: string
  currentProgress: number
}

export default function QuestionDetailClient({
  question,
  relatedTopics,
  nextQuestionUrl,
  prevQuestionUrl,
  currentProgress
}: QuestionDetailClientProps) {
  const [scrolled, setScrolled] = useState(false)
  const [isHelpful, setIsHelpful] = useState<boolean | null>(null)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleFeedback = (helpful: boolean) => {
    setIsHelpful(helpful)
    // TODO: Send feedback to API
  }

  const difficultyConfig = {
    easy: { color: 'text-emerald-500', bgColor: 'bg-emerald-500/10', borderColor: 'border-emerald-500/20', icon: Zap, level: 'Lvl. 2' },
    medium: { color: 'text-amber-500', bgColor: 'bg-amber-500/10', borderColor: 'border-amber-500/20', icon: Zap, level: 'Lvl. 4' },
    hard: { color: 'text-rose-500', bgColor: 'bg-rose-500/10', borderColor: 'border-rose-500/20', icon: Zap, level: 'Lvl. 6' }
  }

  const config = difficultyConfig[question.difficulty as keyof typeof difficultyConfig] || difficultyConfig.medium
  const DifficultyIcon = config.icon

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100 selection:bg-indigo-500/20">
      {/* Compact Navbar */}
      <nav className={`transition-all duration-200 pt-4 pb-2 bg-transparent`}>
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/interview/community"
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg transition-colors border border-transparent hover:border-slate-200 dark:hover:border-white/10"
            >
              <ArrowLeft className="w-4 h-4 text-slate-500" />
            </Link>
            <h2 className="text-[11px] font-bold tracking-widest text-slate-400 uppercase hidden sm:block">
              {question.topic_name} / {question.subtopic_name}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {/* <button className="p-2 text-slate-400 hover:text-indigo-600 transition-colors">
              <Bookmark className="w-4 h-4" />
            </button> */}
            <button className="p-2 text-slate-400 hover:text-indigo-600 transition-colors">
              <Share2 className="w-4 h-4" />
            </button>
            {/* <button className="ml-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/20 transition-all active:scale-95">
              Mark Complete
            </button> */}
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Focused Content */}
        <div className="lg:col-span-8">
          <header className="mb-4">
            <div className="flex items-center gap-3 mb-4">
              <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-wider border border-indigo-500/20">
                {question.subtopic_name}
              </span>
              <div className="flex items-center gap-1 text-slate-400 text-[11px] font-medium">
                <Clock className="w-3 h-3" /> {question.created_at_label}
              </div>
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight mb-2">
              {question.title}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {/* Asked by <span className="font-medium text-slate-700 dark:text-slate-300">{question.author_name || 'Anonymous'}</span> */}
              {' • '}{question.view_count} views • {question.upvotes} upvotes
            </p>
          </header>

          {/* Question Content */}
          <article className="relative mb-6">
            {/* <div className="mb-8">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
                <div className="w-1 h-6 bg-indigo-500 rounded-full" />
                Question
              </h2>
              <MarkdownRenderer content={question.question_content} />
            </div> */}

            {/* Answer Section */}
            {question.answer_content ? (
              <div className="mt-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <div className="w-1 h-6 bg-emerald-500 rounded-full" />
                    
                  </h2>
                  {question.question_count && question.question_count > 1 && (
                    <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-wider border border-indigo-500/20">
                      Shared with {question.question_count - 1} other question{question.question_count - 1 !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <MarkdownRenderer content={question.answer_content} />
                
              </div>
            ) : (
              <div className="mt-12 p-8 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 text-center">
                <p className="text-slate-600 dark:text-slate-400 mb-4">
                  This question hasn't been answered yet. Be the first to contribute!
                </p>
                <button className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow-md shadow-indigo-500/20 transition-all active:scale-95">
                  Add Answer
                </button>
              </div>
            )}

            {/* YouTube Video */}
            {question.youtube_url && (
              <div className="mt-12">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
                  <div className="w-1 h-6 bg-rose-500 rounded-full" />
                  Video Explanation
                </h3>
                <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-lg">
                  <iframe
                    width="100%"
                    height="100%"
                    src={question.youtube_url.replace('watch?v=', 'embed/')}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                  />
                </div>
              </div>
            )}

            {/* Blog Resources */}
            {question.blog_urls && question.blog_urls.length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
                  <div className="w-1 h-6 bg-blue-500 rounded-full" />
                  Related Resources
                </h3>
                <div className="space-y-3">
                  {question.blog_urls.map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-4 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 transition-all group"
                    >
                      <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400 group-hover:underline truncate">
                        {url}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Feedback Section */}
            <div className="mt-6 p-6 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Was this helpful?</p>
              <div className="flex gap-2 w-full sm:w-auto">
                <button
                  onClick={() => handleFeedback(true)}
                  className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl border transition-all font-bold text-xs ${
                    isHelpful === true
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 hover:border-emerald-500/50'
                  }`}
                >
                  <ThumbsUp className="w-4 h-4" /> Helpful
                </button>
                <button
                  onClick={() => handleFeedback(false)}
                  className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl border transition-all font-bold text-xs ${
                    isHelpful === false
                      ? 'bg-slate-400 border-slate-400 text-white'
                      : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 hover:border-slate-400'
                  }`}
                >
                  <ThumbsDown className="w-4 h-4 " /> Needs Work
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* Right Column: Compact Stats */}
        <div className="lg:col-span-4 space-y-6">
          <div className="p-6 rounded-2xl bg-slate-50/50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Difficulty & Status</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg ${config.bgColor} flex items-center justify-center border ${config.borderColor}`}>
                    <DifficultyIcon className={`w-4 h-4 ${config.color}`} />
                  </div>
                  <span className="text-sm font-bold capitalize">{question.difficulty}</span>
                </div>
                <span className="text-xs text-slate-400 font-medium">{config.level}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                    <ShieldCheck className="w-4 h-4 text-blue-500" />
                  </div>
                  <span className="text-sm font-bold">Community Verified</span>
                </div>
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
            </div>
          </div>

          {relatedTopics && relatedTopics.length > 0 && (
            <div className="px-2">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Related Topics</h3>
              <div className="flex flex-wrap gap-2">
                {relatedTopics.map(tag => (
                  <span
                    key={tag}
                    className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:text-indigo-600 cursor-pointer transition-colors border border-transparent hover:border-indigo-100 dark:hover:border-indigo-500/20"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Persistent Progress Bar - Footer style */}
      <footer className="py-3">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-32 h-1.5 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${currentProgress}%` }} />
            </div>
            <span className="text-[10px] font-bold text-slate-500">Progress: {currentProgress}%</span>
          </div>
          <div className="flex gap-6">
            {question.answer_author_name && (
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    Answered by: <span className="font-medium text-slate-700 dark:text-slate-300">{question.answer_author_name}</span>
                  </span>
                )}
            {prevQuestionUrl ? (
              <Link href={prevQuestionUrl} className="text-[11px] font-bold text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                Prev Topic
              </Link>
            ) : (
              <span className="text-[11px] font-bold text-slate-300 dark:text-slate-700">Prev Topic</span>
            )}
            {nextQuestionUrl ? (
              <Link href={nextQuestionUrl} className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                Next Topic
              </Link>
            ) : (
              <span className="text-[11px] font-bold text-slate-300 dark:text-slate-700">Next Topic</span>
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
