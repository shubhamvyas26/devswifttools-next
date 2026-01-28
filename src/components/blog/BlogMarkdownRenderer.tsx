'use client'

import React, { useMemo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSlug from 'rehype-slug'
import Image from 'next/image'
import { Hash, AlertTriangle } from 'lucide-react'
import CodeTabs from './CodeTabs'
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
    <div className="blog-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug]}
        components={{
          h1: ({ node, children, ...props }) => {
            const id = props.id as string
            return (
              <h1
                id={id}
                className="group flex items-center gap-3 text-5xl font-bold text-slate-900 dark:text-slate-300 mt-12 mb-8 tracking-tight scroll-mt-24"
                {...props}
              >
                {children}
                {id && (
                  <a
                    href={`#${id}`}
                    className="opacity-0 group-hover:opacity-100 text-indigo-400 dark:text-indigo-500 transition-opacity"
                  >
                    <Hash size={24} />
                  </a>
                )}
              </h1>
            )
          },

          h2: ({ node, children, ...props }) => {
            const id = props.id as string
            return (
              <h2
                id={id}
                className="group flex items-center gap-3 text-3xl font-semibold text-slate-900 dark:text-slate-300 mt-10 mb-6 tracking-tight scroll-mt-24"
                {...props}
              >
                {children}
                {id && (
                  <a
                    href={`#${id}`}
                    className="opacity-0 group-hover:opacity-100 text-indigo-400 dark:text-indigo-500 transition-opacity"
                  >
                    <Hash size={20} />
                  </a>
                )}
              </h2>
            )
          },

          h3: ({ node, children, ...props }) => {
            const id = props.id as string
            return (
              <h3
                id={id}
                className="group flex items-center gap-2 text-2xl font-semibold text-slate-900 dark:text-slate-300 my-4 scroll-mt-24"
                {...props}
              >
                {children}
                {id && (
                  <a
                    href={`#${id}`}
                    className="opacity-0 group-hover:opacity-100 text-indigo-400 dark:text-indigo-500 transition-opacity"
                  >
                    <Hash size={18} />
                  </a>
                )}
              </h3>
            )
          },

          h4: ({ node, children, ...props }) => (
            <h4
              className="text-xl font-semibold text-slate-900 dark:text-slate-300 my-4 scroll-mt-24"
              {...props}
            >
              {children}
            </h4>
          ),

          p: ({ node, children, ...props }) => {
            // Check for other block elements
            // const hasBlockElement = React.Children.toArray(children).some(
            //   (child: any) =>
            //     React.isValidElement(child) &&
            //     ((child.props as { className?: string })?.className?.includes('my-8') ||
            //       child.type === 'img')
            // )

            // if (hasBlockElement) {
            //   return <>{children}</>
            // }

            return (
              <div
                className="text-lg text-slate-700 dark:text-slate-300 leading-relaxed mb-2"
                {...props}
              >
                {children}
              </div>
            )
          },

          ul: ({ node, ...props }) => (
            <ul className="space-y-2 mb-6 ml-6 list-disc marker:text-indigo-500" {...props} />
          ),

          ol: ({ node, ...props }) => (
            <ol className="space-y-2 mb-6 ml-6 list-decimal marker:text-indigo-500" {...props} />
          ),

          li: ({ node, children, ...props }) => (
            <li className="text-lg text-slate-700 dark:text-slate-300 leading-relaxed" {...props}>
              {children}
            </li>
          ),

          blockquote: ({ node, children, ...props }) => (
            <blockquote
              className="my-8 pl-6 pr-5 py-5 bg-linear-to-r from-indigo-50/50 to-transparent dark:from-indigo-950/20 dark:to-transparent rounded-r-xl border-l-4 border-indigo-500 dark:border-indigo-400 italic text-slate-700 dark:text-slate-300 text-lg"
              {...props}
            >
              {children}
            </blockquote>
          ),

          code: ({ node, inline, className, children, ...props }: any) => {
            // Check for code tabs marker (special processing)
            if (className === 'language-code-tabs') {
              try {
                const blocks: CodeBlock[] = JSON.parse(String(children))
                return (
                  <div className="code-tabs-wrapper">
                    <CodeTabs blocks={blocks} />
                  </div>
                )
              } catch (e) {
                return null
              }
            }

            // Inline code
            if (inline) {
              return (
                <code
                  className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800/60 text-indigo-600 dark:text-indigo-400 font-mono text-lg rounded-md border border-slate-200/50 dark:border-slate-700/50 max-w-[75%] md:w-auto"
                  {...props}
                >
                  {children}
                </code>
              )
            }

            // Check if it's a single-line code block
            const codeContent = String(children).replace(/\n$/, '')
            const isSingleLine = codeContent.length < 30
            const language = className?.replace('language-', '') || 'text'

            if (isSingleLine) {
              return (
                <div className="my-4 ">
                  <code className="inline-block px-3 py-2 bg-slate-100 dark:bg-slate-800/60 text-indigo-600 dark:text-indigo-400 font-mono text-base rounded-md border border-slate-200/50 dark:border-slate-700/50">
                    {codeContent}
                  </code>
                </div>
              )
            }

            // Regular multi-line code block (not in tabs)
            return (
              <div className="my-6 max-h-150 overflow-y-auto md:max-w-[80%] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800/50 bg-white dark:bg-[#030712]/70">
                {
                  language !== 'text' && <div className="px-4 py-1 border-b border-slate-200 dark:border-slate-800/50">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                    {language}
                  </span>
                </div>
                }
                <div className="relative syntax-highlighter-wrapper">
                  <CustomSyntaxHighlighter language={language}>
                    {codeContent}
                  </CustomSyntaxHighlighter>
                </div>
              </div>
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
              <div className="my-8">
                <div className="relative w-max max-w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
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
                </div>
                {alt && (
                  <p className="text-left text-sm text-slate-500 dark:text-slate-500 mt-3 italic">
                    {alt}
                  </p>
                )}
              </div>
            )
          },

          a: ({ node, ...props }) => (
            <a
              className="text-indigo-600 dark:text-indigo-400 font-medium underline underline-offset-4 decoration-indigo-500/30 hover:decoration-indigo-500 dark:hover:decoration-indigo-400 transition-all"
              target={props.href?.startsWith('http') ? '_blank' : undefined}
              rel={props.href?.startsWith('http') ? 'noopener noreferrer' : undefined}
              {...props}
            />
          ),

          hr: ({ node, ...props }) => (
            <hr className="my-6 border-none" {...props} />
          ),

          table: ({ node, ...props }) => (
            <div className="my-8 bg-white dark:bg-[#030712]/70 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full" {...props} />
            </div>
          ),

          thead: ({ node, ...props }) => (
            <thead className="bg-slate-100 dark:bg-slate-900" {...props} />
          ),

          th: ({ node, ...props }) => (
            <th
              className="px-4 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800"
              {...props}
            />
          ),

          td: ({ node, ...props }) => (
            <td
              className="px-4 py-3 text-base text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 last:border-b-0"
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
