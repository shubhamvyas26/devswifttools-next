import { getBlogPost, getAllBlogPaths, extractHeadings } from '@/lib/blog-utils'
import { label as formatName } from '@/lib/blog-labels'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { PageHead, PageFrame } from '@/components/common/PageHead'
import { Footer } from '@/components/common/Footer'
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

  // The markdown opens with the title as an H1; the page head already shows it.
  const body = post.content.replace(/^\s*#\s+[^\n]*\n/, '')
  const cat = category.split('/').map((part) => formatName(part)).join(' / ')
  const hasToc = headings.filter((h) => h.level === 2).length > 2

  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          crumbs={[
            { href: '/blogs', label: 'Knowledge Hub' },
            { href: `/blogs#topic-${topic.replace(/[^\w-]/g, '-')}`, label: `${formatName(topic)} / ${cat}` },
          ]}
          title={post.metadata.title}
          claim={post.metadata.description}
        />
        <p className="meta-line" style={{ marginTop: 18 }}>
          {post.metadata.date && <span>{new Date(post.metadata.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>}
          <span>{readingTime} min read</span>
          {post.metadata.tags?.map((t) => <span key={t}>#{t}</span>)}
        </p>

        <div className={hasToc ? 'read' : 'read solo'} style={{ marginTop: 48 }}>
          {hasToc && <TableOfContents headings={headings} />}
          <article>
            <BlogMarkdownRenderer content={body} topic={topic} category={category} slug={slug} />
            <nav className="pager" aria-label="Knowledge Hub">
              <Link href="/blogs">All articles</Link>
            </nav>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  )
}
