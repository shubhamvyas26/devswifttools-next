import { NextResponse } from 'next/server'
import { db } from '@/lib/db/turso'
import { getCurrentUser } from '@/lib/auth-helpers'

export async function GET() {
  try {
    const user = await getCurrentUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch all questions by this user with join data
    const questionsResult = await db.execute({
      sql: `SELECT
              q.id,
              q.title,
              q.question_content,
              q.difficulty,
              q.tags,
              q.upvotes,
              q.view_count,
              q.comment_count,
              q.created_at,
              q.updated_at,
              q.status,
              t.name as topic_name,
              t.slug as topic_slug,
              st.name as subtopic_name,
              st.slug as subtopic_slug,
              u.name as author_name,
              u.email as author_email,
              -- Check if question has any answer
              (SELECT COUNT(*) FROM question_answers qa WHERE qa.question_id = q.id) as has_answer
            FROM questions q
            JOIN topics t ON q.topic_id = t.id
            JOIN subtopics st ON q.subtopic_id = st.id
            LEFT JOIN users u ON q.author_id = u.id
            WHERE q.author_id = ?
            ORDER BY q.created_at DESC`,
      args: [user.id]
    })

    const questions = questionsResult.rows.map((q: any) => ({
      id: q.id,
      title: q.title,
      question_content: q.question_content,
      difficulty: q.difficulty,
      tags: JSON.parse(q.tags || '[]'),
      upvotes: q.upvotes,
      view_count: q.view_count,
      comment_count: q.comment_count,
      created_at: q.created_at,
      updated_at: q.updated_at,
      status: q.status,
      topic_name: q.topic_name,
      topic_slug: q.topic_slug,
      subtopic_name: q.subtopic_name,
      subtopic_slug: q.subtopic_slug,
      author_name: q.author_name,
      author_email: q.author_email,
      has_answer: q.has_answer > 0,
    }))

    return NextResponse.json({ questions })
  } catch (error) {
    console.error('Error fetching user questions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch questions' },
      { status: 500 }
    )
  }
}
