import { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import GitHubProvider from 'next-auth/providers/github'
import { db } from '@/lib/db/turso'

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_ID!,
      clientSecret: process.env.GITHUB_SECRET!,
    }),
  ],

  session: {
    strategy: 'jwt',
    maxAge: 90 * 24 * 60 * 60, // 90 days (long session as requested)
  },

  pages: {
    signIn: '/login',
    error: '/login',
  },

  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user.email) {
        console.error('❌ SignIn failed: No email provided')
        return false
      }

      try {
        // Check if user exists
        const existingUser = await db.execute({
          sql: 'SELECT id FROM users WHERE email = ?',
          args: [user.email]
        })

        if (existingUser.rows.length === 0) {
          // Create new user with UUID
          const userId = crypto.randomUUID()
          await db.execute({
            sql: `INSERT INTO users (id, email, name, avatar_url, provider, role)
                  VALUES (?, ?, ?, ?, ?, ?)`,
            args: [
              userId,
              user.email,
              user.name || '',
              user.image || '',
              account?.provider || 'unknown',
              'user'
            ]
          })
          user.id = userId
        } else {
          // Update existing user
          await db.execute({
            sql: `UPDATE users
                  SET name = ?, avatar_url = ?, provider = ?
                  WHERE email = ?`,
            args: [
              user.name || '',
              user.image || '',
              account?.provider || 'unknown',
              user.email
            ]
          })
          user.id = existingUser.rows[0].id as string
        }

        return true
      } catch (error: any) {
        console.error('❌ Error in signIn callback:', error)
        console.error('Error details:', {
          message: error.message,
          code: error.code,
          cause: error.cause
        })

        // IMPORTANT: Return true anyway to allow sign-in even if DB fails
        // We'll handle user creation later
        return true
      }
    },

    async jwt({ token, user, account }) {
      // Initial sign in
      if (user) {
        token.id = user.id || user.email // Fallback to email if no ID
        token.email = user.email
      }

      // Fetch user role from database on every token refresh
      if (token.email) {
        try {
          const dbUser = await db.execute({
            sql: 'SELECT id, role FROM users WHERE email = ?',
            args: [token.email]
          })

          if (dbUser.rows.length > 0) {
            token.id = dbUser.rows[0].id as string
            token.role = dbUser.rows[0].role as string
          } else {
            // User doesn't exist in DB yet, set default role
            token.role = 'user'
          }
        } catch (error) {
          console.error('⚠️  Error fetching user role:', error)
          // Set default role if DB fails
          token.role = token.role || 'user'
        }
      }

      return token
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
      }
      return session
    },
  },

  events: {
    async signIn({ user, account }) {
      console.log(`✓ User signed in: ${user.email} via ${account?.provider}`)
    },
    async signOut({ token }) {
      console.log(`✓ User signed out: ${token?.email}`)
    },
  },
}
