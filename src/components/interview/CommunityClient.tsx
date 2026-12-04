import Link from 'next/link'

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

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/** Community questions, one hairline list per subtopic. Counts are measured, so they sit in mono. */
export default function CommunityClient({ groupedQuestions }: CommunityClientProps) {
  return (
    <>
      {Object.entries(groupedQuestions).map(([topic, questions]) => (
        <section key={topic} aria-labelledby={`st-${topic}`}>
          <div className="section-h" style={{ marginTop: 48 }}>
            <h2 id={`st-${topic}`} className="cap" style={{ fontSize: 20 }}>{topic.replaceAll('-', ' ').replaceAll('_', ' ')}</h2>
            <small>{plural(questions.length, 'question')}</small>
          </div>
          <ul className="list">
            {questions.map((q) => (
              <li key={q.id}>
                <Link href={`/interview/community/question/${q.id}`} className="qrow">
                  <span>
                    <h3>{q.title}</h3>
                    <span className="meta-line">
                      <span className="pill">{q.difficulty}</span>
                      {q.tags?.slice(0, 3).map((t) => <span key={t}>#{t}</span>)}
                      <span>{q.author?.full_name || 'Anonymous'} · {q.created_at_label}</span>
                    </span>
                  </span>
                  <span className="counts" aria-label={`${plural(q.upvotes, 'vote')}, ${plural(q.comment_count, 'comment')}, ${plural(q.view_count, 'view')}`}>
                    <span><b>{q.upvotes}</b> votes</span>
                    <span><b>{q.comment_count}</b> comments</span>
                    <span><b>{q.view_count}</b> views</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
