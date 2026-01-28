'use client'

import { useState, useEffect } from 'react'
import { Check, Copy } from 'lucide-react'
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
  const [copied, setCopied] = useState(false)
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

  const handleCopy = async () => {
    const code = blocks[activeTab].code
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const formatLanguageName = (lang: string) => {
    const languageNames: Record<string, string> = {
      js: 'JavaScript',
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
    <div className="my-6 rounded-xl md:max-w-[80%] max-h-150 overflow-y-auto border border-slate-200 dark:border-slate-800/50 bg-white dark:bg-[#030712]/70 shadow-lg">
      {/* Tabs Header */}
      <div className="border-b border-slate-200 dark:border-slate-800/50 flex items-center justify-between px-4">
        {/* Language Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto">
          {blocks.map((block, index) => (
            <button
              key={index}
              onClick={() => handleTabChange(index)}
              className={`px-3 py-2 text-sm font-semibold transition-all border-b-2 -mb-px whitespace-nowrap ${
                activeTab === index
                  ? 'text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400'
                  : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {formatLanguageName(block.language)}
            </button>
          ))}
        </div>

        {/* Copy Button */}
        <button
          onClick={handleCopy}
          className="ml-2 p-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-color rounded"
          aria-label="Copy code"
        >
          {copied ? (
            <Check className="w-4 h-4 text-green-500" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Code Content */}
      <div className="relative syntax-highlighter-wrapper">
        <CustomSyntaxHighlighter
          language={blocks[activeTab].language}>
          {blocks[activeTab].code}
        </CustomSyntaxHighlighter>
      </div>
    </div>
  )
}
