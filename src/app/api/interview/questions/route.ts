import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db/turso'
import { getOrCreateSubtopic } from '@/lib/helpers/subtopic-helper'

/**
 * POST /api/interview/questions
 * Submit a new interview question
 *
 * Features:
 * - Auto-creates subtopics if they don't exist
 * - Creates answer in answers table (shared answers system)
 * - Links question to answer via question_answers table
 * - Validates input
 * - Sets status to 'pending' for moderation
 *
 * Authentication: ✅ Required
 * Rate Limit: Moderate (10/min)
 */
export async function POST(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    rateLimit: 'moderate',
    allowedMethods: ['POST'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const {
      title,
      description,
      content,
      topic,
      subTopic,
      difficulty,
      category,
      role,
      companies,
      tags,
      initialAnswer,
      blogLinks,
    } = body

    // Validation
    if (!title || title.length < 10 || title.length > 200) {
      return NextResponse.json(
        { error: 'Title must be between 10 and 200 characters' },
        { status: 400 }
      )
    }

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic is required' },
        { status: 400 }
      )
    }

    if (!difficulty || !['easy', 'medium', 'hard'].includes(difficulty)) {
      return NextResponse.json(
        { error: 'Invalid difficulty level' },
        { status: 400 }
      )
    }

    // Get topic ID
    const topicResult = await db.execute({
      sql: 'SELECT id FROM topics WHERE slug = ? OR name = ?',
      args: [topic, topic]
    })

    if (topicResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Invalid topic' },
        { status: 400 }
      )
    }

    const topicId = (topicResult.rows[0] as any).id

    // Get or create subtopic - THIS IS THE KEY FEATURE!
    let subtopicId: string

    if (subTopic && subTopic.trim()) {
      // Auto-create subtopic if it doesn't exist
      subtopicId = await getOrCreateSubtopic(topicId, subTopic.trim())
    } else {
      // Get default subtopic for this topic
      const defaultSubtopic = await db.execute({
        sql: 'SELECT id FROM subtopics WHERE topic_id = ? ORDER BY order_index ASC LIMIT 1',
        args: [topicId]
      })

      if (defaultSubtopic.rows.length === 0) {
        // No subtopics exist for this topic - create "General"
        subtopicId = await getOrCreateSubtopic(topicId, 'General')
      } else {
        subtopicId = (defaultSubtopic.rows[0] as any).id
      }
    }

    // Create question
    const questionId = crypto.randomUUID()
    const now = Math.floor(Date.now() / 1000)

    await db.execute({
      sql: `INSERT INTO questions (
        id, title, question_content, topic_id, subtopic_id,
        difficulty, company_ids, tags, author_id, status,
        upvotes, view_count, comment_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)`,
      args: [
        questionId,
        title,
        content || description || title,
        topicId,
        subtopicId,
        difficulty,
        JSON.stringify(companies || []),
        JSON.stringify(tags || []),
        session.user.id,
        'pending', // All questions start as pending
        now,
        now
      ]
    })

    // Create answer in answers table if provided
    let answerId: string | null = null
    if (initialAnswer && initialAnswer.trim()) {
      answerId = crypto.randomUUID()

      await db.execute({
        sql: `INSERT INTO answers (
          id, content, youtube_url, blog_urls, author_id,
          created_at, updated_at, question_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [
          answerId,
          initialAnswer.trim(),
          null, // youtube_url
          JSON.stringify(blogLinks || []),
          session.user.id,
          now,
          now
        ]
      })

      // Link question to answer
      const linkId = crypto.randomUUID()
      await db.execute({
        sql: `INSERT INTO question_answers (
          id, question_id, answer_id, is_primary, added_by, created_at
        ) VALUES (?, ?, ?, 1, ?, ?)`,
        args: [linkId, questionId, answerId, session.user.id, now]
      })
    }

    // Increment subtopic question count
    await db.execute({
      sql: 'UPDATE subtopics SET question_count = question_count + 1 WHERE id = ?',
      args: [subtopicId]
    })

    return NextResponse.json({
      success: true,
      questionId,
      answerId,
      message: 'Question submitted for review',
      subtopicCreated: subTopic ? true : false,
      answerCreated: !!answerId
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating question:', error)
    return NextResponse.json(
      { error: 'Failed to submit question' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/interview/questions
 * Get questions with filters
 *
 * Authentication: ❌ Not required
 * Rate Limit: Relaxed (100/min)
 */
export async function GET(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: false,
    rateLimit: 'relaxed',
    allowedMethods: ['GET'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const topic = searchParams.get('topic')
    const difficulty = searchParams.get('difficulty')
    const subtopic = searchParams.get('subtopic')
    const status = searchParams.get('status') || 'approved'
    const offset = (page - 1) * limit

    // Build WHERE clause
    const conditions: string[] = ['q.status = ?']
    const args: any[] = [status]

    if (topic) {
      conditions.push('t.slug = ?')
      args.push(topic)
    }

    if (difficulty) {
      conditions.push('q.difficulty = ?')
      args.push(difficulty)
    }

    if (subtopic) {
      conditions.push('st.slug = ?')
      args.push(subtopic)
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
    const total = (countResult.rows[0] as any).total || 0

    // Get questions
    const questionsResult = await db.execute({
      sql: `SELECT
              q.id,
              q.title,
              q.question_content,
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

    const questions = questionsResult.rows.map((row: any) => ({
      ...row,
      company_ids: JSON.parse(row.company_ids || '[]'),
      tags: JSON.parse(row.tags || '[]'),
      created_at: new Date(row.created_at * 1000).toISOString()
    }))

    return NextResponse.json({
      questions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })

  } catch (error) {
    console.error('Error fetching questions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch questions' },
      { status: 500 }
    )
  }
}
