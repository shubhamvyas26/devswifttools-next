'use client'

import { useEffect, useMemo, useState } from 'react'

interface Heading {
  level: number
  text: string
  id: string
}

/** "On this page": the article's H2s as a sticky side list; the one in view is marked. */
export default function TableOfContents({ headings }: { headings: Heading[] }) {
  const [activeId, setActiveId] = useState('')
  const items = useMemo(() => headings.filter((h) => h.level === 2), [headings])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveId(e.target.id)),
      { rootMargin: '-80px 0% -75% 0%' }
    )
    items.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [items])

  if (items.length === 0) return null

  return (
    <nav className="side" aria-label="On this page">
      <h4>On this page</h4>
      {items.map((h) => (
        <a key={h.id} href={`#${h.id}`} aria-current={activeId === h.id ? 'location' : undefined}>
          {h.text}
        </a>
      ))}
    </nav>
  )
}
