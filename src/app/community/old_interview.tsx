import Link from 'next/link'
import { db } from '@/lib/db/turso'
import { MessageSquare, TrendingUp, Users, ArrowRight, Sparkles } from 'lucide-react'
import TopicsGrid from '@/components/interview/TopicsGrid'

export const metadata = {
  title: 'Interview Prep - Practice Real Interview Questions | DevSwiftTools',
  description: 'Practice interview questions from real interviews at top tech companies. Get answers from the community and prepare for your next interview.',
}

// ISR: Revalidate every hour
export const revalidate = 3600

interface Topic {
  id: string
  name: string
  slug: string
  icon: string
  question_count: number
  category?: string
}

export default async function InterviewHomePage() {
  // Get all topics with their actual question counts from the questions table
  const topicsResult = await db.execute(`
    SELECT
      t.id,
      t.name,
      t.slug,
      t.icon,
      COUNT(q.id) as question_count
    FROM topics t
    LEFT JOIN questions q ON t.id = q.topic_id AND q.status = 'approved'
    GROUP BY t.id, t.name, t.slug, t.icon, t.order_index
    ORDER BY t.order_index ASC
  `)

  // Serialize topics to plain objects for client component
  const topics = (topicsResult.rows as unknown as Topic[]).map(topic => ({
    id: topic.id,
    name: topic.name,
    slug: topic.slug,
    icon: topic.icon,
    question_count: Number(topic.question_count) || 0
  }))

  // Calculate total questions
  const totalQuestions = topics.reduce((sum, topic) => sum + (topic.question_count || 0), 0)

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0a0b0d] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden">
      {/* Background Pattern - Subtle Grid */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 space-y-20">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-20 pt-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-xs font-semibold tracking-wide uppercase mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Community Driven</span>
          </div>

          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-gray-100 mb-6">
            Interview Prep{' '}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 to-cyan-500">
              Questions
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl mx-auto">
            Practice real interview questions from top tech companies. Get answers from the community and ace your next interview with confidence.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div>
                <p className="text-3xl font-bold text-slate-900 dark:text-gray-100">{totalQuestions}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">Interview Questions</p>
              </div>
            </div>
          </div>
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-3xl font-bold text-slate-900 dark:text-gray-100">{topics.length}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">Topics Covered</p>
              </div>
            </div>
          </div>          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-3xl font-bold text-slate-900 dark:text-gray-100">Free</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">Always Free to Use</p>
              </div>
            </div>
          </div>
        </div>

        {/* Topics Grid with Filters */}
        <TopicsGrid topics={topics} />

        {/* CTA Section */}
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl p-12 text-center text-white shadow-xl">
          <h2 className="text-3xl font-bold mb-4">Ready to Start Practicing?</h2>
          <p className="text-lg mb-8 max-w-2xl mx-auto opacity-90">
            Browse community questions or share your own interview experiences to help others
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/community/community"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-indigo-600 font-semibold rounded-lg hover:bg-gray-100 transition-colors shadow-lg"
            >
              Browse Questions
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/community/community/question/new"
              className="inline-flex items-center gap-2 px-6 py-3 bg-transparent border-2 border-white text-white font-semibold rounded-lg hover:bg-white/10 transition-colors"
            >
              Share a Question
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
