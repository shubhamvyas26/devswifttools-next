import { db } from '@/lib/db/turso'
import { requireAdmin } from '@/lib/auth-helpers'
import Link from 'next/link'
import { PageHead, PageFrame } from '@/components/common/PageHead'
import { formatDistanceToNow } from 'date-fns'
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

  const views = [
    { id: 'pending', label: 'Awaiting review', count: stats.pending },
    { id: 'approved', label: 'Approved', count: stats.approved },
    { id: 'rejected', label: 'Rejected', count: stats.rejected },
    { id: 'all', label: 'All', count: stats.pending + stats.approved + stats.rejected },
  ]
  const tone = (st: string) => (st === 'approved' ? 'ok' : st === 'rejected' ? 'err' : 'warn')

  return (
    <PageFrame>
      <PageHead
        crumbs={[{ href: '/community', label: 'Interview board' }, { href: '/community/moderation', label: 'Moderation' }]}
        title="Moderation"
        claim={`Review what the community submits before it goes live. Signed in as ${user.name || 'an admin'}.`}
      />

      <nav className="seg" aria-label="Filter by status" style={{ marginTop: 40 }}>
        {views.map((v) => (
          <Link key={v.id} href={`/community/moderation?status=${v.id}`} aria-current={status === v.id ? 'page' : undefined}>
            {v.label} <small style={{ fontFamily: 'var(--mono)', fontWeight: 500, color: 'var(--dim)' }}>{v.count}</small>
          </Link>
        ))}
      </nav>

      {questions && questions.length > 0 ? (
        <ul className="list" style={{ marginTop: 24 }}>
          {questions.map((q: Question) => {
            const companies: string[] = JSON.parse(q.company_ids || '[]')
            return (
              <li key={q.id}>
                <div className="item">
                  <span className="meta-line" style={{ marginTop: 0, marginBottom: 8 }}>
                    <span className={`pill ${tone(q.status)}`}>{q.status === 'pending' ? 'Awaiting review' : q.status}</span>
                    {q.difficulty && <span className="pill">{q.difficulty}</span>}
                    <span>{q.topic_name} / {q.subtopic_name}</span>
                    {companies.map((c) => <span key={c}>{c}</span>)}
                  </span>
                  <h3>{q.title}</h3>
                  <p style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{q.question_content}</p>
                  {q.answer_content && (
                    <p style={{ fontSize: 14, color: 'var(--dim)' }}>Includes an answer: {q.answer_content.substring(0, 150)}…</p>
                  )}
                  <div className="mod-foot">
                    <span className="meta-line" style={{ marginTop: 0 }}>
                      {q.author_name || 'Anonymous'} · {formatDistanceToNow(new Date(q.created_at * 1000), { addSuffix: true })}
                    </span>
                    <span className="wb-group">
                      <Link className="wb-btn" href={`/community/community/question/${q.id}`}>Open</Link>
                      {q.status === 'pending' && <ModerationActions questionId={q.id} />}
                    </span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="box empty" style={{ marginTop: 24 }}>
          <p style={{ color: 'var(--ink)', fontWeight: 700 }}>{status === 'pending' ? 'Nothing is waiting for review.' : `No ${status} questions.`}</p>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="wb-group" aria-label="Pages" style={{ marginTop: 40, flexWrap: 'wrap' }}>
          {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/community/moderation?status=${status}&page=${p}`} className="chip" aria-current={p === page ? 'page' : undefined} aria-pressed={p === page}>{p}</Link>
          ))}
        </nav>
      )}
    </PageFrame>
  )
}
