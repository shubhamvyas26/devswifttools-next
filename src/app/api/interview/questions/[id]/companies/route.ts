import { NextRequest, NextResponse } from 'next/server'
import { secureApiRoute } from '@/lib/api-security'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db/turso'

/**
 * POST /api/interview/questions/[id]/companies
 * Add a company to a question
 *
 * Request body:
 * - company: { name: string, role?: string, year?: number }
 *
 * Authentication: ✅ Required
 * Rate Limit: Moderate (10/min)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const { id } = await params
    const { company } = await request.json()

    // Validation
    if (!company || !company.name) {
      return NextResponse.json(
        { error: 'Company name is required' },
        { status: 400 }
      )
    }

    // Get current question
    const questionResult = await db.execute({
      sql: 'SELECT id, company_ids, author_id FROM questions WHERE id = ?',
      args: [id]
    })

    if (questionResult.rows.length === 0) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }

    const question = questionResult.rows[0] as any

    // Check permission: user must be logged in (any user can add companies)
    // Admins can add to any question, users can add to approved questions
    if (session.user.role !== 'admin' && question.author_id !== session.user.id) {
      // Allow adding companies to approved questions only
      const statusCheck = await db.execute({
        sql: 'SELECT status FROM questions WHERE id = ?',
        args: [id]
      })
      if ((statusCheck.rows[0] as any).status !== 'approved') {
        return NextResponse.json(
          { error: 'You can only add companies to approved questions or your own questions' },
          { status: 403 }
        )
      }
    }

    // Parse existing companies
    const existingCompanies = JSON.parse(question.company_ids || '[]')

    // Check if company already exists
    const companyExists = existingCompanies.some(
      (c: any) => c.name?.toLowerCase() === company.name.toLowerCase()
    )

    if (companyExists) {
      return NextResponse.json(
        { error: 'Company already added to this question' },
        { status: 409 }
      )
    }

    // Add new company
    const newCompany = {
      name: company.name,
      role: company.role || undefined,
      year: company.year || new Date().getFullYear()
    }

    existingCompanies.push(newCompany)

    // Update question
    await db.execute({
      sql: 'UPDATE questions SET company_ids = ?, updated_at = ? WHERE id = ?',
      args: [JSON.stringify(existingCompanies), Math.floor(Date.now() / 1000), id]
    })

    return NextResponse.json({
      success: true,
      message: 'Company added to question',
      companies: existingCompanies
    })

  } catch (error) {
    console.error('Error adding company:', error)
    return NextResponse.json(
      { error: 'Failed to add company' },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/interview/questions/[id]/companies
 * Remove a company from a question
 *
 * Request body:
 * - companyName: string
 *
 * Authentication: ✅ Required
 * Rate Limit: Moderate (10/min)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const { id } = await params
    const { companyName } = await request.json()

    // Validation
    if (!companyName) {
      return NextResponse.json(
        { error: 'Company name is required' },
        { status: 400 }
      )
    }

    // Get current question
    const questionResult = await db.execute({
      sql: 'SELECT id, company_ids, author_id FROM questions WHERE id = ?',
      args: [id]
    })

    if (questionResult.rows.length === 0) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }

    const question = questionResult.rows[0] as any

    // Check permission: admin or question author
    if (session.user.role !== 'admin' && question.author_id !== session.user.id) {
      return NextResponse.json(
        { error: 'Only admins or question authors can remove companies' },
        { status: 403 }
      )
    }

    // Parse existing companies
    const existingCompanies = JSON.parse(question.company_ids || '[]')

    // Remove company
    const updatedCompanies = existingCompanies.filter(
      (c: any) => c.name?.toLowerCase() !== companyName.toLowerCase()
    )

    if (updatedCompanies.length === existingCompanies.length) {
      return NextResponse.json(
        { error: 'Company not found in question' },
        { status: 404 }
      )
    }

    // Update question
    await db.execute({
      sql: 'UPDATE questions SET company_ids = ?, updated_at = ? WHERE id = ?',
      args: [JSON.stringify(updatedCompanies), Math.floor(Date.now() / 1000), id]
    })

    return NextResponse.json({
      success: true,
      message: 'Company removed from question',
      companies: updatedCompanies
    })

  } catch (error) {
    console.error('Error removing company:', error)
    return NextResponse.json(
      { error: 'Failed to remove company' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/interview/questions/[id]/companies
 * Get all companies for a question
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

    // Get question
    const questionResult = await db.execute({
      sql: 'SELECT company_ids FROM questions WHERE id = ?',
      args: [id]
    })

    if (questionResult.rows.length === 0) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }

    const question = questionResult.rows[0] as any
    const companies = JSON.parse(question.company_ids || '[]')

    return NextResponse.json({ companies })

  } catch (error) {
    console.error('Error fetching companies:', error)
    return NextResponse.json(
      { error: 'Failed to fetch companies' },
      { status: 500 }
    )
  }
}
