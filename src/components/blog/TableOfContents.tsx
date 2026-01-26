'use client'

import { useEffect, useState } from 'react'
import { List, ChevronRight } from 'lucide-react'

interface Heading {
  level: number
  text: string
  id: string
}

interface TableOfContentsProps {
  headings: Heading[]
}

export default function TableOfContents({ headings }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id)
          }
        })
      },
      {
        rootMargin: '-80px 0% -80% 0%',
        threshold: 1,
      }
    )

    // Observe all headings
    headings.forEach(({ id }) => {
      const element = document.getElementById(id)
      if (element) {
        observer.observe(element)
      }
    })

    return () => observer.disconnect()
  }, [headings])

  const handleClick = (id: string) => {
    const element = document.getElementById(id)
    if (element) {
      const offset = 80
      const elementPosition = element.getBoundingClientRect().top
      const offsetPosition = elementPosition + window.pageYOffset - offset

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      })
    }
    setIsOpen(false)
  }

  if (headings.length === 0) {
    return null
  }

  return (
    <>
      {/* Mobile Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed bottom-6 right-6 z-50 p-4 bg-indigo-600 dark:bg-indigo-500 text-white rounded-full shadow-lg hover:bg-indigo-700 dark:hover:bg-indigo-600 transition-colors"
        aria-label="Toggle Table of Contents"
      >
        <List className="w-5 h-5" />
      </button>

      {/* Mobile Drawer */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="lg:hidden fixed inset-0 bg-black/50 z-40"
            onClick={() => setIsOpen(false)}
          />

          {/* Drawer */}
          <div className="lg:hidden fixed top-0 right-0 bottom-0 w-80 bg-white dark:bg-slate-900 z-50 overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Table of Contents
              </h3>
              <button
                onClick={() => setIsOpen(false)}
                className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              >
                ✕
              </button>
            </div>

            <nav className="space-y-1">
              {headings.map((heading) => (
                heading.level == 2 && <button
                  key={heading.id}
                  onClick={() => handleClick(heading.id)}
                  className={`
                    block w-full text-left py-2 px-3 rounded-lg text-sm transition-all
                    ${
                      activeId === heading.id
                        ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }
                  `}
                >
                  {heading.text}
                </button>
              ))}
            </nav>
          </div>
        </>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0">
        <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto">
          <div className="flex items-center gap-2 mb-4 text-slate-900 dark:text-slate-100 font-bold text-sm uppercase tracking-wider">
            <List size={16} className="text-indigo-500 dark:text-indigo-400" />
            On this page
          </div>

          <nav className="space-y-1 border-l-2 border-slate-200 dark:border-slate-800">
            {headings.map((heading) => (
              heading.level == 2 && <button
                key={heading.id}
                onClick={() => handleClick(heading.id)}
                className={`
                  block w-full text-left py-2 px-4 text-sm transition-all border-l-2 -ml-[2px]
                  ${
                    activeId === heading.id
                      ? 'border-indigo-500 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-medium bg-indigo-50/50 dark:bg-indigo-900/10'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                  }
                `}
              >
                <span className="flex items-center gap-2">
                  {activeId === heading.id && (
                    <ChevronRight className="w-3 h-3 shrink-0" />
                  )}
                  <span className="line-clamp-2">{heading.text}</span>
                </span>
              </button>
            ))}
          </nav>
        </div>
      </aside>
    </>
  )
}
