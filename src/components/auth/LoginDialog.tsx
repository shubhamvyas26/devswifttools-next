'use client'

import { signIn } from 'next-auth/react'
import { LogIn, ShieldCheck, X } from 'lucide-react'
import { useEffect } from 'react'

interface LoginDialogProps {
  isOpen: boolean
  onClose: () => void
  message?: string
}

export function LoginDialog({ isOpen, onClose, message }: LoginDialogProps) {
  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl animate-in zoom-in-95 fade-in duration-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
        >
          <X size={18} />
        </button>

        {/* Content */}
        <div className="px-6 py-8 text-center">
          <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="text-indigo-500" size={32} />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
            Sign In Required
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            {message || 'You need to sign in to access this feature. Sign in to contribute questions, vote, and engage with the community.'}
          </p>

          {/* Sign In Button */}
          <button
            onClick={() => {
              onClose()
              signIn(undefined, { callbackUrl: window.location.href })
            }}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-all text-sm font-bold shadow-lg shadow-indigo-500/20"
          >
            <LogIn size={18} />
            Sign In with Google or GitHub
          </button>

          <button
            onClick={onClose}
            className="w-full mt-3 px-6 py-2.5 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors text-sm font-medium"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  )
}
