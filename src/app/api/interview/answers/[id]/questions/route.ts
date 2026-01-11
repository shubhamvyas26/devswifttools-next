import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { db } from '@/lib/db/turso'

/**
 * GET /api/interview/answers/[id]/questions
 * Get all questions that use this answer
 *
 * Authentication: ❌ Not required
 * Rate Limit: Relaxed (100/min)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: false,
    rateLimit: 'relaxed',
    allowedMethods: ['GET'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  try {
    const { id } = await params

    // Get answer details
    const answerResult = await db.execute({
      sql: `SELECT
              id,
              content,
              youtube_url,
              blog_urls,
              question_count,
              created_at,
              updated_at
            FROM answers
            WHERE id = ?`,
      args: [id]
    })

    if (answerResult.rows.length === 0) {
      return NextResponse.json({ error: 'Answer not found' }, { status: 404 })
    }

    const answer = answerResult.rows[0] as any

    // Get all questions using this answer
    const questionsResult = await db.execute({
      sql: `SELECT
              q.id,
              q.title,
              q.difficulty,
              q.upvotes,
              q.view_count,
              q.comment_count,
              q.created_at,
              qa.is_primary,
              t.name as topic_name,
              t.slug as topic_slug,
              st.name as subtopic_name,
              st.slug as subtopic_slug,
              u.name as author_name
            FROM questions q
            JOIN question_answers qa ON q.id = qa.question_id
            JOIN topics t ON q.topic_id = t.id
            JOIN subtopics st ON q.subtopic_id = st.id
            LEFT JOIN users u ON q.author_id = u.id
            WHERE qa.answer_id = ?
            AND q.status = 'approved'
            ORDER BY qa.is_primary DESC, q.created_at DESC`,
      args: [id]
    })

    const questions = questionsResult.rows.map((row: any) => ({
      ...row,
      is_primary: row.is_primary === 1,
      created_at: new Date(row.created_at * 1000).toISOString()
    }))

    return NextResponse.json({
      answer: {
        ...answer,
        blog_urls: JSON.parse(answer.blog_urls || '[]'),
        created_at: new Date(answer.created_at * 1000).toISOString(),
        updated_at: new Date(answer.updated_at * 1000).toISOString()
      },
      questions
    })

  } catch (error) {
    console.error('Error fetching questions for answer:', error)
    return NextResponse.json(
      { error: 'Failed to fetch questions' },
      { status: 500 }
    )
  }
}
