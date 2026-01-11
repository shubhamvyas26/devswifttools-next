import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { db } from '@/lib/db/turso'

/**
 * POST /api/interview/moderate/reject
 *
 * Reject a pending question
 *
 * Security:
 * - Origin validation (only from devswifttools.com)
 * - Admin authentication required
 * - Rate limit: 10 requests/minute (strict)
 */
export async function POST(request: NextRequest) {
  // Security check - ADMIN ONLY
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    requireAdmin: true, // Only admins can reject
    rateLimit: 'strict',
    allowedMethods: ['POST'],
    checkOrigin: true, // Block Postman/curl
  })
  if (securityCheck) return securityCheck

  try {
    const body = await request.json()
    const { questionId, reason } = body

    if (!questionId) {
      return NextResponse.json(
        { error: 'Missing questionId' },
        { status: 400 }
      )
    }

    // Check if question exists and is pending
    const questionResult = await db.execute({
      sql: 'SELECT id, status FROM questions WHERE id = ?',
      args: [questionId]
    })

    if (questionResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Question not found' },
        { status: 404 }
      )
    }

    const question = questionResult.rows[0] as any

    if (question.status !== 'pending') {
      return NextResponse.json(
        { error: `Question is already ${question.status}` },
        { status: 409 }
      )
    }

    // Reject the question
    await db.execute({
      sql: 'UPDATE questions SET status = ? WHERE id = ?',
      args: ['rejected', questionId]
    })

    return NextResponse.json({
      success: true,
      questionId,
      status: 'rejected',
      reason
    })
  } catch (error) {
    console.error('❌ Reject error:', error)
    return NextResponse.json(
      { error: 'Failed to reject question' },
      { status: 500 }
    )
  }
}
