'use client'

import { useState, useEffect } from 'react'
import { Link as LinkIcon, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface Answer {
  id: string
  content: string
  question_count: number
  created_at: number
  author_name: string | null
}

interface BrowseAnswersModalProps {
  questionId: string
  currentAnswerId?: string | null
  onClose: () => void
}

export default function BrowseAnswersModal({ questionId, currentAnswerId, onClose }: BrowseAnswersModalProps) {
  const [answers, setAnswers] = useState<Answer[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [linking, setLinking] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    fetchAnswers()
  }, [])

  const fetchAnswers = async () => {
    try {
      const response = await fetch('/api/interview/answers?limit=50')
      const data = await response.json()

      if (response.ok && data.answers) {
        setAnswers(data.answers)
      }
    } catch (error) {
      console.error('Error fetching answers:', error)
      toast.error('Failed to load answers')
    } finally {
      setIsLoading(false)
    }
  }

  const handleLink = async (answerId: string) => {
    setLinking(answerId)
    try {
      const response = await fetch('/api/interview/answers/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question_id: questionId,
          answer_id: answerId,
          is_primary: true,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to link answer')
      }

      toast.success('Answer linked successfully!')
      onClose()
      router.refresh()
    } catch (error: any) {
      console.error('Error linking answer:', error)
      toast.error(error.message || 'Failed to link answer')
    } finally {
      setLinking(null)
    }
  }

  const filteredAnswers = answers.filter(answer =>
    answer.content.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-3xl w-full max-h-[80vh] flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">
            Browse Existing Answers
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-600 dark:text-slate-400" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search answers..."
              className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-gray-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Answers List */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="text-center py-8 text-slate-600 dark:text-slate-400">
              Loading answers...
            </div>
          ) : filteredAnswers.length === 0 ? (
            <div className="text-center py-8 text-slate-600 dark:text-slate-400">
              {searchQuery ? 'No answers found matching your search' : 'No answers available yet'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAnswers.map((answer) => (
                <div
                  key={answer.id}
                  className="p-4 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                >
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <div className="prose dark:prose-invert prose-sm max-w-none mb-2">
                        <p className="line-clamp-3 text-slate-700 dark:text-slate-300">
                          {answer.content}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {answer.author_name || 'Anonymous'}
                        </span>
                        <span>•</span>
                        <span>
                          Used by {answer.question_count} question{answer.question_count !== 1 ? 's' : ''}
                        </span>
                        <span>•</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                          {answer.id}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center">
                      {currentAnswerId === answer.id ? (
                        <span className="px-3 py-1 text-sm bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-lg">
                          Current
                        </span>
                      ) : (
                        <button
                          onClick={() => handleLink(answer.id)}
                          disabled={!!linking}
                          className="px-3 py-1 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1"
                        >
                          {linking === answer.id ? (
                            'Linking...'
                          ) : (
                            <>
                              <LinkIcon className="w-3 h-3" />
                              Link
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            💡 <strong>Tip:</strong> Link this question to an existing answer to avoid duplication. The answer will be shared across all linked questions.
          </p>
        </div>
      </div>
    </div>
  )
}
