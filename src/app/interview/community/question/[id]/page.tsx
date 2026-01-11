import { db } from '@/lib/db/turso'
import { getCurrentUser } from '@/lib/auth-helpers'
import { notFound } from 'next/navigation'
import QuestionDetailClient from '@/components/interview/question/QuestionDetailClient'

export const revalidate = 300 // ISR: Revalidate every 5 minutes

export async function generateStaticParams() {
  const result = await db.execute({
    sql: 'SELECT id FROM questions WHERE status = ? LIMIT 100',
    args: ['approved']
  })

  return result.rows.map((q: any) => ({ id: q.id }))
}

interface QuestionData {
  id: string
  title: string
  question_content: string
  answer_content: string | null
  topic_id: string
  subtopic_id: string
  difficulty: string
  company_ids: string
  tags: string
  youtube_url: string | null
  blog_urls: string | null
  upvotes: number
  view_count: number
  comment_count: number
  created_at: number
  author_id: string | null
  author_name: string | null
  author_email: string | null
  topic_name: string
  topic_slug: string
  subtopic_name: string
  subtopic_slug: string
  answer_id: string | null
  answer_author_id: string | null
  answer_author_name: string | null
  is_primary: number | null
  question_count: number | null
}

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const user = await getCurrentUser()

  // Get question with joins
  const questionResult = await db.execute({
    sql: `SELECT
            q.id,
            q.title,
            q.question_content,
            q.answer_content as legacy_answer_content,
            q.topic_id,
            q.subtopic_id,
            q.difficulty,
            q.company_ids,
            q.tags,
            q.youtube_url as legacy_youtube_url,
            q.blog_urls as legacy_blog_urls,
            q.upvotes,
            q.view_count,
            q.comment_count,
            q.created_at,
            q.author_id,
            u.name as author_name,
            u.email as author_email,
            t.name as topic_name,
            t.slug as topic_slug,
            st.name as subtopic_name,
            st.slug as subtopic_slug,
            a.id as answer_id,
            a.content as answer_content,
            a.youtube_url as youtube_url,
            a.blog_urls as blog_urls,
            a.author_id as answer_author_id,
            au.name as answer_author_name,
            qa.is_primary,
            a.question_count
          FROM questions q
          JOIN topics t ON q.topic_id = t.id
          JOIN subtopics st ON q.subtopic_id = st.id
          LEFT JOIN users u ON q.author_id = u.id
          LEFT JOIN question_answers qa ON q.id = qa.question_id AND (qa.is_primary = 1 OR qa.is_primary IS NULL)
          LEFT JOIN answers a ON qa.answer_id = a.id
          LEFT JOIN users au ON a.author_id = au.id
          WHERE q.id = ? AND q.status = ?`,
    args: [id, 'approved']
  })

  if (!questionResult.rows[0]) {
    notFound()
  }

  const rawQuestion = questionResult.rows[0] as any

  // Merge legacy answer data with new shared answer data
  const question: QuestionData = {
    ...rawQuestion,
    answer_content: rawQuestion.answer_content || rawQuestion.legacy_answer_content,
    youtube_url: rawQuestion.youtube_url || rawQuestion.legacy_youtube_url,
    blog_urls: rawQuestion.blog_urls || rawQuestion.legacy_blog_urls,
  }

  // Increment view count asynchronously (fire and forget)
  db.execute({
    sql: 'UPDATE questions SET view_count = view_count + 1 WHERE id = ?',
    args: [id]
  }).catch(() => {}) // Ignore errors

  // Parse JSON fields
  const tags = JSON.parse(question.tags || '[]')
  const blogUrls = JSON.parse(question.blog_urls || '[]')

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

  // Get related questions for next/prev navigation
  const relatedQuestionsResult = await db.execute({
    sql: `SELECT id, title
          FROM questions
          WHERE topic_id = ? AND subtopic_id = ? AND status = ? AND id != ?
          ORDER BY created_at DESC
          LIMIT 10`,
    args: [question.topic_id, question.subtopic_id, 'approved', id]
  })

  const relatedQuestions = relatedQuestionsResult.rows as any[]
  const currentIndex = relatedQuestions.findIndex(q => q.id === id)
  const nextQuestion = relatedQuestions[currentIndex + 1]
  const prevQuestion = relatedQuestions[currentIndex - 1]

  // Calculate progress based on position in related questions
  const totalQuestions = relatedQuestions.length + 1
  const currentPosition = currentIndex >= 0 ? currentIndex + 1 : 1
  const progress = Math.round((currentPosition / totalQuestions) * 100)

  // Get all questions in this subtopic to determine related topics
  const subtopicQuestionsResult = await db.execute({
    sql: `SELECT DISTINCT tags
          FROM questions
          WHERE subtopic_id = ? AND status = ?
          LIMIT 20`,
    args: [question.subtopic_id, 'approved']
  })

  // Extract unique tags for related topics
  const allTags = new Set<string>()
  subtopicQuestionsResult.rows.forEach((row: any) => {
    const questionTags = JSON.parse(row.tags || '[]')
    questionTags.forEach((tag: string) => allTags.add(tag))
  })

  // Remove current question's tags and limit to 8
  const relatedTopics = Array.from(allTags)
    .filter(tag => !tags.includes(tag))
    .slice(0, 8)

  // Transform question data for client component
  const transformedQuestion = {
    id: question.id,
    title: question.title,
    question_content: question.question_content,
    answer_content: question.answer_content,
    topic_name: question.topic_name,
    subtopic_name: question.subtopic_name,
    difficulty: question.difficulty,
    tags: tags,
    upvotes: question.upvotes,
    view_count: question.view_count,
    comment_count: question.comment_count,
    created_at_label: formatTimeAgo(question.created_at),
    author_name: question.author_name,
    answer_author_name: question.answer_author_name,
    question_count: question.question_count,
    youtube_url: question.youtube_url,
    blog_urls: blogUrls
  }

  return (
    <QuestionDetailClient
      question={transformedQuestion}
      relatedTopics={relatedTopics}
      nextQuestionUrl={nextQuestion ? `/interview/community/question/${nextQuestion.id}` : undefined}
      prevQuestionUrl={prevQuestion ? `/interview/community/question/${prevQuestion.id}` : undefined}
      currentProgress={progress}
    />
  )
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const result = await db.execute({
    sql: `SELECT q.title, q.question_content, t.name as topic_name
          FROM questions q
          JOIN topics t ON q.topic_id = t.id
          WHERE q.id = ?`,
    args: [id]
  })

  const data = result.rows[0] as any

  return {
    title: data?.title || 'Question',
    description: data?.question_content?.substring(0, 160) || `Interview question about ${data?.topic_name}`,
    openGraph: {
      title: data?.title,
      description: data?.question_content?.substring(0, 160),
      type: 'article',
    },
  }
}
