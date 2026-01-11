'use client'

import { useState, useEffect, useRef } from 'react'
import { signOut, useSession } from 'next-auth/react'
import {
  LogOut,
  User,
  Settings,
  Moon,
  Sun,
  MessageSquare,
  Info,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import Link from 'next/link'
import Image from 'next/image'

interface ProfileDropdownProps {
  onSettingsClick: () => void
  onAboutClick: () => void
}

export function ProfileDropdown({ onSettingsClick, onAboutClick }: ProfileDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const { data: session, status } = useSession()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (status === 'loading') {
    return (
      <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
    )
  }

  // Only show profile dropdown if user is logged in
  if (!session?.user) {
    return null
  }

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      {/* Minimalist Trigger Orb */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative group flex items-center justify-center p-0.5 rounded-full transition-all duration-300 ${
          isOpen ? '' : 'hover:scale-110 active:scale-90'
        }`}
      >
        <div className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-white dark:bg-slate-800 flex items-center justify-center">
          {session.user.image ? (
            <img src={session.user.image} width={20}  alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <User size={20} className="text-slate-400 dark:text-slate-500" />
          )}
        </div>

        {/* Status Dot - Always green when logged in */}
        <span className="absolute bottom-0 right-0 w-3 h-3 border-2 border-white dark:border-slate-950 rounded-full bg-emerald-500" />
      </button>

      {/* Dropdown - Anchored Right */}
      {isOpen && (
        <div className="absolute right-0 mt-3 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200 origin-top-right">
          {/* User Info Header */}
          <div className="px-4 py-4 border-b border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-white/5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-indigo-500 flex-shrink-0">
                {session.user.image ? (
                  <img src={session.user.image} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-indigo-500 flex items-center justify-center">
                    <User size={24} className="text-white" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {session.user.name || 'User'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {session.user.email}
                </p>
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="p-1.5">
            <Link href="/interview/contribute" onClick={() => setIsOpen(false)}>
              <MenuItem icon={<MessageSquare size={16} />} label="My Questions" />
            </Link>

            <Link
              href={"/about"}
              onClick={() => setIsOpen(false)}
              className="w-full"
            >
              <MenuItem icon={<Info size={16} />} label="About" />
            </Link>

            <Link
              href="/settings"
               onClick={() => setIsOpen(false)}
              className="w-full"
            >
              <MenuItem icon={<Settings size={16} />} label="Settings" />
            </Link>

            <div className="h-px bg-slate-100 dark:bg-white/5 my-1.5 mx-2" />

            <button
              onClick={() => {
                setIsOpen(false)
                signOut({ callbackUrl: '/' })
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors text-xs font-bold"
            >
              <LogOut size={16} />
              Log Out
            </button>
          </div>

          {/* Theme Toggle Footer */}
          {mounted && (
            <div className="px-2 pb-2 mt-1">
              <div className="flex items-center gap-1 p-1 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                <button
                  onClick={() => setTheme('light')}
                  className={`flex-1 flex items-center justify-center p-1.5 rounded-md transition-all ${
                    theme === 'light'
                      ? 'bg-white dark:bg-slate-700 text-indigo-500 shadow-sm border border-slate-200 dark:border-white/5'
                      : 'text-slate-400 dark:text-slate-500 hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  <Sun size={14} />
                </button>
                <button
                  onClick={() => setTheme('dark')}
                  className={`flex-1 flex items-center justify-center p-1.5 rounded-md transition-all ${
                    theme === 'dark'
                      ? 'bg-white dark:bg-slate-700 text-indigo-500 shadow-sm border border-slate-200 dark:border-white/5'
                      : 'text-slate-400 dark:text-slate-500 hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  <Moon size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MenuItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-all group text-left">
      <span className="text-slate-400 group-hover:text-indigo-500 transition-colors">{icon}</span>
      <span className="text-xs font-medium">{label}</span>
    </div>
  )
}
