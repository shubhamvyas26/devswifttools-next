'use client'

import { useState } from 'react'
import Link from 'next/link'
import { TOPIC_CATEGORIES } from '@/lib/companies'
import { Search, ArrowRight, X } from 'lucide-react'

interface Topic {
  name: string
  slug: string
  icon: string
  question_count: number
  category?: string
}

interface TopicsGridProps {
  topics: Topic[]
}

export default function TopicsGrid({ topics }: TopicsGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Filter topics based on category and search
  const filteredTopics = topics.filter((topic) => {
    const matchesCategory = selectedCategory === 'all' || topic.category === selectedCategory
    const matchesSearch = topic.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         topic.slug.toLowerCase().includes(searchQuery.toLowerCase())
    return topic.question_count > 0 && matchesCategory && matchesSearch
  })

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-4">Browse by Topic</h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          Select a topic to explore interview questions from real companies
        </p>

        {/* Compact Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics..."
              className="w-full pl-9 pr-9 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-4 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
          >
            <option value="all">All Categories</option>
            {TOPIC_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                 {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Topics Grid - Compact */}
      {filteredTopics.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {filteredTopics.map((topic) => (
            <Link
              key={topic.slug}
              href={`/community/community?topic=${topic.slug}`}
              className="group relative flex flex-col p-4
                bg-white dark:bg-slate-900
                rounded-lg
                border border-slate-200/60 dark:border-white/15
                shadow-sm hover:shadow-lg hover:shadow-indigo-500/10 dark:hover:shadow-indigo-900/10
                hover:border-indigo-500/50 dark:hover:border-indigo-500/50
                transition-all duration-300 ease-out"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-gray-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {topic.name}
                  </h3>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-indigo-500 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />
              </div>

              <span className="text-xs text-slate-500 dark:text-slate-400">
                {topic.question_count || 0} questions
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-white/15">
          <p className="text-slate-600 dark:text-slate-400 text-lg mb-2">No topics found</p>
          <p className="text-sm text-slate-500 dark:text-slate-500">Try adjusting your search or filters</p>
        </div>
      )}

      {/* Results Count */}
      {filteredTopics.length > 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center">
          Showing {filteredTopics.length} of {topics.length} topics
        </p>
      )}
    </div>
  )
}
