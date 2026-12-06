'use client'

import { useState, useEffect } from 'react'
import { CopyButton } from '@/components/docs/CopyButton'
import { CustomSyntaxHighlighter } from './SyntaxHighliger'

interface CodeBlock {
  language: string
  code: string
}

interface CodeTabsProps {
  blocks: CodeBlock[]
}
const LANGUAGE_STORAGE_KEY = 'preferred-code-language'

export default function CodeTabs({ blocks }: CodeTabsProps) {
  const [activeTab, setActiveTab] = useState(0)
  const [preferredLanguage, setPreferredLanguage] = useState<string | null>(null)

  // Load preferred language from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (saved) {
      setPreferredLanguage(saved)
      // Set active tab to preferred language if available
      const index = blocks.findIndex(
        (block) => block.language.toLowerCase() === saved.toLowerCase()
      )
      if (index !== -1) {
        setActiveTab(index)
      }
    }
  }, [blocks])

  const handleTabChange = (index: number) => {
    setActiveTab(index)
    const language = blocks[index].language
    setPreferredLanguage(language)
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  }


  const formatLanguageName = (lang: string) => {
    const languageNames: Record<string, string> = {
      js: 'JavaScript',
      javascript: 'JavaScript',
      typescript: 'TypeScript',
      python: 'Python',
      ts: 'TypeScript',
      tsx: 'TypeScript',
      jsx: 'JavaScript',
      py: 'Python',
      go: 'Go',
      rs: 'Rust',
      java: 'Java',
      cpp: 'C++',
      c: 'C',
      rb: 'Ruby',
      php: 'PHP',
      swift: 'Swift',
      kt: 'Kotlin',
      cs: 'C#',
      sql: 'SQL',
      sh: 'Shell',
      bash: 'Bash',
      yaml: 'YAML',
      json: 'JSON',
      md: 'Markdown',
      html: 'HTML',
      css: 'CSS',
    }

    return languageNames[lang.toLowerCase()] || lang.toUpperCase()
  }

  return (
    <span className="ex one" style={{ display: 'grid' }}>
      <span>
        <header>
          <span className="seg" role="tablist" aria-label="Language">
            {blocks.map((block, index) => (
              <button key={index} type="button" role="tab" aria-selected={activeTab === index} onClick={() => handleTabChange(index)}>
                {formatLanguageName(block.language)}
              </button>
            ))}
          </span>
          <CopyButton text={blocks[activeTab].code} />
        </header>
        <CustomSyntaxHighlighter language={blocks[activeTab].language}>{blocks[activeTab].code}</CustomSyntaxHighlighter>
      </span>
    </span>
  )
}
