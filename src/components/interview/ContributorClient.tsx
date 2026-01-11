'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import {
  Plus,
  ArrowUpCircle,
  MessageCircle,
  Search,
  Eye,
  ArrowRight,
  Clock,
} from 'lucide-react'

interface Question {
  id: string
  title: string
  question_content: string
  difficulty: string
  tags: string[]
  upvotes: number
  view_count: number
  comment_count: number
  created_at: number
  updated_at: number
  status: string
  topic_name: string
  topic_slug: string
  subtopic_name: string
  subtopic_slug: string
  author_name: string | null
  author_email: string | null
  has_answer: boolean
}

interface ContributorClientProps {
  user: {
    id: string
    name?: string | null
    email?: string | null
    image?: string | null
  }
}

export default function ContributorClient({ user }: ContributorClientProps) {
  const [activeTab, setActiveTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchQuestions()
  }, [])

  const fetchQuestions = async () => {
    try {
      const response = await fetch('/api/interview/my-questions')
      if (response.ok) {
        const data = await response.json()
        setQuestions(data.questions || [])
      }
    } catch (error) {
      console.error('Error fetching questions:', error)
    } finally {
      setLoading(false)
    }
  }

  // Helper function to format time
  function formatTimeAgo(timestamp: number): string {
    const now = Date.now()
    const seconds = Math.floor((now - timestamp * 1000) / 1000)

    if (seconds < 60) return 'just now'
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    if (days < 7) return `${days}d ago`
    const weeks = Math.floor(days / 7)
    if (weeks < 4) return `${weeks}w ago`
    const months = Math.floor(days / 30)
    if (months < 12) return `${months}mo ago`
    const years = Math.floor(days / 365)
    return `${years}y ago`
  }

  // Tab Filtering Logic
  const filteredQuestions = useMemo(() => {
    let list = questions

    // Apply tab filter
    if (activeTab === 'latest') {
      // Latest: Show newest activity (sorted by updated_at or created_at)
      list = [...questions].sort((a, b) => {
        const aTime = Math.max(a.updated_at, a.created_at)
        const bTime = Math.max(b.updated_at, b.created_at)
        return bTime - aTime
      })
    } else if (activeTab === 'top') {
      // Top: Only questions with upvotes > 0, sorted by upvotes
      list = questions.filter((q) => q.upvotes > 0).sort((a, b) => b.upvotes - a.upvotes)
    } else if (activeTab === 'unanswered') {
      // Unanswered: Only questions without answers
      list = questions.filter((q) => !q.has_answer)
    }
    // 'all' shows everything (no filter)

    // Apply search if active
    if (searchQuery) {
      list = list.filter(
        (q) =>
          q.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          q.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())) ||
          q.topic_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          q.subtopic_name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    return list
  }, [questions, activeTab, searchQuery])

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-400">Loading your contributions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header Section - More Compact */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-gray-100 mb-2">
                My Contributions
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Track and manage your interview questions
              </p>
            </div>
            <Link
              href="/interview/community/question/new"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium text-sm transition-colors shadow-sm"
            >
              <Plus size={16} />
              Ask Question
            </Link>
          </div>

          {/* Search Bar - Compact */}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your questions..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all outline-none text-slate-900 dark:text-slate-200"
            />
          </div>
        </div>

        {/* Stats Summary - Compact */}
        {questions.length > 0 && (
          <div className="mb-4 grid grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                {questions.length}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Total Questions</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                {questions.filter((q) => q.has_answer).length}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Answered</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                {questions.reduce((sum, q) => sum + q.upvotes, 0)}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Total Upvotes</p>
            </div>
          </div>
        )}

        {/* Tabs - Compact */}
        <div className="flex items-center gap-1 mb-6 border-b border-slate-200 dark:border-white/15">
          {[
            { id: 'all', label: 'All', count: questions.length },
            { id: 'latest', label: 'Latest', count: questions.length },
            { id: 'top', label: 'Top', count: questions.filter((q) => q.upvotes > 0).length },
            { id: 'unanswered', label: 'Unanswered', count: questions.filter((q) => !q.has_answer).length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
              <span className="ml-1.5 text-xs opacity-60">({tab.count})</span>
            </button>
          ))}
        </div>

        {/* Questions List - Compact Row Style */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-xl overflow-hidden shadow-sm">
          {filteredQuestions.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {filteredQuestions.map((q) => (
                <Link
                  key={q.id}
                  href={`/interview/community/question/${q.id}`}
                  className="group relative flex items-center gap-4 py-3.5 px-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-all cursor-pointer"
                >
                  {/* Upvotes */}
                  <div className="flex flex-col items-center gap-1 min-w-[40px]">
                    <ArrowUpCircle className="w-5 h-5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                    <span className="text-[11px] font-bold text-slate-500 tabular-nums">{q.upvotes}</span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {q.title}
                      </h3>
                      {q.tags?.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-white/5 text-slate-500 font-medium border border-transparent dark:border-white/5"
                        >
                          {tag}
                        </span>
                      ))}
                      {q.status === 'pending' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold">
                          Pending
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span
                        className={`font-bold uppercase tracking-tighter ${
                          q.difficulty === 'hard'
                            ? 'text-rose-500'
                            : q.difficulty === 'medium'
                            ? 'text-amber-500'
                            : 'text-emerald-500'
                        }`}
                      >
                        {q.difficulty}
                      </span>
                      <span className="opacity-30">•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatTimeAgo(q.created_at)}
                      </span>
                      <span className="opacity-30">•</span>
                      <span className="font-medium text-indigo-600 dark:text-indigo-400">
                        {q.subtopic_name}
                      </span>
                      {!q.has_answer && (
                        <>
                          <span className="opacity-30">•</span>
                          <span className="text-rose-500 font-medium">No answers</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="hidden md:flex items-center gap-5 text-slate-400">
                    <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span className="text-[11px] font-mono">{q.comment_count}</span>
                    </div>
                    <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <Eye className="w-3.5 h-3.5" />
                      <span className="text-[11px] font-mono">{q.view_count}</span>
                    </div>
                    <div className="h-4 w-[1px] bg-slate-200 dark:bg-white/10" />
                    <div className="p-1.5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-md transition-colors">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-16 text-center">
              <p className="text-slate-500 dark:text-slate-400 mb-3">
                {searchQuery ? 'No questions match your search' : `No ${activeTab} questions found`}
              </p>
              <button
                onClick={() => {
                  setActiveTab('all')
                  setSearchQuery('')
                }}
                className="text-indigo-600 dark:text-indigo-400 text-sm font-medium hover:underline"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
