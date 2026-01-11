import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db/turso'

/**
 * GET /api/interview/comments?questionId=xxx
 *
 * Get all comments for a question
 *
 * Security:
 * - Public read access
 * - Rate limit: 100 requests/minute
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

    if (!questionId) {
      return NextResponse.json(
        { error: 'Missing questionId' },
        { status: 400 }
      )
    }

    // Get comments with user info
    const result = await db.execute({
      sql: `SELECT
              c.id,
              c.content,
              c.created_at,
              c.updated_at,
              c.user_id as author_id,
              u.name as author_name,
              u.email as author_email
            FROM comments c
            LEFT JOIN users u ON c.user_id = u.id
            WHERE c.question_id = ?
            ORDER BY c.created_at DESC`,
      args: [questionId]
    })

    // Transform timestamps to ISO strings
    const comments = result.rows.map((row: any) => ({
      ...row,
      created_at: new Date(row.created_at * 1000).toISOString(),
      updated_at: row.updated_at ? new Date(row.updated_at * 1000).toISOString() : null,
    }))

    return NextResponse.json({ comments })
  } catch (error) {
    console.error('❌ Get comments error:', error)
    return NextResponse.json(
      { error: 'Failed to get comments' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/interview/comments
 *
 * Create a new comment
 *
 * Security:
 * - Authentication required
 * - Rate limit: 30 requests/minute
 * - Origin validation (block Postman)
 */
export async function POST(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    rateLimit: 'moderate',
    allowedMethods: ['POST'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  try {
    const session = await getServerSession(authOptions)
    const userId = session!.user.id

    const body = await request.json()
    const { questionId, content } = body

    if (!questionId || !content) {
      return NextResponse.json(
        { error: 'Missing questionId or content' },
        { status: 400 }
      )
    }

    if (content.trim().length === 0) {
      return NextResponse.json(
        { error: 'Comment content cannot be empty' },
        { status: 400 }
      )
    }

    if (content.length > 2000) {
      return NextResponse.json(
        { error: 'Comment content too long (max 2000 characters)' },
        { status: 400 }
      )
    }

    // Check if question exists
    const questionCheck = await db.execute({
      sql: 'SELECT id FROM questions WHERE id = ?',
      args: [questionId]
    })

    if (questionCheck.rows.length === 0) {
      return NextResponse.json(
        { error: 'Question not found' },
        { status: 404 }
      )
    }

    // Create comment
    const commentId = crypto.randomUUID()
    const now = Math.floor(Date.now() / 1000)

    await db.execute({
      sql: `INSERT INTO comments (id, question_id, user_id, content, created_at)
            VALUES (?, ?, ?, ?, ?)`,
      args: [commentId, questionId, userId, content.trim(), now]
    })

    // Increment comment count on question
    await db.execute({
      sql: 'UPDATE questions SET comment_count = comment_count + 1 WHERE id = ?',
      args: [questionId]
    })

    return NextResponse.json({
      success: true,
      id: commentId,
      created_at: new Date(now * 1000).toISOString()
    }, { status: 201 })
  } catch (error) {
    console.error('❌ Create comment error:', error)
    return NextResponse.json(
      { error: 'Failed to create comment' },
      { status: 500 }
    )
  }
}
