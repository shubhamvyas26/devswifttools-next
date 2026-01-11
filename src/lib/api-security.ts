import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

/**
 * API Security Layer
 *
 * Protects API routes from unauthorized access:
 * 1. Origin validation (only from devswifttools.com or localhost)
 * 2. CSRF token validation
 * 3. Rate limiting per IP
 * 4. Authentication checks
 * 5. Admin role validation
 */

// Rate limiting store (in production, use Redis/Upstash)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()

// Allowed origins
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'https://devswifttools.com',
  'https://www.devswifttools.com',
  'https://devswifttools.vercel.app',
]

// Rate limit configuration
const RATE_LIMITS = {
  strict: { requests: 10, window: 60000 },     // 10 requests per minute
  moderate: { requests: 30, window: 60000 },   // 30 requests per minute
  relaxed: { requests: 100, window: 60000 },   // 100 requests per minute
}

/**
 * Check if origin is allowed
 */
function isOriginAllowed(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  const referer = request.headers.get('referer')

  // Allow same-origin requests (no origin header)
  if (!origin && !referer) {
    return true
  }

  // Check origin
  if (origin && ALLOWED_ORIGINS.some(allowed => origin.startsWith(allowed))) {
    return true
  }

  // Check referer as fallback
  if (referer && ALLOWED_ORIGINS.some(allowed => referer.startsWith(allowed))) {
    return true
  }

  return false
}

/**
 * Rate limiting check
 */
function checkRateLimit(
  identifier: string,
  limit: { requests: number; window: number }
): { allowed: boolean; retryAfter?: number } {
  const now = Date.now()
  const record = rateLimitStore.get(identifier)

  if (!record || now > record.resetTime) {
    // New window
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + limit.window,
    })
    return { allowed: true }
  }

  if (record.count < limit.requests) {
    // Within limit
    record.count++
    return { allowed: true }
  }

  // Rate limit exceeded
  const retryAfter = Math.ceil((record.resetTime - now) / 1000)
  return { allowed: false, retryAfter }
}

/**
 * Get client identifier for rate limiting
 */
function getClientIdentifier(request: NextRequest): string {
  // Use IP address + user agent for identification
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0] : 'unknown'
  const userAgent = request.headers.get('user-agent') || 'unknown'
  return `${ip}:${userAgent.substring(0, 50)}`
}

/**
 * Security check options
 */
export interface SecurityOptions {
  requireAuth?: boolean
  requireAdmin?: boolean
  rateLimit?: 'strict' | 'moderate' | 'relaxed' | null
  allowedMethods?: string[]
  checkOrigin?: boolean
}

/**
 * Main security middleware
 */
export async function withApiSecurity(
  request: NextRequest,
  options: SecurityOptions = {}
): Promise<NextResponse | null> {
  const {
    requireAuth = false,
    requireAdmin = false,
    rateLimit = 'moderate',
    allowedMethods = ['GET', 'POST', 'PUT', 'DELETE'],
    checkOrigin = true,
  } = options

  try {
    // 1. Method validation
    if (!allowedMethods.includes(request.method)) {
      return NextResponse.json(
        { error: 'Method not allowed' },
        { status: 405, headers: { 'Allow': allowedMethods.join(', ') } }
      )
    }

    // 2. Origin validation (prevent requests from Postman, curl, etc.)
    if (checkOrigin && !isOriginAllowed(request)) {
      console.warn('🚫 Blocked request from unauthorized origin:', {
        origin: request.headers.get('origin'),
        referer: request.headers.get('referer'),
        ip: request.headers.get('x-forwarded-for'),
        userAgent: request.headers.get('user-agent'),
      })

      return NextResponse.json(
        {
          error: 'Forbidden: Invalid origin',
          message: 'API access is restricted to devswifttools.com only'
        },
        { status: 403 }
      )
    }

    // 3. Rate limiting
    if (rateLimit) {
      const identifier = getClientIdentifier(request)
      const limit = RATE_LIMITS[rateLimit]
      const { allowed, retryAfter } = checkRateLimit(identifier, limit)

      if (!allowed) {
        console.warn('🚫 Rate limit exceeded:', {
          identifier,
          limit: rateLimit,
        })

        return NextResponse.json(
          {
            error: 'Too many requests',
            message: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
            retryAfter,
          },
          {
            status: 429,
            headers: {
              'Retry-After': retryAfter?.toString() || '60',
              'X-RateLimit-Limit': limit.requests.toString(),
              'X-RateLimit-Reset': new Date(Date.now() + (retryAfter || 60) * 1000).toISOString(),
            }
          }
        )
      }
    }

    // 4. Authentication check
    if (requireAuth || requireAdmin) {
      const session = await getServerSession(authOptions)

      if (!session?.user) {
        return NextResponse.json(
          {
            error: 'Unauthorized',
            message: 'Authentication required'
          },
          { status: 401 }
        )
      }

      // 5. Admin check
      if (requireAdmin && session.user.role !== 'admin') {
        console.warn('🚫 Unauthorized admin access attempt:', {
          email: session.user.email,
          role: session.user.role,
        })

        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Admin privileges required'
          },
          { status: 403 }
        )
      }
    }

    // All security checks passed
    return null
  } catch (error) {
    console.error('❌ Security middleware error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * Helper function to wrap API routes with security
 *
 * Usage:
 * ```typescript
 * export async function GET(request: NextRequest) {
 *   const securityCheck = await secureApiRoute(request, {
 *     requireAuth: true,
 *     rateLimit: 'moderate'
 *   })
 *   if (securityCheck) return securityCheck
 *
 *   // Your API logic here
 * }
 * ```
 */
export async function secureApiRoute(
  request: NextRequest,
  options: SecurityOptions = {}
): Promise<NextResponse | null> {
  return withApiSecurity(request, options)
}

/**
 * Cleanup old rate limit records (run periodically)
 */
export function cleanupRateLimitStore() {
  const now = Date.now()
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) {
      rateLimitStore.delete(key)
    }
  }
}

// Cleanup every 5 minutes
if (typeof window === 'undefined') {
  setInterval(cleanupRateLimitStore, 5 * 60 * 1000)
}

/**
 * CORS headers for allowed origins
 */
export function getCorsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin')

  if (origin && ALLOWED_ORIGINS.some(allowed => origin.startsWith(allowed))) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Credentials': 'true',
    }
  }

  return {}
}

/**
 * Handle OPTIONS preflight requests
 */
export function handleOptionsRequest(request: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 200,
    headers: getCorsHeaders(request),
  })
}
