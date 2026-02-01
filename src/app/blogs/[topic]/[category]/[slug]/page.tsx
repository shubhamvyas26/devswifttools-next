import { getBlogPost, getAllBlogPaths, extractHeadings, formatName } from '@/lib/blog-utils'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Calendar, User, Tag, Clock } from 'lucide-react'
import BlogMarkdownRenderer from '@/components/blog/BlogMarkdownRenderer'
import TableOfContents from '@/components/blog/TableOfContents'

interface BlogPageProps {
  params: Promise<{
    topic: string
    category: string
    slug: string
  }>
}

// Generate static paths at build time
export async function generateStaticParams() {
  const paths = getAllBlogPaths()

  return paths.map(({ topic, category, slug }) => ({
    topic,
    category,
    slug,
  }))
}

// Generate metadata
export async function generateMetadata({ params }: BlogPageProps) {
  const {topic, category, slug} = await params
  const post = getBlogPost(topic, category, slug)
  if (!post) {
    return {
      title: 'Blog Not Found',
    }
  }

  return {
    title: post.metadata.title,
    description: post.metadata.description,
  }
}

export default async function BlogPage({ params }: BlogPageProps) {
    const {topic, category, slug} = await params
    const post = getBlogPost(topic, category, slug)

  if (!post) {
    notFound()
  }

  // Extract headings for TOC
  const headings = extractHeadings(post.content)

  // Calculate reading time (average 200 words per minute)
  const wordCount = post.content.split(/\s+/).length
  const readingTime = Math.ceil(wordCount / 200)

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120]">
      {/* Header */}
      {/* <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
        <div className="max-w-8xl mx-auto px-4 py-4">
          <Link
            href="/blogs"
            className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back to Blogs</span>
          </Link>
        </div>
      </header> */}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto md:px-12 px-4 lg:px-12 py-12">
        <div className="flex gap-12">
          {/* Article */}
          <article className="flex-1 min-w-0 max-w-6xl mx-auto">
            {/* Breadcrumbs */}
            <nav className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 mb-6">
              <Link
                 href="/blogs"
                className="hover:text-indigo-600 flex dark:hover:text-indigo-400 transition-colors items-center"
              >
                <ArrowLeft className="w-4 h-4 mr-1" /> Blogs
              </Link>
              <span>/</span>
              <span>{formatName(topic)}</span>
              <span>/</span>
              <span>{category.split('/').map(part => formatName(part)).join(' / ')}</span>
            </nav>
            {/* Meta */}
            {/* <div className="flex flex-wrap items-center gap-6 mb-8 pb-8 border-b border-slate-200 dark:border-slate-800">
              {post.metadata.date && (
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <Calendar className="w-4 h-4" />
                  <span className="text-sm">
                    {new Date(post.metadata.date).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              )}

              {post.metadata.author && (
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <User className="w-4 h-4" />
                  <span className="text-sm">{post.metadata.author}</span>
                </div>
              )}

              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <Clock className="w-4 h-4" />
                <span className="text-sm">{readingTime} min read</span>
              </div>

              {post.metadata.tags && post.metadata.tags.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <Tag className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                  {post.metadata.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 text-xs font-medium rounded-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div> */}

            {/* Description */}
            {/* {post.metadata.description && (
              <p className="text-xl text-slate-600 dark:text-slate-400 mb-12 leading-relaxed">
                {post.metadata.description}
              </p>
            )} */}

            {/* Content */}
            <div className="prose prose-slate dark:prose-invert max-w-none">
              <BlogMarkdownRenderer
                content={post.content}
                topic={topic}
                category={category}
                slug={slug}
              />
            </div>

            {/* Footer */}
            <footer className="mt-16 pt-8 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <Link
                  href="/blogs"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  All Blogs
                </Link>

                {post.metadata.tags && post.metadata.tags.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-600 dark:text-slate-400">Tags:</span>
                    {post.metadata.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </footer>
          </article>

          {/* Table of Contents */}
          <TableOfContents headings={headings} />
        </div>
      </div>
    </div>
  )
}
