import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { replacedBlogPaths } from '@/lib/prep/load'

const blogsDirectory = path.join(process.cwd(), 'data/blogs')
const diagramsDirectory = path.join(process.cwd(), 'data/diagrams')

export interface BlogMetadata {
  title: string
  description?: string
  date?: string
  author?: string
  tags?: string[]
  image?: string
}

export interface BlogPost {
  slug: string
  topic: string
  category: string
  content: string
  metadata: BlogMetadata
}

export interface BlogStructure {
  [topic: string]: {
    [category: string]: {
      slug: string
      title: string
      description?: string
      date?: string
      readtime?: string
    }[]
  }
}

/**
 * Get all blogs organized by topic and category
 * Intelligently handles both structures:
 * - With subcategories: /topic/category/subcategory/slug.md
 * - Without subcategories: /topic/category/slug.md
 */
export function getAllBlogs(): BlogStructure {
  const structure: BlogStructure = {}

  if (!fs.existsSync(blogsDirectory)) {
    return structure
  }

  // Read topics
  const topics = fs.readdirSync(blogsDirectory)

  topics.forEach((topic) => {

    const topicPath = path.join(blogsDirectory, topic)
    const stat = fs.statSync(topicPath)

    if (!stat.isDirectory()) return

    structure[topic] = {}

    // Read categories within topic
    const categories = fs.readdirSync(topicPath)

    categories.forEach((category) => {
      const categoryPath = path.join(topicPath, category)
      const categoryStat = fs.statSync(categoryPath)

      if (!categoryStat.isDirectory()) return

      // Check if this directory contains markdown files or subdirectories
      const items = fs.readdirSync(categoryPath)
      const hasMarkdownFiles = items.some(item => item.endsWith('.md'))
      const hasSubdirectories = items.some(item => {
        const itemPath = path.join(categoryPath, item)
        return fs.statSync(itemPath).isDirectory()
      })

      if (hasMarkdownFiles) {
        // This category has blogs directly (no subcategories)
        structure[topic][category] = []

        items.forEach((file) => {
          if (!file.endsWith('.md')) return

          const slug = file.replace(/\.md$/, '')
          const filePath = path.join(categoryPath, file)
          const fileContents = fs.readFileSync(filePath, 'utf8')
          const { data } = matter(fileContents)
          structure[topic][category].push({
            slug,
            title: data.title || slug,
            description: data.description,
            date: data.date,
            readtime: data.readtime,
          })
        })

        // Sort by slug in ascending order (00, 01, 02...)
        structure[topic][category].sort((a, b) => {
          return a.slug.localeCompare(b.slug, undefined, { numeric: true, sensitivity: 'base' })
        })
      } else if (hasSubdirectories) {
        // This category has subcategories
        items.forEach((subcategory) => {
          const subcategoryPath = path.join(categoryPath, subcategory)
          const subcategoryStat = fs.statSync(subcategoryPath)

          if (!subcategoryStat.isDirectory()) return

          const subcategoryKey = `${category}/${subcategory}`
          structure[topic][subcategoryKey] = []

          // Read markdown files within subcategory
          const files = fs.readdirSync(subcategoryPath)

          files.forEach((file) => {
            if (!file.endsWith('.md')) return

            const slug = file.replace(/\.md$/, '')
            const filePath = path.join(subcategoryPath, file)
            const fileContents = fs.readFileSync(filePath, 'utf8')
            const { data } = matter(fileContents)
            structure[topic][subcategoryKey].push({
              slug,
              title: data.title || slug,
              description: data.description,
              date: data.date,
              readtime: data.readtime,
            })
          })

          // Sort by slug in ascending order (00, 01, 02...)
          structure[topic][subcategoryKey].sort((a, b) => {
            return a.slug.localeCompare(b.slug, undefined, { numeric: true, sensitivity: 'base' })
          })
        })
      }
    })
  })

  // Posts rewritten into the interview prep are dropped; their old URLs redirect.
  const replaced = replacedBlogPaths()
  for (const [topic, cats] of Object.entries(structure))
    for (const [cat, posts] of Object.entries(cats))
      cats[cat] = posts.filter((p) => !replaced.has(`/blogs/${topic}/${cat}/${p.slug}`))

  return structure
}

/**
 * Get a single blog post by topic, category, and slug
 * Handles both structures (with and without subcategories)
 */
export function getBlogPost(
  topic: string,
  category: string,
  slug: string
): BlogPost | null {
  try {
    // Decode URL-encoded parameters
    const decodedTopic = decodeURIComponent(topic)
    const decodedCategory = decodeURIComponent(category)
    const decodedSlug = decodeURIComponent(slug)

    // Category might contain a path like "category/subcategory"
    const filePath = path.join(blogsDirectory, decodedTopic, decodedCategory, `${decodedSlug}.md`)

    if (!fs.existsSync(filePath)) {
      return null
    }

    const fileContents = fs.readFileSync(filePath, 'utf8')
    const { data, content } = matter(fileContents)

    return {
      slug: decodedSlug,
      topic: decodedTopic,
      category: decodedCategory,
      content,
      metadata: {
        title: data.title || decodedSlug,
        description: data.description,
        date: data.date,
        author: data.author,
        tags: data.tags,
        image: data.image,
      },
    }
  } catch (error) {
    console.error('Error reading blog post:', error)
    return null
  }
}

/**
 * Get all blog posts paths for static generation
 * Handles both structures (with and without subcategories)
 */
export function getAllBlogPaths() {
  const paths: { topic: string; category: string; slug: string }[] = []

  if (!fs.existsSync(blogsDirectory)) {
    return paths
  }

  const topics = fs.readdirSync(blogsDirectory)

  topics.forEach((topic) => {
    const topicPath = path.join(blogsDirectory, topic)
    const stat = fs.statSync(topicPath)

    if (!stat.isDirectory()) return

    const categories = fs.readdirSync(topicPath)

    categories.forEach((category) => {
      const categoryPath = path.join(topicPath, category)
      const categoryStat = fs.statSync(categoryPath)

      if (!categoryStat.isDirectory()) return

      const items = fs.readdirSync(categoryPath)
      const hasMarkdownFiles = items.some(item => item.endsWith('.md'))
      const hasSubdirectories = items.some(item => {
        const itemPath = path.join(categoryPath, item)
        return fs.statSync(itemPath).isDirectory()
      })

      if (hasMarkdownFiles) {
        // Direct markdown files in category
        items.forEach((file) => {
          if (!file.endsWith('.md')) return

          const slug = file.replace(/\.md$/, '')
          paths.push({ topic, category, slug })
        })
      } else if (hasSubdirectories) {
        // Has subcategories
        items.forEach((subcategory) => {
          const subcategoryPath = path.join(categoryPath, subcategory)
          const subcategoryStat = fs.statSync(subcategoryPath)

          if (!subcategoryStat.isDirectory()) return

          const files = fs.readdirSync(subcategoryPath)

          files.forEach((file) => {
            if (!file.endsWith('.md')) return

            const slug = file.replace(/\.md$/, '')
            paths.push({ topic, category: `${category}/${subcategory}`, slug })
          })
        })
      }
    })
  })

  return paths
}

/**
 * Resolve image path from markdown relative path
 */
export function resolveImagePath(
  markdownPath: string,
  topic: string,
  category: string,
  slug: string
): string {
  // Handle relative paths like ../diagrams/<blog-slug>/diagram-1.png
  if (markdownPath.startsWith('../diagrams/')) {
    // Extract the path after ../diagrams/
    const relativePath = markdownPath.replace('../diagrams/', '')
    return `/diagrams/${relativePath}`
  }

  // Handle absolute paths
  if (markdownPath.startsWith('/')) {
    return markdownPath
  }

  // Handle relative paths within the same directory
  return `/blogs/${topic}/${category}/${markdownPath}`
}

/**
 * Check if diagram exists
 */
export function diagramExists(diagramPath: string): boolean {
  const fullPath = path.join(
    diagramsDirectory,
    diagramPath.replace('/diagrams/', '')
  )
  return fs.existsSync(fullPath)
}

/**
 * Format topic/category names for display
 */
export function formatName(name: string): string {
  return name
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * Extract headings from markdown content for TOC
 */
export function extractHeadings(content: string) {
  const headingRegex = /^#{2,4}\s+(.+)$/gm
  const headings: { level: number; text: string; id: string }[] = []
  let match

  while ((match = headingRegex.exec(content)) !== null) {
    const level = match[0].indexOf(' ')
    const text = match[1].trim()
    const id = text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')

    headings.push({ level, text, id })
  }

  return headings
}

let articleIndex: [title: string, href: string, topic: string][] | null = null;
/** Every article as [title, href, topic], for site search. Built once per server process. */
export function getArticleIndex() {
  if (articleIndex) return articleIndex;
  const all = getAllBlogs(), out: [string, string, string][] = [];
  for (const [topic, cats] of Object.entries(all))
    for (const [category, posts] of Object.entries(cats))
      for (const p of posts) out.push([p.title, `/blogs/${topic}/${category}/${p.slug}`, formatName(topic)]);
  return (articleIndex = out);
}
