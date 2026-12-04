'use client'

import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CopyButton } from '@/components/docs/CopyButton'

interface MarkdownRendererProps {
  content: string
  className?: string
}

const text = (n: React.ReactNode): string =>
  typeof n === 'string' || typeof n === 'number' ? String(n)
  : Array.isArray(n) ? n.map(text).join('')
  : React.isValidElement(n) ? text((n.props as { children?: React.ReactNode }).children)
  : ''
export const slugify = (s: string) => s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-')
const slug = (n: React.ReactNode) => slugify(text(n))

/** The answer's section headings (##), for an on-this-page list; skips a hand-written table of contents. */
export const outline = (md: string) =>
  md.replace(/```[\s\S]*?```/g, '').split('\n').filter(l => /^##\s/.test(l)).map(l => l.replace(/^#+\s+/, '').replace(/[*_`]/g, '').trim()).filter(h => !/^table of contents$/i.test(h))

/** Answers render into the shared .prose styles; headings get anchors, code blocks get a language label and Copy. */
export default function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  return (
    <div className={`prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h2 id={slug(children)}>{children}</h2>,
          h2: ({ children }) => <h2 id={slug(children)}>{children}</h2>,
          h3: ({ children }) => <h3 id={slug(children)}>{children}</h3>,
          a: ({ href, children }) => {
            const external = !!href && /^https?:/.test(href)
            return <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>
          },
          pre: ({ children }) => {
            const code = React.isValidElement(children) ? (children.props as { className?: string; children?: React.ReactNode }) : null
            const lang = code?.className?.replace('language-', '') || 'code'
            const body = text(code?.children ?? children).replace(/\n$/, '')
            return (
              <div className="ex one">
                <div>
                  <header>{lang}<CopyButton text={body} /></header>
                  <pre><code>{body}</code></pre>
                </div>
              </div>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
