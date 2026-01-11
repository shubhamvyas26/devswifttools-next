'use client'

import { useState } from 'react'
import { Link as LinkIcon } from 'lucide-react'
import BrowseAnswersModal from './BrowseAnswersModal'

interface LinkAnswerButtonProps {
  questionId: string
  currentAnswerId?: string | null
}

export default function LinkAnswerButton({ questionId, currentAnswerId }: LinkAnswerButtonProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
      >
        <LinkIcon className="w-4 h-4" />
        Link Existing Answer
      </button>

      {isOpen && (
        <BrowseAnswersModal
          questionId={questionId}
          currentAnswerId={currentAnswerId}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  )
}
