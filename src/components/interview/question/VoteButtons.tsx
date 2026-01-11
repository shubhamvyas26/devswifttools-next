'use client'

import { useState } from 'react'
import { ThumbsUp, ThumbsDown } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

interface VoteButtonsProps {
  entityType: 'question' | 'answer'
  entityId: string
  initialVotes: number
  userVote?: number // 1, -1, or undefined
}

export default function VoteButtons({
  entityType,
  entityId,
  initialVotes,
  userVote,
}: VoteButtonsProps) {
  const [votes, setVotes] = useState(initialVotes)
  const [currentVote, setCurrentVote] = useState(userVote)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const { data: session } = useSession()

  const handleVote = async (voteType: number) => {
    // Check auth first
    if (!session?.user) {
      toast.error('Please sign in to vote')
      router.push('/login')
      return
    }

    setIsLoading(true)

    try {
      // If clicking the same vote, remove it
      const newVote = currentVote === voteType ? 0 : voteType

      const response = await fetch('/api/interview/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: entityId,
          voteType: newVote === 1 ? 'up' : newVote === 0 ? 'remove' : 'down'
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        if (response.status === 401) {
          toast.error('Please sign in to vote')
          router.push('/login')
          return
        }
        throw new Error(error.error || 'Failed to vote')
      }

      const data = await response.json()

      setVotes(data.upvotes)
      setCurrentVote(newVote || undefined)

      if (newVote === 0) {
        toast.success('Vote removed')
      } else {
        toast.success(newVote === 1 ? 'Upvoted!' : 'Downvoted!')
      }

      router.refresh()
    } catch (error: any) {
      toast.error(error.message || 'Failed to vote')
      console.error(error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => handleVote(1)}
        disabled={isLoading}
        className={`p-2 rounded-lg transition-colors ${
          currentVote === 1
            ? 'bg-blue-100 text-blue-600'
            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
        } disabled:opacity-50`}
      >
        <ThumbsUp className="w-5 h-5" />
      </button>

      <span className="text-lg font-semibold min-w-[2rem] text-center">
        {votes}
      </span>

      <button
        onClick={() => handleVote(-1)}
        disabled={isLoading}
        className={`p-2 rounded-lg transition-colors ${
          currentVote === -1
            ? 'bg-red-100 text-red-600'
            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
        } disabled:opacity-50`}
      >
        <ThumbsDown className="w-5 h-5" />
      </button>
    </div>
  )
}
