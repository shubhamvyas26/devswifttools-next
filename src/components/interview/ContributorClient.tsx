'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { PageHead, PageFrame } from '@/components/common/PageHead'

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

  const tabs = [
    { id: 'all', label: 'All', count: questions.length },
    { id: 'latest', label: 'Latest activity', count: questions.length },
    { id: 'top', label: 'Voted', count: questions.filter((q) => q.upvotes > 0).length },
    { id: 'unanswered', label: 'Unanswered', count: questions.filter((q) => !q.has_answer).length },
  ]

  return (
    <PageFrame>
      <PageHead
        crumbs={[{ href: '/community', label: 'Interview board' }, { href: '/community/contribute', label: 'My contributions' }]}
        title="My contributions"
        claim={user.name ? `Questions you have posted, ${user.name.split(' ')[0]}, and where each one stands.` : 'Questions you have posted, and where each one stands.'}
        actions={<Link className="btn btn-primary" href="/community/community/question/new">Post a question</Link>}
      />

      <div className="q-search">
        <div className="seg" role="tablist" aria-label="Filter your questions">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={activeTab === t.id} onClick={() => setActiveTab(t.id)}>
              {t.label} <small style={{ fontFamily: 'var(--mono)', fontWeight: 500, color: 'var(--dim)' }}>{t.count}</small>
            </button>
          ))}
        </div>
        <label className="sr" htmlFor="mine-q">Search your questions</label>
        <input id="mine-q" type="search" className="ctl" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search your questions" />
      </div>

      {loading ? (
        <p className="box empty" style={{ marginTop: 32 }} role="status">Loading your questions…</p>
      ) : filteredQuestions.length > 0 ? (
        <ul className="list" style={{ marginTop: 32 }}>
          {filteredQuestions.map((q) => (
            <li key={q.id}>
              <Link href={`/community/community/question/${q.id}`} className="qrow">
                <span>
                  <h3>{q.title}</h3>
                  <span className="meta-line">
                    {q.status === 'pending' && <span className="pill warn">Awaiting review</span>}
                    {q.status === 'rejected' && <span className="pill err">Not approved</span>}
                    <span className="pill">{q.difficulty}</span>
                    <span>{q.subtopic_name}</span>
                    <span>{formatTimeAgo(q.created_at)}</span>
                    {!q.has_answer && <span>No answer yet</span>}
                  </span>
                </span>
                <span className="counts">
                  <span><b>{q.upvotes}</b> votes</span>
                  <span><b>{q.comment_count}</b> comments</span>
                  <span><b>{q.view_count}</b> views</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="box empty" style={{ marginTop: 32 }}>
          <p style={{ color: 'var(--ink)', fontWeight: 700 }}>
            {questions.length === 0 ? "You haven't posted a question yet." : searchQuery ? 'Nothing matches that search.' : 'Nothing in this view.'}
          </p>
          <p style={{ marginTop: 16 }}>
            {questions.length === 0
              ? <Link className="btn btn-primary" href="/community/community/question/new">Post your first question</Link>
              : <button type="button" className="btn btn-quiet" onClick={() => { setActiveTab('all'); setSearchQuery('') }}>Show all</button>}
          </p>
        </div>
      )}
    </PageFrame>
  )
}
