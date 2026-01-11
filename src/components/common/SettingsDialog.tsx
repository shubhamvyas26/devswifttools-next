'use client'

import { X, Moon, Sun, Monitor, Type, Palette } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'

interface SettingsDialogProps {
  isOpen: boolean
  onClose: () => void
}

export function SettingsDialog({ isOpen, onClose }: SettingsDialogProps) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [fontSize, setFontSize] = useState('16')

  useEffect(() => {
    setMounted(true)
    // Load font size from localStorage
    const savedFontSize = localStorage.getItem('fontSize') || '16'
    setFontSize(savedFontSize)
    document.documentElement.style.fontSize = `${savedFontSize}px`
  }, [])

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

  const handleFontSizeChange = (size: string) => {
    setFontSize(size)
    localStorage.setItem('fontSize', size)
    document.documentElement.style.fontSize = `${size}px`
  }

  if (!isOpen || !mounted) return null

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
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Settings</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Theme Settings */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Palette className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Appearance</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Customize how DevSwiftTools looks on your device
            </p>

            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => setTheme('light')}
                className={`p-4 rounded-xl border-2 transition-all ${
                  theme === 'light'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <Sun className={`w-6 h-6 mx-auto mb-2 ${theme === 'light' ? 'text-indigo-600' : 'text-slate-400'}`} />
                <p className="text-sm font-medium text-slate-900 dark:text-white">Light</p>
              </button>

              <button
                onClick={() => setTheme('dark')}
                className={`p-4 rounded-xl border-2 transition-all ${
                  theme === 'dark'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <Moon className={`w-6 h-6 mx-auto mb-2 ${theme === 'dark' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                <p className="text-sm font-medium text-slate-900 dark:text-white">Dark</p>
              </button>

              <button
                onClick={() => setTheme('system')}
                className={`p-4 rounded-xl border-2 transition-all ${
                  theme === 'system'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <Monitor className={`w-6 h-6 mx-auto mb-2 ${theme === 'system' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                <p className="text-sm font-medium text-slate-900 dark:text-white">System</p>
              </button>
            </div>
          </div>

          {/* Font Size Settings */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Type className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Font Size</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Adjust the base font size for better readability
            </p>

            <div className="grid grid-cols-4 gap-3">
              {['14', '16', '18', '20'].map((size) => (
                <button
                  key={size}
                  onClick={() => handleFontSizeChange(size)}
                  className={`p-3 rounded-xl border-2 transition-all ${
                    fontSize === size
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
                      : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <p className={`text-sm font-bold ${fontSize === size ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-900 dark:text-white'}`}>
                    {size}px
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {size === '14' ? 'Small' : size === '16' ? 'Default' : size === '18' ? 'Large' : 'Extra'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Info Section */}
          <div className="pt-4 border-t border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
              Settings are saved locally and will persist across sessions
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
