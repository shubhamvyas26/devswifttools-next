import { getAllBlogs, formatName } from '@/lib/blog-utils'
import Link from 'next/link'
import { BookOpen, Folder, FileText, Calendar } from 'lucide-react'

export default function BlogsPage() {
  const blogs = getAllBlogs()
  const topics = Object.keys(blogs)

  if (topics.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] py-16">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center">
            <BookOpen className="w-16 h-16 mx-auto mb-4 text-slate-400 dark:text-slate-600" />
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-4">
              No blogs found
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Add markdown files to the <code className="px-2 py-1 bg-slate-200 dark:bg-slate-800 rounded">data/blogs/</code> directory
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] py-16">
      <div className="max-w-6xl mx-auto px-4">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-5xl font-bold text-slate-900 dark:text-slate-100 mb-4">
            Developer Blog
          </h1>
          <p className="text-xl text-slate-600 dark:text-slate-400">
            Technical articles, tutorials, and deep dives
          </p>
        </div>

        {/* Topics */}
        <div className="space-y-12">
          {topics.map((topic) => {
            const categories = Object.keys(blogs[topic])

            return (
              <div key={topic} className="space-y-6">
                {/* Topic Header */}
                <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <Folder className="w-6 h-6 text-indigo-500 dark:text-indigo-400" />
                  <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                    {formatName(topic)}
                  </h2>
                </div>

                {/* Categories */}
                <div className="grid gap-6 md:grid-cols-2">
                  {categories.map((category) => {
                    const posts = blogs[topic][category]

                    return (
                      <div
                        key={category}
                        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
                      >
                        {/* Category Header */}
                        <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-4">
                          {formatName(category)}
                        </h3>

                        {/* Blog Posts */}
                        <div className="space-y-3">
                          {posts.map((post) => (
                            <Link
                              key={post.slug}
                              href={`/blogs/${topic}/${category}/${post.slug}`}
                              className="block group"
                            >
                              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                <FileText className="w-4 h-4 mt-1 text-slate-400 dark:text-slate-600 group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-colors shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-base font-medium text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1">
                                    {post.title}
                                  </h4>
                                  {post.description && (
                                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                                      {post.description}
                                    </p>
                                  )}
                                  {post.date && (
                                    <div className="flex items-center gap-1 mt-2 text-xs text-slate-500 dark:text-slate-500">
                                      <Calendar className="w-3 h-3" />
                                      {new Date(post.date).toLocaleDateString('en-US', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>

                        {posts.length === 0 && (
                          <p className="text-sm text-slate-500 dark:text-slate-500 italic">
                            No posts yet
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
