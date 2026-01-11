import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { MessageSquare, Eye, ThumbsUp, ArrowRight } from 'lucide-react'
import DifficultyBadge from '../shared/DifficultyBadge'
import TopicBadge from '../shared/TopicBadge'
import CompanyTag from '../shared/CompanyTag'

interface QuestionCardProps {
  question: {
    id: string
    title: string
    description?: string
    topic: string
    sub_topic?: string
    difficulty?: string
    role?: string
    companies?: Array<{ name: string; role?: string; year?: number }>
    tags?: string[]
    upvotes: number
    answer_count: number
    view_count: number
    created_at: string
    author?: {
      full_name?: string
      email?: string
    }
  }
  href: string
}

export default function QuestionCard({ question, href }: QuestionCardProps) {
  return (
    <Link
      href={href}
      className="group block p-5 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-2xl hover:shadow-xl hover:shadow-indigo-500/10 dark:hover:shadow-indigo-900/10 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 transition-all duration-300"
    >
      <div className="flex items-start gap-4">
        {/* Vote Count */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <ThumbsUp className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{question.upvotes}</span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title */}
          <h3 className="text-lg font-bold text-slate-900 dark:text-gray-100 mb-2 line-clamp-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
            {question.title}
          </h3>

          {/* Description */}
          {question.description && (
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3 line-clamp-2">
              {question.description}
            </p>
          )}

          {/* Role Badge */}
          {question.role && (
            <div className="mb-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-medium rounded-full">
                👤 {question.role}
              </span>
            </div>
          )}

          {/* Badges */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <TopicBadge topic={question.topic} subTopic={question.sub_topic} />
            {question.difficulty && (
              <DifficultyBadge difficulty={question.difficulty} />
            )}
            {question.companies?.slice(0, 2).map((company, idx) => (
              <CompanyTag key={idx} company={company} />
            ))}
          </div>

          {/* Tags */}
          {question.tags && question.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {question.tags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded"
                >
                  {tag}
                </span>
              ))}
              {question.tags.length > 4 && (
                <span className="px-2 py-0.5 text-xs text-slate-500 dark:text-slate-500">
                  +{question.tags.length - 4}
                </span>
              )}
            </div>
          )}

          {/* Stats Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-200/60 dark:border-white/15">
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="font-medium">{question.answer_count}</span>
              </div>
              <div className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                <span>{question.view_count}</span>
              </div>
              <span>
                {formatDistanceToNow(new Date(question.created_at), {
                  addSuffix: true,
                })}
              </span>
            </div>

            <div className="flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
              <span>View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>
    </Link>
  )
}
