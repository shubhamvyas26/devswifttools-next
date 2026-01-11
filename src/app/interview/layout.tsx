import Link from 'next/link'
import { Home, Users, FileQuestion } from 'lucide-react'
import { Footer } from '@/components/common/Footer'
import { getCurrentUser } from '@/lib/auth-helpers'
import { LoginButton } from '@/components/auth/LoginButton'

export default async function InterviewLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getCurrentUser()

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden">
      {/* Interview Section Header with Auth */}
      {/* <div className="sticky top-14 z-40 bg-slate-50/80 dark:bg-[#0B1120]/80 backdrop-blur-sm border-b border-slate-200/60 dark:border-white/15">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-12">
            <div className="flex items-center gap-4">
              <Link
                href="/interview"
                className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <Home className="w-4 h-4 inline mr-1.5" />
                Home
              </Link>
              <Link
                href="/interview/community"
                className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <Users className="w-4 h-4 inline mr-1.5" />
                Community
              </Link>
              <Link
                href="/interview/contribute"
                className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <FileQuestion className="w-4 h-4 inline mr-1.5" />
                Contribute
              </Link>
            </div>

            <LoginButton />
          </div>
        </div>
      </div> */}

      {/* Main Content */}
      <main>{children}</main>

      {/* Footer */}
      <Footer />
    </div>
  )
}
