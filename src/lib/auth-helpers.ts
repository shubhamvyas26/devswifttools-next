import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'

/**
 * Get the current user session
 * Returns null if not authenticated
 */
export async function getCurrentUser() {
  const session = await getServerSession(authOptions)
  return session?.user || null
}

/**
 * Require authentication
 * Redirects to login if not authenticated
 */
export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login?error=SessionRequired')
  }
  return user
}

/**
 * Require admin role
 * Redirects to home if not admin
 */
export async function requireAdmin() {
  const user = await requireAuth()
  if (user.role !== 'admin') {
    redirect('/?error=AdminRequired')
  }
  return user
}

/**
 * Check if user is authenticated (for client components)
 */
export function isAuthenticated(user: any): boolean {
  return !!user
}

/**
 * Check if user is admin (for client components)
 */
export function isAdmin(user: any): boolean {
  return user?.role === 'admin'
}
