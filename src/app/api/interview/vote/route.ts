import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db/turso'

/**
 * POST /api/interview/vote
 *
 * Vote on a question
 *
 * Security:
 * - Origin validation (only from devswifttools.com)
 * - Authentication required
 * - Rate limit: 30 requests/minute
 */
export async function POST(request: NextRequest) {
  // Security check
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    rateLimit: 'moderate',
    allowedMethods: ['POST'],
    checkOrigin: true, // Block Postman/curl
  })
  if (securityCheck) return securityCheck

  try {
    const session = await getServerSession(authOptions)
    const userId = session!.user.id

    const body = await request.json()
    const { questionId, voteType } = body

    if (!questionId) {
      return NextResponse.json(
        { error: 'Missing questionId' },
        { status: 400 }
      )
    }

    if (voteType !== 'up' && voteType !== 'remove') {
      return NextResponse.json(
        { error: 'Invalid voteType. Must be "up" or "remove"' },
        { status: 400 }
      )
    }

    // Check if user already voted
    const existingVote = await db.execute({
      sql: 'SELECT id FROM votes WHERE user_id = ? AND question_id = ?',
      args: [userId, questionId]
    })

    if (voteType === 'up') {
      if (existingVote.rows.length > 0) {
        return NextResponse.json(
          { error: 'Already voted' },
          { status: 409 }
        )
      }

      // Add vote
      const voteId = crypto.randomUUID()
      await db.execute({
        sql: 'INSERT INTO votes (id, user_id, question_id, created_at) VALUES (?, ?, ?, ?)',
        args: [voteId, userId, questionId, Math.floor(Date.now() / 1000)]
      })

      // Increment question upvotes
      await db.execute({
        sql: 'UPDATE questions SET upvotes = upvotes + 1 WHERE id = ?',
        args: [questionId]
      })

      return NextResponse.json({
        success: true,
        action: 'voted',
        upvotes: await getQuestionUpvotes(questionId)
      })
    } else {
      // Remove vote
      if (existingVote.rows.length === 0) {
        return NextResponse.json(
          { error: 'No vote to remove' },
          { status: 404 }
        )
      }

      await db.execute({
        sql: 'DELETE FROM votes WHERE user_id = ? AND question_id = ?',
        args: [userId, questionId]
      })

      // Decrement question upvotes
      await db.execute({
        sql: 'UPDATE questions SET upvotes = upvotes - 1 WHERE id = ? AND upvotes > 0',
        args: [questionId]
      })

      return NextResponse.json({
        success: true,
        action: 'removed',
        upvotes: await getQuestionUpvotes(questionId)
      })
    }
  } catch (error) {
    console.error('❌ Vote error:', error)
    return NextResponse.json(
      { error: 'Failed to process vote' },
      { status: 500 }
    )
  }
}

async function getQuestionUpvotes(questionId: string): Promise<number> {
  const result = await db.execute({
    sql: 'SELECT upvotes FROM questions WHERE id = ?',
    args: [questionId]
  })
  return (result.rows[0] as any)?.upvotes || 0
}
