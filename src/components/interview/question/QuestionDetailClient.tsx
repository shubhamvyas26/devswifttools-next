'use client'

import Link from 'next/link'
import MarkdownRenderer, { outline, slugify } from '@/components/interview/shared/MarkdownRenderer'
import { PageHead, PageFrame } from '@/components/common/PageHead'
import { CopyButton } from '@/components/docs/CopyButton'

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

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

export default function QuestionDetailClient({ question, relatedTopics, nextQuestionUrl, prevQuestionUrl }: QuestionDetailClientProps) {
  const toc = question.answer_content ? outline(question.answer_content) : []
  const shared = question.question_count && question.question_count > 1 ? question.question_count - 1 : 0

  return (
    <PageFrame>
      <PageHead
        crumbs={[
          { href: '/community', label: 'Interview board' },
          { href: '/community/community', label: 'Community questions' },
          { href: `/community/community/question/${question.id}`, label: question.subtopic_name },
        ]}
        title={question.title}
        actions={<CopyButton className="btn btn-quiet" label="Copy link" text={`https://devswifttools.com/community/community/question/${question.id}`} />}
      />
      <div className="meta-line" style={{ marginTop: 16 }}>
        <span className="pill">{question.difficulty}</span>
        <span>{question.topic_name}</span>
        <span>{question.created_at_label}</span>
        <span>{plural(question.view_count, 'view')}</span>
        <span>{plural(question.upvotes, 'vote')}</span>
        {question.answer_author_name && <span>Answered by {question.answer_author_name}</span>}
      </div>

      <div className={`read${toc.length > 2 ? '' : ' solo'}`} style={{ marginTop: 40 }}>
        {toc.length > 2 && (
          <nav className="side" aria-label="On this page">
            <h4>On this page</h4>
            <ul>{toc.map((h) => <li key={h}><a href={`#${slugify(h)}`}>{h}</a></li>)}</ul>
          </nav>
        )}
        <article>
          {question.answer_content ? (
            <>
              {shared > 0 && <p className="meta-line" style={{ margin: '0 0 20px' }}>This answer also covers {plural(shared, 'other question')}.</p>}
              <MarkdownRenderer content={question.answer_content} />
            </>
          ) : (
            <div className="box empty" style={{ maxWidth: '72ch' }}>
              <p style={{ color: 'var(--ink)', fontWeight: 700 }}>Nobody has answered this yet.</p>
              <p style={{ marginTop: 4 }}>Answers are written by the community and reviewed before they appear.</p>
            </div>
          )}

          <div className="prose">
            {question.youtube_url && (
              <>
                <h2>Video explanation</h2>
                <div className="video">
                  <iframe
                    src={question.youtube_url.replace('watch?v=', 'embed/')}
                    title={`Video explanation: ${question.title}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </>
            )}

            {question.blog_urls && question.blog_urls.length > 0 && (
              <>
                <h2>Further reading</h2>
                <ul>
                  {question.blog_urls.map((url) => (
                    <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{url.replace(/^https?:\/\/(www\.)?/, '')}</a></li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {(question.tags.length > 0 || relatedTopics.length > 0) && (
            <div className="meta-line" style={{ marginTop: 40 }}>
              {question.tags.map((t) => <span key={t}>#{t}</span>)}
              {relatedTopics.map((t) => <span key={t} style={{ opacity: 0.75 }}>#{t}</span>)}
            </div>
          )}

          <nav className="pager" aria-label="More questions in this topic">
            {prevQuestionUrl ? <Link href={prevQuestionUrl}><small>Previous</small>Previous question in {question.subtopic_name}</Link> : <span />}
            {nextQuestionUrl ? <Link href={nextQuestionUrl} className="next"><small>Next</small>Next question in {question.subtopic_name}</Link> : <span />}
          </nav>
        </article>
      </div>
    </PageFrame>
  )
}
