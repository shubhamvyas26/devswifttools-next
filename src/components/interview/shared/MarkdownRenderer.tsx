'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CheckCircle2 } from 'lucide-react'

interface MarkdownRendererProps {
  content: string
  className?: string
}

export default function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  return (
    <div className={className}>
      <ReactMarkdown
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
      </ReactMarkdown>
    </div>
  )
}
