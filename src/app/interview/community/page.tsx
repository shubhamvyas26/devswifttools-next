import { db } from '@/lib/db/turso'
import Link from 'next/link'
import { ArrowRight, Plus, Sparkles } from 'lucide-react'
import CommunityClient from '@/components/interview/CommunityClient'

export const revalidate = 300 // Revalidate every 5 minutes

export const metadata = {
  title: 'Community Questions - Interview Prep | DevSwiftTools',
  description: 'Browse interview questions shared by the community',
}

interface Question {
  id: string
  title: string
  question_content: string
  topic_id: string
  subtopic_id: string
  difficulty: string
  company_ids: string
  tags: string
  upvotes: number
  view_count: number
  comment_count: number
  created_at: number
  author_name: string | null
  author_email: string | null
  topic_name: string
  topic_slug: string
  subtopic_name: string
  subtopic_slug: string
}

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; topic?: string; difficulty?: string; subtopic?: string; q?: string }>
}) {
  const params = await searchParams
  const page = parseInt(params.page || '1')
  const limit = 20
  const offset = (page - 1) * limit
  const searchQuery = params.q

  let questions: Question[] = []
  let count = 0

  try {
    // Build WHERE clause conditions
    const conditions: string[] = ['q.status = ?']
    const args: any[] = ['approved']

    // Topic filter (using slug)
    if (params.topic) {
      conditions.push('t.slug = ?')
      args.push(params.topic)
    }

    // Difficulty filter
    if (params.difficulty) {
      conditions.push('q.difficulty = ?')
      args.push(params.difficulty)
    }

    // Subtopic filter (using slug)
    if (params.subtopic) {
      conditions.push('st.slug = ?')
      args.push(params.subtopic)
    }

    // Search query (simple LIKE search)
    if (searchQuery) {
      conditions.push('(q.title LIKE ? OR q.question_content LIKE ?)')
      args.push(`%${searchQuery}%`, `%${searchQuery}%`)
    }

    const whereClause = conditions.join(' AND ')

    // Get count
    const countResult = await db.execute({
      sql: `SELECT COUNT(*) as total
            FROM questions q
            JOIN topics t ON q.topic_id = t.id
            JOIN subtopics st ON q.subtopic_id = st.id
            WHERE ${whereClause}`,
      args
    })
    count = (countResult.rows[0] as any).total || 0

    // Get questions with joins
    const questionsResult = await db.execute({
      sql: `SELECT
              q.id,
              q.title,
              q.question_content,
              q.topic_id,
              q.subtopic_id,
              q.difficulty,
              q.company_ids,
              q.tags,
              q.upvotes,
              q.view_count,
              q.comment_count,
              q.created_at,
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
            WHERE ${whereClause}
            ORDER BY q.created_at DESC
            LIMIT ? OFFSET ?`,
      args: [...args, limit, offset]
    })

    questions = questionsResult.rows as unknown as Question[]
  } catch (error) {
    console.error('Error fetching questions:', error)
    questions = []
    count = 0
  }

  const totalPages = Math.ceil(count / limit)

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

  // Transform and group questions for the client component
  const transformedQuestions = questions.map(q => ({
    id: q.id,
    title: q.title,
    description: q.question_content?.substring(0, 200) || '',
    topic: q.topic_slug,
    sub_topic: q.subtopic_slug,
    topic_name: q.topic_name,
    difficulty: q.difficulty,
    companies: JSON.parse(q.company_ids || '[]'),
    tags: JSON.parse(q.tags || '[]'),
    upvotes: q.upvotes,
    comment_count: q.comment_count,
    view_count: q.view_count,
    created_at: new Date(q.created_at * 1000).toISOString(),
    created_at_label: formatTimeAgo(q.created_at),
    author: q.author_name ? {
      full_name: q.author_name,
      email: q.author_email
    } : null
  }))

  // Group questions by topic on server
  const groupedQuestions: Record<string, typeof transformedQuestions> = {}
  transformedQuestions.forEach(q => {
    const key = q.sub_topic || 'General'
    if (!groupedQuestions[key]) {
      groupedQuestions[key] = []
    }
    groupedQuestions[key].push(q)
  })

  return (
    <div className="">
      <div className="relative z-10 max-w-360 mx-auto px-4">
        <div className="max-w-360 mx-auto px-4 py-8">
          <header className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold tracking-[0.15em] uppercase">
                <Sparkles className="w-3 h-3" /> Community Hub
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight dark:text-white">
                Recent <span className="text-slate-400 font-light">Threads</span>
              </h1>
            </div>

            <Link
              href="/interview/community/question/new"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-[12px] font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" /> New Question
            </Link>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 space-y-4">
              {Object.keys(groupedQuestions).length > 0 ? (
                <CommunityClient groupedQuestions={groupedQuestions} />
              ) : (
                <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-white/15">
                  <div className="max-w-md mx-auto">
                    <p className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                      No questions found
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
                      {searchQuery || params.topic || params.difficulty || params.subtopic
                        ? 'Try adjusting your search or filters'
                        : 'Be the first to share an interview question'}
                    </p>
                    <Link
                      href="/interview/community/question/new"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ask First Question</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <aside className="lg:col-span-4 space-y-6">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#0B0F1A] border border-slate-200/60 dark:border-white/[0.08] shadow-sm">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">Quick Stats</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5">
                    <span className="block text-lg font-bold text-indigo-500">{Object.keys(groupedQuestions).length}</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Sub Topics</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5">
                    <span className="block text-lg font-bold text-emerald-500">{count}</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Questions</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-8">
            {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => {
              const p = i + 1
              const urlParams = new URLSearchParams()
              urlParams.set('page', p.toString())
              if (params.q) urlParams.set('q', params.q)
              if (params.topic) urlParams.set('topic', params.topic)
              if (params.difficulty) urlParams.set('difficulty', params.difficulty)
              if (params.subtopic) urlParams.set('subtopic', params.subtopic)

              return (
                <Link
                  key={p}
                  href={`/interview/community?${urlParams.toString()}`}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    p === page
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-white/15 hover:border-indigo-500/50 dark:hover:border-indigo-500/50'
                  }`}
                >
                  {p}
                </Link>
              )
            })}
            {totalPages > 10 && (
              <span className="px-4 py-2 text-sm text-slate-500 dark:text-slate-400">
                ...
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
