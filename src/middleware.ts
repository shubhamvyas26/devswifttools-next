import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const isAdmin = token?.role === 'admin'
    const isAuth = !!token

    // Protect admin routes
    if (req.nextUrl.pathname.startsWith('/admin')) {
      if (!isAuth) {
        return NextResponse.redirect(new URL('/login?error=SessionRequired', req.url))
      }
      if (!isAdmin) {
        return NextResponse.redirect(new URL('/?error=AdminRequired', req.url))
      }
    }

    // Protect profile route
    if (req.nextUrl.pathname.startsWith('/profile') && !isAuth) {
      return NextResponse.redirect(new URL('/login?error=SessionRequired', req.url))
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        // Public routes - allow all
        if (req.nextUrl.pathname.startsWith('/interview') || req.nextUrl.pathname.startsWith('/community')) {
          return true
        }
        if (req.nextUrl.pathname.startsWith('/learn')) {
          return true
        }
        if (req.nextUrl.pathname === '/') {
          return true
        }

        // Protected routes - require auth
        if (req.nextUrl.pathname.startsWith('/admin')) {
          return !!token
        }
        if (req.nextUrl.pathname.startsWith('/profile')) {
          return !!token
        }

        // API routes that require auth
        if (req.nextUrl.pathname.startsWith('/api/questions') && req.method === 'POST') {
          return !!token
        }
        if (req.nextUrl.pathname.match(/^\/api\/questions\/.*\/(upvote|read|answer)$/)) {
          return !!token
        }
        if (req.nextUrl.pathname.startsWith('/api/comments')) {
          return !!token
        }
        if (req.nextUrl.pathname.startsWith('/api/blogs') && req.method === 'POST') {
          return !!token
        }
        if (req.nextUrl.pathname.startsWith('/api/admin')) {
          return !!token
        }

        return true
      },
    },
  }
)

export const config = {
  matcher: [
    // Protected pages
    '/admin/:path*',
    '/profile/:path*',

    // Protected API routes
    '/api/questions/:path*',
    '/api/votes/:path*',
    '/api/comments/:path*',
    '/api/blogs/:path*',
    '/api/admin/:path*',
  ],
}
