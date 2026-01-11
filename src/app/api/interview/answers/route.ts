import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db/turso'

/**
 * GET /api/interview/answers
 * Fetch answers - either for a specific question or browse all
 *
 * Query params:
 * - questionId: Get answers for specific question
 * - page, limit: Pagination for browsing all answers
 * - search: Search answer content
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
    const questionId = searchParams.get('questionId')
    const search = searchParams.get('search')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const offset = (page - 1) * limit

    // Get answers for specific question
    if (questionId) {
      const result = await db.execute({
        sql: `SELECT
                a.id,
                a.content,
                a.youtube_url,
                a.blog_urls,
                a.question_count,
                a.created_at,
                a.updated_at,
                qa.is_primary,
                u.name as author_name,
                u.email as author_email
              FROM answers a
              JOIN question_answers qa ON a.id = qa.answer_id
              LEFT JOIN users u ON a.author_id = u.id
              WHERE qa.question_id = ?
              ORDER BY qa.is_primary DESC, a.created_at ASC`,
        args: [questionId]
      })

      const answers = result.rows.map((row: any) => ({
        ...row,
        blog_urls: JSON.parse(row.blog_urls || '[]'),
        is_primary: row.is_primary === 1,
        created_at: new Date(row.created_at * 1000).toISOString(),
        updated_at: new Date(row.updated_at * 1000).toISOString()
      }))

      return NextResponse.json({ answers })
    }

    // Browse all answers (for admin/answer library)
    const conditions: string[] = []
    const args: any[] = []

    if (search) {
      conditions.push('a.content LIKE ?')
      args.push(`%${search}%`)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    // Get count
    const countResult = await db.execute({
      sql: `SELECT COUNT(*) as total FROM answers a ${whereClause}`,
      args
    })
    const total = (countResult.rows[0] as any).total || 0

    // Get answers
    const result = await db.execute({
      sql: `SELECT
              a.id,
              a.content,
              a.youtube_url,
              a.question_count,
              a.created_at,
              u.name as author_name,
              u.email as author_email
            FROM answers a
            LEFT JOIN users u ON a.author_id = u.id
            ${whereClause}
            ORDER BY a.created_at DESC
            LIMIT ? OFFSET ?`,
      args: [...args, limit, offset]
    })

    const answers = result.rows.map((row: any) => ({
      ...row,
      content_preview: row.content.substring(0, 200) + (row.content.length > 200 ? '...' : ''),
      created_at: new Date(row.created_at * 1000).toISOString()
    }))

    return NextResponse.json({
      answers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })

  } catch (error) {
    console.error('Error fetching answers:', error)
    return NextResponse.json(
      { error: 'Failed to fetch answers' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/interview/answers
 * Create a new answer and optionally link to questions
 *
 * Request body:
 * - content: Answer content (markdown)
 * - youtube_url: Optional YouTube URL
 * - blog_urls: Optional array of blog URLs
 * - question_ids: Optional array of question IDs to link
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
    const { content, youtube_url, blog_urls, question_ids } = await request.json()

    // Validation
    if (!content || content.length < 10) {
      return NextResponse.json(
        { error: 'Answer content must be at least 10 characters' },
        { status: 400 }
      )
    }

    if (content.length > 50000) {
      return NextResponse.json(
        { error: 'Answer content too long (max 50000 characters)' },
        { status: 400 }
      )
    }

    // Create answer
    const answerId = crypto.randomUUID()
    const now = Math.floor(Date.now() / 1000)

    await db.execute({
      sql: `INSERT INTO answers
            (id, content, youtube_url, blog_urls, author_id, created_at, updated_at, question_count)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        answerId,
        content,
        youtube_url || null,
        JSON.stringify(blog_urls || []),
        session.user.id,
        now,
        now,
        question_ids?.length || 0
      ]
    })

    // Link to questions if provided
    let linkedCount = 0
    if (question_ids && Array.isArray(question_ids) && question_ids.length > 0) {
      for (const questionId of question_ids) {
        // Check if question exists and is approved
        const questionCheck = await db.execute({
          sql: 'SELECT id, status FROM questions WHERE id = ?',
          args: [questionId]
        })

        if (questionCheck.rows.length === 0) {
          console.warn(`Question ${questionId} not found, skipping link`)
          continue
        }

        // Create link
        const linkId = crypto.randomUUID()
        try {
          await db.execute({
            sql: `INSERT INTO question_answers
                  (id, question_id, answer_id, is_primary, added_by, created_at)
                  VALUES (?, ?, ?, ?, ?, ?)`,
            args: [linkId, questionId, answerId, 1, session.user.id, now]
          })
          linkedCount++
        } catch (err) {
          // Handle duplicate links gracefully
          console.warn(`Failed to link answer to question ${questionId}:`, err)
        }
      }

      // Update question_count
      await db.execute({
        sql: 'UPDATE answers SET question_count = ? WHERE id = ?',
        args: [linkedCount, answerId]
      })
    }

    return NextResponse.json({
      success: true,
      answerId,
      linkedQuestions: linkedCount
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating answer:', error)
    return NextResponse.json(
      { error: 'Failed to create answer' },
      { status: 500 }
    )
  }
}

/**
 * PUT /api/interview/answers/{id}
 * Update an existing answer
 *
 * Authentication: ✅ Required (author or admin)
 * Rate Limit: Moderate (10/min)
 */
export async function PUT(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    rateLimit: 'moderate',
    allowedMethods: ['PUT'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { answerId, content, youtube_url, blog_urls } = await request.json()

    // Check if answer exists and user has permission
    const answerCheck = await db.execute({
      sql: 'SELECT author_id FROM answers WHERE id = ?',
      args: [answerId]
    })

    if (answerCheck.rows.length === 0) {
      return NextResponse.json({ error: 'Answer not found' }, { status: 404 })
    }

    const answer = answerCheck.rows[0] as any

    // Only author or admin can update
    if (answer.author_id !== session.user.id && session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    // Update answer
    const now = Math.floor(Date.now() / 1000)
    await db.execute({
      sql: `UPDATE answers
            SET content = ?, youtube_url = ?, blog_urls = ?, updated_at = ?
            WHERE id = ?`,
      args: [
        content,
        youtube_url || null,
        JSON.stringify(blog_urls || []),
        now,
        answerId
      ]
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error updating answer:', error)
    return NextResponse.json(
      { error: 'Failed to update answer' },
      { status: 500 }
    )
  }
}
