'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpCircle, ChevronDown, Clock, Eye, Hash, MessageSquare } from 'lucide-react'

interface Question {
  id: string
  title: string
  topic_name: string
  difficulty: string
  tags: string[]
  upvotes: number
  comment_count: number
  view_count: number
  created_at_label: string
  author: {
    full_name: string
    email: string | null
  } | null
}

interface CommunityClientProps {
  groupedQuestions: Record<string, Question[]>
}

export default function CommunityClient({ groupedQuestions }: CommunityClientProps) {
  return (
    <>
      {Object.entries(groupedQuestions).map(([topic, questions]) => (
        <TopicSection key={topic} topic={topic} questions={questions} />
      ))}
    </>
  )
}

const QuestionRow = ({ question }: { question: Question }) => (
  <Link
    href={`/interview/community/question/${question.id}`}
    className="group relative flex items-center gap-4 py-3.5 px-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-all cursor-pointer border-b border-slate-100 dark:border-white/[0.05] last:border-0"
  >
    <div className="flex flex-col items-center gap-1 min-w-[40px]">
      <ArrowUpCircle className="w-5 h-5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
      <span className="text-[11px] font-bold text-slate-500 tabular-nums">{question.upvotes}</span>
    </div>

    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 mb-1">
        <h3 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
          {question.title}
        </h3>
        {question.tags?.slice(0, 2).map((tag, idx) => (
          <span key={idx} className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-white/5 text-slate-500 font-medium border border-transparent dark:border-white/5">
            {tag}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-3 text-[11px] text-slate-400">
        <span className={`font-bold uppercase tracking-tighter ${
          question.difficulty === 'hard' ? 'text-rose-500' :
          question.difficulty === 'medium' ? 'text-amber-500' : 'text-emerald-500'
        }`}>
          {question.difficulty}
        </span>
        <span className="opacity-30">•</span>
        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {question.created_at_label}</span>
        <span className="opacity-30">•</span>
        <span className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
          {question.author?.full_name || 'Anonymous'}
        </span>
      </div>
    </div>

    <div className="hidden md:flex items-center gap-5 text-slate-400">
      <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
        <MessageSquare className="w-3.5 h-3.5" />
        <span className="text-[11px] font-mono">{question.comment_count}</span>
      </div>
      <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
        <Eye className="w-3.5 h-3.5" />
        <span className="text-[11px] font-mono">{question.view_count}</span>
      </div>
      <div className="h-4 w-[1px] bg-slate-200 dark:bg-white/10" />
      <div className="p-1.5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-md transition-colors">
        <ArrowRight className="w-4 h-4" />
      </div>
    </div>
  </Link>
)

const TopicSection = ({ topic, questions }: { topic: string; questions: Question[] }) => {
  const [isExpanded, setIsExpanded] = useState(true)

  return (
    <div className="mb-6 overflow-hidden rounded-xl border border-slate-200/60 dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] shadow-sm transition-all hover:shadow-md">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center justify-between w-full px-5 py-4 bg-slate-50/50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/[0.05] group"
      >
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs shadow-sm">
            <Hash className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-left">
            <span className="block text-[12px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider">
              {topic}
            </span>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-300 ${isExpanded ? '' : '-rotate-90'}`} />
      </button>

      <div className={`transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0 overflow-hidden'}`}>
        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {questions.map(q => <QuestionRow key={q.id} question={q} />)}
        </div>
      </div>
    </div>
  )
}
