import { db } from '@/lib/db/turso'
import Link from 'next/link'
import { PageHead, PageFrame } from '@/components/common/PageHead'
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

  const filtered = !!(searchQuery || params.topic || params.difficulty || params.subtopic)
  const pageHref = (p: number) => {
    const u = new URLSearchParams()
    u.set('page', String(p))
    if (params.q) u.set('q', params.q)
    if (params.topic) u.set('topic', params.topic)
    if (params.difficulty) u.set('difficulty', params.difficulty)
    if (params.subtopic) u.set('subtopic', params.subtopic)
    return `/interview/community?${u.toString()}`
  }

  return (
    <PageFrame>
      <PageHead
        crumbs={[{ href: '/interview', label: 'Interview board' }, { href: '/interview/community', label: 'Community questions' }]}
        title="Community questions"
        claim="Questions developers were asked in real interviews, grouped by topic and answered together."
        actions={<Link className="btn btn-primary" href="/interview/community/question/new">Post a question</Link>}
      />

      <form action="/interview/community" role="search" className="q-search">
        <label className="sr" htmlFor="q">Search questions</label>
        <input id="q" name="q" type="search" className="ctl" defaultValue={searchQuery || ''} placeholder="Search questions: LRU cache, sharding, React hooks…" />
        <button type="submit" className="btn btn-quiet">Search</button>
        <span className="meta-line" style={{ marginTop: 0 }}>{count} question{count === 1 ? '' : 's'}{filtered ? ' match' : ''}</span>
      </form>

      {Object.keys(groupedQuestions).length > 0 ? (
        <CommunityClient groupedQuestions={groupedQuestions} />
      ) : (
        <div className="box empty" style={{ marginTop: 32 }}>
          <p style={{ color: 'var(--ink)', fontWeight: 700, fontSize: 17 }}>{filtered ? 'Nothing matches that search.' : 'No questions yet.'}</p>
          <p style={{ marginTop: 4 }}>{filtered ? 'Try fewer words, or clear the filters.' : 'Be the first to share a question you were asked.'}</p>
          <p style={{ marginTop: 20 }}>
            {filtered
              ? <Link className="btn btn-quiet" href="/interview/community">Clear search</Link>
              : <Link className="btn btn-primary" href="/interview/community/question/new">Post a question</Link>}
          </p>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="wb-group" aria-label="Pages" style={{ marginTop: 40, flexWrap: 'wrap' }}>
          {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={pageHref(p)} className="chip" aria-current={p === page ? 'page' : undefined} aria-pressed={p === page}>{p}</Link>
          ))}
          {totalPages > 10 && <span className="meta-line" style={{ marginTop: 0 }}>of {totalPages}</span>}
        </nav>
      )}
    </PageFrame>
  )
}
