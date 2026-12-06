'use client'

import React, { useMemo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSlug from 'rehype-slug'
import Image from 'next/image'
import { CopyButton } from '@/components/docs/CopyButton'
import CodeTabs from './CodeTabs'
import { parseTabs } from "@/lib/code-tabs"
import { CustomSyntaxHighlighter } from './SyntaxHighliger'

interface BlogMarkdownRendererProps {
  content: string
  topic: string
  category: string
  slug: string
}

interface CodeBlock {
  language: string
  code: string
}

export default function BlogMarkdownRenderer({
  content,
  topic,
  category,
  slug,
}: BlogMarkdownRendererProps) {
  // Pre-process content to detect adjacent code blocks
  const processedContent = useMemo(() => {
    return processAdjacentCodeBlocks(content)
  }, [content])

  return (
    <div className="prose blog-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug]}
        components={{
          // The page title is the article's H1, so body H1s step down a level.
          h1: ({ node, ...props }) => <h2 {...props} />,
          p: ({ node, ...props }) => <div className="para" {...props} />,
          // Highlighted blocks bring their own pane; plain fences keep the prose <pre>.
          pre: ({ node, children }) => {
            const c = React.isValidElement(children) ? (children.props as { className?: string; children?: unknown }) : null
            const pane = !!c?.className?.startsWith('language-') && String(c.children).replace(/\n$/, '').length >= 30
            return pane ? <>{children}</> : <pre>{children}</pre>
          },

          code: ({ node, inline, className, children, ...props }: any) => {
            // Check for code tabs marker (special processing)
            if (className === 'language-code-tabs') {
              try {
                const blocks: CodeBlock[] = parseTabs(String(children))
                return (
                  <div className="code-tabs-wrapper">
                    <CodeTabs blocks={blocks} />
                  </div>
                )
              } catch (e) {
                return null
              }
            }

            const codeContent = String(children).replace(/\n$/, '')
            const language = className?.replace('language-', '') || ''

            // Inline code, and short fenced snippets, read as inline code.
            if (inline || !className || codeContent.length < 30) return <code {...props}>{codeContent}</code>

            return (
              <span className="ex one" style={{ display: 'grid' }}>
                <span>
                  <header>{language}<CopyButton text={codeContent} /></header>
                  <CustomSyntaxHighlighter language={language}>{codeContent}</CustomSyntaxHighlighter>
                </span>
              </span>
            )
          },

          img: ({ node, src, alt, ...props }: any) => {
            if (!src) return null

            // Resolve image path
            const resolvedSrc = resolveImagePath(src, topic, category, slug)

            // Check if it's an external URL or API route
            const isExternal = resolvedSrc.startsWith('http')
            const isApiRoute = resolvedSrc.startsWith('/api/') || resolvedSrc.startsWith('/diagrams/')

            return (
              <span className="figure">
                <span className="figure-img">
                  {isExternal || isApiRoute ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolvedSrc}
                      alt={alt || 'Blog image'}
                      className="w-full h-auto object-contain"
                      style={{ maxHeight: '70vh' }}
                      loading="lazy"
                      onLoad={(e) => {
                        const img = e.target as HTMLImageElement
                        const aspectRatio = img.naturalWidth / img.naturalHeight

                        // Apply different max heights based on orientation
                        if (aspectRatio > 1.3) {
                          // Landscape - wider than tall (e.g., 16:9, 4:3)
                          img.style.maxHeight = '55vh'
                        } else if (aspectRatio < 0.75) {
                          // Portrait - taller than wide (e.g., 9:16)
                          img.style.maxHeight = '75vh'
                        } else {
                          // Square-ish (e.g., 1:1, 4:5)
                          img.style.maxHeight = '65vh'
                        }
                      }}
                      {...props}
                    />
                  ) : (
                    <Image
                      src={resolvedSrc}
                      alt={alt || 'Blog image'}
                      width={1200}
                      height={675}
                      className="w-full h-auto object-contain"
                      style={{ maxHeight: '55vh' }}
                      {...props}
                    />
                  )}
                </span>
                {alt && <span className="figcap">{alt}</span>}
              </span>
            )
          },

          a: ({ node, ...props }) => (
            <a
              target={props.href?.startsWith('http') ? '_blank' : undefined}
              rel={props.href?.startsWith('http') ? 'noopener noreferrer' : undefined}
              {...props}
            />
          ),
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  )
}

/**
 * Process content to detect adjacent code blocks and convert them to code tabs
 */
function processAdjacentCodeBlocks(content: string): string {
  const codeBlockRegex = /```(\w+)\n([\s\S]*?)```/g
  const matches: Array<{
    fullMatch: string
    language: string
    code: string
    startIndex: number
    endIndex: number
  }> = []

  // First, collect all code blocks with their positions
  let match
  while ((match = codeBlockRegex.exec(content)) !== null) {
    const [fullMatch, language, code] = match
    matches.push({
      fullMatch,
      language,
      code: code.trim(),
      startIndex: match.index,
      endIndex: match.index + fullMatch.length,
    })
  }

  if (matches.length === 0) {
    return content
  }

  let result = ''
  let lastProcessedIndex = 0
  let i = 0

  while (i < matches.length) {
    const current = matches[i]
    const adjacentBlocks: CodeBlock[] = [
      { language: current.language, code: current.code },
    ]

    // Add content before this block
    result += content.substring(lastProcessedIndex, current.startIndex)

    // Look ahead for adjacent blocks
    let j = i + 1
    while (j < matches.length) {
      const next = matches[j]
      const betweenText = content.substring(matches[j - 1].endIndex, next.startIndex)

      // Check if adjacent (only whitespace between)
      if (/^\s*$/.test(betweenText)) {
        adjacentBlocks.push({ language: next.language, code: next.code })
        j++
      } else {
        break // Not adjacent, stop looking
      }
    }

    // Now decide: tabs or single block
    if (adjacentBlocks.length > 1) {
      // Multiple adjacent blocks - use tabs
      result += `\n\`\`\`code-tabs\n${JSON.stringify(adjacentBlocks, null, 2)}\n\`\`\`\n`
      lastProcessedIndex = matches[j - 1].endIndex
      i = j // Skip all processed blocks
    } else {
      // Single block - keep as-is
      result += current.fullMatch
      lastProcessedIndex = current.endIndex
      i++ // Move to next block
    }
  }

  // Add remaining content after last block
  result += content.substring(lastProcessedIndex)

  return result
}

/**
 * Resolve image paths from markdown
 */
function resolveImagePath(
  markdownPath: string,
  topic: string,
  category: string,
  slug: string
): string {
  // Handle relative paths like ../diagrams/<blog-slug>/diagram-1.png
  if (markdownPath.startsWith('../diagrams/')) {
    const relativePath = markdownPath.replace('../diagrams/', '')
    return `/api/diagrams/${relativePath}`
  }

  // Handle absolute paths
  if (markdownPath.startsWith('/')) {
    return markdownPath
  }

  // Handle HTTP/HTTPS URLs
  if (markdownPath.startsWith('http')) {
    return markdownPath
  }

  // Handle relative paths within the same directory
  return `/blogs/${topic}/${category}/${markdownPath}`
}
