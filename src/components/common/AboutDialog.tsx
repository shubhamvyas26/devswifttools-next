'use client'

import { X, Code2, Heart, Github, Twitter, Globe } from 'lucide-react'
import { useEffect } from 'react'
import Image from 'next/image'

interface AboutDialogProps {
  isOpen: boolean
  onClose: () => void
}

export function AboutDialog({ isOpen, onClose }: AboutDialogProps) {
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
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl animate-in zoom-in-95 fade-in duration-200 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-white/10">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">About DevSwiftTools</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Logo and Tagline */}
          <div className="text-center space-y-4">
            <div className="w-20 h-20 mx-auto relative">
              <Image
                src="/images/android-chrome-512x512.png"
                alt="DevSwiftTools"
                width={80}
                height={80}
                className="rounded-2xl"
              />
            </div>
            <div>
              <h3 className="text-2xl font-black font-audiowide tracking-tight text-slate-900 dark:text-white">
                devswift<span className="text-indigo-600">tools</span>
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Your one-stop platform for developer productivity tools and interview preparation
              </p>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-500/10 flex items-center justify-center mb-3">
                <Code2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Developer Tools</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Formatters, converters, generators, and more
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-500/10 flex items-center justify-center mb-3">
                <Heart className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Interview Prep</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Real questions from top tech companies
              </p>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              DevSwiftTools is a comprehensive platform designed to boost developer productivity and help you ace
              your technical interviews. We provide a curated collection of tools and resources that developers use
              every day.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Our interview prep platform features community-driven questions, answers, and insights from real
              interviews at companies like Google, Meta, Amazon, and more.
            </p>
          </div>

          {/* Features List */}
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Key Features</h4>
            <ul className="space-y-2">
              {[
                'JSON, XML, YAML formatters with syntax highlighting',
                'Base64 encoder/decoder and hash generators',
                'Community-driven interview questions',
                'Code diff checker with side-by-side comparison',
                'Privacy-first: Client-side processing',
                'Dark mode support',
              ].map((feature, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400 mt-1.5 flex-shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tech Stack */}
          <div className="pt-4 border-t border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
              Built with Next.js 15, TypeScript, Tailwind CSS, and Turso Database
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-2">
              Version 1.0.0 • Made with ❤️ for developers
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
