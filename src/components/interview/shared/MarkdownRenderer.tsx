'use client'

import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CheckCircle2, ChevronRight, Copy, Hash, List, Terminal } from 'lucide-react'
import { useState, useMemo, useEffect } from 'react'

interface MarkdownRendererProps {
  content: string
  className?: string
}

export default function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  const [activeId, setActiveId] = useState('')

  // Helper to slugify headings so TOC links work
  const slugify = (text) => {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
  }

  // Extract headings for the TOC sidebar
  const headings = useMemo(() => {
    const lines = content.split('\n')
    return lines
      .filter(line => line.match(/^#{2,3}\s/))
      .map(line => {
        const match = RegExp(/^#+/).exec(line)
        const level = match ? match[0].length : 0
        const text = line.replace(/^#+\s/, '').trim()
        return { text, level, id: slugify(text) }
      })
  }, [content])

  // Track active heading on scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id)
        })
      },
      { rootMargin: '-20% 0% -35% 0%' }
    )

    const headingElements = document.querySelectorAll('h2, h3')
    headingElements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [content])
  
  return (
    <div className={className}>
      <aside className="hidden w-64 shrink-0">
        <div className="sticky top-12">
          <div className="flex items-center gap-2 mb-4 text-zinc-900 dark:text-zinc-100 font-bold text-sm uppercase tracking-widest">
            <List size={16} className="text-indigo-500" />
            On this page
          </div>
          <nav className="space-y-1 border-l border-zinc-200 dark:border-zinc-800">
            {headings.map((heading, i) => (
              <a
                key={i}
                href={`#${heading.id}`}
                className={`block py-2 pr-4 text-sm transition-all border-l-2 -ml-[1px] ${
                  activeId === heading.id
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 font-medium pl-4'
                    : 'border-transparent text-zinc-500 dark:text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300 pl-4'
                } ${heading.level === 3 ? 'ml-4' : ''}`}
              >
                {heading.text}
              </a>
            ))}
          </nav>
        </div>
      </aside>
      {/* <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ node, ...props }) => (
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-8 mb-6 tracking-tight" {...props} />
          ),
          h2: ({ node, ...props }) => (
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-8 mb-4 tracking-tight" {...props} />
          ),
          h3: ({ node, ...props }) => (
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-8 mb-4 tracking-tight flex items-center gap-2" {...props} />
          ),
          h4: ({ node, ...props }) => (
            <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-6 mb-3 tracking-tight" {...props} />
          ),
          p: ({ node, ...props }) => (
            <div className="text-slate-600 dark:text-slate-400 leading-7 mb-4 text-[16px]" {...props} />
          ),
          ul: ({ node, ...props }) => (
            <ul className="space-y-3 mb-6" {...props} />
          ),
          ol: ({ node, ...props }) => (
            <ol className="space-y-3 mb-6 list-decimal list-inside" {...props} />
          ),
          li: ({ node, children, ...props }) => {
            // Check if this is inside an ordered list
            const isOrdered = node?.position?.start?.column !== undefined

            if (isOrdered) {
              return (
                <li className="text-slate-600 dark:text-slate-400 leading-6 ml-4" {...props}>
                  {children}
                </li>
              )
            }

            return (
              <li className="flex gap-3 group" {...props}>
                <div className="mt-1.5 w-5 h-5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-500/20">
                  <CheckCircle2 className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                </div>
                <span className="text-slate-600 dark:text-slate-400 leading-6">{children}</span>
              </li>
            )
          },
          strong: ({ node, ...props }) => (
            <strong className="font-semibold text-slate-900 dark:text-slate-200" {...props} />
          ),
          em: ({ node, ...props }) => (
            <em className="italic text-slate-700 dark:text-slate-300" {...props} />
          ),
          blockquote: ({ node, ...props }) => (
            <aside className="relative my-6 pl-6 py-1 bg-indigo-50/30 dark:bg-indigo-500/5 rounded-r-xl border-l-4 border-indigo-500" {...props}>
              <div className="text-indigo-900 dark:text-indigo-300 font-medium italic text-md leading-relaxed">
                {props.children}
              </div>
            </aside>
          ),
          code: ({ node, inline, className, children, ...props }: any) => {
            if (inline) {
              return (
                <code
                  className="px-1.5 py-0.5 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded text-pink-500 font-mono text-[0.85em]"
                  {...props}
                >
                  {children}
                </code>
              )
            }

            const language = className?.replace('language-', '') || 'code'

            return (
              <section className="my-6 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-md">
                <div className="bg-slate-50 dark:bg-white/[0.03] px-4 py-1.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                    <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                    <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                  </div>
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                    {language}
                  </span>
                </div>
                <pre className="bg-[#0f172a] p-5 overflow-x-auto font-mono text-[13px] leading-relaxed text-indigo-100/80">
                  <code {...props}>{children}</code>
                </pre>
              </section>
            )
          },
          a: ({ node, ...props }) => (
            <a
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
              target="_blank"
              rel="noopener noreferrer"
              {...props}
            />
          ),
          hr: ({ node, ...props }) => (
            <hr className="my-8 border-slate-200 dark:border-white/10" {...props} />
          ),
          table: ({ node, ...props }) => (
            <div className="my-6 overflow-x-auto">
              <table className="w-full border-collapse border border-slate-200 dark:border-white/10" {...props} />
            </div>
          ),
          thead: ({ node, ...props }) => (
            <thead className="bg-slate-50 dark:bg-white/5" {...props} />
          ),
          th: ({ node, ...props }) => (
            <th className="px-4 py-2 text-left font-semibold text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10" {...props} />
          ),
          td: ({ node, ...props }) => (
            <td className="px-4 py-2 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10" {...props} />
          ),
        }}
      >
        {content}
      </ReactMarkdown> */}
      {/* <ReactMarkdown
          components={{
            h1: ({ node, children, ...props }) => (
              <h1 className="text-[36px] font-extrabold text-zinc-900 dark:text-zinc-50 mb-8 tracking-tight leading-tight" {...props}>
                {children}
              </h1>
            ),
            h2: ({ node, children, ...props }) => {
              const id = slugify(String(children))
              return (
                <h2 id={id} className="group flex items-center gap-3 text-[24px] font-bold text-zinc-900 dark:text-zinc-100 mt-12 mb-6 tracking-tight border-b border-zinc-100 dark:border-zinc-800 pb-2" {...props}>
                  {children}
                  <a href={`#${id}`} className="opacity-0 group-hover:opacity-100 text-zinc-400 transition-opacity">
                    <Hash size={18} />
                  </a>
                </h2>
              )
            },
            h3: ({ node, children, ...props }) => {
              const id = slugify(String(children))
              return (
                <h3 id={id} className="group flex items-center gap-2 text-[20px] font-bold text-zinc-900 dark:text-zinc-100 mt-8 mb-4" {...props}>
                  {children}
                  <a href={`#${id}`} className="opacity-0 group-hover:opacity-100 text-zinc-400 transition-opacity">
                    <Hash size={16} />
                  </a>
                </h3>
              )
            },
            p: ({ node, ...props }) => (
              <p className="text-[16px] text-zinc-600 dark:text-zinc-400 leading-[1.8] mb-6 font-normal" {...props} />
            ),
            ul: ({ node, ...props }) => (
              <ul className="space-y-3 mb-8 ml-2" {...props} />
            ),
            li: ({ node, children, ...props }) => (
              <li className="flex items-start gap-3 text-[16px]" {...props}>
                <ChevronRight size={14} className="mt-[6px] shrink-0 text-indigo-500/50" />
                <span className="text-zinc-600 dark:text-zinc-400 leading-[1.6]">{children}</span>
              </li>
            ),
            blockquote: ({ node, children, ...props }) => (
              <blockquote className="my-8 pl-6 pr-4 py-4 bg-indigo-50/30 dark:bg-indigo-900/10 rounded-r-xl border-l-[4px] border-indigo-500 italic text-zinc-700 dark:text-zinc-300 text-[17px]" {...props}>
                {children}
              </blockquote>
            ),
            code: ({ node, inline, className, children, ...props }: any) => {
              if (inline) {
                return (
                  <code className="px-1.5 py-0.5 bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-mono text-[0.9em] rounded-md" {...props}>
                    {children}
                  </code>
                )
              }
              const language = className?.replace('language-', '') || 'text'
              return (
                <div className="my-8 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-[#0d0d0e]">
                  <div className="bg-[#161618] px-4 py-2 border-b border-zinc-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Terminal size={14} className="text-zinc-500" />
                      <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">{language}</span>
                    </div>
                    <button className="text-zinc-500 hover:text-white transition-colors"><Copy size={14} /></button>
                  </div>
                  <pre className="p-5 overflow-x-auto font-mono text-[14px] leading-relaxed text-zinc-300">
                    <code {...props}>{children}</code>
                  </pre>
                </div>
              )
            },
            a: ({ node, ...props }) => (
              <a className="text-indigo-600 dark:text-indigo-400 font-medium underline underline-offset-4 decoration-indigo-500/30 hover:decoration-indigo-500 transition-all" {...props} />
            )
          }}
        >
          {content}
        </ReactMarkdown> */}
        <ReactMarkdown
              components={{
                h1: ({ node, children, ...props }) => (
                  <h1
                    className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50 mb-6 tracking-tight leading-[1.1]"
                    {...props}
                  >
                    {children}
                  </h1>
                ),
                h2: ({ node, children, ...props }) => {
                  const id = slugify(String(children))
                  return (
                    <h2
                      id={id}
                      className="group flex items-center gap-3 text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-16 mb-6 tracking-tight"
                      {...props}
                    >
                      {children}
                      <a
                        href={`#${id}`}
                        className="opacity-0 group-hover:opacity-100 text-indigo-400 dark:text-indigo-500 transition-opacity"
                      >
                        <Hash size={20} />
                      </a>
                    </h2>
                  )
                },
                h3: ({ node, children, ...props }) => {
                  const id = slugify(String(children))
                  return (
                    <h3
                      id={id}
                      className="group flex items-center gap-2 text-xl font-semibold text-slate-900 dark:text-slate-100 mt-12 mb-5"
                      {...props}
                    >
                      {children}
                      <a
                        href={`#${id}`}
                        className="opacity-0 group-hover:opacity-100 text-indigo-400 dark:text-indigo-500 transition-opacity"
                      >
                        <Hash size={18} />
                      </a>
                    </h3>
                  )
                },
                p: ({ node, children, ...props }) => {
                  // Check if children contain block-level elements (code blocks)
                  const hasBlockElement = React.Children.toArray(children).some(
                    (child: any) =>
                      React.isValidElement(child) &&
                      (child.props as { className?: string })?.className?.includes('my-8') // Our code blocks have my-8 class
                  )

                  // If contains block elements, render as fragment to avoid nesting issues
                  if (hasBlockElement) {
                    return <>{children}</>
                  }

                  // Otherwise render as normal paragraph
                  return (
                    <p
                      className="text-base text-slate-700 dark:text-slate-300 leading-[1.9] mb-6"
                      {...props}
                    >
                      {children}
                    </p>
                  )
                },
                ul: ({ node, ...props }) => (
                  <ul className="space-y-3 mb-8 ml-1" {...props} />
                ),
                li: ({ node, children, ...props }) => (
                  <li className="flex items-start gap-3 text-base" {...props}>
                    <ChevronRight
                      size={16}
                      className="mt-[5px] shrink-0 text-indigo-500 dark:text-indigo-400"
                    />
                    <span className="text-slate-700 dark:text-slate-300 leading-[1.8]">
                      {children}
                    </span>
                  </li>
                ),
                blockquote: ({ node, children, ...props }) => (
                  <blockquote
                    className="my-8 pl-6 pr-5 py-5 bg-gradient-to-r from-indigo-50/50 to-transparent dark:from-indigo-950/20 dark:to-transparent rounded-r-xl border-l-[3px] border-indigo-500 dark:border-indigo-400 italic text-slate-700 dark:text-slate-300 text-base"
                    {...props}
                  >
                    {children}
                  </blockquote>
                ),
                code: ({ node, inline, className, children, ...props }: any) => {
                  if (inline) {
                    return (
                      <code
                        className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800/60 text-indigo-600 dark:text-indigo-400 font-mono text-sm rounded-md border border-slate-200/50 dark:border-slate-700/50"
                        {...props}
                      >
                        {children}
                      </code>
                    )
                  }
                  const language = className?.replace('language-', '') || 'text'
                  return (
                    <div className="my-8 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800/50 bg-slate-50 dark:bg-[#0d1117] shadow-md">
                      <div className="bg-slate-100 dark:bg-[#161b22] px-5 py-3 border-b border-slate-200 dark:border-slate-800/50 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Terminal size={14} className="text-slate-500" />
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                            {language}
                          </span>
                        </div>
                        <button
                          className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors p-1.5 hover:bg-slate-200/50 dark:hover:bg-slate-800/50 rounded"
                          aria-label="Copy code"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                      <pre className="p-6 overflow-x-auto font-mono text-sm leading-[1.7] text-slate-800 dark:text-slate-200 bg-white dark:bg-[#0d1117]">
                        <code {...props}>{children}</code>
                      </pre>
                    </div>
                  )
                },
                a: ({ node, ...props }) => (
                  <a 
                    className="text-indigo-600 dark:text-indigo-400 font-medium underline underline-offset-4 decoration-indigo-500/30 hover:decoration-indigo-500 dark:hover:decoration-indigo-400 transition-all" 
                    {...props} 
                  />
                )
              }}
            >
              {content}
            </ReactMarkdown>
    </div>
  )
}
