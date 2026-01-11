import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db/turso'

/**
 * POST /api/interview/answers/link
 * Link an existing answer to a question
 *
 * Request body:
 * - question_id: Question ID to link
 * - answer_id: Answer ID to link
 * - is_primary: Boolean (default: true)
 *
 * Authentication: ✅ Required (Admin or question author)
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
    const { question_id, answer_id, is_primary = true } = await request.json()

    // Validation
    if (!question_id || !answer_id) {
      return NextResponse.json(
        { error: 'question_id and answer_id are required' },
        { status: 400 }
      )
    }

    // Check if question exists
    const questionCheck = await db.execute({
      sql: 'SELECT id, author_id FROM questions WHERE id = ?',
      args: [question_id]
    })

    if (questionCheck.rows.length === 0) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }

    const question = questionCheck.rows[0] as any

    // Check if answer exists
    const answerCheck = await db.execute({
      sql: 'SELECT id FROM answers WHERE id = ?',
      args: [answer_id]
    })

    if (answerCheck.rows.length === 0) {
      return NextResponse.json({ error: 'Answer not found' }, { status: 404 })
    }

    // Check permission: admin or question author
    if (session.user.role !== 'admin' && question.author_id !== session.user.id) {
      return NextResponse.json(
        { error: 'Only admins or question authors can link answers' },
        { status: 403 }
      )
    }

    // Check if link already exists
    const linkCheck = await db.execute({
      sql: 'SELECT id FROM question_answers WHERE question_id = ? AND answer_id = ?',
      args: [question_id, answer_id]
    })

    if (linkCheck.rows.length > 0) {
      return NextResponse.json(
        { error: 'Answer already linked to this question' },
        { status: 409 }
      )
    }

    // If this is marked as primary, unmark other answers as primary
    if (is_primary) {
      await db.execute({
        sql: 'UPDATE question_answers SET is_primary = 0 WHERE question_id = ?',
        args: [question_id]
      })
    }

    // Create link
    const linkId = crypto.randomUUID()
    const now = Math.floor(Date.now() / 1000)

    await db.execute({
      sql: `INSERT INTO question_answers
            (id, question_id, answer_id, is_primary, added_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [linkId, question_id, answer_id, is_primary ? 1 : 0, session.user.id, now]
    })

    // Increment answer's question_count
    await db.execute({
      sql: 'UPDATE answers SET question_count = question_count + 1 WHERE id = ?',
      args: [answer_id]
    })

    return NextResponse.json({
      success: true,
      message: 'Answer linked to question',
      linkId
    })

  } catch (error) {
    console.error('Error linking answer:', error)
    return NextResponse.json(
      { error: 'Failed to link answer' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/interview/answers/link
 * Unlink an answer from a question
 *
 * Request body:
 * - question_id: Question ID
 * - answer_id: Answer ID
 *
 * Authentication: ✅ Required (Admin or question author)
 * Rate Limit: Moderate (10/min)
 */
export async function DELETE(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    rateLimit: 'moderate',
    allowedMethods: ['DELETE'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { question_id, answer_id } = await request.json()

    // Validation
    if (!question_id || !answer_id) {
      return NextResponse.json(
        { error: 'question_id and answer_id are required' },
        { status: 400 }
      )
    }

    // Check if question exists and get author
    const questionCheck = await db.execute({
      sql: 'SELECT id, author_id FROM questions WHERE id = ?',
      args: [question_id]
    })

    if (questionCheck.rows.length === 0) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }

    const question = questionCheck.rows[0] as any

    // Check permission: admin or question author
    if (session.user.role !== 'admin' && question.author_id !== session.user.id) {
      return NextResponse.json(
        { error: 'Only admins or question authors can unlink answers' },
        { status: 403 }
      )
    }

    // Check if link exists
    const linkCheck = await db.execute({
      sql: 'SELECT id FROM question_answers WHERE question_id = ? AND answer_id = ?',
      args: [question_id, answer_id]
    })

    if (linkCheck.rows.length === 0) {
      return NextResponse.json(
        { error: 'Answer is not linked to this question' },
        { status: 404 }
      )
    }

    // Delete link
    await db.execute({
      sql: 'DELETE FROM question_answers WHERE question_id = ? AND answer_id = ?',
      args: [question_id, answer_id]
    })

    // Decrement answer's question_count
    await db.execute({
      sql: 'UPDATE answers SET question_count = question_count - 1 WHERE id = ? AND question_count > 0',
      args: [answer_id]
    })

    return NextResponse.json({
      success: true,
      message: 'Answer unlinked from question'
    })

  } catch (error) {
    console.error('Error unlinking answer:', error)
    return NextResponse.json(
      { error: 'Failed to unlink answer' },
      { status: 500 }
    )
  }
}

/**
 * PATCH /api/interview/answers/link
 * Update link properties (e.g., toggle is_primary)
 *
 * Request body:
 * - question_id: Question ID
 * - answer_id: Answer ID
 * - is_primary: Boolean
 *
 * Authentication: ✅ Required (Admin or question author)
 * Rate Limit: Moderate (10/min)
 */
export async function PATCH(request: NextRequest) {
  const securityCheck = await secureApiRoute(request, {
    requireAuth: true,
    rateLimit: 'moderate',
    allowedMethods: ['PATCH'],
    checkOrigin: true,
  })
  if (securityCheck) return securityCheck

  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { question_id, answer_id, is_primary } = await request.json()

    // Validation
    if (!question_id || !answer_id) {
      return NextResponse.json(
        { error: 'question_id and answer_id are required' },
        { status: 400 }
      )
    }

    // Check if question exists and get author
    const questionCheck = await db.execute({
      sql: 'SELECT id, author_id FROM questions WHERE id = ?',
      args: [question_id]
    })

    if (questionCheck.rows.length === 0) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }

    const question = questionCheck.rows[0] as any

    // Check permission: admin or question author
    if (session.user.role !== 'admin' && question.author_id !== session.user.id) {
      return NextResponse.json(
        { error: 'Only admins or question authors can update answer links' },
        { status: 403 }
      )
    }

    // If setting as primary, unmark other answers
    if (is_primary) {
      await db.execute({
        sql: 'UPDATE question_answers SET is_primary = 0 WHERE question_id = ?',
        args: [question_id]
      })
    }

    // Update link
    await db.execute({
      sql: 'UPDATE question_answers SET is_primary = ? WHERE question_id = ? AND answer_id = ?',
      args: [is_primary ? 1 : 0, question_id, answer_id]
    })

    return NextResponse.json({
      success: true,
      message: 'Answer link updated'
    })

  } catch (error) {
    console.error('Error updating answer link:', error)
    return NextResponse.json(
      { error: 'Failed to update answer link' },
      { status: 500 }
    )
  }
}
