import { db } from '@/lib/db/turso'
import { requireAdmin } from '@/lib/auth-helpers'
import Link from 'next/link'
import { Shield, CheckCircle, XCircle, Clock, Sparkles } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import DifficultyBadge from '@/components/interview/shared/DifficultyBadge'
import TopicBadge from '@/components/interview/shared/TopicBadge'
import ModerationActions from '@/components/interview/moderation/ModerationActions'

export const revalidate = 60 // Revalidate every minute for moderation

export const metadata = {
  title: 'Moderation Dashboard - Interview Prep | DevSwiftTools',
  description: 'Review and manage community contributions',
}

interface Question {
  id: string
  title: string
  question_content: string
  answer_content: string | null
  topic_id: string
  subtopic_id: string
  difficulty: string
  company_ids: string
  tags: string
  status: string
  created_at: number
  author_id: string | null
  author_name: string | null
  author_email: string | null
  topic_name: string
  topic_slug: string
  subtopic_name: string
  subtopic_slug: string
}

export default async function ModerationPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>
}) {
  // Require admin access
  const user = await requireAdmin()

  const params = await searchParams
  const status = params.status || 'pending'
  const page = parseInt(params.page || '1')
  const limit = 20
  const offset = (page - 1) * limit

  // Build WHERE clause
  const conditions: string[] = []
  const args: any[] = []

  if (status !== 'all') {
    conditions.push('q.status = ?')
    args.push(status)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  // Get count
  const countResult = await db.execute({
    sql: `SELECT COUNT(*) as total
          FROM questions q
          ${whereClause}`,
    args
  })
  const count = (countResult.rows[0] as any).total || 0

  // Get questions with joins
  const questionsResult = await db.execute({
    sql: `SELECT
            q.id,
            q.title,
            q.question_content,
            q.answer_content,
            q.topic_id,
            q.subtopic_id,
            q.difficulty,
            q.company_ids,
            q.tags,
            q.status,
            q.created_at,
            q.author_id,
            u.name as author_name,
            u.email as author_email,
            t.name as topic_name,
            t.slug as topic_slug,
            st.name as subtopic_name,
            st.slug as subtopic_slug
          FROM questions q
          JOIN topics t ON q.topic_id = t.id
          JOIN subtopics st ON q.subtopic_id = st.id
          LEFT JOIN users u ON q.author_id = u.id
          ${whereClause}
          ORDER BY q.created_at DESC
          LIMIT ? OFFSET ?`,
    args: [...args, limit, offset]
  })

  const questions = questionsResult.rows as unknown as Question[]
  const totalPages = Math.ceil(count / limit)

  // Get stats by status
  const statsResult = await db.execute({
    sql: `SELECT
            status,
            COUNT(*) as count
          FROM questions
          GROUP BY status`,
    args: []
  })

  const stats = {
    pending: 0,
    approved: 0,
    rejected: 0,
  }

  statsResult.rows.forEach((row: any) => {
    if (row.status in stats) {
      stats[row.status as keyof typeof stats] = row.count
    }
  })

  return (
    <div className="relative z-10">
      {/* Background Pattern */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 text-xs font-semibold tracking-wide uppercase mb-3">
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Moderation</span>
          </div>
          <h1 className="text-4xl font-extrabold text-slate-900 dark:text-gray-100 mb-2">
            Moderation Dashboard
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Review and manage community question submissions
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <Link
            href="/interview/moderation?status=pending"
            className="p-5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-white/15 hover:border-orange-500/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                <Clock className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                  {stats.pending}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">Pending Review</p>
              </div>
            </div>
          </Link>

          <Link
            href="/interview/moderation?status=approved"
            className="p-5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-white/15 hover:border-green-500/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                  {stats.approved}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">Approved</p>
              </div>
            </div>
          </Link>

          <Link
            href="/interview/moderation?status=rejected"
            className="p-5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-white/15 hover:border-red-500/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 dark:text-gray-100">
                  {stats.rejected}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">Rejected</p>
              </div>
            </div>
          </Link>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto">
          {['pending', 'approved', 'rejected', 'all'].map((s) => (
            <Link
              key={s}
              href={`/interview/moderation?status=${s}`}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all whitespace-nowrap ${
                status === s
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-white/15 hover:border-indigo-500/50'
              }`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Link>
          ))}
        </div>

        {/* Questions List */}
        {questions && questions.length > 0 ? (
          <div className="space-y-4 mb-8">
            {questions.map((question: Question) => (
              <div
                key={question.id}
                className="p-6 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-white/15"
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-3">
                      <span
                        className={`px-2 py-1 text-xs font-semibold rounded ${
                          question.status === 'pending'
                            ? 'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400'
                            : question.status === 'approved'
                            ? 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400'
                            : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                        }`}
                      >
                        {question.status.toUpperCase()}
                      </span>
                      <TopicBadge
                        topic={question.topic_slug}
                        subTopic={question.subtopic_slug}
                      />
                      {question.difficulty && (
                        <DifficultyBadge difficulty={question.difficulty} />
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-slate-900 dark:text-gray-100 mb-2">
                      {question.title}
                    </h3>

                    <div className="prose dark:prose-invert max-w-none text-sm mb-3">
                      <p className="text-slate-600 dark:text-slate-400 line-clamp-3">
                        {question.question_content}
                      </p>
                    </div>

                    {question.answer_content && (
                      <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/10 rounded-lg border border-green-200 dark:border-green-800">
                        <p className="text-xs font-medium text-green-700 dark:text-green-300 mb-1">
                          ✓ Has Answer
                        </p>
                        <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                          {question.answer_content.substring(0, 150)}...
                        </p>
                      </div>
                    )}

                    {JSON.parse(question.company_ids || '[]').length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {JSON.parse(question.company_ids || '[]').map((companyId: string, idx: number) => (
                          <span
                            key={idx}
                            className="px-2 py-1 text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded"
                          >
                            {companyId}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200/60 dark:border-white/15">
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Submitted by{' '}
                    <span className="font-medium">
                      {question.author_name || question.author_email || 'Anonymous'}
                    </span>
                    {' · '}
                    {formatDistanceToNow(new Date(question.created_at * 1000), { addSuffix: true })}
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/interview/community/question/${question.id}`}
                      className="px-3 py-1.5 bg-slate-600 hover:bg-slate-700 text-white text-xs font-medium rounded transition-colors"
                    >
                      View Details
                    </Link>
                    {question.status === 'pending' && (
                      <ModerationActions questionId={question.id} />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-white/15">
            <p className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
              No questions found
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {status === 'pending'
                ? 'All caught up! No pending questions to review.'
                : `No ${status} questions at the moment.`}
            </p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2">
            {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => {
              const p = i + 1
              return (
                <Link
                  key={p}
                  href={`/interview/moderation?status=${status}&page=${p}`}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    p === page
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-white/15 hover:border-indigo-500/50'
                  }`}
                >
                  {p}
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
