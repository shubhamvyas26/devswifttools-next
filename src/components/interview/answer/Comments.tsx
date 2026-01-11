'use client'

import { useState, useEffect } from 'react'
import { MessageSquare, Send, Trash2, Edit2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'

interface Comment {
  id: string
  content: string
  created_at: string
  updated_at?: string
  author_id: string
  author_name: string | null
  author_email: string | null
}

interface CommentsProps {
  entityType: 'answer' | 'question'
  entityId: string
  user: any // NextAuth user
}

export default function Comments({ entityType, entityId, user }: CommentsProps) {
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    loadComments()
  }, [entityId])

  const loadComments = async () => {
    try {
      const response = await fetch(`/api/interview/comments?questionId=${entityId}`)
      if (response.ok) {
        const data = await response.json()
        setComments(data.comments || [])
      }
    } catch (error) {
      console.error('Failed to load comments:', error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !newComment.trim()) return

    setIsLoading(true)

    try {
      const response = await fetch('/api/interview/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: entityId,
          content: newComment.trim(),
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to post comment')
      }

      toast.success('Comment posted!')
      setNewComment('')
      setShowForm(false)
      await loadComments()
    } catch (error: any) {
      toast.error(error.message || 'Failed to post comment')
    } finally {
      setIsLoading(false)
    }
  }

  const handleEdit = async (commentId: string) => {
    if (!editContent.trim()) return

    setIsLoading(true)

    try {
      const response = await fetch(`/api/interview/comments/${commentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editContent.trim() }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update comment')
      }

      toast.success('Comment updated!')
      setEditingId(null)
      setEditContent('')
      await loadComments()
    } catch (error: any) {
      toast.error(error.message || 'Failed to update comment')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (commentId: string) => {
    if (!confirm('Delete this comment?')) return

    setIsLoading(true)

    try {
      const response = await fetch(`/api/interview/comments/${commentId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete comment')
      }

      toast.success('Comment deleted!')
      await loadComments()
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete comment')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="mt-6 pt-6 border-t border-slate-200/60 dark:border-white/15">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-gray-100 flex items-center gap-2">
          <MessageSquare className="w-4 h-4" />
          {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
        </h3>
        {user && !showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Add comment
          </button>
        )}
      </div>

      {/* Comment Form */}
      {showForm && user && (
        <form onSubmit={handleSubmit} className="mb-4">
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Write a comment..."
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            rows={3}
            maxLength={2000}
          />
          <div className="flex items-center justify-between mt-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {newComment.length}/2000
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setNewComment('')
                }}
                className="px-3 py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newComment.trim() || isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Post
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Comments List */}
      {comments.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 italic">
          No comments yet. Be the first to comment!
        </p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => (
            <div
              key={comment.id}
              className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg"
            >
              {editingId === comment.id ? (
                // Edit Mode
                <div>
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    rows={3}
                    maxLength={2000}
                  />
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => handleEdit(comment.id)}
                      disabled={isLoading}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg disabled:opacity-50 transition-colors"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(null)
                        setEditContent('')
                      }}
                      className="px-3 py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                // View Mode
                <>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <span className="text-sm font-medium text-slate-900 dark:text-gray-100">
                        {comment.author_name ||
                          comment.author_email?.split('@')[0] ||
                          'Anonymous'}
                      </span>
                      <span className="mx-2 text-slate-400">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDistanceToNow(new Date(comment.created_at), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                    {user && comment.author_id === user.id && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setEditingId(comment.id)
                            setEditContent(comment.content)
                          }}
                          className="p-1 text-slate-500 hover:text-indigo-600 transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(comment.id)}
                          className="p-1 text-slate-500 hover:text-red-600 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {comment.content}
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Sign in prompt */}
      {!user && (
        <div className="mt-4 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg border border-indigo-200/60 dark:border-indigo-800">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            <strong>Sign in</strong> to add comments and join the discussion
          </p>
        </div>
      )}
    </div>
  )
}
