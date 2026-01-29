import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'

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
 */
export function getAllBlogs(): BlogStructure {
  const structure: BlogStructure = {}

  if (!fs.existsSync(blogsDirectory)) {
    return structure
  }

  // Read topics
  const topics = fs.readdirSync(blogsDirectory)

  topics.forEach((topic) => {
        console.log('Processing topic:', topic)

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

      structure[topic][category] = []

      // Read markdown files within category
      const files = fs.readdirSync(categoryPath)

      files.forEach((file) => {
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

      // Sort by date (newest first)
      structure[topic][category].sort((a, b) => {
        if (!a.date || !b.date) return 0
        return new Date(b.date).getTime() - new Date(a.date).getTime()
      })
    })
    console.log('Structure after topic', topic, ':', structure)
  })

  return structure
}

/**
 * Get a single blog post by topic, category, and slug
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
 */
export function getAllBlogPaths() {
  const paths: { topic: string; category: string; slug: string }[] = []

  if (!fs.existsSync(blogsDirectory)) {
    return paths
  }

  const topics = fs.readdirSync(blogsDirectory)

  topics.forEach((topic) => {
    console.log('Processing topic:', topic)
    const topicPath = path.join(blogsDirectory, topic)
    const stat = fs.statSync(topicPath)

    if (!stat.isDirectory()) return

    const categories = fs.readdirSync(topicPath)

    categories.forEach((category) => {
      const categoryPath = path.join(topicPath, category)
      const categoryStat = fs.statSync(categoryPath)

      if (!categoryStat.isDirectory()) return

      const files = fs.readdirSync(categoryPath)

      files.forEach((file) => {
        if (!file.endsWith('.md')) return

        const slug = file.replace(/\.md$/, '')
        paths.push({ topic, category, slug })
      })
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
